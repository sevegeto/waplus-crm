/*
# WAPlus CRM — esquema inicial (multiusuario)

1. Nuevas tablas
- `contacts`: contactos de WhatsApp del usuario (nombre, teléfono, etiquetas, notas, etapa del pipeline).
- `conversations`: conversaciones registradas por contacto (asunto/mensaje, estado, etiquetas).
- `broadcasts`: campañas de difusión (nombre, contenido, estado, audiencia).
- `broadcast_recipients`: destinatarios de cada difusión y su estado de envío.
- `scheduled_messages`: mensajes programados (fecha/hora, frecuencia, contenido, estado).
- `auto_replies`: reglas de respuesta automática (palabras clave o chatbot IA, entrenamiento).
- `contact_cards`: tarjetas de contacto con información de leads y seguimiento.
- `group_links`: enlaces de grupos fusionados y compartidos con el equipo.

2. Seguridad
- RLS habilitado en todas las tablas.
- Solo usuarios autenticados (`authenticated`) acceden; cada usuario ve solo sus propias filas.
- `user_id` con DEFAULT auth.uid() para que los inserts del frontend funcionen sin enviarlo.
- GRANT de CRUD a `authenticated` en todas las tablas.
- Índices en columnas de filtrado frecuente (user_id, estado, fechas).
*/

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  phone text NOT NULL,
  email text DEFAULT '',
  company text DEFAULT '',
  tags text[] DEFAULT '{}',
  notes text DEFAULT '',
  stage text NOT NULL DEFAULT 'nuevo',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT '',
  last_message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'no_leido',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'borrador',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS broadcast_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  broadcast_id uuid NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pendiente',
  sent_at timestamptz
);

CREATE TABLE IF NOT EXISTS scheduled_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES contacts(id) ON DELETE CASCADE,
  content text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  frequency text NOT NULL DEFAULT 'una_vez',
  status text NOT NULL DEFAULT 'pendiente',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auto_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  trigger_type text NOT NULL DEFAULT 'palabras_clave',
  keywords text[] DEFAULT '{}',
  response text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  lead_source text DEFAULT '',
  follow_up_date date,
  interest_level text NOT NULL DEFAULT 'medio',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_broadcasts_user ON broadcasts(user_id);
CREATE INDEX IF NOT EXISTS broadcast_recipients_broadcast ON broadcast_recipients(broadcast_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_user ON scheduled_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_status ON scheduled_messages(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_auto_replies_user ON auto_replies(user_id);
CREATE INDEX IF NOT EXISTS idx_contact_cards_user ON contact_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_group_links_user ON group_links(user_id);

ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcast_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduled_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE auto_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_links ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON contacts, conversations, broadcasts, broadcast_recipients, scheduled_messages, auto_replies, contact_cards, group_links TO authenticated;

DROP POLICY IF EXISTS "contacts_select_own" ON contacts;
CREATE POLICY "contacts_select_own" ON contacts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "contacts_insert_own" ON contacts;
CREATE POLICY "contacts_insert_own" ON contacts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contacts_update_own" ON contacts;
CREATE POLICY "contacts_update_own" ON contacts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contacts_delete_own" ON contacts;
CREATE POLICY "contacts_delete_own" ON contacts FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "conversations_select_own" ON conversations;
CREATE POLICY "conversations_select_own" ON conversations FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "conversations_insert_own" ON conversations;
CREATE POLICY "conversations_insert_own" ON conversations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "conversations_update_own" ON conversations;
CREATE POLICY "conversations_update_own" ON conversations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "conversations_delete_own" ON conversations;
CREATE POLICY "conversations_delete_own" ON conversations FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "broadcasts_select_own" ON broadcasts;
CREATE POLICY "broadcasts_select_own" ON broadcasts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "broadcasts_insert_own" ON broadcasts;
CREATE POLICY "broadcasts_insert_own" ON broadcasts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "broadcasts_update_own" ON broadcasts;
CREATE POLICY "broadcasts_update_own" ON broadcasts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "broadcasts_delete_own" ON broadcasts;
CREATE POLICY "broadcasts_delete_own" ON broadcasts FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "recipients_select_own" ON broadcast_recipients;
CREATE POLICY "recipients_select_own" ON broadcast_recipients FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "recipients_insert_own" ON broadcast_recipients;
CREATE POLICY "recipients_insert_own" ON broadcast_recipients FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "recipients_update_own" ON broadcast_recipients;
CREATE POLICY "recipients_update_own" ON broadcast_recipients FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "recipients_delete_own" ON broadcast_recipients;
CREATE POLICY "recipients_delete_own" ON broadcast_recipients FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "scheduled_select_own" ON scheduled_messages;
CREATE POLICY "scheduled_select_own" ON scheduled_messages FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "scheduled_insert_own" ON scheduled_messages;
CREATE POLICY "scheduled_insert_own" ON scheduled_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "scheduled_update_own" ON scheduled_messages;
CREATE POLICY "scheduled_update_own" ON scheduled_messages FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "scheduled_delete_own" ON scheduled_messages;
CREATE POLICY "scheduled_delete_own" ON scheduled_messages FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "auto_replies_select_own" ON auto_replies;
CREATE POLICY "auto_replies_select_own" ON auto_replies FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "auto_replies_insert_own" ON auto_replies;
CREATE POLICY "auto_replies_insert_own" ON auto_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "auto_replies_update_own" ON auto_replies;
CREATE POLICY "auto_replies_update_own" ON auto_replies FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "auto_replies_delete_own" ON auto_replies;
CREATE POLICY "auto_replies_delete_own" ON auto_replies FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "contact_cards_select_own" ON contact_cards;
CREATE POLICY "contact_cards_select_own" ON contact_cards FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_cards_insert_own" ON contact_cards;
CREATE POLICY "contact_cards_insert_own" ON contact_cards FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_cards_update_own" ON contact_cards;
CREATE POLICY "contact_cards_update_own" ON contact_cards FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_cards_delete_own" ON contact_cards;
CREATE POLICY "contact_cards_delete_own" ON contact_cards FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "group_links_select_own" ON group_links;
CREATE POLICY "group_links_select_own" ON group_links FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "group_links_insert_own" ON group_links;
CREATE POLICY "group_links_insert_own" ON group_links FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "group_links_update_own" ON group_links;
CREATE POLICY "group_links_update_own" ON group_links FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "group_links_delete_own" ON group_links;
CREATE POLICY "group_links_delete_own" ON group_links FOR DELETE TO authenticated USING (auth.uid() = user_id);
