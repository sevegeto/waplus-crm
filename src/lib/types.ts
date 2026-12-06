export type Contact = {
  id: string
  name: string
  phone: string
  email: string | null
  company: string | null
  tags: string[]
  notes: string | null
  stage: string
  created_at: string
}

export type Conversation = {
  id: string
  contact_id: string | null
  title: string
  last_message: string
  status: string
  created_at: string
  updated_at: string
}

export type Broadcast = {
  id: string
  name: string
  message: string
  status: string
  created_at: string
  broadcast_recipients?: { status: string }[]
}

export type MessageTemplate = {
  id: string
  name: string
  content: string
  created_at: string
}

export type AiChatbotSettings = {
  id: string
  enabled: boolean
  language: string
  role: string
  custom_role: string
  default_reply: string
  knowledge_base: string
  created_at: string
  updated_at: string
}

export type ScheduledMessage = {
  id: string
  contact_id: string | null
  content: string
  scheduled_at: string
  frequency: string
  status: string
  created_at: string
}

export type AutoReply = {
  id: string
  name: string
  trigger_type: string
  keywords: string[]
  response: string
  is_active: boolean
  created_at: string
}

export type ContactCard = {
  id: string
  contact_id: string
  lead_source: string | null
  follow_up_date: string | null
  interest_level: string
  details: Record<string, unknown>
  created_at: string
}

export type GroupLink = {
  id: string
  name: string
  url: string
  created_at: string
}

export type WhatsAppMessage = {
  id: string
  contact_id: string | null
  phone: string
  direction: 'entrante' | 'saliente'
  content: string
  source: string
  created_at: string
}

export type MessageThread = {
  phone: string
  name: string
  contactId: string | null
  messages: WhatsAppMessage[]
  lastAt: string
  lastDirection: 'entrante' | 'saliente'
  lastContent: string
}
