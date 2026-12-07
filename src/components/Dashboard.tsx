import { useMemo } from 'react'
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  Users,
} from 'lucide-react'
import type { AutoReply, Broadcast, Contact, MessageThread, ScheduledMessage } from '@/lib/types'
import { formatDateTime } from '@/lib/utils'

type DashboardTab =
  | 'contacts'
  | 'pipeline'
  | 'conversations'
  | 'broadcasts'
  | 'scheduler'
  | 'autoreplies'
  | 'chatbot'
  | 'templates'

type Props = {
  contacts: Contact[]
  threads: MessageThread[]
  broadcasts: Broadcast[]
  scheduled: ScheduledMessage[]
  autoReplies: AutoReply[]
  aiEnabled: boolean
  onNavigate: (tab: DashboardTab) => void
}

const STAGE_LABELS: Record<string, string> = {
  nuevo: 'Nuevos',
  seguimiento: 'En seguimiento',
  cliente: 'Clientes',
  inactivo: 'Inactivos',
}

const STAGE_COLORS: Record<string, string> = {
  nuevo: 'bg-sky-400',
  seguimiento: 'bg-amber-400',
  cliente: 'bg-emerald-400',
  inactivo: 'bg-slate-500',
}

export default function Dashboard({ contacts, threads, broadcasts, scheduled, autoReplies, aiEnabled, onNavigate }: Props) {
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { nuevo: 0, seguimiento: 0, cliente: 0, inactivo: 0 }
    contacts.forEach((contact) => { counts[contact.stage] = (counts[contact.stage] ?? 0) + 1 })
    return counts
  }, [contacts])

  const waitingChats = threads.filter((thread) => thread.lastDirection === 'entrante').length
  const activeRules = autoReplies.filter((reply) => reply.is_active).length
  const pendingScheduled = scheduled.filter((item) => item.status === 'pendiente').length
  const sentMessages = broadcasts.reduce(
    (total, broadcast) => total + (broadcast.broadcast_recipients?.filter((recipient) => recipient.status === 'enviado').length ?? 0),
    0,
  )
  const recipientCount = broadcasts.reduce((total, broadcast) => total + (broadcast.broadcast_recipients?.length ?? 0), 0)
  const maxStage = Math.max(1, ...Object.values(stageCounts))
  const recentThreads = threads.slice(0, 4)

  const stats = [
    { label: 'Contactos', value: contacts.length, icon: Users, color: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' },
    { label: 'Chats sin responder', value: waitingChats, icon: MessageSquare, color: 'border-sky-400/20 bg-sky-400/10 text-sky-300' },
    { label: 'Difusiones', value: broadcasts.length, icon: Megaphone, color: 'border-amber-400/20 bg-amber-400/10 text-amber-300' },
    { label: 'Programados', value: pendingScheduled, icon: CalendarClock, color: 'border-orange-400/20 bg-orange-400/10 text-orange-300' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">Workspace</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Panel principal</h1>
          <p className="mt-1 text-sm text-slate-400">Una vista clara de tus contactos, conversaciones y automatizaciones.</p>
        </div>
        <button onClick={() => onNavigate('contacts')} className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400">
          <Plus className="h-4 w-4" /> Nuevo contacto
        </button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4 transition hover:-translate-y-0.5 hover:border-slate-700">
            <div className={`mb-5 inline-flex rounded-lg border p-2 ${stat.color}`}><stat.icon className="h-5 w-5" /></div>
            <p className="text-3xl font-bold text-white">{stat.value}</p>
            <p className="mt-1 text-xs text-slate-500">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 px-5 py-4">
          <h2 className="text-base font-semibold text-white">Acciones rápidas</h2>
          <p className="mt-1 text-xs text-slate-500">Accede a las tareas que más utilizas.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Pipeline', detail: 'Mueve contactos de etapa', icon: BarChart3, tab: 'pipeline' as const, color: 'text-sky-300' },
            { label: 'Conversaciones', detail: 'Revisa pendientes', icon: MessageSquare, tab: 'conversations' as const, color: 'text-emerald-300' },
            { label: 'Difusión', detail: 'Crea una campaña', icon: Send, tab: 'broadcasts' as const, color: 'text-amber-300' },
            { label: 'Chatbot IA', detail: aiEnabled ? 'Activo y configurado' : 'Configura tu asistente', icon: Bot, tab: 'chatbot' as const, color: 'text-orange-300' },
          ].map((action) => (
            <button key={action.label} onClick={() => onNavigate(action.tab)} className="group flex items-center gap-3 border-b border-slate-800 p-4 text-left transition hover:bg-slate-800/60 sm:nth-[odd]:border-r lg:border-b-0 lg:border-r last:border-r-0">
              <span className={`rounded-lg bg-slate-800 p-2 ${action.color}`}><action.icon className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-200">{action.label}</span><span className="mt-1 block truncate text-xs text-slate-500">{action.detail}</span></span>
              <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-emerald-400" />
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="flex items-center gap-2 text-base font-semibold text-white"><BarChart3 className="h-4 w-4 text-emerald-400" /> Seguimiento de clientes</h2><p className="mt-1 text-xs text-slate-500">Distribución actual de tu pipeline.</p></div>
            <button onClick={() => onNavigate('pipeline')} className="text-xs font-semibold text-emerald-400 hover:text-emerald-300">Abrir pipeline</button>
          </div>
          <div className="mt-6 space-y-4">
            {Object.keys(STAGE_LABELS).map((stage) => (
              <div key={stage}>
                <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-400">{STAGE_LABELS[stage]}</span><span className="font-medium text-slate-300">{stageCounts[stage]}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className={`h-full rounded-full transition-all ${STAGE_COLORS[stage]}`} style={{ width: `${(stageCounts[stage] / maxStage) * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4"><div><p className="text-xl font-bold text-white">{sentMessages}</p><p className="text-xs text-slate-500">Mensajes enviados</p></div><div><p className="text-xl font-bold text-white">{recipientCount}</p><p className="text-xs text-slate-500">Destinatarios acumulados</p></div></div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between"><div><h2 className="flex items-center gap-2 text-base font-semibold text-white"><Clock3 className="h-4 w-4 text-amber-300" /> Actividad reciente</h2><p className="mt-1 text-xs text-slate-500">Últimos chats de WhatsApp registrados.</p></div><button onClick={() => onNavigate('conversations')} className="text-xs font-semibold text-emerald-400 hover:text-emerald-300">Ver todo</button></div>
          <div className="mt-5 space-y-3">
            {recentThreads.length === 0 && <div className="rounded-lg border border-dashed border-slate-700 px-4 py-8 text-center text-xs text-slate-500">Todavía no hay chats registrados. Con la extensión activa, los mensajes aparecen aquí.</div>}
            {recentThreads.map((thread) => (
              <div key={thread.phone} className="flex items-start gap-3 rounded-lg border border-slate-800 p-3">
                <span className={`mt-0.5 rounded-md p-1.5 ${thread.lastDirection === 'entrante' ? 'bg-amber-500/10 text-amber-300' : 'bg-slate-800 text-slate-400'}`}>
                  {thread.lastDirection === 'entrante' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-slate-200">{thread.name}</p>
                    <span className="shrink-0 text-[10px] text-slate-500">{formatDateTime(thread.lastAt)}</span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-slate-500">{thread.lastContent}</p>
                </div>
                <CheckCircle2 className={`h-4 w-4 shrink-0 ${thread.lastDirection === 'saliente' ? 'text-emerald-400' : 'text-slate-600'}`} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-4"><div><p className="text-sm font-semibold text-emerald-200">Automatizaciones activas</p><p className="mt-1 text-xs text-slate-500">{activeRules} reglas de palabras clave y {aiEnabled ? 'chatbot IA encendido' : 'chatbot IA pendiente de configurar'}.</p></div><button onClick={() => onNavigate(aiEnabled ? 'autoreplies' : 'chatbot')} className="flex items-center gap-2 text-xs font-semibold text-emerald-300 hover:text-emerald-200">Administrar <ArrowRight className="h-3.5 w-3.5" /></button></div>
    </div>
  )
}
