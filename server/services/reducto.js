import Reducto from 'reductoai';
import dotenv from 'dotenv';

dotenv.config();

const REDUCTO_API_KEY = process.env.REDUCTO_API_KEY;
const REDUCTO_PIPELINE_ID = process.env.REDUCTO_PIPELINE_ID;

// Initialize Reducto client
const client = new Reducto({
  apiKey: REDUCTO_API_KEY,
});

/**
 * Fill out a permit form using Reducto
 * @param {string} formUrl - URL of the PDF or web form
 * @param {Object} formData - Data to fill into the form
 * @returns {Object} Filled form data and download URL
 */
export const fillPermitForm = async (formUrl, formData) => {
  try {
    // Prepare the input text with project information
    const inputText = createFormFillingPrompt(formData);

    // Run Reducto pipeline to fill the form
    const result = await client.pipeline.run({
      input: inputText,
      pipeline_id: REDUCTO_PIPELINE_ID,
      // Optional: include the form URL if pipeline supports it
      metadata: {
        form_url: formUrl,
      },
    });

    return {
      filled_data: mapProjectDataToFormFields(formData),
      download_url: result.output_url || null,
      form_id: result.id || 'reducto-' + Date.now(),
      result: result,
    };
  } catch (error) {
    console.error('Reducto API Error:', error.message || error);

    // If Reducto API is not available or errors, return a placeholder response
    // This allows development to continue even without Reducto API access
    console.warn('Reducto API error. Returning mock filled data.');
    return {
      filled_data: mapProjectDataToFormFields(formData),
      download_url: null,
      form_id: 'mock-' + Date.now(),
      mock: true,
    };
  }
};

/**
 * Create a detailed prompt for Reducto to fill the form
 * @param {Object} projectData - Project information
 * @returns {string} Formatted prompt
 */
function createFormFillingPrompt(projectData) {
  const {
    name,
    project_type,
    scope,
    location = {},
    technical_specs = {},
  } = projectData;

  return `
Fill out the permit form with the following civil engineering project information:

Project Details:
- Project Name: ${name}
- Project Type: ${project_type}
- Scope: ${scope}

Location:
- Address: ${location.address || 'N/A'}
- City: ${location.city || 'N/A'}
- County: ${location.county || 'N/A'}
- State: ${location.state || 'N/A'}
- ZIP Code: ${location.zip || 'N/A'}

Technical Specifications:
${Object.entries(technical_specs)
  .filter(([_, value]) => value)
  .map(([key, value]) => `- ${key.replace('_', ' ')}: ${value}`)
  .join('\n') || '- No technical specifications provided'}

Please fill out all relevant fields in the permit form with this information.
`.trim();
}

/**
 * Fill permit form using chat text instructions with Reducto
 * @param {string} formUrl - URL of the permit form
 * @param {string} chatText - Chat instructions from user
 * @param {Object} projectData - Project context
 * @returns {Object} Filled form data and download URL
 */
export const fillPermitFormWithChat = async (formUrl, chatText, projectData) => {
  try {
    // Create comprehensive input for Reducto combining chat and project context
    const inputText = `
Use the following information to fill out the permit form:

USER INSTRUCTIONS:
${chatText}

PROJECT CONTEXT:
- Project Name: ${projectData.name}
- Project Type: ${projectData.project_type}
- Scope: ${projectData.scope}
- Location: ${projectData.location?.city || ''}, ${projectData.location?.state || ''}
- Address: ${projectData.location?.address || ''}
- County: ${projectData.location?.county || ''}
- ZIP: ${projectData.location?.zip || ''}

TECHNICAL SPECIFICATIONS:
${Object.entries(projectData.technical_specs || {})
  .map(([key, value]) => `- ${key.replace('_', ' ')}: ${value}`)
  .join('\n')}

Please fill out all relevant fields in the permit form with this information, prioritizing the user instructions above.
`.trim();

    // Run Reducto pipeline
    const result = await client.pipeline.run({
      input: inputText,
      pipeline_id: REDUCTO_PIPELINE_ID,
      metadata: {
        form_url: formUrl,
        source: 'chat',
      },
    });

    return {
      filled_data: mapProjectDataToFormFields(projectData),
      download_url: result.output_url || null,
      form_id: result.id || 'reducto-' + Date.now(),
      result: result,
    };
  } catch (error) {
    console.error('Reducto Chat Form Fill Error:', error.message || error);

    // Return mock data if Reducto fails
    console.warn('Reducto API error. Returning mock filled data.');
    return {
      filled_data: mapProjectDataToFormFields(projectData),
      download_url: null,
      form_id: 'mock-' + Date.now(),
      mock: true,
    };
  }
};

/**
 * Map project data to form fields intelligently
 * @param {Object} projectData - Project information
 * @returns {Object} Field mappings
 */
function mapProjectDataToFormFields(projectData) {
  const {
    name,
    project_type,
    scope,
    location = {},
    technical_specs = {},
  } = projectData;

  // Common field mappings
  return {
    // Project information
    project_name: name,
    project_type: project_type,
    scope: scope,

    // Location fields
    address: location.address,
    city: location.city,
    county: location.county,
    state: location.state,
    zip: location.zip,

    // Technical specs
    ...technical_specs,
  };
}
