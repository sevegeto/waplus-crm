/*
# Per-user DeepSeek API key and chatbot event tracking

1. New Tables
- `user_secrets`
  - `user_id` (uuid, unique owner, defaults to the authenticated user).
  - `deepseek_api_key` (text) - the user's personal DeepSeek API key.
- `chatbot_events`
  - `id` (uuid, primary key).
  - `user_id` (uuid, owner, defaults to the authenticated user).
  - `mode` (text) - 'ai' when the AI answered, 'fallback' when it did not.
  - `created_at` (timestamptz).
2. Security
- Enable RLS on both new tables.
- Grant SELECT, INSERT, UPDATE, DELETE on `user_secrets` only to `authenticated`.
- Grant SELECT, INSERT on `chatbot_events` only to `authenticated`.
- Owner-scoped policies for each operation.
- `anon` has no privileges: secrets are private.
3. Important notes
- The DeepSeek API key is stored per user and only read by the server-side chatbot function after verifying the signed-in user.
- The key never leaves the server: the frontend saves it, and the edge function reads it directly from the database.
- Chatbot events power the analytics section (AI usage and fallback rate over time).
*/

CREATE TABLE IF NOT EXISTS user_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  deepseek_api_key text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_secrets_user ON user_secrets(user_id);

CREATE TABLE IF NOT EXISTS chatbot_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'fallback',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_events_user_created ON chatbot_events(user_id, created_at);

ALTER TABLE user_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON user_secrets TO authenticated;
GRANT SELECT, INSERT ON chatbot_events TO authenticated;

DROP POLICY IF EXISTS "user_secrets_select_own" ON user_secrets;
CREATE POLICY "user_secrets_select_own" ON user_secrets FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "user_secrets_insert_own" ON user_secrets;
CREATE POLICY "user_secrets_insert_own" ON user_secrets FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "user_secrets_update_own" ON user_secrets;
CREATE POLICY "user_secrets_update_own" ON user_secrets FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "user_secrets_delete_own" ON user_secrets;
CREATE POLICY "user_secrets_delete_own" ON user_secrets FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "chatbot_events_select_own" ON chatbot_events;
CREATE POLICY "chatbot_events_select_own" ON chatbot_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "chatbot_events_insert_own" ON chatbot_events;
CREATE POLICY "chatbot_events_insert_own" ON chatbot_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

REVOKE SELECT, INSERT, UPDATE, DELETE ON user_secrets FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON chatbot_events FROM anon;
