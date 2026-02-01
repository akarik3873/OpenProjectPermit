-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table (extends Supabase Auth)
CREATE TABLE public.users (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS on users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Create policy for users to read their own data
CREATE POLICY "Users can read own data" ON public.users
  FOR SELECT USING (auth.uid() = id);

-- Create policy for users to update their own data
CREATE POLICY "Users can update own data" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Create user_context table
CREATE TABLE public.user_context (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  frequent_locations JSONB DEFAULT '[]'::jsonb,
  frequent_project_types JSONB DEFAULT '[]'::jsonb,
  default_specs JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(user_id)
);

-- Enable RLS on user_context
ALTER TABLE public.user_context ENABLE ROW LEVEL SECURITY;

-- Create policies for user_context
CREATE POLICY "Users can read own context" ON public.user_context
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own context" ON public.user_context
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own context" ON public.user_context
  FOR UPDATE USING (auth.uid() = user_id);

-- Create projects table
CREATE TABLE public.projects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  project_type TEXT NOT NULL,
  scope TEXT,
  location JSONB DEFAULT '{}'::jsonb,
  technical_specs JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'identifying_permits', 'active', 'completed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS on projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Create policies for projects
CREATE POLICY "Users can read own projects" ON public.projects
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own projects" ON public.projects
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own projects" ON public.projects
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own projects" ON public.projects
  FOR DELETE USING (auth.uid() = user_id);

-- Create permits table
CREATE TABLE public.permits (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  permit_name TEXT NOT NULL,
  permit_type TEXT,
  jurisdiction TEXT,
  description TEXT,
  requirements JSONB DEFAULT '[]'::jsonb,
  form_url TEXT,
  status TEXT DEFAULT 'identified' CHECK (status IN ('identified', 'form_found', 'filled', 'submitted', 'approved', 'rejected')),
  identified_by_gpt_at TIMESTAMP WITH TIME ZONE,
  form_found_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable RLS on permits
ALTER TABLE public.permits ENABLE ROW LEVEL SECURITY;

-- Create policies for permits (through project ownership)
CREATE POLICY "Users can read permits of own projects" ON public.permits
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = permits.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert permits to own projects" ON public.permits
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = permits.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update permits of own projects" ON public.permits
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = permits.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete permits of own projects" ON public.permits
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.projects
      WHERE projects.id = permits.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Create form_data table
CREATE TABLE public.form_data (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  permit_id UUID REFERENCES public.permits(id) ON DELETE CASCADE NOT NULL,
  filled_data JSONB DEFAULT '{}'::jsonb,
  manual_edits JSONB DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMP WITH TIME ZONE,
  submission_confirmation TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(permit_id)
);

-- Enable RLS on form_data
ALTER TABLE public.form_data ENABLE ROW LEVEL SECURITY;

-- Create policies for form_data (through permit/project ownership)
CREATE POLICY "Users can read form data of own projects" ON public.form_data
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.permits
      JOIN public.projects ON projects.id = permits.project_id
      WHERE permits.id = form_data.permit_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert form data to own projects" ON public.form_data
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.permits
      JOIN public.projects ON projects.id = permits.project_id
      WHERE permits.id = form_data.permit_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update form data of own projects" ON public.form_data
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.permits
      JOIN public.projects ON projects.id = permits.project_id
      WHERE permits.id = form_data.permit_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete form data of own projects" ON public.form_data
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.permits
      JOIN public.projects ON projects.id = permits.project_id
      WHERE permits.id = form_data.permit_id
      AND projects.user_id = auth.uid()
    )
  );

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Add triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_context_updated_at BEFORE UPDATE ON public.user_context
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_permits_updated_at BEFORE UPDATE ON public.permits
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_form_data_updated_at BEFORE UPDATE ON public.form_data
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');

  INSERT INTO public.user_context (user_id)
  VALUES (NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create indexes for better performance
CREATE INDEX idx_projects_user_id ON public.projects(user_id);
CREATE INDEX idx_permits_project_id ON public.permits(project_id);
CREATE INDEX idx_permits_status ON public.permits(status);
CREATE INDEX idx_form_data_permit_id ON public.form_data(permit_id);
CREATE INDEX idx_user_context_user_id ON public.user_context(user_id);
