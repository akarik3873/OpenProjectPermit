import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticate } from '../middleware/auth.js';
import { identifyPermits } from '../services/gpt.js';
import { findPermitForm } from '../services/firecrawl.js';
import { fillPermitForm } from '../services/reducto.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// GET /api/permits/:projectId - Get all permits for a project
router.get('/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;

    // Verify project ownership
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const { data, error } = await supabaseAdmin
      .from('permits')
      .select('*, form_data(*)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    res.json({ permits: data });
  } catch (error) {
    console.error('Get permits error:', error);
    res.status(500).json({ error: 'Failed to fetch permits' });
  }
});

// POST /api/permits/identify - Identify required permits using GPT
router.post('/identify', async (req, res) => {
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

    // Update project status
    await supabaseAdmin
      .from('projects')
      .update({ status: 'identifying_permits' })
      .eq('id', projectId);

    // Call GPT to identify permits
    const permits = await identifyPermits(project);

    // Save identified permits to database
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

    const { data: insertedPermits, error: insertError } = await supabaseAdmin
      .from('permits')
      .insert(permitsToInsert)
      .select();

    if (insertError) throw insertError;

    // Update project status to active
    await supabaseAdmin
      .from('projects')
      .update({ status: 'active' })
      .eq('id', projectId);

    res.json({ permits: insertedPermits });
  } catch (error) {
    console.error('Identify permits error:', error);
    res.status(500).json({ error: error.message || 'Failed to identify permits' });
  }
});

// POST /api/permits/find-forms - Find permit forms using Firecrawl
router.post('/find-forms', async (req, res) => {
  try {
    const { projectId } = req.body;
    const userId = req.user.id;

    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }

    // Verify project ownership
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get all identified permits
    const { data: permits } = await supabaseAdmin
      .from('permits')
      .select('*')
      .eq('project_id', projectId)
      .eq('status', 'identified');

    if (!permits || permits.length === 0) {
      return res.status(400).json({ error: 'No identified permits found. Run identify first.' });
    }

    const results = [];

    // Find forms for each permit
    for (const permit of permits) {
      try {
        const formResult = await findPermitForm(permit);

        if (formResult.found) {
          // Update permit with form URL
          await supabaseAdmin
            .from('permits')
            .update({
              form_url: formResult.form_url,
              status: 'form_found',
              form_found_at: new Date().toISOString(),
            })
            .eq('id', permit.id);

          results.push({
            permit_id: permit.id,
            permit_name: permit.permit_name,
            found: true,
            form_url: formResult.form_url,
          });
        } else {
          results.push({
            permit_id: permit.id,
            permit_name: permit.permit_name,
            found: false,
            message: formResult.message,
          });
        }
      } catch (error) {
        console.error(`Error finding form for permit ${permit.id}:`, error);
        results.push({
          permit_id: permit.id,
          permit_name: permit.permit_name,
          found: false,
          error: error.message,
        });
      }
    }

    res.json({ results });
  } catch (error) {
    console.error('Find forms error:', error);
    res.status(500).json({ error: 'Failed to find permit forms' });
  }
});

// POST /api/permits/fill-forms - Fill permit forms using Reducto
router.post('/fill-forms', async (req, res) => {
  try {
    const { projectId } = req.body;
    const userId = req.user.id;

    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }

    // Get project details
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get permits with forms found
    const { data: permits } = await supabaseAdmin
      .from('permits')
      .select('*')
      .eq('project_id', projectId)
      .eq('status', 'form_found');

    if (!permits || permits.length === 0) {
      return res.status(400).json({ error: 'No permit forms found. Run find-forms first.' });
    }

    const results = [];

    // Fill each form
    for (const permit of permits) {
      try {
        const filledForm = await fillPermitForm(permit.form_url, project);

        // Save filled form data
        await supabaseAdmin.from('form_data').insert([
          {
            permit_id: permit.id,
            filled_data: filledForm.filled_data,
            manual_edits: {},
          },
        ]);

        // Update permit status
        await supabaseAdmin
          .from('permits')
          .update({ status: 'filled' })
          .eq('id', permit.id);

        results.push({
          permit_id: permit.id,
          permit_name: permit.permit_name,
          filled: true,
          download_url: filledForm.download_url,
        });
      } catch (error) {
        console.error(`Error filling form for permit ${permit.id}:`, error);
        results.push({
          permit_id: permit.id,
          permit_name: permit.permit_name,
          filled: false,
          error: error.message,
        });
      }
    }

    res.json({ results });
  } catch (error) {
    console.error('Fill forms error:', error);
    res.status(500).json({ error: 'Failed to fill permit forms' });
  }
});

// PUT /api/permits/:id - Update a permit
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { status } = req.body;

    // Verify permit ownership through project
    const { data: permit } = await supabaseAdmin
      .from('permits')
      .select('project_id')
      .eq('id', id)
      .single();

    if (!permit) {
      return res.status(404).json({ error: 'Permit not found' });
    }

    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('id')
      .eq('id', permit.project_id)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Update permit
    const { data: updatedPermit, error } = await supabaseAdmin
      .from('permits')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({ permit: updatedPermit });
  } catch (error) {
    console.error('Update permit error:', error);
    res.status(500).json({ error: 'Failed to update permit' });
  }
});

export default router;
