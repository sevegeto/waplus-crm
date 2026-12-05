import { useEffect, useState } from 'react'
import { CalendarClock, Clock, FileText, Plus, Repeat, Trash2, X } from 'lucide-react'
import type { Contact, MessageTemplate, ScheduledMessage } from '@/lib/types'
import { createScheduledMessage, deleteScheduledMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/utils'

const FREQUENCIES = ['una_vez', 'diaria', 'semanal', 'mensual'] as const
const FREQ_LABELS: Record<string, string> = {
  una_vez: 'Una vez',
  diaria: 'Diaria',
  semanal: 'Semanal',
  mensual: 'Mensual',
}

type Props = {
  scheduled: ScheduledMessage[]
  contacts: Contact[]
  templates: MessageTemplate[]
  onChanged: () => void
}

export default function Scheduler({ scheduled, contacts, templates, onChanged }: Props) {
  const [showForm, setShowForm] = useState(false)
  const [contactId, setContactId] = useState('')
  const [content, setContent] = useState('')
  const [when, setWhen] = useState('')
  const [frequency, setFrequency] = useState<string>('una_vez')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (showForm) {
      setContactId('')
      setContent('')
      setWhen('')
      setFrequency('una_vez')
      setError('')
    }
  }, [showForm])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!content.trim() || !when) {
      setError('El mensaje y la fecha/hora son obligatorios.')
      return
    }
    setSaving(true)
    try {
      await createScheduledMessage({
        contact_id: contactId || null,
        content: content.trim(),
        scheduled_at: new Date(when).toISOString(),
        frequency,
        status: 'pendiente',
      })
      setShowForm(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al programar')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este mensaje programado?')) return
    try {
      await deleteScheduledMessage(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  const pending = scheduled.filter((s) => s.status === 'pendiente')
  const others = scheduled.filter((s) => s.status !== 'pendiente')

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Programar mensaje
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <div className="grid gap-3">
        {scheduled.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400">
            No hay mensajes programados. Programa uno para llegar a tus contactos en el momento
            exacto.
          </div>
        )}
        {pending.map((s) => {
          const contact = contacts.find((c) => c.id === s.contact_id)
          return (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-start gap-3"
            >
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-[200px]">
                <p className="text-sm text-slate-800">{s.content}</p>
                <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {formatDateTime(s.scheduled_at)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Repeat className="w-3.5 h-3.5" /> {FREQ_LABELS[s.frequency] ?? s.frequency}
                  </span>
                  <span>{contact ? `Para: ${contact.name || contact.phone}` : 'Sin contacto'}</span>
                </div>
              </div>
              <button
                onClick={() => handleDelete(s.id)}
                title="Eliminar"
                className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )
        })}
        {others.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-slate-500 mb-2">Historial</h4>
            <div className="grid gap-2">
              {others.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-2 text-sm text-slate-500 flex justify-between items-center"
                >
                  <span className="line-clamp-1">{s.content}</span>
                  <span className="text-xs text-slate-400">{formatDateTime(s.scheduled_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Programar mensaje</h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <select
                value={contactId}
                onChange={(e) => setContactId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Sin contacto específico</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || c.phone}
                  </option>
                ))}
              </select>
              {templates.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <select
                    value=""
                    onChange={(e) => {
                      const t = templates.find((tpl) => tpl.id === e.target.value)
                      if (t) setContent(t.content)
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
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Mensaje"
                rows={4}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
              <label className="block">
                <span className="text-xs text-slate-500">Fecha y hora de envío</span>
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Frecuencia</span>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {FREQ_LABELS[f]}
                    </option>
                  ))}
                </select>
              </label>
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
                  {saving ? 'Programando...' : 'Programar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
