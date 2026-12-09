-- Per-crop photo chosen by the user (falls back to crop_types.image in the app).
ALTER TABLE public.crops ADD COLUMN IF NOT EXISTS image_url text;

-- Public bucket: photos are served by URL; the app shrinks them to ~1600px WebP before upload.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('crop-photos', 'crop-photos', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Each user can only manage files in their own folder: crop-photos/<user id>/...
DROP POLICY IF EXISTS crop_photos_select_own ON storage.objects;
CREATE POLICY crop_photos_select_own ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'crop-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS crop_photos_insert_own ON storage.objects;
CREATE POLICY crop_photos_insert_own ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'crop-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS crop_photos_update_own ON storage.objects;
CREATE POLICY crop_photos_update_own ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'crop-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS crop_photos_delete_own ON storage.objects;
CREATE POLICY crop_photos_delete_own ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'crop-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

-- Profile pictures: same model as crop photos, files live under avatars/<user id>/...
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 2097152, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS avatars_select_own ON storage.objects;
CREATE POLICY avatars_select_own ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS avatars_insert_own ON storage.objects;
CREATE POLICY avatars_insert_own ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS avatars_update_own ON storage.objects;
CREATE POLICY avatars_update_own ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS avatars_delete_own ON storage.objects;
CREATE POLICY avatars_delete_own ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
