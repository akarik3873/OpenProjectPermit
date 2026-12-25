import { useState } from 'react';

function DocumentUpload({ projectId, onDocumentUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [error, setError] = useState('');

  const handleFileSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setError('Only PDF and image files (PNG, JPG, JPEG) are allowed');
      return;
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    await uploadDocument(file);
  };

  const uploadDocument = async (file) => {
    try {
      setUploading(true);
      setError('');

      const formData = new FormData();
      formData.append('document', file);
      formData.append('projectId', projectId);

      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}/api/documents/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const result = await response.json();

      setUploadedDocs([...uploadedDocs, result.document]);

      if (onDocumentUploaded) {
        onDocumentUploaded(result.document);
      }
    } catch (err) {
      setError(err.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const removeDocument = (docIndex) => {
    setUploadedDocs(uploadedDocs.filter((_, index) => index !== docIndex));
  };

  return (
    <div className="document-upload">
      <div className="upload-header">
        <h3>Upload Documents</h3>
        <p className="upload-subtitle">
          Upload PDFs or images to provide additional context for form filling
        </p>
      </div>

      <div className="upload-area">
        <input
          type="file"
          id="document-input"
          accept=".pdf,.png,.jpg,.jpeg"
          onChange={handleFileSelect}
          disabled={uploading}
          style={{ display: 'none' }}
        />
        <label htmlFor="document-input" className={`upload-button ${uploading ? 'disabled' : ''}`}>
          {uploading ? 'Uploading...' : 'Choose File'}
        </label>
        <span className="upload-hint">PDF, PNG, JPG (max 10MB)</span>
      </div>

      {error && <div className="error-message">{error}</div>}

      {uploadedDocs.length > 0 && (
        <div className="uploaded-documents">
          <h4>Uploaded Documents</h4>
          <div className="documents-list">
            {uploadedDocs.map((doc, index) => (
              <div key={index} className="document-item">
                <div className="document-info">
                  <span className="document-icon">
                    {doc.file_type === 'application/pdf' ? '📄' : '🖼️'}
                  </span>
                  <div className="document-details">
                    <span className="document-name">{doc.file_name}</span>
                    <span className="document-size">
                      {(doc.file_size / 1024).toFixed(2)} KB
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => removeDocument(index)}
                  className="remove-document"
                  title="Remove document"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DocumentUpload;
