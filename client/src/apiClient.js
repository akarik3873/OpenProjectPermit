import { supabase } from './supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

// Helper function to get auth token
const getAuthToken = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token;
};

// Generic API request helper
const apiRequest = async (endpoint, options = {}) => {
  const token = await getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || 'Request failed');
  }

  return response.json();
};

// Projects API
export const projectsAPI = {
  getAll: () => apiRequest('/api/projects'),
  getById: (id) => apiRequest(`/api/projects/${id}`),
  create: (projectData) => apiRequest('/api/projects', {
    method: 'POST',
    body: JSON.stringify(projectData),
  }),
  update: (id, projectData) => apiRequest(`/api/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(projectData),
  }),
  delete: (id) => apiRequest(`/api/projects/${id}`, {
    method: 'DELETE',
  }),
};

// Permits API
export const permitsAPI = {
  getByProject: (projectId) => apiRequest(`/api/permits/${projectId}`),
  identify: (projectId) => apiRequest('/api/permits/identify', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
  }),
  findForms: (projectId) => apiRequest('/api/permits/find-forms', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
  }),
  fillForms: (projectId) => apiRequest('/api/permits/fill-forms', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
  }),
  update: (id, permitData) => apiRequest(`/api/permits/${id}`, {
    method: 'PUT',
    body: JSON.stringify(permitData),
  }),
};

// Pipeline API
export const pipelineAPI = {
  run: (projectId) => apiRequest('/api/pipeline/run', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
  }),
  getStatus: (projectId) => apiRequest(`/api/pipeline/status/${projectId}`),
};

// User Context API
export const userContextAPI = {
  get: () => apiRequest('/api/user/context'),
  update: (contextData) => apiRequest('/api/user/context', {
    method: 'PUT',
    body: JSON.stringify(contextData),
  }),
};

// Chat API
export const chatAPI = {
  extractInfo: (chatText, projectId) => apiRequest('/api/chat/extract', {
    method: 'POST',
    body: JSON.stringify({ chatText, projectId }),
  }),
};
