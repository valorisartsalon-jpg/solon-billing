INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'invoice-pdfs',
  'invoice-pdfs',
  true,
  5242880,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can read invoice PDFs" ON storage.objects;
CREATE POLICY "Public can read invoice PDFs"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'invoice-pdfs');

DROP POLICY IF EXISTS "Users can upload own invoice PDFs" ON storage.objects;
CREATE POLICY "Users can upload own invoice PDFs"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'invoice-pdfs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can update own invoice PDFs" ON storage.objects;
CREATE POLICY "Users can update own invoice PDFs"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'invoice-pdfs'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'invoice-pdfs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can delete own invoice PDFs" ON storage.objects;
CREATE POLICY "Users can delete own invoice PDFs"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'invoice-pdfs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
