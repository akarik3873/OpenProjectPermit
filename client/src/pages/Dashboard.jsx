import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { projectsAPI } from '../apiClient';

function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setLoading(true);
      const data = await projectsAPI.getAll();
      setProjects(data.projects || []);
    } catch (err) {
      setError(err.message || 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const getStatusBadgeClass = (status) => {
    const classes = {
      draft: 'status-badge status-draft',
      identifying_permits: 'status-badge status-processing',
      active: 'status-badge status-active',
      completed: 'status-badge status-completed',
    };
    return classes[status] || 'status-badge';
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>Civil Engineering Permits</h1>
          <p>Welcome, {user?.email}</p>
        </div>
        <button onClick={handleSignOut} className="btn-secondary">
          Sign Out
        </button>
      </header>

      <div className="dashboard-content">
        <div className="dashboard-actions">
          <h2>My Projects</h2>
          <Link to="/projects/new" className="btn-primary">
            + New Project
          </Link>
        </div>

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="loading">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <h3>No projects yet</h3>
            <p>Create your first project to get started with permit automation.</p>
            <Link to="/projects/new" className="btn-primary">
              Create Project
            </Link>
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="project-card"
              >
                <div className="project-card-header">
                  <h3>{project.name}</h3>
                  <span className={getStatusBadgeClass(project.status)}>
                    {project.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="project-type">{project.project_type}</p>
                <p className="project-location">
                  {project.location?.city && project.location?.state
                    ? `${project.location.city}, ${project.location.state}`
                    : 'No location specified'}
                </p>
                <p className="project-date">
                  Created {new Date(project.created_at).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
