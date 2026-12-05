import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Bot,
  CalendarClock,
  FileText,
  Link2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Users,
} from 'lucide-react'
import Auth from '@/components/Auth'
import Dashboard from '@/components/Dashboard'
import Contacts from '@/components/Contacts'
import Conversations from '@/components/Conversations'
import Broadcasts from '@/components/Broadcasts'
import Scheduler from '@/components/Scheduler'
import AutoReplies from '@/components/AutoReplies'
import MessageTemplates from '@/components/MessageTemplates'
import GroupLinks from '@/components/GroupLinks'
import Settings from '@/components/Settings'
import { supabase } from '@/lib/supabase'
import {
  getAutoReplies,
  getBroadcasts,
  getContacts,
  getConversations,
  getGroupLinks,
  getMessageTemplates,
  getScheduledMessages,
} from '@/lib/api'
import type {
  AutoReply,
  Broadcast,
  Contact,
  Conversation,
  GroupLink,
  MessageTemplate,
  ScheduledMessage,
} from '@/lib/types'

type TabId =
  | 'dashboard'
  | 'contacts'
  | 'conversations'
  | 'broadcasts'
  | 'scheduler'
  | 'autoreplies'
  | 'templates'
  | 'grouplinks'
  | 'settings'

const TABS: { id: TabId; label: string; icon: typeof Users }[] = [
  { id: 'dashboard', label: 'Panel', icon: BarChart3 },
  { id: 'contacts', label: 'Contactos', icon: Users },
  { id: 'conversations', label: 'Conversaciones', icon: MessageSquare },
  { id: 'broadcasts', label: 'Difusiones', icon: Megaphone },
  { id: 'scheduler', label: 'Programador', icon: CalendarClock },
  { id: 'autoreplies', label: 'Respuestas automáticas', icon: Bot },
  { id: 'templates', label: 'Plantillas', icon: FileText },
  { id: 'grouplinks', label: 'Enlaces de grupos', icon: Link2 },
  { id: 'settings', label: 'Ajustes', icon: Users },
]

export default function App() {
  const [session, setSession] = useState<{ email?: string } | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [tab, setTab] = useState<TabId>('dashboard')
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [contacts, setContacts] = useState<Contact[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([])
  const [scheduled, setScheduled] = useState<ScheduledMessage[]>([])
  const [autoReplies, setAutoReplies] = useState<AutoReply[]>([])
  const [groupLinks, setGroupLinks] = useState<GroupLink[]>([])
  const [templates, setTemplates] = useState<MessageTemplate[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? { email: data.session.user.email } : null)
      setLoadingSession(false)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s ? { email: s.user.email } : null)
    })
    return () => subscription.unsubscribe()
  }, [])

  const loadAll = useCallback(async () => {
    setRefreshing(true)
    setLoadError('')
    try {
      const [c, conv, b, s, ar, gl, mt] = await Promise.all([
        getContacts(),
        getConversations(),
        getBroadcasts(),
        getScheduledMessages(),
        getAutoReplies(),
        getGroupLinks(),
        getMessageTemplates(),
      ])
      setContacts(c)
      setConversations(conv)
      setBroadcasts(b)
      setScheduled(s)
      setAutoReplies(ar)
      setGroupLinks(gl)
      setTemplates(mt)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error al cargar los datos')
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (session) loadAll()
  }, [session, loadAll])

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <MessageCircle className="w-8 h-8 text-emerald-600 animate-pulse" />
      </div>
    )
  }

  if (!session) {
    return <Auth onSignedIn={() => setSession({})} />
  }

  const userEmail = session.email ?? ''

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-3">
          <div className="flex items-center gap-2 mr-auto">
            <div className="p-1.5 rounded-lg bg-emerald-600 text-white">
              <MessageCircle className="w-5 h-5" />
            </div>
            <span className="font-semibold text-slate-800">WAPlus CRM</span>
            <span className="hidden sm:inline rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-xs font-medium">
              Gratis
            </span>
          </div>
          <button
            onClick={loadAll}
            title="Actualizar datos"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <span className="hidden md:inline text-sm text-slate-500">{userEmail}</span>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 flex gap-6">
        <nav
          className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block fixed lg:static inset-x-4 top-16 z-30 lg:z-auto bg-white lg:bg-transparent rounded-xl lg:rounded-none shadow-lg lg:shadow-none border lg:border-0 border-slate-200 lg:w-56 shrink-0`}
        >
          <div className="p-2 lg:p-0 lg:space-y-1 lg:sticky lg:top-20 flex lg:flex-col gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id)
                  setMobileMenuOpen(false)
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <t.icon className="w-4 h-4" />
                {t.label}
              </button>
            ))}
          </div>
        </nav>

        <main className="flex-1 min-w-0">
          {loadError && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
              {loadError}
              <button
                onClick={loadAll}
                className="ml-2 underline font-medium hover:text-red-800"
              >
                Reintentar
              </button>
            </div>
          )}
          {tab === 'dashboard' && (
            <Dashboard
              contacts={contacts}
              conversations={conversations}
              broadcasts={broadcasts}
              scheduled={scheduled}
              autoReplies={autoReplies}
            />
          )}
          {tab === 'contacts' && (
            <Contacts
              contacts={contacts}
              onChanged={loadAll}
              onOpenChat={(phone) => window.open(`https://wa.me/${phone}`, '_blank')}
            />
          )}
          {tab === 'conversations' && (
            <Conversations conversations={conversations} onChanged={loadAll} />
          )}
          {tab === 'broadcasts' && (
            <Broadcasts
              broadcasts={broadcasts}
              contacts={contacts}
              templates={templates}
              onChanged={loadAll}
            />
          )}
          {tab === 'scheduler' && (
            <Scheduler
              scheduled={scheduled}
              contacts={contacts}
              templates={templates}
              onChanged={loadAll}
            />
          )}
          {tab === 'autoreplies' && <AutoReplies autoReplies={autoReplies} onChanged={loadAll} />}
          {tab === 'templates' && <MessageTemplates templates={templates} onChanged={loadAll} />}
          {tab === 'grouplinks' && <GroupLinks groupLinks={groupLinks} onChanged={loadAll} />}
          {tab === 'settings' && (
            <Settings
              userEmail={userEmail}
              onSignOut={async () => {
                await supabase.auth.signOut()
                setSession(null)
              }}
            />
          )}
        </main>
      </div>
    </div>
  )
}
