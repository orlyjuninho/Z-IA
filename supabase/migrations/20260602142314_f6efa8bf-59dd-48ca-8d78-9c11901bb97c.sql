CREATE POLICY "Users can upload own chat attachments" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (
        bucket_id = 'chat-attachments'
    );

CREATE POLICY "Users can read own chat attachments" ON storage.objects
    FOR SELECT TO authenticated USING (
        bucket_id = 'chat-attachments'
    );

CREATE POLICY "Users can delete own chat attachments" ON storage.objects
    FOR DELETE TO authenticated USING (
        bucket_id = 'chat-attachments'
    );

CREATE POLICY "Users can upload own project files" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (
        bucket_id = 'project-files'
    );

CREATE POLICY "Users can read own project files" ON storage.objects
    FOR SELECT TO authenticated USING (
        bucket_id = 'project-files'
    );

CREATE POLICY "Users can delete own project files" ON storage.objects
    FOR DELETE TO authenticated USING (
        bucket_id = 'project-files'
    );

CREATE POLICY "Users can upload own artifacts" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (
        bucket_id = 'artifacts'
    );

CREATE POLICY "Users can read own artifacts" ON storage.objects
    FOR SELECT TO authenticated USING (
        bucket_id = 'artifacts'
    );

CREATE POLICY "Users can delete own artifacts" ON storage.objects
    FOR DELETE TO authenticated USING (
        bucket_id = 'artifacts'
    );