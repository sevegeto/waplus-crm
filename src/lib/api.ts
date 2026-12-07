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
  MessageThread,
  ScheduledMessage,
  WhatsAppMessage,
} from './types'

function handleError(operation: string, error: { message: string } | null): never {
  throw new Error(`${operation}: ${error?.message ?? 'error desconocido'}`)
}

// ---------- Historial de WhatsApp (bandeja de entrada) ----------

export async function getWhatsAppMessages(limit = 500): Promise<WhatsAppMessage[]> {
  const { data, error } = await supabase
    .from('whatsapp_messages')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) handleError('No se pudo cargar el historial de mensajes', error)
  return (data ?? []) as WhatsAppMessage[]
}

export async function getMessageThreads(limit = 500): Promise<MessageThread[]> {
  const [messages, contacts] = await Promise.all([getWhatsAppMessages(limit), getContacts()])
  const byContact = new Map(contacts.map((c) => [c.phone, c]))
  const threads = new Map<string, MessageThread>()
  for (const msg of messages) {
    const existing = threads.get(msg.phone)
    const contact = byContact.get(msg.phone)
    const name = contact?.name || `+${msg.phone}`
    if (existing) {
      existing.messages.push(msg)
      existing.lastAt = msg.created_at
      existing.lastDirection = msg.direction
      existing.lastContent = msg.content
    } else {
      threads.set(msg.phone, {
        phone: msg.phone,
        name,
        contactId: msg.contact_id ?? contact?.id ?? null,
        messages: [msg],
        lastAt: msg.created_at,
        lastDirection: msg.direction,
        lastContent: msg.content,
      })
    }
  }
  return [...threads.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt))
}

// ---------- Contactos ----------

