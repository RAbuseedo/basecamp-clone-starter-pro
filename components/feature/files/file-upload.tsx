'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Upload, File, X, CheckCircle } from 'lucide-react';
import { uploadFile, generateUploadUrl } from '@/lib/actions';
import { toast } from 'sonner';

interface FileUploadProps {
  projectId: string;
  messageId?: string;
  todoId?: string;
  onUploadComplete?: (file: any) => void;
}

interface UploadFile {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'complete' | 'error';
  error?: string;
}

export function FileUpload({ projectId, messageId, todoId, onUploadComplete }: FileUploadProps) {
  const [uploads, setUploads] = useState<UploadFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList) => {
    const newUploads: UploadFile[] = Array.from(files).map(file => ({
      file,
      progress: 0,
      status: 'pending' as const,
    }));

    setUploads(prev => [...prev, ...newUploads]);

    // Process each file
    for (let i = 0; i < newUploads.length; i++) {
      const upload = newUploads[i];
      await uploadFile(upload, i);
    }
  };

  const uploadFile = async (upload: UploadFile, uploadIndex: number) => {
    try {
      // Update status to uploading
      setUploads(prev =>
        prev.map((u, index) =>
          index === uploadIndex ? { ...u, status: 'uploading', progress: 0 } : u
        )
      );

      // Generate upload URL
      const { uploadUrl, storagePath, publicUrl } = await generateUploadUrl(
        projectId,
        upload.file.name,
        upload.file.type,
        upload.file.size
      );

      // Upload file to Supabase Storage
      const formData = new FormData();
      formData.append('file', upload.file);

      const xhr = new XMLHttpRequest();

      // Track progress
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          setUploads(prev =>
            prev.map((u, index) =>
              index === uploadIndex ? { ...u, progress } : u
            )
          );
        }
      });

      // Create a promise to handle the upload completion
      const uploadPromise = new Promise<void>((resolve, reject) => {
        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener('error', () => {
          reject(new Error('Upload failed'));
        });
      });

      // Start the upload
      xhr.open('PUT', uploadUrl);
      xhr.send(formData);

      // Wait for upload to complete
      await uploadPromise;

      // Create file record in database
      const fileRecord = await uploadFile({
        name: upload.file.name,
        size: upload.file.size,
        mimeType: upload.file.type,
        projectId,
        messageId,
        todoId,
        storagePath,
        url: publicUrl,
      });

      // Mark as complete
      setUploads(prev =>
        prev.map((u, index) =>
          index === uploadIndex ? { ...u, status: 'complete', progress: 100 } : u
        )
      );

      toast.success(`${upload.file.name} uploaded successfully!`);
      onUploadComplete?.(fileRecord);

      // Remove from uploads list after a delay
      setTimeout(() => {
        setUploads(prev => prev.filter((_, index) => index !== uploadIndex));
      }, 3000);

    } catch (error) {
      console.error('Upload failed:', error);

      // Mark as error
      setUploads(prev =>
        prev.map((u, index) =>
          index === uploadIndex ? {
            ...u,
            status: 'error',
            error: error instanceof Error ? error.message : 'Upload failed'
          } : u
        )
      );

      toast.error(`Failed to upload ${upload.file.name}`);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeUpload = (index: number) => {
    setUploads(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <Card
        className={`border-2 border-dashed transition-colors cursor-pointer ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
      >
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Upload className="h-8 w-8 text-gray-400 mb-4" />
          <p className="text-sm text-gray-600 mb-2">
            Drop files here or click to browse
          </p>
          <p className="text-xs text-gray-500">
            Supports any file type up to 50MB
          </p>
          <Button variant="outline" size="sm" className="mt-4">
            Select Files
          </Button>
        </CardContent>
      </Card>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* Upload Progress */}
      {uploads.length > 0 && (
        <div className="space-y-2">
          {uploads.map((upload, index) => (
            <Card key={index} className="p-4">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  {upload.status === 'complete' ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : upload.status === 'error' ? (
                    <X className="h-5 w-5 text-red-500" />
                  ) : (
                    <File className="h-5 w-5 text-gray-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {upload.file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(upload.file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  {upload.status === 'uploading' && (
                    <Progress value={upload.progress} className="mt-2" />
                  )}
                  {upload.status === 'error' && (
                    <p className="text-xs text-red-600 mt-1">
                      {upload.error}
                    </p>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-gray-500">
                    {upload.status === 'complete' ? 'Complete' :
                     upload.status === 'uploading' ? `${Math.round(upload.progress)}%` :
                     upload.status === 'error' ? 'Failed' : 'Pending'}
                  </span>
                  {upload.status !== 'complete' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeUpload(index);
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}