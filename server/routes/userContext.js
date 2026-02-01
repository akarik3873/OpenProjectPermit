import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// GET /api/user/context - Get user context
router.get('/context', async (req, res) => {
  try {
    const userId = req.user.id;

    const { data, error } = await supabaseAdmin
      .from('user_context')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // Context doesn't exist, create it
        const { data: newContext, error: insertError } = await supabaseAdmin
          .from('user_context')
          .insert([{ user_id: userId }])
          .select()
          .single();

        if (insertError) throw insertError;
        return res.json({ context: newContext });
      }
      throw error;
    }

    res.json({ context: data });
  } catch (error) {
    console.error('Get user context error:', error);
    res.status(500).json({ error: 'Failed to fetch user context' });
  }
});

// PUT /api/user/context - Update user context
router.put('/context', async (req, res) => {
  try {
    const userId = req.user.id;
    const { frequent_locations, frequent_project_types, default_specs } = req.body;

    const updates = {};
    if (frequent_locations !== undefined) updates.frequent_locations = frequent_locations;
    if (frequent_project_types !== undefined) updates.frequent_project_types = frequent_project_types;
    if (default_specs !== undefined) updates.default_specs = default_specs;

    const { data, error } = await supabaseAdmin
      .from('user_context')
      .update(updates)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;

    res.json({ context: data });
  } catch (error) {
    console.error('Update user context error:', error);
    res.status(500).json({ error: 'Failed to update user context' });
  }
});

export default router;
