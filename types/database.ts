// Database types for Basecamp clone

export interface Organization {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
  clerk_organization_id: string;
  created_by?: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  organization_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  is_archived: boolean;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  joined_at: string;
}

export interface TodoList {
  id: string;
  name: string;
  project_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  position: number;
}

export interface Todo {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  todo_list_id: string;
  assigned_to?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  due_date?: string;
  position: number;
}

export interface Message {
  id: string;
  content: string;
  project_id: string;
  user_id: string;
  thread_id?: string;
  parent_message_id?: string;
  created_at: string;
  updated_at: string;
  is_edited: boolean;
}

export interface File {
  id: string;
  name: string;
  url: string;
  size?: number;
  mime_type?: string;
  project_id: string;
  message_id?: string;
  todo_id?: string;
  uploaded_by: string;
  created_at: string;
  storage_path: string;
}

// Join types for easier frontend usage
export interface ProjectWithMembers extends Project {
  members: (ProjectMember & { user?: any })[];
  todo_lists?: TodoList[];
  message_count?: number;
}

export interface TodoListWithTodos extends TodoList {
  todos: Todo[];
}

export interface MessageWithUser extends Message {
  user?: any;
  replies?: MessageWithUser[];
  files?: File[];
}

export interface TodoWithAssignee extends Todo {
  assignee?: any;
  creator?: any;
}

// Database row types
export type DatabaseRow<T> = T & {
  [key: string]: any;
};

// Table names
export const TABLES = {
  ORGANIZATIONS: 'organizations',
  ORGANIZATION_MEMBERS: 'organization_members',
  PROJECTS: 'projects',
  PROJECT_MEMBERS: 'project_members',
  TODO_LISTS: 'todo_lists',
  TODOS: 'todos',
  MESSAGES: 'messages',
  FILES: 'files',
} as const;