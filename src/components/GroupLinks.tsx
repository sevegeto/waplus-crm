import { useMemo, useState } from 'react'
import { Check, Link2, MessageCircle, Trash2 } from 'lucide-react'
import type { GroupLink } from '@/lib/types'
import { createGroupLink, deleteGroupLink } from '@/lib/api'

type Props = {
  groupLinks: GroupLink[]
  onChanged: () => void
}

export default function GroupLinks({ groupLinks, onChanged }: Props) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const merged = useMemo(
    () => groupLinks.map((g) => g.url.trim()).filter(Boolean).join(' '),
    [groupLinks],
  )

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !url.trim()) {
      setError('El nombre y el enlace son obligatorios.')
      return
    }
    if (!/^https:\/\/chat\.whatsapp\.com\//.test(url.trim())) {
      setError('El enlace debe ser de un grupo de WhatsApp (https://chat.whatsapp.com/...).')
      return
    }
    setSaving(true)
    try {
      await createGroupLink({ name: name.trim(), url: url.trim() })
      setName('')
      setUrl('')
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este enlace?')) return
    try {
      await deleteGroupLink(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  async function copyMerged() {
    try {
      await navigator.clipboard.writeText(merged)
      setCopied('merged')
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setError('No se pudo copiar al portapapeles')
    }
  }

  async function copyOne(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(url)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setError('No se pudo copiar al portapapeles')
    }
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
      >
        <h3 className="flex items-center gap-2 font-medium text-slate-800">
          <Link2 className="w-4 h-4 text-emerald-600" /> Fusionar enlaces de grupos
        </h3>
        <p className="text-xs text-slate-500">
          Guarda los enlaces de invitación de tus grupos y compártelos todos juntos en un solo
          texto.
        </p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre del grupo"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://chat.whatsapp.com/..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
        >
          {saving ? 'Guardando...' : 'Agregar enlace'}
        </button>
      </form>

      {groupLinks.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-slate-700">
              Enlace fusionado ({groupLinks.length} grupos)
            </h4>
            <button
              onClick={copyMerged}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
            >
              {copied === 'merged' ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Copiado
                </>
              ) : (
                'Copiar todos'
              )}
            </button>
          </div>
          <pre className="whitespace-pre-wrap text-xs text-slate-600 bg-slate-50 rounded-lg p-3 max-h-40 overflow-y-auto">
            {merged}
          </pre>
        </div>
      )}

      <div className="grid gap-2">
        {groupLinks.map((g) => (
          <div
            key={g.id}
            className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex items-center gap-3"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800">{g.name}</p>
              <p className="text-xs text-slate-400 truncate">{g.url}</p>
            </div>
            <button
              onClick={() => copyOne(g.url)}
              title="Copiar"
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            >
              {copied === g.url ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Link2 className="w-4 h-4" />
              )}
            </button>
            <a
              href={g.url}
              target="_blank"
              rel="noreferrer"
              title="Abrir grupo"
              className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
            <button
              onClick={() => handleDelete(g.id)}
              title="Eliminar"
              className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {groupLinks.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-400">
          Agrega enlaces de invitación de tus grupos para fusionarlos y compartirlos fácilmente.
        </div>
      )}

    </div>
  )
}
