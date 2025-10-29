import { auth } from '@clerk/nextjs/server';
import { createSupabaseServerClient } from './supabase';

// Get current user and organization from Clerk
export async function getCurrentUser() {
  const { userId, orgId, redirectToSignIn } = await auth();

  if (!userId) {
    return { user: null, organizationId: null, redirectToSignIn };
  }

  return {
    user: { id: userId },
    organizationId: orgId || null,
    redirectToSignIn: null
  };
}

// Get user with organization data from database
export async function getCurrentUserWithOrganization() {
  const { user, organizationId } = await getCurrentUser();

  if (!user || !organizationId) {
    return { user: null, organization: null };
  }

  const supabase = createSupabaseServerClient();

  // Get organization from database
  const { data: organization, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('clerk_organization_id', organizationId)
    .single();

  if (error) {
    console.error('Error fetching organization:', error);
    return { user, organization: null };
  }

  return { user, organization };
}

// Check if user is member of a project
export async function isProjectMember(projectId: string, userId?: string) {
  const { user } = await getCurrentUser();
  const currentUserId = userId || user?.id;

  if (!currentUserId) {
    return false;
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', currentUserId)
    .single();

  return !!member;
}

// Check if user is admin of a project
export async function isProjectAdmin(projectId: string, userId?: string) {
  const { user } = await getCurrentUser();
  const currentUserId = userId || user?.id;

  if (!currentUserId) {
    return false;
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', currentUserId)
    .in('role', ['owner', 'admin'])
    .single();

  return !!member;
}

// Check if user is owner of an organization
export async function isOrganizationOwner(organizationId: string, userId?: string) {
  const { user } = await getCurrentUser();
  const currentUserId = userId || user?.id;

  if (!currentUserId) {
    return false;
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', currentUserId)
    .eq('role', 'owner')
    .single();

  return !!member;
}

// Get user's role in a project
export async function getProjectRole(projectId: string, userId?: string) {
  const { user } = await getCurrentUser();
  const currentUserId = userId || user?.id;

  if (!currentUserId) {
    return null;
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', currentUserId)
    .single();

  return member?.role || null;
}

// Get user's role in an organization
export async function getOrganizationRole(organizationId: string, userId?: string) {
  const { user } = await getCurrentUser();
  const currentUserId = userId || user?.id;

  if (!currentUserId) {
    return null;
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', currentUserId)
    .single();

  return member?.role || null;
}

// Server-side auth check for API routes
export async function requireAuth() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error('Authentication required');
  }

  return userId;
}

// Server-side auth and organization check for API routes
export async function requireAuthWithOrg() {
  const { userId, orgId } = await auth();

  if (!userId) {
    throw new Error('Authentication required');
  }

  if (!orgId) {
    throw new Error('Organization selection required');
  }

  return { userId, organizationId: orgId };
}