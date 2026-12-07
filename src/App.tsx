import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  FileText,
  Home,
  Link2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Puzzle,
  KanbanSquare,
  RefreshCw,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react'
import Auth from '@/components/Auth'
import AiChatbot from '@/components/AiChatbot'
import Analytics from '@/components/Analytics'
import Dashboard from '@/components/Dashboard'
import Contacts from '@/components/Contacts'
import Pipeline from '@/components/Pipeline'
import Conversations from '@/components/Conversations'
import Broadcasts from '@/components/Broadcasts'
import Scheduler from '@/components/Scheduler'
import AutoReplies from '@/components/AutoReplies'
import MessageTemplates from '@/components/MessageTemplates'
import GroupLinks from '@/components/GroupLinks'
import IntegrationCenter from '@/components/IntegrationCenter'
import Settings from '@/components/Settings'
import { supabase } from '@/lib/supabase'
import {
  getAiChatbotSettings,
  getAutoReplies,
  getBroadcasts,
  getContacts,
  getGroupLinks,
  getMessageTemplates,
  getMessageThreads,
  getScheduledMessages,
} from '@/lib/api'
import type {
  AiChatbotSettings,
  AutoReply,
  Broadcast,
  Contact,
  GroupLink,
  MessageTemplate,
  MessageThread,
  ScheduledMessage,
} from '@/lib/types'

type TabId =
  | 'dashboard'
  | 'analytics'
  | 'contacts'
  | 'pipeline'
  | 'conversations'
  | 'broadcasts'
  | 'scheduler'
  | 'autoreplies'
  | 'chatbot'
  | 'templates'
  | 'integrations'
  | 'grouplinks'
  | 'settings'

type NavItem = { id: TabId; label: string; icon: typeof Home }

type NavSection = { label: string; items: NavItem[] }

const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Principal',
    items: [
      { id: 'dashboard', label: 'Inicio', icon: Home },
      { id: 'analytics', label: 'Estadísticas', icon: BarChart3 },
    ],
  },
  {
    label: 'Gestión',
    items: [
      { id: 'contacts', label: 'Contactos', icon: Users },
      { id: 'pipeline', label: 'Pipeline', icon: KanbanSquare },
      { id: 'conversations', label: 'Conversaciones', icon: MessageSquare },
      { id: 'broadcasts', label: 'Difusiones', icon: Megaphone },
      { id: 'scheduler', label: 'Programador', icon: CalendarClock },
    ],
  },
  {
    label: 'Automatización',
    items: [
      { id: 'autoreplies', label: 'Respuestas automáticas', icon: Bot },
      { id: 'chatbot', label: 'Chatbot IA', icon: MessageCircle },
      { id: 'templates', label: 'Plantillas', icon: FileText },
    ],
  },
  {
    label: 'Conexiones',
    items: [
      { id: 'integrations', label: 'Centro de integración', icon: Puzzle },
      { id: 'grouplinks', label: 'Enlaces de grupos', icon: Link2 },
    ],
  },
  {
    label: 'Cuenta',
    items: [{ id: 'settings', label: 'Ajustes', icon: SettingsIcon }],
  },
]

