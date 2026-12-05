/*
# Create message_templates table

1. New Tables
- `message_templates`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `name` (text, not null) - visible name of the template
  - `content` (text, not null) - message body the user can reuse in broadcasts and scheduled messages
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `created_at` (timestamptz, default now())
2. Security
- Enable RLS on `message_templates`.
- Grant SELECT, INSERT, UPDATE, DELETE to `authenticated` only.
- Owner-scoped CRUD: each authenticated user can only access rows they own (auth.uid() = user_id).
3. Notes
- Templates are reusable message texts; the frontend inserts without user_id, the DEFAULT auth.uid() fills the owner so inserts pass the RLS WITH CHECK.
*/

CREATE TABLE IF NOT EXISTS message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  content text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON message_templates TO authenticated;

DROP POLICY IF EXISTS "Users can read own templates" ON message_templates;
CREATE POLICY "Users can read own templates"
ON message_templates FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own templates" ON message_templates;
CREATE POLICY "Users can insert own templates"
ON message_templates FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own templates" ON message_templates;
CREATE POLICY "Users can update own templates"
ON message_templates FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own templates" ON message_templates;
CREATE POLICY "Users can delete own templates"
ON message_templates FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
