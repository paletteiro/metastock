-- Create storage bucket for media thumbnails
insert into storage.buckets (id, name, public)
values ('media-thumbs', 'media-thumbs', true)
on conflict (id) do nothing;

-- Authenticated users can upload files under their own user_id prefix
create policy "Users can upload media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'media-thumbs' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Public read (bucket is public, so previews work without auth)
create policy "Public read media"
  on storage.objects for select
  using (bucket_id = 'media-thumbs');

-- Users can delete only their own files
create policy "Users can delete their media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'media-thumbs' and
    auth.uid()::text = (storage.foldername(name))[1]
  );
