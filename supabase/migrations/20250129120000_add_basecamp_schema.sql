-- Basecamp Clone Schema Migration
-- Adds organizations, projects, project members, todo lists, todos, messages, and files tables

-- Organizations table for multi-tenancy
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    clerk_organization_id TEXT UNIQUE NOT NULL
);

-- Projects table
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    is_archived BOOLEAN DEFAULT FALSE
);

-- Project members table
CREATE TABLE IF NOT EXISTS project_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(project_id, user_id)
);

-- Todo lists table
CREATE TABLE IF NOT EXISTS todo_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    position INTEGER DEFAULT 0
);

-- Todos table
CREATE TABLE IF NOT EXISTS todos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    completed BOOLEAN DEFAULT FALSE,
    todo_list_id UUID NOT NULL REFERENCES todo_lists(id) ON DELETE CASCADE,
    assigned_to TEXT,
    created_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMP WITH TIME ZONE,
    due_date TIMESTAMP WITH TIME ZONE,
    position INTEGER DEFAULT 0
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content TEXT NOT NULL,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    thread_id UUID,
    parent_message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    is_edited BOOLEAN DEFAULT FALSE
);

-- Files table
CREATE TABLE IF NOT EXISTS files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    size BIGINT,
    mime_type TEXT,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    todo_id UUID REFERENCES todos(id) ON DELETE SET NULL,
    uploaded_by TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    storage_path TEXT NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_projects_organization_id ON projects(organization_id);
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_todo_lists_project_id ON todo_lists(project_id);
CREATE INDEX IF NOT EXISTS idx_todos_todo_list_id ON todos(todo_list_id);
CREATE INDEX IF NOT EXISTS idx_todos_assigned_to ON todos(assigned_to);
CREATE INDEX IF NOT EXISTS idx_messages_project_id ON messages(project_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_thread_id ON messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);
CREATE INDEX IF NOT EXISTS idx_files_message_id ON files(message_id);
CREATE INDEX IF NOT EXISTS idx_files_todo_id ON files(todo_id);

-- RLS Policies
-- Organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view organizations they belong to" ON organizations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM organization_members
            WHERE organization_id = organizations.id
            AND user_id = requesting_user_id()
        )
    );

-- Projects
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view projects in their organizations" ON projects
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = projects.id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project members can insert projects" ON projects
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM organizations
            WHERE organizations.id = projects.organization_id
            AND EXISTS (
                SELECT 1 FROM organization_members
                WHERE organization_id = organizations.id
                AND user_id = requesting_user_id()
                AND role IN ('owner', 'admin')
            )
        )
    );

-- Project members
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view project members for projects they belong to" ON project_members
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = project_members.project_id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project admins can manage project members" ON project_members
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = project_members.project_id
            AND user_id = requesting_user_id()
            AND role IN ('owner', 'admin')
        )
    );

-- Todo lists
ALTER TABLE todo_lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view todo lists for projects they belong to" ON todo_lists
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = todo_lists.project_id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project members can insert todo lists" ON todo_lists
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = todo_lists.project_id
            AND user_id = requesting_user_id()
        )
    );

-- Todos
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view todos for projects they belong to" ON todos
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = (
                SELECT project_id FROM todo_lists
                WHERE todo_lists.id = todos.todo_list_id
            )
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project members can manage todos" ON todos
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = (
                SELECT project_id FROM todo_lists
                WHERE todo_lists.id = todos.todo_list_id
            )
            AND user_id = requesting_user_id()
        )
    );

-- Messages
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view messages for projects they belong to" ON messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = messages.project_id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project members can insert messages" ON messages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = messages.project_id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Users can update their own messages" ON messages
    FOR UPDATE USING (user_id = requesting_user_id());

-- Files
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view files for projects they belong to" ON files
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = files.project_id
            AND user_id = requesting_user_id()
        )
    );

CREATE POLICY "Project members can upload files" ON files
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM project_members
            WHERE project_id = files.project_id
            AND user_id = requesting_user_id()
        )
    );

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_todo_lists_updated_at BEFORE UPDATE ON todo_lists
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_todos_updated_at BEFORE UPDATE ON todos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to handle todo completion
CREATE OR REPLACE FUNCTION handle_todo_completion()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.completed = true AND OLD.completed = false THEN
        NEW.completed_at = timezone('utc'::text, now());
    ELSIF NEW.completed = false THEN
        NEW.completed_at = NULL;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER handle_todo_completion_trigger BEFORE UPDATE ON todos
    FOR EACH ROW EXECUTE FUNCTION handle_todo_completion();