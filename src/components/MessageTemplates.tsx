import { useEffect, useState } from 'react'
import { FileText, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { MessageTemplate } from '@/lib/types'
import {
  createMessageTemplate,
  deleteMessageTemplate,
  updateMessageTemplate,
} from '@/lib/api'

type Props = {
  templates: MessageTemplate[]
  onChanged: () => void
}

export default function MessageTemplates({ templates, onChanged }: Props) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<MessageTemplate | null>(null)
  const [name, setName] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (showForm) {
      setName('')
      setContent('')
      setEditing(null)
      setError('')
    }
  }, [showForm])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !content.trim()) {
      setError('El nombre y el contenido son obligatorios.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await updateMessageTemplate(editing.id, { name: name.trim(), content: content.trim() })
      } else {
        await createMessageTemplate({ name: name.trim(), content: content.trim() })
      }
      setShowForm(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la plantilla')
    } finally {
      setSaving(false)
    }
  }

  function startEdit(t: MessageTemplate) {
    setEditing(t)
    setName(t.name)
    setContent(t.content)
    setShowForm(true)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta plantilla?')) return
    try {
      await deleteMessageTemplate(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Nueva plantilla
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {templates.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400 md:col-span-2">
            No hay plantillas todavía. Crea una para reutilizar tus mensajes en difusiones y
            mensajes programados.
          </div>
        )}
        {templates.map((t) => (
          <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-violet-50 text-violet-600">
                <FileText className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-slate-800">{t.name}</h4>
                <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap line-clamp-4">
                  {t.content}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => startEdit(t)}
                  title="Editar"
                  className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(t.id)}
                  title="Eliminar"
                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">
                {editing ? 'Editar plantilla' : 'Nueva plantilla'}
              </h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre (ej. Bienvenida clientes)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Contenido del mensaje"
                rows={5}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
