-- ==============================================================
-- Migration: 004 — Storage Buckets & RLS
-- Campus Placement Management System
-- ==============================================================

-- ─────────────────────────────────────────────
-- 1. Create the 'resumes' bucket
--    max_file_size: 5 MB (5 * 1024 * 1024 bytes)
--    Allowed MIME types: PDF and Word docs
-- ─────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resumes',
  'resumes',
  FALSE,           -- private bucket — no public URL
  5242880,         -- 5 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─────────────────────────────────────────────
-- 2. Create the 'notice-attachments' bucket
--    Publicly readable so links can be shared
-- ─────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'notice-attachments',
  'notice-attachments',
  TRUE,            -- public read
  10485760,        -- 10 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─────────────────────────────────────────────
-- 3. Create the 'company-logos' bucket
-- ─────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-logos',
  'company-logos',
  TRUE,
  2097152,         -- 2 MB
  ARRAY['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─────────────────────────────────────────────
-- 4. Storage RLS — resumes bucket
--    Path convention: resumes/{student_id}/{filename}
-- ─────────────────────────────────────────────

-- Students can upload only to their own folder
CREATE POLICY "resumes: student upload own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.get_my_role() = 'student'
  );

-- Students can READ only their own resumes
CREATE POLICY "resumes: student read own"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.get_my_role() = 'student'
  );

-- Faculty & tnp_admin can read ALL resumes
CREATE POLICY "resumes: staff read all"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND public.is_admin_or_faculty()
  );

-- Students can replace (UPDATE) only their own resume
CREATE POLICY "resumes: student update own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.get_my_role() = 'student'
  );

-- Students can delete only their own resume
CREATE POLICY "resumes: student delete own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
    AND public.get_my_role() = 'student'
  );

-- Admin can delete any resume (cleanup)
CREATE POLICY "resumes: admin delete any"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND public.get_my_role() = 'tnp_admin'
  );

-- ─────────────────────────────────────────────
-- 5. Storage RLS — notice-attachments bucket
-- ─────────────────────────────────────────────

-- All authenticated users can read notice attachments
CREATE POLICY "notice-attachments: read all"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'notice-attachments');

-- Only staff can upload notice attachments
CREATE POLICY "notice-attachments: staff upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'notice-attachments'
    AND public.is_admin_or_faculty()
  );

CREATE POLICY "notice-attachments: staff delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'notice-attachments'
    AND public.is_admin_or_faculty()
  );

-- ─────────────────────────────────────────────
-- 6. Storage RLS — company-logos bucket
-- ─────────────────────────────────────────────

CREATE POLICY "company-logos: read all"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'company-logos');

CREATE POLICY "company-logos: admin upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'company-logos'
    AND public.get_my_role() = 'tnp_admin'
  );

CREATE POLICY "company-logos: admin delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'company-logos'
    AND public.get_my_role() = 'tnp_admin'
  );
