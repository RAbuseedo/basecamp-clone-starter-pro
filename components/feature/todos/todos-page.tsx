'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, CheckSquare, Square, Calendar, User, List, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getTodoLists, createTodoList, createTodo, toggleTodoCompletion, updateTodo, deleteTodo } from '@/lib/actions';
import { toast } from 'sonner';
import { useTodoListRealtime } from '@/hooks/use-realtime';
import { useNotifications } from '@/hooks/use-notifications';

interface Todo {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  assigned_to?: string;
  created_by: string;
  created_at: string;
  completed_at?: string;
  due_date?: string;
  position: number;
}

interface TodoList {
  id: string;
  name: string;
  project_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  position: number;
  todos: Todo[];
}

export function TodosPage({ projectId }: { projectId: string }) {
  const [todoLists, setTodoLists] = useState<TodoList[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateListDialog, setShowCreateListDialog] = useState(false);
  const [showCreateTodoDialog, setShowCreateTodoDialog] = useState(false);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [newListName, setNewListName] = useState('');
  const [newTodo, setNewTodo] = useState({
    title: '',
    description: '',
    assignedTo: '',
    dueDate: '',
  });

  // Real-time updates
  const { notifyTodoCompleted, notifyTodoAssigned } = useNotifications();

  // Set up real-time subscriptions for each todo list
  todoLists.forEach(list => {
    useTodoListRealtime(list.id, {
      onNewTodo: (payload) => {
        console.log('New todo in real-time:', payload);
        loadTodoLists(); // Refresh the lists
        toast.success('New task added!');
      },
      onTodoUpdate: (payload) => {
        console.log('Todo updated in real-time:', payload);
        loadTodoLists(); // Refresh the lists
        if (payload.new.completed && !payload.old.completed) {
          notifyTodoCompleted(payload.new.title, 'A team member');
        }
      },
    });
  });

  useEffect(() => {
    loadTodoLists();
  }, [projectId]);

  const loadTodoLists = async () => {
    try {
      const result = await getTodoLists(projectId);
      setTodoLists(result || []);
    } catch (error) {
      console.error('Failed to load todo lists:', error);
      toast.error('Failed to load todo lists');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateList = async () => {
    if (!newListName.trim()) return;

    try {
      await createTodoList({
        name: newListName.trim(),
        projectId,
      });
      setNewListName('');
      setShowCreateListDialog(false);
      toast.success('Todo list created successfully!');
      loadTodoLists();
    } catch (error) {
      console.error('Failed to create todo list:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create todo list');
    }
  };

  const handleCreateTodo = async () => {
    if (!newTodo.title.trim() || !selectedListId) return;

    try {
      await createTodo({
        title: newTodo.title.trim(),
        description: newTodo.description.trim(),
        todoListId: selectedListId,
        assignedTo: newTodo.assignedTo || undefined,
        dueDate: newTodo.dueDate || undefined,
      });
      setNewTodo({ title: '', description: '', assignedTo: '', dueDate: '' });
      setShowCreateTodoDialog(false);
      toast.success('Todo created successfully!');
      loadTodoLists();
    } catch (error) {
      console.error('Failed to create todo:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create todo');
    }
  };

  const handleToggleTodo = async (todoId: string) => {
    try {
      await toggleTodoCompletion(todoId);
      loadTodoLists();
    } catch (error) {
      console.error('Failed to toggle todo:', error);
      toast.error('Failed to update todo');
    }
  };

  const openCreateTodoDialog = (listId: string) => {
    setSelectedListId(listId);
    setShowCreateTodoDialog(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading todos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tasks</h1>
          <p className="text-gray-600 mt-2">
            Organize and track tasks for your project.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Dialog open={showCreateListDialog} onOpenChange={setShowCreateListDialog}>
            <DialogTrigger asChild>
              <Button>
                <List className="h-4 w-4 mr-2" />
                New List
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Todo List</DialogTitle>
                <DialogDescription>
                  Create a new list to organize your tasks.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="list-name">List Name</Label>
                  <Input
                    id="list-name"
                    placeholder="Enter list name"
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleCreateList()}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreateListDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateList} disabled={!newListName.trim()}>
                  Create List
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Todo Lists */}
      {todoLists.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CheckSquare className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No todo lists yet</h3>
            <p className="text-gray-600 text-center mb-6 max-w-md">
              Create your first todo list to start organizing tasks for this project.
            </p>
            <Button onClick={() => setShowCreateListDialog(true)}>
              <List className="h-4 w-4 mr-2" />
              Create Your First List
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {todoLists.map((list) => (
            <TodoListCard
              key={list.id}
              list={list}
              onToggleTodo={handleToggleTodo}
              onCreateTodo={() => openCreateTodoDialog(list.id)}
              onUpdate={loadTodoLists}
            />
          ))}
        </div>
      )}

      {/* Create Todo Dialog */}
      <Dialog open={showCreateTodoDialog} onOpenChange={setShowCreateTodoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>
              Add a new task to the selected list.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="todo-title">Task Title *</Label>
              <Input
                id="todo-title"
                placeholder="Enter task title"
                value={newTodo.title}
                onChange={(e) => setNewTodo(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-description">Description</Label>
              <Textarea
                id="todo-description"
                placeholder="Add task details (optional)"
                value={newTodo.description}
                onChange={(e) => setNewTodo(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-assignee">Assign To</Label>
              <Input
                id="todo-assignee"
                placeholder="User ID (optional)"
                value={newTodo.assignedTo}
                onChange={(e) => setNewTodo(prev => ({ ...prev, assignedTo: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-due">Due Date</Label>
              <Input
                id="todo-due"
                type="datetime-local"
                value={newTodo.dueDate}
                onChange={(e) => setNewTodo(prev => ({ ...prev, dueDate: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateTodoDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTodo} disabled={!newTodo.title.trim()}>
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface TodoListCardProps {
  list: TodoList;
  onToggleTodo: (todoId: string) => void;
  onCreateTodo: () => void;
  onUpdate: () => void;
}

function TodoListCard({ list, onToggleTodo, onCreateTodo, onUpdate }: TodoListCardProps) {
  const completedCount = list.todos.filter(todo => todo.completed).length;
  const totalCount = list.todos.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{list.name}</CardTitle>
          <Badge variant="secondary">
            {completedCount}/{totalCount}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Add Todo Button */}
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={onCreateTodo}
        >
          <Plus className="h-3 w-3 mr-1" />
          Add Task
        </Button>

        {/* Todos */}
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {list.todos.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No tasks in this list yet.
            </p>
          ) : (
            list.todos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={onToggleTodo}
                onUpdate={onUpdate}
              />
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface TodoItemProps {
  todo: Todo;
  onToggle: (todoId: string) => void;
  onUpdate: () => void;
}

function TodoItem({ todo, onToggle, onUpdate }: TodoItemProps) {
  return (
    <div className={`flex items-start space-x-3 p-2 rounded-lg border ${todo.completed ? 'bg-gray-50' : 'bg-white'}`}>
      <button
        onClick={() => onToggle(todo.id)}
        className="mt-0.5 flex-shrink-0"
      >
        {todo.completed ? (
          <CheckSquare className="h-4 w-4 text-green-600" />
        ) : (
          <Square className="h-4 w-4 text-gray-400 hover:text-gray-600" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${todo.completed ? 'line-through text-gray-500' : 'text-gray-900'}`}>
          {todo.title}
        </p>
        {todo.description && (
          <p className={`text-xs mt-1 ${todo.completed ? 'text-gray-400' : 'text-gray-600'}`}>
            {todo.description}
          </p>
        )}
        <div className="flex items-center space-x-3 mt-2">
          {todo.due_date && (
            <div className="flex items-center text-xs text-gray-500">
              <Calendar className="h-3 w-3 mr-1" />
              {new Date(todo.due_date).toLocaleDateString()}
            </div>
          )}
          {todo.assigned_to && (
            <div className="flex items-center text-xs text-gray-500">
              <User className="h-3 w-3 mr-1" />
              Assigned
            </div>
          )}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-6 w-6">
            <MoreHorizontal className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem>Edit</DropdownMenuItem>
          <DropdownMenuItem className="text-red-600">Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}