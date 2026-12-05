import { supabase } from './supabase'
import type {
  AiChatbotSettings,
  AutoReply,
  Broadcast,
  Contact,
  ContactCard,
  Conversation,
  GroupLink,
  MessageTemplate,
  ScheduledMessage,
} from './types'

function handleError(operation: string, error: { message: string } | null): never {
  throw new Error(`${operation}: ${error?.message ?? 'error desconocido'}`)
}

// ---------- Contactos ----------

export async function getContacts(): Promise<Contact[]> {
  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar los contactos', error)
  return (data ?? []) as Contact[]
}

export async function createContact(
  input: Pick<Contact, 'name' | 'phone'> & Partial<Contact>,
): Promise<Contact> {
  const { data, error } = await supabase
    .from('contacts')
    .insert(input)
    .select()
    .maybeSingle()
  if (error) handleError('No se pudo crear el contacto', error)
  return data as Contact
}

export async function createContactsMany(
  rows: (Pick<Contact, 'name' | 'phone'> & Partial<Contact>)[],
): Promise<void> {
  const { error } = await supabase.from('contacts').insert(rows)
  if (error) handleError('No se pudieron importar los contactos', error)
}

export async function updateContact(id: string, patch: Partial<Contact>): Promise<void> {
  const { error } = await supabase.from('contacts').update(patch).eq('id', id)
  if (error) handleError('No se pudo actualizar el contacto', error)
}

export async function deleteContact(id: string): Promise<void> {
  const { error } = await supabase.from('contacts').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar el contacto', error)
}

// ---------- Conversaciones ----------

export async function getConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) handleError('No se pudieron cargar las conversaciones', error)
  return (data ?? []) as Conversation[]
}

export async function createConversation(
  input: Pick<Conversation, 'title' | 'last_message'> & Partial<Conversation>,
): Promise<Conversation> {
  const { data, error } = await supabase
    .from('conversations')
    .insert(input)
    .select()
    .maybeSingle()
  if (error) handleError('No se pudo crear la conversación', error)
  return data as Conversation
}

export async function updateConversation(
  id: string,
  patch: Partial<Conversation>,
): Promise<void> {
  const withStamp = { ...patch, updated_at: new Date().toISOString() }
  const { error } = await supabase.from('conversations').update(withStamp).eq('id', id)
  if (error) handleError('No se pudo actualizar la conversación', error)
}

export async function deleteConversation(id: string): Promise<void> {
  const { error } = await supabase.from('conversations').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar la conversación', error)
}

// ---------- Difusiones ----------

export async function getBroadcasts(): Promise<Broadcast[]> {
  const { data, error } = await supabase
    .from('broadcasts')
    .select('*, broadcast_recipients(status)')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar las difusiones', error)
  return (data ?? []) as unknown as Broadcast[]
}

export type BroadcastStats = {
  total: number
  sent: number
  pending: number
}

export async function getBroadcastStats(broadcastId: string): Promise<BroadcastStats> {
  const { data, error } = await supabase
    .from('broadcast_recipients')
    .select('status')
    .eq('broadcast_id', broadcastId)
  if (error) handleError('No se pudieron cargar las estadísticas', error)
  const rows = (data ?? []) as { status: string }[]
  const sent = rows.filter((r) => r.status === 'enviado').length
  return { total: rows.length, sent, pending: rows.length - sent }
}

export async function createBroadcast(
  input: Pick<Broadcast, 'name' | 'message'> & Partial<Broadcast>,
  contactIds: string[],
): Promise<Broadcast> {
  const { data, error } = await supabase
    .from('broadcasts')
    .insert(input)
    .select()
    .maybeSingle()
  if (error) handleError('No se pudo crear la difusión', error)
  const broadcast = data as Broadcast

  if (contactIds.length > 0) {
    const rows = contactIds.map((contact_id) => ({
      broadcast_id: broadcast.id,
      contact_id,
    }))
    const { error: recError } = await supabase.from('broadcast_recipients').insert(rows)
    if (recError) handleError('No se pudieron asignar los destinatarios', recError)
  }
  return broadcast
}

export async function updateBroadcast(
  id: string,
  patch: Partial<Broadcast>,
): Promise<void> {
  const { error } = await supabase.from('broadcasts').update(patch).eq('id', id)
  if (error) handleError('No se pudo actualizar la difusión', error)
}

export async function deleteBroadcast(id: string): Promise<void> {
  const { error } = await supabase.from('broadcasts').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar la difusión', error)
}

export async function getBroadcastRecipients(broadcastId: string) {
  const { data, error } = await supabase
    .from('broadcast_recipients')
    .select('id, status, sent_at, contact_id, contacts(name, phone)')
    .eq('broadcast_id', broadcastId)
  if (error) handleError('No se pudieron cargar los destinatarios', error)
  return data ?? []
}

// ---------- Plantillas de mensajes ----------

export async function getMessageTemplates(): Promise<MessageTemplate[]> {
  const { data, error } = await supabase
    .from('message_templates')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar las plantillas', error)
  return (data ?? []) as MessageTemplate[]
}

export async function createMessageTemplate(
  input: Pick<MessageTemplate, 'name' | 'content'>,
): Promise<void> {
  const { error } = await supabase.from('message_templates').insert(input)
  if (error) handleError('No se pudo crear la plantilla', error)
}

