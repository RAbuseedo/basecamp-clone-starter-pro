'use server';

import { createSupabaseServerClient } from '@/lib/supabase';
import { requireAuthWithOrg } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

// Zod schemas for validation
const CreateTodoListSchema = z.object({
  name: z.string().min(1, 'List name is required').max(100),
  projectId: z.string().uuid('Invalid project ID'),
});

const CreateTodoSchema = z.object({
  title: z.string().min(1, 'Todo title is required').max(200),
  description: z.string().optional(),
  todoListId: z.string().uuid('Invalid todo list ID'),
  assignedTo: z.string().optional(),
  dueDate: z.string().datetime().optional(),
});

const UpdateTodoSchema = z.object({
  title: z.string().min(1, 'Todo title is required').max(200).optional(),
  description: z.string().optional(),
  completed: z.boolean().optional(),
  assignedTo: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  position: z.number().int().min(0).optional(),
});

const UpdateTodoListSchema = z.object({
  name: z.string().min(1, 'List name is required').max(100).optional(),
  position: z.number().int().min(0).optional(),
});

// Get all todo lists for a project
export async function getTodoLists(projectId: string) {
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

    // Get todo lists with todos
    const { data: todoLists, error } = await supabase
      .from('todo_lists')
      .select(`
        *,
        todos(
          id,
          title,
          description,
          completed,
          assigned_to,
          created_by,
          created_at,
          completed_at,
          due_date,
          position
        )
      `)
      .eq('project_id', projectId)
      .order('position', { ascending: true });

    if (error) {
      console.error('Error fetching todo lists:', error);
      throw new Error('Failed to fetch todo lists');
    }

    return todoLists;
  } catch (error) {
    console.error('Error in getTodoLists:', error);
    throw error;
  }
}

// Create a new todo list
export async function createTodoList(data: z.infer<typeof CreateTodoListSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = CreateTodoListSchema.parse(data);

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', validatedData.projectId)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get the highest position for this project
    const { data: maxPosition } = await supabase
      .from('todo_lists')
      .select('position')
      .eq('project_id', validatedData.projectId)
      .order('position', { ascending: false })
      .limit(1)
      .single();

    const newPosition = maxPosition?.position ? maxPosition.position + 1 : 0;

    // Create todo list
    const { data: todoList, error } = await supabase
      .from('todo_lists')
      .insert({
        name: validatedData.name,
        project_id: validatedData.projectId,
        created_by: userId,
        position: newPosition,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating todo list:', error);
      throw new Error('Failed to create todo list');
    }

    revalidatePath(`/app/projects/${validatedData.projectId}/todos`);
    return todoList;
  } catch (error) {
    console.error('Error in createTodoList:', error);
    throw error;
  }
}

