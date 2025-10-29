'use server';

import { createSupabaseServerClient } from '@/lib/supabase';
import { requireAuthWithOrg } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// Zod schemas for validation
const CreateProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100),
  description: z.string().optional(),
});

const UpdateProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required').max(100).optional(),
  description: z.string().optional(),
  is_archived: z.boolean().optional(),
});

const AddProjectMemberSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  role: z.enum(['owner', 'admin', 'member', 'viewer']),
});

// Get all projects for the current organization
export async function getProjects() {
  try {
    const { userId, organizationId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // First get the organization from clerk_organization_id
    const { data: organization, error: orgError } = await supabase
      .from('organizations')
      .select('id')
      .eq('clerk_organization_id', organizationId)
      .single();

    if (orgError || !organization) {
      throw new Error('Organization not found');
    }

    // Get projects where user is a member
    const { data: projects, error } = await supabase
      .from('projects')
      .select(`
        *,
        project_members!inner(
          user_id,
          role
        )
      `)
      .eq('organization_id', organization.id)
      .eq('project_members.user_id', userId)
      .eq('is_archived', false)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching projects:', error);
      throw new Error('Failed to fetch projects');
    }

    return projects;
  } catch (error) {
    console.error('Error in getProjects:', error);
    throw error;
  }
}

// Get a single project by ID
export async function getProject(projectId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get project details
    const { data: project, error } = await supabase
      .from('projects')
      .select(`
        *,
        project_members(
          id,
          user_id,
          role,
          joined_at
        )
      `)
      .eq('id', projectId)
      .single();

    if (error) {
      console.error('Error fetching project:', error);
      throw new Error('Failed to fetch project');
    }

    return project;
  } catch (error) {
    console.error('Error in getProject:', error);
    throw error;
  }
}

// Create a new project
export async function createProject(data: z.infer<typeof CreateProjectSchema>) {
  try {
    const { userId, organizationId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = CreateProjectSchema.parse(data);

    // Get organization ID from clerk_organization_id
    const { data: organization, error: orgError } = await supabase
      .from('organizations')
      .select('id')
      .eq('clerk_organization_id', organizationId)
      .single();

    if (orgError || !organization) {
      throw new Error('Organization not found');
    }

    // Create project
    const { data: project, error } = await supabase
      .from('projects')
      .insert({
        name: validatedData.name,
        description: validatedData.description,
        organization_id: organization.id,
        created_by: userId,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating project:', error);
      throw new Error('Failed to create project');
    }

    // Add creator as project owner
    const { error: memberError } = await supabase
      .from('project_members')
      .insert({
        project_id: project.id,
        user_id: userId,
        role: 'owner',
      });

    if (memberError) {
      console.error('Error adding project member:', memberError);
      throw new Error('Failed to add project member');
    }

    revalidatePath('/app/projects');
    return project;
  } catch (error) {
    console.error('Error in createProject:', error);
    throw error;
  }
}

// Update a project
export async function updateProject(projectId: string, data: z.infer<typeof UpdateProjectSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UpdateProjectSchema.parse(data);

    // Check if user is admin or owner of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    if (memberError || !member) {
      throw new Error('Access denied. Only project owners and admins can update projects.');
    }

    // Update project
    const { data: project, error } = await supabase
      .from('projects')
      .update({
        ...validatedData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId)
      .select()
      .single();

    if (error) {
      console.error('Error updating project:', error);
      throw new Error('Failed to update project');
    }

    revalidatePath(`/app/projects/${projectId}`);
    return project;
  } catch (error) {
    console.error('Error in updateProject:', error);
    throw error;
  }
}

// Delete a project
export async function deleteProject(projectId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is owner of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('role', 'owner')
      .single();

    if (memberError || !member) {
      throw new Error('Access denied. Only project owners can delete projects.');
    }

    // Delete project (this will cascade delete related data)
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId);

    if (error) {
      console.error('Error deleting project:', error);
      throw new Error('Failed to delete project');
    }

    revalidatePath('/app/projects');
    return { success: true };
  } catch (error) {
    console.error('Error in deleteProject:', error);
    throw error;
  }
}

// Add a member to a project
export async function addProjectMember(projectId: string, data: z.infer<typeof AddProjectMemberSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = AddProjectMemberSchema.parse(data);

    // Check if user is admin or owner of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    if (memberError || !member) {
      throw new Error('Access denied. Only project owners and admins can add members.');
    }

    // Add member
    const { data: newMember, error } = await supabase
      .from('project_members')
      .insert({
        project_id: projectId,
        user_id: validatedData.userId,
        role: validatedData.role,
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding project member:', error);
      throw new Error('Failed to add project member');
    }

    revalidatePath(`/app/projects/${projectId}`);
    return newMember;
  } catch (error) {
    console.error('Error in addProjectMember:', error);
    throw error;
  }
}

// Remove a member from a project
export async function removeProjectMember(projectId: string, memberUserId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is admin or owner of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    if (memberError || !member) {
      throw new Error('Access denied. Only project owners and admins can remove members.');
    }

    // Don't allow removing the last owner
    const { data: owners, error: ownersError } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('role', 'owner');

    if (ownersError) {
      throw new Error('Failed to check project owners');
    }

    if (owners.length <= 1 && owners[0]?.user_id === memberUserId) {
      throw new Error('Cannot remove the last owner of the project');
    }

    // Remove member
    const { error } = await supabase
      .from('project_members')
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', memberUserId);

    if (error) {
      console.error('Error removing project member:', error);
      throw new Error('Failed to remove project member');
    }

    revalidatePath(`/app/projects/${projectId}`);
    return { success: true };
  } catch (error) {
    console.error('Error in removeProjectMember:', error);
    throw error;
  }
}

// Update a member's role
export async function updateProjectMemberRole(
  projectId: string,
  memberUserId: string,
  role: 'owner' | 'admin' | 'member' | 'viewer'
) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Check if user is owner of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('role', 'owner')
      .single();

    if (memberError || !member) {
      throw new Error('Access denied. Only project owners can update member roles.');
    }

    // Don't allow removing the last owner
    if (role !== 'owner') {
      const { data: owners, error: ownersError } = await supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', projectId)
        .eq('role', 'owner');

      if (ownersError) {
        throw new Error('Failed to check project owners');
      }

      if (owners.length <= 1 && owners[0]?.user_id === memberUserId) {
        throw new Error('Cannot remove the last owner of the project');
      }
    }

    // Update member role
    const { data: updatedMember, error } = await supabase
      .from('project_members')
      .update({ role })
      .eq('project_id', projectId)
      .eq('user_id', memberUserId)
      .select()
      .single();

    if (error) {
      console.error('Error updating project member role:', error);
      throw new Error('Failed to update project member role');
    }

    revalidatePath(`/app/projects/${projectId}`);
    return updatedMember;
  } catch (error) {
    console.error('Error in updateProjectMemberRole:', error);
    throw error;
  }
}