import { useMemo, useState } from 'react'
import { Bot, Trash2, Zap } from 'lucide-react'
import type { AutoReply } from '@/lib/types'
import { createAutoReply, deleteAutoReply, updateAutoReply } from '@/lib/api'

type Props = {
  autoReplies: AutoReply[]
  onChanged: () => void
}

export default function AutoReplies({ autoReplies, onChanged }: Props) {
  const [name, setName] = useState('')
  const [keywords, setKeywords] = useState('')
  const [response, setResponse] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const activeCount = useMemo(() => autoReplies.filter((r) => r.is_active).length, [autoReplies])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !response.trim()) {
      setError('El nombre y la respuesta son obligatorios.')
      return
    }
    setSaving(true)
    try {
      await createAutoReply({
        name: name.trim(),
        trigger_type: 'palabras_clave',
        keywords: keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        response: response.trim(),
        is_active: true,
      })
      setName('')
      setKeywords('')
      setResponse('')
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la regla')
    } finally {
      setSaving(false)
    }
  }

  async function toggle(r: AutoReply) {
    try {
      await updateAutoReply(r.id, { is_active: !r.is_active })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar')
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta regla?')) return
    try {
      await deleteAutoReply(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 font-medium text-slate-800 mb-1">
          <Zap className="w-4 h-4 text-amber-500" /> Nueva regla de respuesta automática
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Cuando un mensaje contenga alguna de las palabras clave, tu asistente enviará la
          respuesta automáticamente.
        </p>
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre de la regla (ej. Horario de atención)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="Palabras clave separadas por comas (ej. precio, costo, tarifa)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <textarea
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Respuesta automática a enviar"
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Crear regla'}
          </button>
        </form>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-medium text-slate-800">
            <Bot className="w-4 h-4 text-emerald-600" /> Reglas activas
          </h3>
          <span className="text-xs text-slate-400">
            {activeCount} de {autoReplies.length} activas
          </span>
        </div>
        {autoReplies.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400">
            Aún no hay reglas de respuesta automática.
          </div>
        )}
        {autoReplies.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-medium text-slate-800">{r.name}</h4>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    r.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {r.is_active ? 'Activa' : 'Pausada'}
                </span>
              </div>
              {r.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {r.keywords.map((k) => (
                    <span
                      key={k}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-sm text-slate-600 mt-1">{r.response}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => toggle(r)}
                title={r.is_active ? 'Pausar' : 'Activar'}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  r.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    r.is_active ? 'translate-x-[22px]' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <button
                onClick={() => handleDelete(r.id)}
                title="Eliminar"
                className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
