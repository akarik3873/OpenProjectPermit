# Civil Engineering Permit Application

An AI-powered web application that automates the process of identifying, finding, and filling out civil engineering permits using GPT, Firecrawl, and Reducto APIs.

## Features

- **Intelligent Permit Identification**: Uses GPT-4 to analyze project details and identify all required permits
- **Automated Form Discovery**: Leverages Firecrawl to locate official permit forms from jurisdiction websites
- **AI-Powered Form Filling**: Automatically fills out permit forms using Reducto based on project information
- **Project Management**: Dashboard to manage multiple civil engineering projects
- **User Authentication**: Secure authentication via Supabase
- **Context Saving**: Remembers frequently used locations and project types for faster data entry

## Tech Stack

### Frontend
- React 18 with Vite
- React Router for navigation
- Supabase client for authentication
- Modern CSS with responsive design

### Backend
- Node.js with Express
- Supabase for database and authentication
- OpenAI GPT-4 API
- Firecrawl API
- Reducto API

## Prerequisites

Before you begin, ensure you have:

- Node.js 18+ and npm installed
- A Supabase account ([sign up here](https://supabase.com))
- OpenAI API key ([get one here](https://platform.openai.com))
- Firecrawl API key ([sign up here](https://firecrawl.dev))
- Reducto API key ([sign up here](https://reducto.ai))

## Project Setup

### 1. Clone the Repository

```bash
cd /path/to/your/projects
cd OpenProject
```

### 2. Install Dependencies

```bash
# Install root dependencies (concurrently for running both servers)
npm install

# Install client and server dependencies
npm run install:all
```

### 3. Set Up Supabase

1. Create a new project in [Supabase Dashboard](https://app.supabase.com)
2. Go to **Project Settings** → **API** and copy:
   - Project URL
   - `anon` public key
   - `service_role` secret key (keep this secure!)

3. Run the database migration:
   - Go to **SQL Editor** in Supabase Dashboard
   - Copy the contents of `supabase/migrations/001_initial_schema.sql`
   - Paste and run the SQL migration

### 4. Configure Environment Variables

#### Server Environment (.env)

Create `/server/.env`:

```bash
cd server
cp .env.example .env
```

Edit `server/.env` with your credentials:

```env
PORT=3000
NODE_ENV=development

# Supabase
SUPABASE_URL=your_supabase_url_here
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_KEY=your_supabase_service_role_key_here

# OpenAI
OPENAI_API_KEY=your_openai_api_key_here

# Firecrawl
FIRECRAWL_API_KEY=your_firecrawl_api_key_here

# Reducto
REDUCTO_API_KEY=your_reducto_api_key_here
```

#### Client Environment (.env)

Create `/client/.env`:

```bash
cd ../client
cp .env.example .env
```

Edit `client/.env`:

```env
VITE_SUPABASE_URL=your_supabase_url_here
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
VITE_API_BASE_URL=http://localhost:3000
```

## Running the Application

### Development Mode

From the project root, run both client and server concurrently:

```bash
npm run dev
```

This will start:
- Frontend: http://localhost:5173
- Backend: http://localhost:3000

### Running Individually

**Start the backend only:**
```bash
npm run server
```

**Start the frontend only:**
```bash
npm run client
```

## Usage Guide

### 1. Create an Account

1. Navigate to http://localhost:5173
2. Click "Sign up" and create an account
3. Log in with your credentials

### 2. Create a New Project

1. Click "New Project" from the dashboard
2. Fill in project details:
   - Project name
   - Project type (residential, commercial, infrastructure, etc.)
   - Scope of work
   - Location (city, county, state)
   - Technical specifications (optional)
3. Click "Create Project"

### 3. Run the AI Pipeline

1. Open your project from the dashboard
2. Click "Run Pipeline" to execute the sequential AI workflow:
   - **Step 1**: GPT identifies required permits based on project details
   - **Step 2**: Firecrawl searches for official permit forms
   - **Step 3**: Reducto automatically fills out the forms

### 4. Review Permits

- View all identified permits with their details
- See permit status (identified → form found → filled)
- Access form URLs to download or submit permits

## Project Structure

```
OpenProject/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── contexts/       # React contexts (Auth)
│   │   ├── pages/          # Page components
│   │   ├── apiClient.js    # API communication
│   │   ├── supabaseClient.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── server/                 # Express backend
│   ├── routes/             # API endpoints
│   ├── services/           # External API integrations
│   ├── middleware/         # Auth middleware
│   ├── config/             # Configuration files
│   ├── index.js
│   └── package.json
│
├── supabase/
│   └── migrations/         # Database schema
│
├── CLAUDE.md              # Detailed project documentation
└── README.md              # This file
```

## API Endpoints

### Projects
- `GET /api/projects` - Get all user projects
- `POST /api/projects` - Create a new project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update a project
- `DELETE /api/projects/:id` - Delete a project

### Permits
- `GET /api/permits/:projectId` - Get all permits for a project
- `POST /api/permits/identify` - Identify permits using GPT
- `POST /api/permits/find-forms` - Find forms using Firecrawl
- `POST /api/permits/fill-forms` - Fill forms using Reducto

### Pipeline
- `POST /api/pipeline/run` - Run full pipeline (identify → find → fill)
- `GET /api/pipeline/status/:projectId` - Get pipeline status

### User Context
- `GET /api/user/context` - Get saved user context
- `PUT /api/user/context` - Update user context

## Troubleshooting

### Backend won't start

- Check that all environment variables are set correctly in `server/.env`
- Ensure Supabase URL and keys are valid
- Verify that port 3000 is not already in use

### Frontend won't connect to backend

- Ensure the backend is running on port 3000
- Check that `VITE_API_BASE_URL` in `client/.env` is set to `http://localhost:3000`
- Look for CORS errors in the browser console

### Database errors

- Make sure you've run the SQL migration in Supabase
- Verify that Row Level Security (RLS) policies are enabled
- Check that the `handle_new_user()` trigger is created

### API Integration Issues

**GPT API:**
- Verify your OpenAI API key is valid
- Check that you have credits/billing set up
- Ensure you have access to GPT-4

**Firecrawl:**
- Confirm your Firecrawl API key is active
- Check Firecrawl service status

**Reducto:**
- Validate your Reducto API key
- Note: The app includes mock responses if Reducto is unavailable

## Future Enhancements

- Document upload and analysis
- Direct permit submission to jurisdictions
- Real-time permit status tracking
- Email/SMS notifications
- Project templates
- Multi-user collaboration
- Mobile application

## Development Notes

- The frontend uses Vite for fast development and Hot Module Replacement (HMR)
- Backend uses ES modules (type: "module" in package.json)
- All API calls require authentication via Supabase JWT
- Database access is secured with Row Level Security policies

## License

[To be determined]

## Support

For issues and questions, refer to the detailed documentation in `CLAUDE.md`
