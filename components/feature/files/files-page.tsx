'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { FileUpload } from './file-upload';
import { getProjectFiles } from '@/lib/actions';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { File as FileIcon, Download, Search, MoreHorizontal, Eye } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface File {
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
  message?: {
    id: string;
    content: string;
    created_at: string;
  };
  todo?: {
    id: string;
    title: string;
    created_at: string;
  };
}

export function FilesPage({ projectId }: { projectId: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadFiles();
  }, [projectId]);

  const loadFiles = async () => {
    try {
      const result = await getProjectFiles(projectId);
      setFiles(result || []);
    } catch (error) {
      console.error('Failed to load files:', error);
      toast.error('Failed to load files');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (file: File) => {
    loadFiles(); // Refresh the files list
  };

  const filteredFiles = files.filter(file =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown size';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getFileIcon = (mimeType?: string) => {
    if (!mimeType) return <FileIcon className="h-8 w-8 text-gray-400" />;

    if (mimeType.startsWith('image/')) {
      return <div className="h-8 w-8 bg-green-100 rounded flex items-center justify-center">
        <span className="text-green-600 text-xs font-bold">IMG</span>
      </div>;
    }

    if (mimeType.includes('pdf')) {
      return <div className="h-8 w-8 bg-red-100 rounded flex items-center justify-center">
        <span className="text-red-600 text-xs font-bold">PDF</span>
      </div>;
    }

    if (mimeType.includes('word') || mimeType.includes('document')) {
      return <div className="h-8 w-8 bg-blue-100 rounded flex items-center justify-center">
        <span className="text-blue-600 text-xs font-bold">DOC</span>
      </div>;
    }

    if (mimeType.includes('excel') || mimeType.includes('sheet')) {
      return <div className="h-8 w-8 bg-green-100 rounded flex items-center justify-center">
        <span className="text-green-600 text-xs font-bold">XLS</span>
      </div>;
    }

    return <FileIcon className="h-8 w-8 text-gray-400" />;
  };

  const handleDownload = async (file: File) => {
    try {
      // Create a temporary link element to trigger download
      const link = document.createElement('a');
      link.href = file.url;
      link.download = file.name;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Failed to download file:', error);
      toast.error('Failed to download file');
    }
  };

  const handlePreview = (file: File) => {
    // Open file in new tab for preview
    window.open(file.url, '_blank');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading files...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Files</h1>
          <p className="text-gray-600 mt-2">
            Share and organize project files with your team.
          </p>
        </div>
        <Badge variant="outline">
          {files.length} files
        </Badge>
      </div>

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Files</CardTitle>
        </CardHeader>
        <CardContent>
          <FileUpload
            projectId={projectId}
            onUploadComplete={handleFileUpload}
          />
        </CardContent>
      </Card>

      {/* Search */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Files List */}
      {filteredFiles.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileIcon className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {searchQuery ? 'No files found' : 'No files yet'}
            </h3>
            <p className="text-gray-600 text-center mb-6 max-w-md">
              {searchQuery
                ? 'Try adjusting your search terms.'
                : 'Upload files to share them with your team.'
              }
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredFiles.map((file) => (
            <Card key={file.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {getFileIcon(file.mime_type)}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-medium text-gray-900 truncate">
                        {file.name}
                      </h3>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className="text-xs text-gray-500">
                          {formatFileSize(file.size)}
                        </span>
                        <span className="text-xs text-gray-500">
                          Uploaded {formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}
                        </span>
                        {file.todo && (
                          <span className="text-xs text-blue-600">
                            Task: {file.todo.title}
                          </span>
                        )}
                        {file.message && (
                          <span className="text-xs text-green-600">
                            Message attachment
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePreview(file)}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      Preview
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(file)}
                    >
                      <Download className="h-3 w-3 mr-1" />
                      Download
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                          <MoreHorizontal className="h-3 w-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>Share</DropdownMenuItem>
                        <DropdownMenuItem>Move to task</DropdownMenuItem>
                        <DropdownMenuItem className="text-red-600">Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}