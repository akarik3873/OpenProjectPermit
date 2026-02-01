import express from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// GET /api/projects - Get all projects for the authenticated user
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;

    const { data, error } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ projects: data });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// GET /api/projects/:id - Get a specific project
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { data, error } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Project not found' });
      }
      throw error;
    }

    res.json({ project: data });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// POST /api/projects - Create a new project
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, project_type, scope, location, technical_specs } = req.body;

    if (!name || !project_type) {
      return res.status(400).json({ error: 'Name and project type are required' });
    }

    const { data, error } = await supabaseAdmin
      .from('projects')
      .insert([
        {
          user_id: userId,
          name,
          project_type,
          scope,
          location: location || {},
          technical_specs: technical_specs || {},
          status: 'draft',
        },
      ])
      .select()
      .single();

    if (error) throw error;

    // Update user context with new location/project type
    await updateUserContext(userId, { project_type, location });

    res.status(201).json({ project: data });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// PUT /api/projects/:id - Update a project
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { name, project_type, scope, location, technical_specs, status } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (project_type !== undefined) updates.project_type = project_type;
    if (scope !== undefined) updates.scope = scope;
    if (location !== undefined) updates.location = location;
    if (technical_specs !== undefined) updates.technical_specs = technical_specs;
    if (status !== undefined) updates.status = status;

    const { data, error } = await supabaseAdmin
      .from('projects')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Project not found' });
      }
      throw error;
    }

    res.json({ project: data });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// DELETE /api/projects/:id - Delete a project
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { error } = await supabaseAdmin
      .from('projects')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// Helper function to update user context
async function updateUserContext(userId, { project_type, location }) {
  try {
    // Get existing context
    const { data: existingContext } = await supabaseAdmin
      .from('user_context')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (!existingContext) return;

    const updates = {};

    // Add project type if not already in the list
    if (project_type) {
      const projectTypes = existingContext.frequent_project_types || [];
      if (!projectTypes.includes(project_type)) {
        updates.frequent_project_types = [...projectTypes, project_type];
      }
    }

    // Add location if not already in the list
    if (location && location.city) {
      const locations = existingContext.frequent_locations || [];
      const locationExists = locations.some(
        (loc) => loc.city === location.city && loc.state === location.state
      );
      if (!locationExists) {
        updates.frequent_locations = [...locations, location];
      }
    }

    if (Object.keys(updates).length > 0) {
      await supabaseAdmin
        .from('user_context')
        .update(updates)
        .eq('user_id', userId);
    }
  } catch (error) {
    console.error('Update user context error:', error);
    // Don't fail the request if context update fails
  }
}

export default router;
