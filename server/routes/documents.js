import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import path from 'path';

const router = express.Router();

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF and images are allowed.'));
    }
  },
});

// All routes require authentication
router.use(authenticate);

// POST /api/documents/upload - Upload a document
router.post('/upload', upload.single('document'), async (req, res) => {
  try {
    const { projectId } = req.body;
    const userId = req.user.id;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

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

    // Generate unique filename
    const timestamp = Date.now();
    const fileExt = path.extname(file.originalname);
    const fileName = `${userId}/${projectId}/${timestamp}${fileExt}`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from('project-documents')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (uploadError) {
      console.error('Supabase storage error:', uploadError);
      throw new Error('Failed to upload file to storage');
    }

    // Get public URL
    const { data: urlData } = supabaseAdmin.storage
      .from('project-documents')
      .getPublicUrl(fileName);

    // Store document metadata in database
    const { data: documentRecord, error: dbError } = await supabaseAdmin
      .from('documents')
      .insert([
        {
          project_id: projectId,
          user_id: userId,
          file_name: file.originalname,
          file_path: fileName,
          file_url: urlData.publicUrl,
          file_type: file.mimetype,
          file_size: file.size,
        },
      ])
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      // Clean up uploaded file if database insert fails
      await supabaseAdmin.storage.from('project-documents').remove([fileName]);
      throw new Error('Failed to save document metadata');
    }

    res.json({
      message: 'Document uploaded successfully',
      document: documentRecord,
    });
  } catch (error) {
    console.error('Document upload error:', error);
    res.status(500).json({ error: error.message || 'Failed to upload document' });
  }
});

// GET /api/documents/:projectId - Get all documents for a project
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

    // Get all documents for this project
    const { data: documents, error } = await supabaseAdmin
      .from('documents')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ documents: documents || [] });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: error.message || 'Failed to retrieve documents' });
  }
});

// DELETE /api/documents/:documentId - Delete a document
router.delete('/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    // Get document to verify ownership
    const { data: document } = await supabaseAdmin
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .eq('user_id', userId)
      .single();

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Delete from storage
    const { error: storageError } = await supabaseAdmin.storage
      .from('project-documents')
      .remove([document.file_path]);

    if (storageError) {
      console.error('Storage delete error:', storageError);
    }

    // Delete from database
    const { error: dbError } = await supabaseAdmin
      .from('documents')
      .delete()
      .eq('id', documentId);

    if (dbError) throw dbError;

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete document' });
  }
});

export default router;
