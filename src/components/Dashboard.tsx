import { useMemo } from 'react'
import { BarChart3, Bot, CalendarClock, Megaphone, MessageSquare, Users } from 'lucide-react'
import type { AutoReply, Broadcast, Contact, Conversation, ScheduledMessage } from '@/lib/types'

type Props = {
  contacts: Contact[]
  conversations: Conversation[]
  broadcasts: Broadcast[]
  scheduled: ScheduledMessage[]
  autoReplies: AutoReply[]
}

const STAGE_LABELS: Record<string, string> = {
  nuevo: 'Nuevos',
  seguimiento: 'En seguimiento',
  cliente: 'Clientes',
  inactivo: 'Inactivos',
}

const STAGE_COLORS: Record<string, string> = {
  nuevo: 'bg-blue-500',
  seguimiento: 'bg-amber-500',
  cliente: 'bg-emerald-500',
  inactivo: 'bg-slate-400',
}

export default function Dashboard({
  contacts,
  conversations,
  broadcasts,
  scheduled,
  autoReplies,
}: Props) {
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { nuevo: 0, seguimiento: 0, cliente: 0, inactivo: 0 }
    contacts.forEach((c) => {
      counts[c.stage] = (counts[c.stage] ?? 0) + 1
    })
    return counts
  }, [contacts])

  const pendingConversations = conversations.filter((c) => c.status !== 'resuelto').length
  const activeRules = autoReplies.filter((r) => r.is_active).length
  const pendingScheduled = scheduled.filter((s) => s.status === 'pendiente').length

  const stats = [
    { label: 'Contactos', value: contacts.length, icon: Users, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Conversaciones abiertas', value: pendingConversations, icon: MessageSquare, color: 'bg-blue-50 text-blue-600' },
    { label: 'Difusiones', value: broadcasts.length, icon: Megaphone, color: 'bg-amber-50 text-amber-600' },
    { label: 'Mensajes programados', value: pendingScheduled, icon: CalendarClock, color: 'bg-violet-50 text-violet-600' },
    { label: 'Reglas activas', value: activeRules, icon: Bot, color: 'bg-teal-50 text-teal-600' },
  ]

  const maxStage = Math.max(1, ...Object.values(stageCounts))

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className={`inline-flex p-2 rounded-lg ${s.color} mb-2`}>
              <s.icon className="w-5 h-5" />
            </div>
            <p className="text-2xl font-semibold text-slate-800">{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 font-medium text-slate-800 mb-4">
          <BarChart3 className="w-4 h-4 text-emerald-600" /> Estado de seguimiento de clientes
        </h3>
        <div className="space-y-3">
          {Object.keys(STAGE_LABELS).map((stage) => (
            <div key={stage}>
              <div className="flex justify-between text-xs text-slate-600 mb-1">
                <span>{STAGE_LABELS[stage]}</span>
                <span>{stageCounts[stage]}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${STAGE_COLORS[stage]} transition-all`}
                  style={{ width: `${(stageCounts[stage] / maxStage) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
