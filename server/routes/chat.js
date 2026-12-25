import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { extractProjectInfo } from '../services/gpt.js';
import { supabaseAdmin } from '../config/supabase.js';
import { fillPermitFormWithChat } from '../services/reducto.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// POST /api/chat/extract - Extract structured info from chat text
router.post('/extract', async (req, res) => {
  try {
    const { chatText, projectId } = req.body;
    const userId = req.user.id;

    if (!chatText || !projectId) {
      return res.status(400).json({ error: 'Chat text and project ID required' });
    }

    // Verify project ownership
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', userId)
      .single();

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Extract structured information from chat
    const extractedInfo = await extractProjectInfo(chatText, project);

    // Update project with extracted information
    const updatedProject = {
      ...project,
      scope: extractedInfo.scope || project.scope,
      location: {
        ...project.location,
        ...extractedInfo.location,
      },
      technical_specs: {
        ...project.technical_specs,
        ...extractedInfo.technical_specs,
      },
    };

    const { data: updated, error } = await supabaseAdmin
      .from('projects')
      .update(updatedProject)
      .eq('id', projectId)
      .select()
      .single();

    if (error) throw error;

    // Get all permits for this project that have form URLs
    const { data: permits } = await supabaseAdmin
      .from('permits')
      .select('*')
      .eq('project_id', projectId)
      .not('form_url', 'is', null);

    // Fill all permit forms using Reducto with the chat text
    const formsFilled = [];
    if (permits && permits.length > 0) {
      for (const permit of permits) {
        try {
          console.log(`Filling form for permit: ${permit.permit_name} using Reducto...`);

          // Use Reducto to fill the form with chat instructions
          const reductoResult = await fillPermitFormWithChat(
            permit.form_url,
            chatText,
            updated
          );

          // Check if form_data already exists for this permit
          const { data: existingFormData } = await supabaseAdmin
            .from('form_data')
            .select('*')
            .eq('permit_id', permit.id)
            .single();

          if (existingFormData) {
            // Update existing form data with Reducto results
            await supabaseAdmin
              .from('form_data')
              .update({
                filled_data: reductoResult.filled_data,
                manual_edits: existingFormData.manual_edits || {},
              })
              .eq('permit_id', permit.id);
          } else {
            // Create new form data with Reducto results
            await supabaseAdmin.from('form_data').insert([
              {
                permit_id: permit.id,
                filled_data: reductoResult.filled_data,
                manual_edits: {},
              },
            ]);
          }

          // Update permit status to filled
          await supabaseAdmin
            .from('permits')
            .update({ status: 'filled' })
            .eq('id', permit.id);

          formsFilled.push({
            permit_id: permit.id,
            permit_name: permit.permit_name,
            filled: true,
            download_url: reductoResult.download_url,
            reducto_result: reductoResult.result,
          });

          console.log(`Successfully filled form for permit: ${permit.permit_name}`);
        } catch (err) {
          console.error(`Error filling form for permit ${permit.id}:`, err);
          formsFilled.push({
            permit_id: permit.id,
            permit_name: permit.permit_name,
            filled: false,
            error: err.message,
          });
        }
      }
    }

    res.json({
      project: updated,
      extractedInfo,
      formsFilled,
      message: `Project updated and ${formsFilled.filter(f => f.filled).length} permit forms filled successfully`,
    });
  } catch (error) {
    console.error('Chat extract error:', error);
    res.status(500).json({ error: error.message || 'Failed to extract information' });
  }
});

export default router;
