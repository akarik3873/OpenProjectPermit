import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { identifyPermits } from '../services/gpt.js';
import { findPermitForm } from '../services/firecrawl.js';
import { fillPermitForm } from '../services/reducto.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// POST /api/pipeline/run - Run the full pipeline for a project
router.post('/run', async (req, res) => {
  try {
    const { projectId } = req.body;
    const userId = req.user.id;

    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }

    // Get project details
    const { data: project, error: projectError } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (projectError || !project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const pipelineResult = {
      projectId,
      stages: [],
    };

    // Stage 1: Identify Permits (GPT)
    try {
      await supabaseAdmin
        .from('projects')
        .update({ status: 'identifying_permits' })
        .eq('id', projectId);

      const permits = await identifyPermits(project);

      const permitsToInsert = permits.map((permit) => ({
        project_id: projectId,
        permit_name: permit.permit_name,
        permit_type: permit.permit_type,
        jurisdiction: permit.jurisdiction,
        description: permit.description,
        requirements: permit.requirements || [],
        status: 'identified',
        identified_by_gpt_at: new Date().toISOString(),
      }));

      const { data: insertedPermits } = await supabaseAdmin
        .from('permits')
        .insert(permitsToInsert)
        .select();

      pipelineResult.stages.push({
        name: 'identify_permits',
        status: 'completed',
        permits_identified: insertedPermits.length,
      });

      // Stage 2: Find Forms (Firecrawl)
      const formResults = [];
      for (const permit of insertedPermits) {
        try {
          const formResult = await findPermitForm(permit);

          if (formResult.found) {
            await supabaseAdmin
              .from('permits')
              .update({
                form_url: formResult.form_url,
                status: 'form_found',
                form_found_at: new Date().toISOString(),
              })
              .eq('id', permit.id);

            formResults.push({ permit_id: permit.id, found: true });
          } else {
            formResults.push({ permit_id: permit.id, found: false });
          }
        } catch (error) {
          console.error(`Form search failed for permit ${permit.id}:`, error);
          formResults.push({ permit_id: permit.id, found: false, error: error.message });
        }
      }

      const formsFound = formResults.filter((r) => r.found).length;

      pipelineResult.stages.push({
        name: 'find_forms',
        status: 'completed',
        forms_found: formsFound,
        total_permits: insertedPermits.length,
      });

      // Stage 3: Fill Forms (Reducto) - only for permits with forms found
      const { data: permitsWithForms } = await supabaseAdmin
        .from('permits')
        .select('*')
        .eq('project_id', projectId)
        .eq('status', 'form_found');

      const fillResults = [];
      if (permitsWithForms && permitsWithForms.length > 0) {
        for (const permit of permitsWithForms) {
          try {
            const filledForm = await fillPermitForm(permit.form_url, project);

            await supabaseAdmin.from('form_data').insert([
              {
                permit_id: permit.id,
                filled_data: filledForm.filled_data,
                manual_edits: {},
              },
            ]);

            await supabaseAdmin
              .from('permits')
              .update({ status: 'filled' })
              .eq('id', permit.id);

            fillResults.push({ permit_id: permit.id, filled: true });
          } catch (error) {
            console.error(`Form fill failed for permit ${permit.id}:`, error);
            fillResults.push({ permit_id: permit.id, filled: false, error: error.message });
          }
        }
      }

      const formsFilled = fillResults.filter((r) => r.filled).length;

      pipelineResult.stages.push({
        name: 'fill_forms',
        status: 'completed',
        forms_filled: formsFilled,
        total_forms: permitsWithForms?.length || 0,
      });

      // Update project status to active
      await supabaseAdmin
        .from('projects')
        .update({ status: 'active' })
        .eq('id', projectId);

      pipelineResult.status = 'completed';
      res.json(pipelineResult);
    } catch (error) {
      console.error('Pipeline error:', error);
      pipelineResult.status = 'failed';
      pipelineResult.error = error.message;

      // Update project status back to draft on failure
      await supabaseAdmin
        .from('projects')
        .update({ status: 'draft' })
        .eq('id', projectId);

      res.status(500).json(pipelineResult);
    }
  } catch (error) {
    console.error('Pipeline run error:', error);
    res.status(500).json({ error: 'Failed to run pipeline' });
  }
});

// GET /api/pipeline/status/:projectId - Get pipeline status for a project
router.get('/status/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;

    // Verify project ownership
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('status')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get permit counts by status
    const { data: permits } = await supabaseAdmin
      .from('permits')
      .select('status')
      .eq('project_id', projectId);

    const statusCounts = {
      identified: 0,
      form_found: 0,
      filled: 0,
      submitted: 0,
      approved: 0,
    };

    permits?.forEach((permit) => {
      if (statusCounts.hasOwnProperty(permit.status)) {
        statusCounts[permit.status]++;
      }
    });

    res.json({
      project_status: project.status,
      total_permits: permits?.length || 0,
      permit_status_breakdown: statusCounts,
    });
  } catch (error) {
    console.error('Get pipeline status error:', error);
    res.status(500).json({ error: 'Failed to get pipeline status' });
  }
});

export default router;
