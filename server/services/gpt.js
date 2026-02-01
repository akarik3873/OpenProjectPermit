import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Identify required permits for a civil engineering project using GPT
 * @param {Object} projectData - Project details including type, scope, location, technical specs
 * @returns {Array} Array of identified permits with details
 */
export const identifyPermits = async (projectData) => {
  try {
    const { project_type, scope, location, technical_specs } = projectData;

    const prompt = `You are an expert in civil engineering permitting requirements across the United States.

Based on the following project details, identify ALL required permits, approvals, and clearances needed:

Project Type: ${project_type}
Scope: ${scope}
Location: ${JSON.stringify(location)}
Technical Specifications: ${JSON.stringify(technical_specs)}

For each permit, provide:
1. Permit name
2. Permit type (building, environmental, zoning, etc.)
3. Issuing jurisdiction (city, county, state, federal)
4. Brief description of what it covers
5. Key requirements

Return your response as a JSON object with a "permits" array:
{
  "permits": [
    {
      "permit_name": "string",
      "permit_type": "string",
      "jurisdiction": "string",
      "description": "string",
      "requirements": ["requirement1", "requirement2"]
    }
  ]
}

Only return valid JSON, no additional text.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are an expert civil engineering permit consultant. Always respond with valid JSON only.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0].message.content;
    console.log('GPT Response:', content); // Debug log
    const parsedResponse = JSON.parse(content);

    // Extract permits array from response
    const permits = parsedResponse.permits || parsedResponse.data || [];

    return permits;
  } catch (error) {
    console.error('GPT API Error:', error);
    throw new Error(`Failed to identify permits: ${error.message}`);
  }
};

/**
 * Analyze uploaded project documents to extract permit-relevant information
 * @param {string} documentText - Text extracted from project documents
 * @returns {Object} Extracted project information
 */
export const analyzeProjectDocuments = async (documentText) => {
  try {
    const prompt = `Analyze the following civil engineering project document and extract key information:

${documentText}

Extract and return:
1. Project type
2. Project scope/description
3. Location details
4. Technical specifications
5. Environmental considerations

Return as JSON with this structure:
{
  "project_type": "string",
  "scope": "string",
  "location": { "address": "string", "city": "string", "county": "string", "state": "string" },
  "technical_specs": {},
  "environmental_notes": "string"
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are an expert at analyzing civil engineering documents. Always respond with valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.2,
      response_format: { type: 'json_object' },
    });

    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error('GPT Document Analysis Error:', error);
    throw new Error(`Failed to analyze documents: ${error.message}`);
  }
};
