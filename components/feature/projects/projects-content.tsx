'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Plus, Search, FolderOpen, Users, Calendar, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getProjects } from '@/lib/actions';

interface Project {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
  project_members: Array<{
    user_id: string;
    role: string;
  }>;
}

export function ProjectsContent() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const result = await getProjects();
      setProjects(result || []);
    } catch (error) {
      console.error('Failed to load projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProjects = projects.filter(project =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (project.description?.toLowerCase().includes(searchQuery.toLowerCase()) || false)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Projects</h1>
          <p className="text-gray-600 mt-2">
            Manage your projects and collaborate with your team.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/projects/new">
            <Plus className="h-4 w-4 mr-2" />
            New Project
          </Link>
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderOpen className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {searchQuery ? 'No projects found' : 'No projects yet'}
            </h3>
            <p className="text-gray-600 text-center mb-6 max-w-md">
              {searchQuery
                ? 'Try adjusting your search terms or create a new project.'
                : 'Get started by creating your first project. Invite team members and start collaborating.'
              }
            </p>
            {!searchQuery && (
              <Button asChild>
                <Link href="/app/projects/new">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Project
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} project={project} onUpdate={loadProjects} />
          ))}
        </div>
      )}
    </div>
  );
}

interface ProjectCardProps {
  project: Project;
  onUpdate: () => void;
}

function ProjectCard({ project, onUpdate }: ProjectCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <Link href={`/app/projects/${project.id}`}>
              <CardTitle className="text-lg hover:text-blue-600 transition-colors">
                {project.name}
              </CardTitle>
            </Link>
            {project.description && (
              <CardDescription className="line-clamp-2 mt-1">
                {project.description}
              </CardDescription>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/app/projects/${project.id}`}>
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Open Project
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/app/projects/${project.id}/settings`}>
                  <Calendar className="h-4 w-4 mr-2" />
                  Settings
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Project Status */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Status</span>
            <Badge variant="default" className="text-xs">
              Active
            </Badge>
          </div>

          {/* Team Members */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Team</span>
            <div className="flex items-center space-x-2">
              <div className="flex -space-x-2">
                {project.project_members.slice(0, 3).map((member, index) => (
                  <Avatar key={index} className="h-6 w-6 border-2 border-white">
                    <AvatarImage src={undefined} />
                    <AvatarFallback className="text-xs">
                      {member.user_id.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                ))}
                {project.project_members.length > 3 && (
                  <div className="h-6 w-6 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center">
                    <span className="text-xs text-gray-600">
                      +{project.project_members.length - 3}
                    </span>
                  </div>
                )}
              </div>
              <span className="text-sm text-gray-600">
                {project.project_members.length} {project.project_members.length === 1 ? 'member' : 'members'}
              </span>
            </div>
          </div>

          {/* Created Date */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Created</span>
            <span className="text-sm text-gray-900">
              {new Date(project.created_at).toLocaleDateString()}
            </span>
          </div>

          {/* Last Updated */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Last updated</span>
            <span className="text-sm text-gray-900">
              {new Date(project.updated_at).toLocaleDateString()}
            </span>
          </div>

          {/* Quick Actions */}
          <div className="flex gap-2 pt-2 border-t">
            <Button size="sm" variant="outline" className="flex-1" asChild>
              <Link href={`/app/projects/${project.id}/todos`}>
                <FolderOpen className="h-3 w-3 mr-1" />
                Tasks
              </Link>
            </Button>
            <Button size="sm" variant="outline" className="flex-1" asChild>
              <Link href={`/app/projects/${project.id}/messages`}>
                <Users className="h-3 w-3 mr-1" />
                Chat
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}