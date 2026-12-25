import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { projectsAPI, permitsAPI, pipelineAPI, chatAPI } from '../apiClient';
import ChatBox from '../components/ChatBox';
import DocumentUpload from '../components/DocumentUpload';

function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [permits, setPermits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [error, setError] = useState('');
  const [pipelineResult, setPipelineResult] = useState(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSuccess, setChatSuccess] = useState(false);
  const [chatMessage, setChatMessage] = useState('');

  useEffect(() => {
    loadProjectData();
  }, [id]);

  const loadProjectData = async () => {
    try {
      setLoading(true);
      const [projectData, permitsData] = await Promise.all([
        projectsAPI.getById(id),
        permitsAPI.getByProject(id),
      ]);
      setProject(projectData.project);
      setPermits(permitsData.permits || []);
    } catch (err) {
      setError(err.message || 'Failed to load project');
    } finally {
      setLoading(false);
    }
  };

  const runPipeline = async () => {
    try {
      setPipelineRunning(true);
      setError('');
      setPipelineResult(null);

      const result = await pipelineAPI.run(id);
      setPipelineResult(result);

      // Reload project data to get updated permits
      await loadProjectData();
    } catch (err) {
      setError(err.message || 'Pipeline failed');
    } finally {
      setPipelineRunning(false);
    }
  };

  const handleDeleteProject = async () => {
    if (window.confirm('Are you sure you want to delete this project?')) {
      try {
        await projectsAPI.delete(id);
        navigate('/');
      } catch (err) {
        setError(err.message || 'Failed to delete project');
      }
    }
  };

  const handleChatExtract = async (chatText) => {
    try {
      setChatLoading(true);
      setError('');
      setChatSuccess(false);

      const result = await chatAPI.extractInfo(chatText, id);

      // Update local project state
      setProject(result.project);

      // Set success message
      const filledCount = result.formsFilled?.filter(f => f.filled).length || 0;
      setChatMessage(
        filledCount > 0
          ? `${result.message} (${filledCount} form${filledCount !== 1 ? 's' : ''} filled)`
          : result.message
      );
      setChatSuccess(true);

      // Reload permits to show updated filled status
      await loadProjectData();

      // Show success message briefly
      setTimeout(() => {
        setChatSuccess(false);
        setChatMessage('');
      }, 5000);
    } catch (err) {
      setError(err.message || 'Failed to extract information from chat');
    } finally {
      setChatLoading(false);
    }
  };

  const getPermitStatusBadge = (status) => {
    const classes = {
      identified: 'permit-status status-identified',
      form_found: 'permit-status status-form-found',
      filled: 'permit-status status-filled',
      submitted: 'permit-status status-submitted',
      approved: 'permit-status status-approved',
    };
    return classes[status] || 'permit-status';
  };

  if (loading) {
    return <div className="loading">Loading project...</div>;
  }

  if (!project) {
    return <div className="error-message">Project not found</div>;
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <Link to="/" className="back-link">
          ← Back to Dashboard
        </Link>
        <div className="header-actions">
          <button onClick={handleDeleteProject} className="btn-danger">
            Delete Project
          </button>
        </div>
      </header>

      <div className="project-detail">
        <div className="project-info">
          <h1>{project.name}</h1>
          <div className="project-meta">
            <span className="meta-item">
              <strong>Type:</strong> {project.project_type}
            </span>
            <span className="meta-item">
              <strong>Location:</strong>{' '}
              {project.location?.city && project.location?.state
                ? `${project.location.city}, ${project.location.state}`
                : 'Not specified'}
            </span>
            <span className="meta-item">
              <strong>Status:</strong> {project.status.replace('_', ' ')}
            </span>
          </div>
          <p className="project-scope">{project.scope}</p>

          {project.technical_specs &&
            Object.keys(project.technical_specs).length > 0 && (
              <div className="technical-specs">
                <h3>Technical Specifications</h3>
                <ul>
                  {Object.entries(project.technical_specs).map(
                    ([key, value]) =>
                      value && (
                        <li key={key}>
                          <strong>{key.replace('_', ' ')}:</strong> {value}
                        </li>
                      )
                  )}
                </ul>
              </div>
            )}
        </div>

        <ChatBox onExtractInfo={handleChatExtract} loading={chatLoading} />

        {chatSuccess && (
          <div className="success-message">
            {chatMessage || 'Project information updated successfully! The details have been extracted from your chat.'}
          </div>
        )}

        {error && <div className="error-message">{error}</div>}

        {pipelineResult && (
          <div className="pipeline-result success-message">
            <h3>Pipeline Completed!</h3>
            {pipelineResult.stages?.map((stage, idx) => (
              <p key={idx}>
                <strong>{stage.name.replace('_', ' ')}:</strong> {stage.status}
                {stage.permits_identified &&
                  ` - ${stage.permits_identified} permits identified`}
                {stage.forms_found !== undefined &&
                  ` - ${stage.forms_found}/${stage.total_permits} forms found`}
                {stage.forms_filled !== undefined &&
                  ` - ${stage.forms_filled}/${stage.total_forms} forms filled`}
              </p>
            ))}
          </div>
        )}

        <div className="permits-section">
          <div className="section-header">
            <h2>Permits</h2>
            {permits.length === 0 && (
              <button
                onClick={runPipeline}
                className="btn-primary"
                disabled={pipelineRunning}
              >
                {pipelineRunning ? 'Running Pipeline...' : 'Run Pipeline'}
              </button>
            )}
          </div>

          {pipelineRunning && (
            <div className="loading">
              Running AI pipeline: Identifying permits → Finding forms →
              Filling forms...
            </div>
          )}

          {permits.length === 0 && !pipelineRunning ? (
            <div className="empty-state">
              <p>
                No permits identified yet. Click "Run Pipeline" to automatically
                identify required permits using AI.
              </p>
            </div>
          ) : (
            <div className="permits-list">
              {permits.map((permit) => (
                <div key={permit.id} className="permit-card">
                  <div className="permit-header">
                    <h3>{permit.permit_name}</h3>
                    <span className={getPermitStatusBadge(permit.status)}>
                      {permit.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="permit-details">
                    <p>
                      <strong>Type:</strong> {permit.permit_type}
                    </p>
                    <p>
                      <strong>Jurisdiction:</strong> {permit.jurisdiction}
                    </p>
                    <p className="permit-description">{permit.description}</p>

                    {permit.requirements &&
                      permit.requirements.length > 0 && (
                        <div className="permit-requirements">
                          <strong>Requirements:</strong>
                          <ul>
                            {permit.requirements.map((req, idx) => (
                              <li key={idx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {permit.form_url && (
                      <p>
                        <a
                          href={permit.form_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="form-link"
                        >
                          View Form →
                        </a>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DocumentUpload projectId={id} />
      </div>
    </div>
  );
}

export default ProjectDetail;
