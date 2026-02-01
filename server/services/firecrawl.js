import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const FIRECRAWL_API_KEY = process.env.FIRECRAWL_API_KEY;
const FIRECRAWL_API_URL = 'https://api.firecrawl.dev/v1';

/**
 * Search for permit forms using Firecrawl
 * @param {Object} permitInfo - Permit details including name, type, and jurisdiction
 * @returns {Object} Search results with form URLs
 */
export const findPermitForm = async (permitInfo) => {
  try {
    const { permit_name, permit_type, jurisdiction } = permitInfo;

    // Construct search query
    const searchQuery = `${jurisdiction} ${permit_name} ${permit_type} permit form application`;

    // Use Firecrawl's search endpoint
    const response = await axios.post(
      `${FIRECRAWL_API_URL}/search`,
      {
        query: searchQuery,
        limit: 5,
      },
      {
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const results = response.data.data || [];

    // Filter for official government domains
    const govResults = results.filter((result) => {
      const url = result.url || '';
      return (
        url.includes('.gov') ||
        url.includes('.us') ||
        url.includes('permit') ||
        url.includes('application')
      );
    });

    if (govResults.length === 0) {
      return {
        found: false,
        message: 'No official permit forms found',
        results: results.slice(0, 3),
      };
    }

    return {
      found: true,
      form_url: govResults[0].url,
      title: govResults[0].title,
      description: govResults[0].description,
      alternativeResults: govResults.slice(1, 3),
    };
  } catch (error) {
    console.error('Firecrawl API Error:', error.response?.data || error.message);
    throw new Error(`Failed to find permit form: ${error.message}`);
  }
};

/**
 * Crawl a permit form page to extract form fields
 * @param {string} formUrl - URL of the permit form
 * @returns {Object} Extracted form structure and fields
 */
export const crawlPermitForm = async (formUrl) => {
  try {
    const response = await axios.post(
      `${FIRECRAWL_API_URL}/scrape`,
      {
        url: formUrl,
        formats: ['markdown', 'html'],
      },
      {
        headers: {
          'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const data = response.data.data || {};

    return {
      url: formUrl,
      markdown: data.markdown,
      html: data.html,
      metadata: data.metadata,
    };
  } catch (error) {
    console.error('Firecrawl Crawl Error:', error.response?.data || error.message);
    throw new Error(`Failed to crawl permit form: ${error.message}`);
  }
};