export async function getContacts(): Promise<Contact[]> {
  const { data, error } = await supabase
    .from('contacts')
    .select('*, card:contact_cards(*)')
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

// ---------- Clave de IA (secreto del usuario) ----------

export async function getUserSecrets(): Promise<{ hasKey: boolean }> {
  const { data, error } = await supabase
    .from('user_secrets')
    .select('deepseek_api_key')
    .maybeSingle()
  if (error) handleError('No se pudo cargar la configuración de IA', error)
  return { hasKey: Boolean((data as { deepseek_api_key: string } | null)?.deepseek_api_key) }
}

export async function saveUserSecrets(deepseekApiKey: string): Promise<void> {
  const current = await supabase
    .from('user_secrets')
    .select('id')
    .maybeSingle()
  if (current.error) handleError('No se pudo verificar la configuración de IA', current.error)
  const query = current.data
    ? supabase
        .from('user_secrets')
        .update({ deepseek_api_key: deepseekApiKey, updated_at: new Date().toISOString() })
        .eq('id', current.data.id)
    : supabase.from('user_secrets').insert({ deepseek_api_key: deepseekApiKey })
  const { error } = await query
  if (error) handleError('No se pudo guardar la clave de IA', error)
}

// ---------- Estadísticas ----------

export type AnalyticsData = {
  chatVolume: { label: string; count: number }[]
  delivery: { label: string; sent: number; pending: number }[]
  chatbotUsage: { label: string; ai: number; fallback: number }[]
  responseTimes: { label: string; hours: number }[]
  totals: {
    conversations: number
    sent: number
    pending: number
    aiReplies: number
    fallbackReplies: number
    avgResponseHours: number | null
  }
}

function dayLabel(dateIso: string): string {
  const date = new Date(dateIso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es', { day: '2-digit', month: 'short' })
}

export async function getAnalytics(days = 14): Promise<AnalyticsData> {
  const since = new Date()
  since.setDate(since.getDate() - (days - 1))
  since.setHours(0, 0, 0, 0)
  const sinceIso = since.toISOString()

  const [conversationsRes, recipientsRes, eventsRes, scheduledRes] = await Promise.all([
    supabase.from('conversations').select('created_at, updated_at').gte('created_at', sinceIso),
    supabase
      .from('broadcast_recipients')
      .select('status, sent_at, created_at')
      .gte('created_at', sinceIso),
    supabase
      .from('chatbot_events')
      .select('mode, created_at')
      .gte('created_at', sinceIso),
    supabase.from('scheduled_messages').select('status, sent_at, scheduled_at').gte('scheduled_at', sinceIso),
  ])
  if (conversationsRes.error) handleError('No se pudieron cargar las estadísticas', conversationsRes.error)
  if (recipientsRes.error) handleError('No se pudieron cargar las estadísticas', recipientsRes.error)
  if (eventsRes.error) handleError('No se pudieron cargar las estadísticas', eventsRes.error)
  if (scheduledRes.error) handleError('No se pudieron cargar las estadísticas', scheduledRes.error)

  const conversations = (conversationsRes.data ?? []) as { created_at: string; updated_at: string }[]
  const recipients = (recipientsRes.data ?? []) as { status: string; sent_at: string | null; created_at: string }[]
  const events = (eventsRes.data ?? []) as { mode: string; created_at: string }[]
  const scheduled = (scheduledRes.data ?? []) as { status: string; sent_at: string | null; scheduled_at: string }[]

  // Buckets diarios para las últimas N jornadas.
  const labels: string[] = []
  const bucketKeys: string[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = new Date()
    day.setDate(day.getDate() - i)
    labels.push(dayLabel(day.toISOString()))
    bucketKeys.push(day.toISOString().slice(0, 10))
  }
  const bucketIndex = (dateIso: string) => {
    const key = dateIso?.slice(0, 10)
    const index = bucketKeys.indexOf(key)
    return index
  }

  const chatVolume = bucketKeys.map((_, index) => ({ label: labels[index], count: 0 }))
  conversations.forEach((conversation) => {
    const index = bucketIndex(conversation.created_at)
    if (index >= 0) chatVolume[index].count += 1
  })

  const delivery = bucketKeys.map((_, index) => ({ label: labels[index], sent: 0, pending: 0 }))
  recipients.forEach((recipient) => {
    const index = bucketIndex(recipient.created_at)
    if (index < 0) return
    if (recipient.status === 'enviado') delivery[index].sent += 1
    else delivery[index].pending += 1
  })
  scheduled.forEach((message) => {
    const index = bucketIndex(message.scheduled_at)
    if (index < 0) return
    if (message.status === 'enviado' || message.sent_at) delivery[index].sent += 1
    else if (message.status === 'pendiente') delivery[index].pending += 1
  })

  const chatbotUsage = bucketKeys.map((_, index) => ({ label: labels[index], ai: 0, fallback: 0 }))
  events.forEach((event) => {
    const index = bucketIndex(event.created_at)
    if (index < 0) return
    if (event.mode === 'ai') chatbotUsage[index].ai += 1
    else chatbotUsage[index].fallback += 1
  })

  const responseTimes = bucketKeys.map((_, index) => ({ label: labels[index], hours: 0 }))
  let responseHoursSum = 0
  let responseCount = 0
  conversations.forEach((conversation) => {
    const created = new Date(conversation.created_at).getTime()
    const updated = new Date(conversation.updated_at).getTime()
    if (Number.isNaN(created) || Number.isNaN(updated) || updated <= created) return
    const hours = (updated - created) / 3_600_000
    const index = bucketIndex(conversation.created_at)
    if (index >= 0) responseTimes[index].hours = Math.round(hours * 10) / 10
    responseHoursSum += hours
    responseCount += 1
  })

  const sentTotal = recipients.filter((recipient) => recipient.status === 'enviado').length
    + scheduled.filter((message) => message.status === 'enviado' || message.sent_at).length

  return {
    chatVolume,
    delivery,
    chatbotUsage,
    responseTimes,
    totals: {
      conversations: conversations.length,
      sent: sentTotal,
      pending: recipients.filter((recipient) => recipient.status !== 'enviado').length
        + scheduled.filter((message) => message.status === 'pendiente').length,
      aiReplies: events.filter((event) => event.mode === 'ai').length,
      fallbackReplies: events.filter((event) => event.mode !== 'ai').length,
      avgResponseHours: responseCount > 0 ? Math.round((responseHoursSum / responseCount) * 10) / 10 : null,
    },
  }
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
