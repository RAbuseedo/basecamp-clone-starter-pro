-- Storage bucket setup for Basecamp clone
-- Run this in Supabase SQL editor to set up storage buckets and policies

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('project-files', 'project-files', false, 52428800, ARRAY['image/*', 'application/pdf', 'text/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO NOTHING;

-- Row Level Security for storage
CREATE POLICY "Users can upload files to projects they belong to" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'project-files' AND
        (
            -- Extract project_id from the path (format: project-files/{project_id}/{filename})
            (split_part(name, '/', 2))::uuid IN (
                SELECT project_id FROM project_members
                WHERE user_id = requesting_user_id()
            )
        )
    );

CREATE POLICY "Users can view files from projects they belong to" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'project-files' AND
        (
            -- Extract project_id from the path (format: project-files/{project_id}/{filename})
            (split_part(name, '/', 2))::uuid IN (
                SELECT project_id FROM project_members
                WHERE user_id = requesting_user_id()
            )
        )
    );

CREATE POLICY "Users can update their own uploaded files" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'project-files' AND
        (storage.foldername(name))[1] = requesting_user_id()
    );

CREATE POLICY "Users can delete their own uploaded files" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'project-files' AND
        (storage.foldername(name))[1] = requesting_user_id()
    );