export async function updateMessageTemplate(
  id: string,
  patch: Partial<MessageTemplate>,
): Promise<void> {
  const { error } = await supabase.from('message_templates').update(patch).eq('id', id)
  if (error) handleError('No se pudo actualizar la plantilla', error)
}

export async function deleteMessageTemplate(id: string): Promise<void> {
  const { error } = await supabase.from('message_templates').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar la plantilla', error)
}

// ---------- Mensajes programados ----------

export async function getScheduledMessages(): Promise<ScheduledMessage[]> {
  const { data, error } = await supabase
    .from('scheduled_messages')
    .select('*')
    .order('scheduled_at', { ascending: true })
  if (error) handleError('No se pudieron cargar los mensajes programados', error)
  return (data ?? []) as ScheduledMessage[]
}

export async function createScheduledMessage(
  input: Pick<ScheduledMessage, 'content' | 'scheduled_at'> &
    Partial<ScheduledMessage>,
): Promise<void> {
  const { error } = await supabase.from('scheduled_messages').insert(input)
  if (error) handleError('No se pudo programar el mensaje', error)
}

export async function updateScheduledMessage(
  id: string,
  patch: Partial<ScheduledMessage>,
): Promise<void> {
  const { error } = await supabase
    .from('scheduled_messages')
    .update(patch)
    .eq('id', id)
  if (error) handleError('No se pudo actualizar el mensaje programado', error)
}

export async function deleteScheduledMessage(id: string): Promise<void> {
  const { error } = await supabase.from('scheduled_messages').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar el mensaje programado', error)
}

// ---------- Chatbot IA ----------

export async function getAiChatbotSettings(): Promise<AiChatbotSettings | null> {
  const { data, error } = await supabase
    .from('ai_chatbot_settings')
    .select('*')
    .maybeSingle()
  if (error) handleError('No se pudo cargar la configuración del chatbot', error)
  return data as AiChatbotSettings | null
}

export type AiChatbotInput = {
  enabled: boolean
  language: string
  role: string
  custom_role: string
  default_reply: string
  knowledge_base: string
}

export async function saveAiChatbotSettings(input: AiChatbotInput): Promise<void> {
  const current = await getAiChatbotSettings()
  const query = current
    ? supabase
        .from('ai_chatbot_settings')
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq('id', current.id)
    : supabase.from('ai_chatbot_settings').insert(input)
  const { error } = await query
  if (error) handleError('No se pudo guardar la configuración del chatbot', error)
}

export async function runAiChatbot(message: string, settings: AiChatbotInput) {
  const { data, error } = await supabase.functions.invoke('ai-chatbot', {
    body: { message, settings },
  })
  if (error) handleError('No se pudo probar el chatbot', error)
  if (!data || typeof data.reply !== 'string') throw new Error('El chatbot devolvió una respuesta inválida')
  return data as { reply: string; mode: 'ai' | 'fallback' }
}

// ---------- Respuestas automáticas ----------

export async function getAutoReplies(): Promise<AutoReply[]> {
  const { data, error } = await supabase
    .from('auto_replies')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar las respuestas automáticas', error)
  return (data ?? []) as AutoReply[]
}

export async function createAutoReply(
  input: Pick<AutoReply, 'name' | 'response'> & Partial<AutoReply>,
): Promise<void> {
  const { error } = await supabase.from('auto_replies').insert(input)
  if (error) handleError('No se pudo crear la respuesta automática', error)
}

export async function updateAutoReply(
  id: string,
  patch: Partial<AutoReply>,
): Promise<void> {
  const { error } = await supabase.from('auto_replies').update(patch).eq('id', id)
  if (error) handleError('No se pudo actualizar la respuesta automática', error)
}

export async function deleteAutoReply(id: string): Promise<void> {
  const { error } = await supabase.from('auto_replies').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar la respuesta automática', error)
}

// ---------- Tarjetas de contacto ----------

export async function getContactCards(): Promise<ContactCard[]> {
  const { data, error } = await supabase
    .from('contact_cards')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar las tarjetas', error)
  return (data ?? []) as ContactCard[]
}

export async function upsertContactCard(
  input: Pick<ContactCard, 'contact_id'> & Partial<ContactCard>,
): Promise<void> {
  const { error } = await supabase.from('contact_cards').upsert(input, {
    onConflict: 'contact_id',
  })
  if (error) handleError('No se pudo guardar la tarjeta', error)
}

export async function deleteContactCard(id: string): Promise<void> {
  const { error } = await supabase.from('contact_cards').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar la tarjeta', error)
}

// ---------- Enlaces de grupos ----------

export async function getGroupLinks(): Promise<GroupLink[]> {
  const { data, error } = await supabase
    .from('group_links')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) handleError('No se pudieron cargar los enlaces', error)
  return (data ?? []) as GroupLink[]
}

export async function createGroupLink(input: Pick<GroupLink, 'name' | 'url'>): Promise<void> {
  const { error } = await supabase.from('group_links').insert(input)
  if (error) handleError('No se pudo guardar el enlace', error)
}

export async function deleteGroupLink(id: string): Promise<void> {
  const { error } = await supabase.from('group_links').delete().eq('id', id)
  if (error) handleError('No se pudo eliminar el enlace', error)
}
