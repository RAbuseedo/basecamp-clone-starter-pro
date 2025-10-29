-- Add organization members table for proper multi-tenancy

-- Organization members table
CREATE TABLE IF NOT EXISTS organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    UNIQUE(organization_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_organization_members_organization_id ON organization_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_user_id ON organization_members(user_id);

-- RLS Policies
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their organization memberships" ON organization_members
    FOR SELECT USING (user_id = requesting_user_id());

CREATE POLICY "Users can view organization members for organizations they belong to" ON organization_members
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM organization_members om
            WHERE om.organization_id = organization_members.organization_id
            AND om.user_id = requesting_user_id()
        )
    );

CREATE POLICY "Organization owners can manage organization members" ON organization_members
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM organization_members om
            WHERE om.organization_id = organization_members.organization_id
            AND om.user_id = requesting_user_id()
            AND om.role = 'owner'
        )
    );

-- Function to auto-create organization member when user creates organization
CREATE OR REPLACE FUNCTION auto_create_organization_member()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO organization_members (organization_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner')
    ON CONFLICT (organization_id, user_id) DO NOTHING;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- We need to add created_by to organizations table first
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS created_by TEXT;

CREATE TRIGGER auto_create_organization_member_trigger AFTER INSERT ON organizations
    FOR EACH ROW EXECUTE FUNCTION auto_create_organization_member();