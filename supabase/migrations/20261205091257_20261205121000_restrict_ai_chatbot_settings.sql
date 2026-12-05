/*
# Restrict AI chatbot settings to signed-in users

1. Security change
- Remove all Data API privileges for the anon role from `ai_chatbot_settings`.
- Keep the existing authenticated CRUD grants and owner-scoped RLS policies.
2. Important notes
- Chatbot settings contain private business instructions and must never be reachable by anonymous requests.
- The protected `ai-chatbot` Edge Function continues to require a signed-in user.
*/

REVOKE SELECT, INSERT, UPDATE, DELETE ON ai_chatbot_settings FROM anon;
