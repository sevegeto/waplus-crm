import { useEffect, useState } from 'react'
import { BarChart3, FileText, Megaphone, Plus, Send, Trash2, Users, X } from 'lucide-react'
import type { Broadcast, Contact, MessageTemplate } from '@/lib/types'
import { createBroadcast, deleteBroadcast, getBroadcastStats, updateBroadcast, type BroadcastStats } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'

type Props = {
  broadcasts: Broadcast[]
  contacts: Contact[]
  templates: MessageTemplate[]
  onChanged: () => void
}

export default function Broadcasts({ broadcasts, contacts, templates, onChanged }: Props) {
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [statsFor, setStatsFor] = useState<Broadcast | null>(null)
  const [stats, setStats] = useState<BroadcastStats | null>(null)

  useEffect(() => {
    if (showForm) {
      setName('')
      setMessage('')
      setSelected(new Set())
      setError('')
      setTagFilter('')
    }
  }, [showForm])

  useEffect(() => {
    if (!statsFor) {
      setStats(null)
      return
    }
    let cancelled = false
    getBroadcastStats(statsFor.id)
      .then((s) => {
        if (!cancelled) setStats(s)
      })
      .catch(() => {
        if (!cancelled) setStats(null)
      })
    return () => {
      cancelled = true
    }
  }, [statsFor])

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    const visible = tagFilter
      ? contacts.filter((c) => c.tags.includes(tagFilter))
      : contacts
    setSelected((prev) =>
      prev.size === visible.length ? new Set() : new Set(visible.map((c) => c.id)),
    )
  }

  const allTags = Array.from(new Set(contacts.flatMap((c) => c.tags))).sort()
  const visibleContacts = tagFilter
    ? contacts.filter((c) => c.tags.includes(tagFilter))
    : contacts

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !message.trim()) {
      setError('El nombre y el mensaje son obligatorios.')
      return
    }
    if (selected.size === 0) {
      setError('Selecciona al menos un destinatario.')
      return
    }
    setSaving(true)
    try {
      await createBroadcast(
        { name: name.trim(), message: message.trim(), status: 'lista' },
        Array.from(selected),
      )
      setShowForm(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la difusión')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta difusión?')) return
    try {
      await deleteBroadcast(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  async function handleSend(b: Broadcast) {
    try {
      await updateBroadcast(b.id, { status: 'enviada' })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Nueva difusión
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <div className="grid gap-3">
        {broadcasts.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400">
            Todavía no hay difusiones. Crea una para enviar mensajes a varios contactos a la vez.
          </div>
        )}
        {broadcasts.map((b) => {
          const recipientCount = b.broadcast_recipients?.length ?? 0
          const sentCount = b.broadcast_recipients?.filter((r) => r.status === 'enviado').length ?? 0
          const percent = recipientCount > 0 ? Math.round((sentCount / recipientCount) * 100) : 0
          return (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-start gap-3"
            >
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-slate-800">{b.name}</h4>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      b.status === 'enviada'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {b.status === 'enviada' ? 'Enviada' : 'Lista'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2">{b.message}</p>
                <p className="text-xs text-slate-400 mt-1">
                  {recipientCount} destinatario(s) · {formatDateTime(b.created_at)}
                </p>
                {recipientCount > 0 && (
                  <div className="mt-2 max-w-xs">
                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                      <span>
                        {sentCount}/{recipientCount} enviados
                      </span>
                      <span>{percent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setStatsFor(b)}
                  title="Ver estadísticas"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50"
                >
                  <BarChart3 className="w-3.5 h-3.5" /> Estadísticas
                </button>
                {b.status !== 'enviada' && (
                  <button
                    onClick={() => handleSend(b)}
                    title="Enviar con la extensión"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                  >
                    <Send className="w-3.5 h-3.5" /> Enviar
                  </button>
                )}
                <button
                  onClick={() => handleDelete(b.id)}
                  title="Eliminar"
                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {statsFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">{statsFor.name}</h3>
              <button
                onClick={() => setStatsFor(null)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-3">
                <p className="text-2xl font-semibold text-slate-800">{stats?.total ?? '—'}</p>
                <p className="text-xs text-slate-500">Destinatarios</p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2 py-3">
                <p className="text-2xl font-semibold text-emerald-700">{stats?.sent ?? '—'}</p>
                <p className="text-xs text-emerald-600">Enviados</p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-2 py-3">
                <p className="text-2xl font-semibold text-amber-700">{stats?.pending ?? '—'}</p>
                <p className="text-xs text-amber-600">Pendientes</p>
              </div>
            </div>
            <button
              onClick={() => setStatsFor(null)}
              className="mt-5 w-full px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-900"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Nueva difusión</h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre de la campaña"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {templates.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <select
                    value=""
                    onChange={(e) => {
                      const t = templates.find((tpl) => tpl.id === e.target.value)
                      if (t) setMessage(t.content)
                    }}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">Usar una plantilla...</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Mensaje a enviar"
                rows={4}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {allTags.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-slate-500">Filtrar por etiqueta:</span>
                  <select
                    value={tagFilter}
                    onChange={(e) => {
                      setTagFilter(e.target.value)
                      setSelected(new Set())
                    }}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">Todas las etiquetas</option>
                    {allTags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="rounded-lg border border-slate-200">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-t-lg">
                  <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                    <Users className="w-4 h-4" /> Destinatarios ({selected.size}/{visibleContacts.length})
                  </span>
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="text-xs text-emerald-600 font-medium hover:underline"
                  >
                    {selected.size === visibleContacts.length && visibleContacts.length > 0
                      ? 'Quitar todos'
                      : 'Seleccionar todos'}
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {visibleContacts.length === 0 && (
                    <p className="px-3 py-4 text-sm text-slate-400">
                      No hay contactos que coincidan con este filtro.
                    </p>
                  )}
                  {visibleContacts.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(c.id)}
                        onChange={() => toggle(c.id)}
                        className="accent-emerald-600"
                      />
                      <span className="font-medium text-slate-700">{c.name || c.phone}</span>
                      <span className="text-slate-400 text-xs">{c.phone}</span>
                    </label>
                  ))}
                </div>
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar difusión'}
                </button>
              </div>
            </form>
            <p className="mt-3 text-xs text-slate-400">
              Al pulsar "Enviar" se abrirá WhatsApp con cada destinatario para completar el envío de
              forma segura dentro de tu propia cuenta.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
