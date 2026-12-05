import { useState } from 'react'
import { MessageSquare, Plus, Trash2, X } from 'lucide-react'
import type { Contact, Conversation } from '@/lib/types'
import { createConversation, deleteConversation, updateConversation } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'

const STATUSES = ['no_leido', 'pendiente_respuesta', 'requiere_mi_respuesta', 'resuelto'] as const
const STATUS_LABELS: Record<string, string> = {
  no_leido: 'No leído',
  pendiente_respuesta: 'Pendiente de respuesta',
  requiere_mi_respuesta: 'Requiere mi respuesta',
  resuelto: 'Resuelto',
}

const STATUS_STYLES: Record<string, string> = {
  no_leido: 'bg-red-100 text-red-700',
  pendiente_respuesta: 'bg-amber-100 text-amber-700',
  requiere_mi_respuesta: 'bg-blue-100 text-blue-700',
  resuelto: 'bg-emerald-100 text-emerald-700',
}

type Props = {
  conversations: Conversation[]
  contacts: Contact[]
  onChanged: () => void
}

export default function Conversations({ conversations, contacts, onChanged }: Props) {
  const [filter, setFilter] = useState<string>('todos')
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [lastMessage, setLastMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const filtered = conversations.filter((c) => filter === 'todos' || c.status === filter)

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!title.trim() || !lastMessage.trim()) {
      setError('El asunto y el mensaje son obligatorios.')
      return
    }
    setSaving(true)
    try {
      await createConversation({ title: title.trim(), last_message: lastMessage.trim() })
      setShowForm(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la conversación')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(c: Conversation, status: string) {
    try {
      await updateConversation(c.id, { status })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar')
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta conversación?')) return
    try {
      await deleteConversation(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {['todos', ...STATUSES].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filter === s
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {s === 'todos' ? 'Todas' : STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Registrar conversación
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <div className="grid gap-2">
        {filtered.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400">
            No hay conversaciones en esta categoría.
          </div>
        )}
        {filtered.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-start gap-3"
          >
            <div className="p-2 rounded-lg bg-slate-100 text-slate-500">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-[200px]">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-medium text-slate-800">{c.title}</h4>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[c.status] ?? 'bg-slate-100 text-slate-600'}`}
                >
                  {STATUS_LABELS[c.status] ?? c.status}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-1">{c.last_message}</p>
              <p className="text-xs text-slate-400 mt-1">{formatDateTime(c.updated_at)}</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={c.status}
                onChange={(e) => handleStatus(c, e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <button
                onClick={() => handleDelete(c.id)}
                title="Eliminar"
                className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Registrar conversación</h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Asunto o nombre del chat"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
              <textarea
                value={lastMessage}
                onChange={(e) => setLastMessage(e.target.value)}
                placeholder="Último mensaje o resumen de la conversación"
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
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
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
