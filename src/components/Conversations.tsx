import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  ExternalLink,
  Inbox,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react'
import type { MessageThread, WhatsAppMessage } from '@/lib/types'
import { waLink, formatDateTime } from '@/lib/utils'

const SOURCE_META: Record<string, { label: string; icon: typeof Bot; classes: string }> = {
  extension: { label: 'WhatsApp', icon: MessageSquare, classes: 'bg-slate-700 text-slate-200' },
  auto_reply: { label: 'Respuesta automática', icon: Zap, classes: 'bg-amber-500/20 text-amber-300' },
  chatbot: { label: 'Chatbot IA', icon: Bot, classes: 'bg-emerald-500/20 text-emerald-300' },
  crm: { label: 'CRM', icon: Sparkles, classes: 'bg-sky-500/20 text-sky-300' },
}

const REFRESH_MS = 20_000

type Props = {
  threads: MessageThread[]
  loading: boolean
  error: string
  onRefresh: () => void
}

function needsReply(thread: MessageThread): boolean {
  return thread.lastDirection === 'entrante'
}

function sourceMeta(source: string) {
  return SOURCE_META[source] ?? SOURCE_META.extension
}

function MessageBubble({ message }: { message: WhatsAppMessage }) {
  const inbound = message.direction === 'entrante'
  const meta = sourceMeta(message.source)
  const Icon = meta.icon
  return (
    <div className={`flex ${inbound ? 'justify-start' : 'justify-end'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
          inbound
            ? 'bg-slate-800 text-slate-100 rounded-bl-sm'
            : 'bg-emerald-600 text-white rounded-br-sm'
        }`
      }
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        <div
          className={`mt-1 flex items-center gap-1.5 text-[10px] ${
            inbound ? 'text-slate-400' : 'text-emerald-100'
          }`}
        >
          <span className={`inline-flex items-center gap-1 rounded px-1 py-px ${inbound ? 'bg-slate-700/70' : 'bg-emerald-700/50'}`}>
            <Icon className="h-2.5 w-2.5" /> {meta.label}
          </span>
          <span>{formatDateTime(message.created_at)}</span>
        </div>
      </div>
    </div>
  )
}

export default function Conversations({ threads, loading, error, onRefresh }: Props) {
  const [search, setSearch] = useState('')
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return threads
    return threads.filter(
      (t) => t.name.toLowerCase().includes(q) || t.phone.includes(q.replace(/\D/g, '')) || t.lastContent.toLowerCase().includes(q),
    )
  }, [threads, search])

  const selected = filtered.find((t) => t.phone === selectedPhone) ?? filtered[0] ?? null
  const waiting = threads.filter(needsReply).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Bandeja de WhatsApp</h2>
          <p className="text-sm text-slate-400">
            {threads.length} conversaciones · {waiting} esperando tu respuesta
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Actualizar
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, teléfono o mensaje..."
          className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {threads.length === 0 && !loading ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-12 text-center">
          <Inbox className="mx-auto h-10 w-10 text-slate-600" />
          <h3 className="mt-4 font-semibold text-slate-200">Aún no hay chats registrados</h3>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-slate-400">
            Con la extensión instalada e iniciada sesión, los mensajes que recibes en WhatsApp Web se
            guardan aquí automáticamente, junto con las respuestas automáticas y del chatbot IA.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          {/* Lista de hilos */}
          <div className="max-h-[65vh] space-y-1 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900/60 p-2">
            {filtered.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-slate-500">Sin resultados.</p>
            )}
            {filtered.map((t) => (
              <button
                key={t.phone}
                onClick={() => setSelectedPhone(t.phone)}
                className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition ${
                  selected?.phone === t.phone
                    ? 'bg-emerald-500/10 ring-1 ring-emerald-500/40'
                    : 'hover:bg-slate-800/60'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-bold text-slate-200">
                  {t.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">{t.name}</span>
                    {needsReply(t) && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-400">{t.lastContent}</span>
                  <span className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                    {t.lastDirection === 'entrante' ? (
                      <ArrowDownLeft className="h-3 w-3 text-amber-400" />
                    ) : (
                      <ArrowUpRight className="h-3 w-3 text-emerald-400" />
                    )}
                    {formatDateTime(t.lastAt)}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {/* Panel de conversación */}
          <div className="flex max-h-[65vh] min-h-[420px] flex-col rounded-2xl border border-slate-800 bg-slate-900/60">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-slate-200">
                    {selected.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{selected.name}</p>
                    <p className="text-xs text-slate-500">+{selected.phone}</p>
                  </div>
                  <a
                    href={waLink(selected.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Abrir en WhatsApp
                  </a>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {selected.messages.map((m) => (
                    <MessageBubble key={m.id} message={m} />
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
                Selecciona una conversación.
              </div>
            )}
          </div>
        </div>
      )}

      {loading && threads.length > 0 && (
        <p className="text-center text-xs text-slate-500">Actualizando conversaciones...</p>
      )}
      <p className="text-center text-[11px] text-slate-600">
        La bandeja se refresca sola cada {REFRESH_MS / 1000} segundos mientras la pestaña está abierta.
      </p>
    </div>
  )
}