export default function App() {
  const [session, setSession] = useState<{ email?: string } | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [tab, setTab] = useState<TabId>('dashboard')
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const [contacts, setContacts] = useState<Contact[]>([])
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([])
  const [scheduled, setScheduled] = useState<ScheduledMessage[]>([])
  const [autoReplies, setAutoReplies] = useState<AutoReply[]>([])
  const [groupLinks, setGroupLinks] = useState<GroupLink[]>([])
  const [templates, setTemplates] = useState<MessageTemplate[]>([])
  const [aiSettings, setAiSettings] = useState<AiChatbotSettings | null>(null)
  const [threads, setThreads] = useState<MessageThread[]>([])
  const [threadsLoading, setThreadsLoading] = useState(false)
  const [threadsError, setThreadsError] = useState('')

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
      const [c, b, s, ar, gl, mt, ai] = await Promise.all([
        getContacts(),
        getBroadcasts(),
        getScheduledMessages(),
        getAutoReplies(),
        getGroupLinks(),
        getMessageTemplates(),
        getAiChatbotSettings(),
      ])
      setContacts(c)
      setBroadcasts(b)
      setScheduled(s)
      setAutoReplies(ar)
      setGroupLinks(gl)
      setTemplates(mt)
      setAiSettings(ai)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error al cargar los datos')
    } finally {
      setRefreshing(false)
    }
  }, [])

  const loadThreads = useCallback(async () => {
    setThreadsLoading(true)
    setThreadsError('')
    try {
      setThreads(await getMessageThreads())
    } catch (err) {
      setThreadsError(err instanceof Error ? err.message : 'Error al cargar los chats')
    } finally {
      setThreadsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (session) loadAll()
  }, [session, loadAll])

  useEffect(() => {
    if (!session) return
    loadThreads()
    const interval = setInterval(loadThreads, 20_000)
    return () => clearInterval(interval)
  }, [session, loadThreads])

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <MessageCircle className="w-8 h-8 text-emerald-400 animate-pulse" />
      </div>
    )
  }

  if (!session) {
    return <Auth onSignedIn={() => setSession({})} />
  }

  const userEmail = session.email ?? ''
  const openTab = (nextTab: TabId) => {
    setTab(nextTab)
    setMobileMenuOpen(false)
  }
  const openTasks = threads.filter((thread) => thread.lastDirection === 'entrante').length
  const pendingScheduled = scheduled.filter((item) => item.status === 'pendiente').length

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-4 px-4 lg:px-6">
          <button
            onClick={() => setMobileMenuOpen((value) => !value)}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Abrir menú"
          >
            <MessageSquare className="h-5 w-5" />
          </button>
          <button onClick={() => openTab('dashboard')} className="flex items-center gap-3 text-left">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold tracking-tight text-white">WAPlus CRM</span>
              <span className="hidden text-[10px] uppercase tracking-[0.2em] text-slate-500 sm:block">WhatsApp workspace</span>
            </span>
          </button>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => window.open('https://web.whatsapp.com', '_blank')}
              className="hidden items-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 sm:flex"
            >
              <MessageCircle className="h-4 w-4" /> Abrir WhatsApp Web
            </button>
            <button
              onClick={loadAll}
              title="Actualizar datos"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen((value) => !value)}
                title="Notificaciones"
                className="relative rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {(openTasks > 0 || pendingScheduled > 0) && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-400" />
                )}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-12 w-72 rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
                  <p className="text-sm font-semibold text-white">Actividad pendiente</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {openTasks} chats esperan respuesta y {pendingScheduled} mensajes están programados.
                  </p>
                  <button
                    onClick={() => openTab(openTasks > 0 ? 'conversations' : 'scheduler')}
                    className="mt-3 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    Revisar ahora
                  </button>
                </div>
              )}
            </div>
            <span className="hidden max-w-48 truncate text-xs text-slate-400 md:block">{userEmail}</span>
            <button className="hidden items-center gap-1 rounded-lg border border-slate-800 px-2 py-2 text-xs text-slate-400 hover:text-white md:flex">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-400 font-bold text-slate-950">
                {(userEmail[0] ?? 'U').toUpperCase()}
              </span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1500px] gap-6 px-4 py-5 lg:px-6">
        <aside
          className={`${mobileMenuOpen ? 'block' : 'hidden'} fixed inset-x-4 top-20 z-30 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-3 shadow-2xl lg:sticky lg:top-21 lg:block lg:h-[calc(100vh-7rem)] lg:w-60 lg:shrink-0 lg:rounded-xl lg:border-slate-800 lg:bg-slate-900 lg:shadow-none`}
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-800 px-2 pb-4 lg:hidden">
            <span className="text-sm font-semibold text-white">Menú principal</span>
            <button onClick={() => setMobileMenuOpen(false)} className="text-xs text-slate-400">Cerrar</button>
          </div>
          <nav className="space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.label}>
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {section.label}
                </p>
                <div className="space-y-1">
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => openTab(item.id)}
                      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                        tab === item.id
                          ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/10'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {item.id === 'chatbot' && aiSettings?.enabled && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="mt-8 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-xs font-semibold text-emerald-300">Conector activo</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Deja WhatsApp Web abierto para procesar envíos programados.</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {loadError && (
            <div className="mb-5 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
              {loadError}
              <button onClick={loadAll} className="ml-2 font-medium underline hover:text-white">Reintentar</button>
            </div>
          )}
          {tab === 'dashboard' && (
            <Dashboard
              contacts={contacts}
              threads={threads}
              broadcasts={broadcasts}
              scheduled={scheduled}
              autoReplies={autoReplies}
              aiEnabled={Boolean(aiSettings?.enabled)}
              onNavigate={(nextTab) => openTab(nextTab)}
            />
          )}
          {tab === 'analytics' && <Analytics />}
          {tab === 'contacts' && <Contacts contacts={contacts} onChanged={loadAll} onOpenChat={(phone) => window.open(`https://wa.me/${phone}`, '_blank')} />}
          {tab === 'pipeline' && <Pipeline contacts={contacts} onChanged={loadAll} />}
          {tab === 'conversations' && (
            <Conversations threads={threads} loading={threadsLoading} error={threadsError} onRefresh={loadThreads} />
          )}
          {tab === 'broadcasts' && <Broadcasts broadcasts={broadcasts} contacts={contacts} templates={templates} onChanged={loadAll} />}
          {tab === 'scheduler' && <Scheduler scheduled={scheduled} contacts={contacts} templates={templates} onChanged={loadAll} />}
          {tab === 'autoreplies' && <AutoReplies autoReplies={autoReplies} onChanged={loadAll} />}
          {tab === 'chatbot' && <AiChatbot settings={aiSettings} onChanged={loadAll} />}
          {tab === 'templates' && <MessageTemplates templates={templates} onChanged={loadAll} />}
          {tab === 'integrations' && <IntegrationCenter aiEnabled={Boolean(aiSettings?.enabled)} onNavigate={(nextTab) => openTab(nextTab)} />}
          {tab === 'grouplinks' && <GroupLinks groupLinks={groupLinks} onChanged={loadAll} />}
          {tab === 'settings' && <Settings userEmail={userEmail} onSignOut={async () => { await supabase.auth.signOut(); setSession(null) }} />}

        </main>
      </div>
    </div>
  )
}
