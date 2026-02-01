import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { projectsAPI, userContextAPI } from '../apiClient';

function NewProject() {
  const [formData, setFormData] = useState({
    name: '',
    project_type: '',
    scope: '',
    location: {
      address: '',
      city: '',
      county: '',
      state: '',
      zip: '',
    },
    technical_specs: {
      square_footage: '',
      num_floors: '',
      occupancy_type: '',
    },
  });
  const [userContext, setUserContext] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadUserContext();
  }, []);

  const loadUserContext = async () => {
    try {
      const data = await userContextAPI.get();
      setUserContext(data.context);
    } catch (err) {
      console.error('Failed to load user context:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name.includes('.')) {
      const [section, field] = name.split('.');
      setFormData((prev) => ({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await projectsAPI.create(formData);
      navigate(`/projects/${response.project.id}`);
    } catch (err) {
      setError(err.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const projectTypes = [
    'Residential - Single Family',
    'Residential - Multi-Family',
    'Commercial - Office',
    'Commercial - Retail',
    'Industrial',
    'Infrastructure - Road',
    'Infrastructure - Bridge',
    'Infrastructure - Water/Sewer',
    'Institutional',
    'Mixed Use',
  ];

  return (
    <div className="page-container">
      <header className="page-header">
        <Link to="/" className="back-link">
          ← Back to Dashboard
        </Link>
        <h1>New Project</h1>
      </header>

      <div className="form-container">
        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <section className="form-section">
            <h2>Project Information</h2>

            <div className="form-group">
              <label htmlFor="name">Project Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Downtown Office Building"
              />
            </div>

            <div className="form-group">
              <label htmlFor="project_type">Project Type *</label>
              <select
                id="project_type"
                name="project_type"
                value={formData.project_type}
                onChange={handleChange}
                required
              >
                <option value="">Select a project type</option>
                {projectTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="scope">Project Scope *</label>
              <textarea
                id="scope"
                name="scope"
                value={formData.scope}
                onChange={handleChange}
                required
                rows="4"
                placeholder="Describe the scope of work, main objectives, and key features..."
              />
            </div>
          </section>

          <section className="form-section">
            <h2>Location</h2>

            <div className="form-group">
              <label htmlFor="location.address">Street Address</label>
              <input
                type="text"
                id="location.address"
                name="location.address"
                value={formData.location.address}
                onChange={handleChange}
                placeholder="123 Main St"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="location.city">City *</label>
                <input
                  type="text"
                  id="location.city"
                  name="location.city"
                  value={formData.location.city}
                  onChange={handleChange}
                  required
                  placeholder="San Francisco"
                />
              </div>

              <div className="form-group">
                <label htmlFor="location.county">County</label>
                <input
                  type="text"
                  id="location.county"
                  name="location.county"
                  value={formData.location.county}
                  onChange={handleChange}
                  placeholder="San Francisco County"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="location.state">State *</label>
                <input
                  type="text"
                  id="location.state"
                  name="location.state"
                  value={formData.location.state}
                  onChange={handleChange}
                  required
                  placeholder="CA"
                  maxLength="2"
                />
              </div>

              <div className="form-group">
                <label htmlFor="location.zip">ZIP Code</label>
                <input
                  type="text"
                  id="location.zip"
                  name="location.zip"
                  value={formData.location.zip}
                  onChange={handleChange}
                  placeholder="94102"
                  maxLength="10"
                />
              </div>
            </div>
          </section>

          <section className="form-section">
            <h2>Technical Specifications (Optional)</h2>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="technical_specs.square_footage">
                  Square Footage
                </label>
                <input
                  type="number"
                  id="technical_specs.square_footage"
                  name="technical_specs.square_footage"
                  value={formData.technical_specs.square_footage}
                  onChange={handleChange}
                  placeholder="5000"
                />
              </div>

              <div className="form-group">
                <label htmlFor="technical_specs.num_floors">
                  Number of Floors
                </label>
                <input
                  type="number"
                  id="technical_specs.num_floors"
                  name="technical_specs.num_floors"
                  value={formData.technical_specs.num_floors}
                  onChange={handleChange}
                  placeholder="2"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="technical_specs.occupancy_type">
                Occupancy Type
              </label>
              <input
                type="text"
                id="technical_specs.occupancy_type"
                name="technical_specs.occupancy_type"
                value={formData.technical_specs.occupancy_type}
                onChange={handleChange}
                placeholder="e.g., Business, Assembly, Residential"
              />
            </div>
          </section>

          <div className="form-actions">
            <Link to="/" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NewProject;