// Update a todo list
export async function updateTodoList(todoListId: string, data: z.infer<typeof UpdateTodoListSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UpdateTodoListSchema.parse(data);

    // Get the todo list to check project access
    const { data: todoList, error: listError } = await supabase
      .from('todo_lists')
      .select('project_id')
      .eq('id', todoListId)
      .single();

    if (listError || !todoList) {
      throw new Error('Todo list not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todoList.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Update todo list
    const { data: updatedList, error } = await supabase
      .from('todo_lists')
      .update({
        ...validatedData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', todoListId)
      .select()
      .single();

    if (error) {
      console.error('Error updating todo list:', error);
      throw new Error('Failed to update todo list');
    }

    revalidatePath(`/app/projects/${todoList.project_id}/todos`);
    return updatedList;
  } catch (error) {
    console.error('Error in updateTodoList:', error);
    throw error;
  }
}

// Delete a todo list
export async function deleteTodoList(todoListId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the todo list to check project access
    const { data: todoList, error: listError } = await supabase
      .from('todo_lists')
      .select('project_id, created_by')
      .eq('id', todoListId)
      .single();

    if (listError || !todoList) {
      throw new Error('Todo list not found');
    }

    // Check if user is admin/owner of the project or creator of the list
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todoList.project_id)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    const isCreator = todoList.created_by === userId;

    if (memberError || (!member && !isCreator)) {
      throw new Error('Access denied. Only project admins and list creators can delete lists.');
    }

    // Delete todo list (this will cascade delete todos)
    const { error } = await supabase
      .from('todo_lists')
      .delete()
      .eq('id', todoListId);

    if (error) {
      console.error('Error deleting todo list:', error);
      throw new Error('Failed to delete todo list');
    }

    revalidatePath(`/app/projects/${todoList.project_id}/todos`);
    return { success: true };
  } catch (error) {
    console.error('Error in deleteTodoList:', error);
    throw error;
  }
}

// Create a new todo
export async function createTodo(data: z.infer<typeof CreateTodoSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = CreateTodoSchema.parse(data);

    // Get the todo list to check project access
    const { data: todoList, error: listError } = await supabase
      .from('todo_lists')
      .select('project_id')
      .eq('id', validatedData.todoListId)
      .single();

    if (listError || !todoList) {
      throw new Error('Todo list not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todoList.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Get the highest position for this todo list
    const { data: maxPosition } = await supabase
      .from('todos')
      .select('position')
      .eq('todo_list_id', validatedData.todoListId)
      .order('position', { ascending: false })
      .limit(1)
      .single();

    const newPosition = maxPosition?.position ? maxPosition.position + 1 : 0;

    // Create todo
    const { data: todo, error } = await supabase
      .from('todos')
      .insert({
        title: validatedData.title,
        description: validatedData.description,
        todo_list_id: validatedData.todoListId,
        assigned_to: validatedData.assignedTo,
        due_date: validatedData.dueDate,
        created_by: userId,
        position: newPosition,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating todo:', error);
      throw new Error('Failed to create todo');
    }

    revalidatePath(`/app/projects/${todoList.project_id}/todos`);
    return todo;
  } catch (error) {
    console.error('Error in createTodo:', error);
    throw error;
  }
}

// Update a todo
export async function updateTodo(todoId: string, data: z.infer<typeof UpdateTodoSchema>) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Validate input
    const validatedData = UpdateTodoSchema.parse(data);

    // Get the todo to check project access
    const { data: todo, error: todoError } = await supabase
      .from('todos')
      .select(`
        todo_list_id!inner(
          project_id
        ),
        created_by
      `)
      .eq('id', todoId)
      .single();

    if (todoError || !todo) {
      throw new Error('Todo not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todo.todo_list_id.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Update todo
    const { data: updatedTodo, error } = await supabase
      .from('todos')
      .update({
        ...validatedData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', todoId)
      .select()
      .single();

    if (error) {
      console.error('Error updating todo:', error);
      throw new Error('Failed to update todo');
    }

    revalidatePath(`/app/projects/${todo.todo_list_id.project_id}/todos`);
    return updatedTodo;
  } catch (error) {
    console.error('Error in updateTodo:', error);
    throw error;
  }
}

// Delete a todo
export async function deleteTodo(todoId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the todo to check project access
    const { data: todo, error: todoError } = await supabase
      .from('todos')
      .select(`
        todo_list_id!inner(
          project_id
        ),
        created_by
      `)
      .eq('id', todoId)
      .single();

    if (todoError || !todo) {
      throw new Error('Todo not found');
    }

    // Check if user is admin/owner of the project or creator of the todo
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todo.todo_list_id.project_id)
      .eq('user_id', userId)
      .in('role', ['owner', 'admin'])
      .single();

    const isCreator = todo.created_by === userId;

    if (memberError || (!member && !isCreator)) {
      throw new Error('Access denied. Only project admins and todo creators can delete todos.');
    }

    // Delete todo
    const { error } = await supabase
      .from('todos')
      .delete()
      .eq('id', todoId);

    if (error) {
      console.error('Error deleting todo:', error);
      throw new Error('Failed to delete todo');
    }

    revalidatePath(`/app/projects/${todo.todo_list_id.project_id}/todos`);
    return { success: true };
  } catch (error) {
    console.error('Error in deleteTodo:', error);
    throw error;
  }
}

// Toggle todo completion
export async function toggleTodoCompletion(todoId: string) {
  try {
    const { userId } = await requireAuthWithOrg();
    const supabase = createSupabaseServerClient();

    // Get the todo to check project access
    const { data: todo, error: todoError } = await supabase
      .from('todos')
      .select(`
        todo_list_id!inner(
          project_id
        ),
        completed
      `)
      .eq('id', todoId)
      .single();

    if (todoError || !todo) {
      throw new Error('Todo not found');
    }

    // Check if user is a member of the project
    const { data: member, error: memberError } = await supabase
      .from('project_members')
      .select('role')
      .eq('project_id', todo.todo_list_id.project_id)
      .eq('user_id', userId)
      .single();

    if (memberError || !member) {
      throw new Error('Access denied to this project');
    }

    // Toggle completion
    const { data: updatedTodo, error } = await supabase
      .from('todos')
      .update({
        completed: !todo.completed,
        updated_at: new Date().toISOString(),
      })
      .eq('id', todoId)
      .select()
      .single();

    if (error) {
      console.error('Error toggling todo completion:', error);
      throw new Error('Failed to toggle todo completion');
    }

    revalidatePath(`/app/projects/${todo.todo_list_id.project_id}/todos`);
    return updatedTodo;
  } catch (error) {
    console.error('Error in toggleTodoCompletion:', error);
    throw error;
  }
}