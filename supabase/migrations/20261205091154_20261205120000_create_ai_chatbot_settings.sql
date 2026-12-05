/*
# Create AI chatbot settings

1. New Tables
- `ai_chatbot_settings`
  - `id` (uuid, primary key) - configuration identifier.
  - `user_id` (uuid, unique owner, defaults to the authenticated user) - keeps each assistant private.
  - `enabled` (boolean) - turns the assistant on or off.
  - `language` (text) - preferred response language.
  - `role` (text) - predefined or custom assistant role.
  - `custom_role` (text) - optional custom role description.
  - `default_reply` (text) - safe response used when AI is unavailable or cannot answer.
  - `knowledge_base` (text) - business information supplied to the assistant.
  - `created_at` and `updated_at` (timestamptz) - record timestamps.
2. Security
- Enable RLS on `ai_chatbot_settings`.
- Grant SELECT, INSERT, UPDATE, DELETE only to authenticated users.
- Add separate owner-scoped policies for each CRUD operation.
3. Important notes
- The frontend never stores an AI provider key in this table.
- The server-side chatbot function reads this configuration only after checking the signed-in user.
- A unique owner allows one active configuration per account and makes future updates deterministic.
*/

CREATE TABLE IF NOT EXISTS ai_chatbot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  language text NOT NULL DEFAULT 'español',
  role text NOT NULL DEFAULT 'customer_service',
  custom_role text NOT NULL DEFAULT '',
  default_reply text NOT NULL DEFAULT 'Para comunicarte con un asesor, déjanos tu mensaje y te responderemos lo antes posible.',
  knowledge_base text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_chatbot_settings_user ON ai_chatbot_settings(user_id);

ALTER TABLE ai_chatbot_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON ai_chatbot_settings TO authenticated;

DROP POLICY IF EXISTS "Users can read own chatbot settings" ON ai_chatbot_settings;
CREATE POLICY "Users can read own chatbot settings"
ON ai_chatbot_settings FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own chatbot settings" ON ai_chatbot_settings;
CREATE POLICY "Users can insert own chatbot settings"
ON ai_chatbot_settings FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own chatbot settings" ON ai_chatbot_settings;
CREATE POLICY "Users can update own chatbot settings"
ON ai_chatbot_settings FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own chatbot settings" ON ai_chatbot_settings;
CREATE POLICY "Users can delete own chatbot settings"
ON ai_chatbot_settings FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
