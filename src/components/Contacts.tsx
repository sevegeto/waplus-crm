import { useEffect, useState } from 'react'
import {
  Download,
  FileUp,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import type { Contact, ContactCard } from '@/lib/types'
import {
  createContact,
  createContactsMany,
  deleteContact,
  deleteContactCard,
  getContactCards,
  updateContact,
  upsertContactCard,
} from '@/lib/api'
import {
  contactsToCsv,
  downloadCsvTemplate,
  downloadFile,
  formatDateTime,
  isValidPhone,
  parseCsvContacts,
  waLink,
} from '@/lib/utils'

const STAGES = ['nuevo', 'seguimiento', 'cliente', 'inactivo'] as const
const STAGE_LABELS: Record<string, string> = {
  nuevo: 'Nuevo',
  seguimiento: 'Seguimiento',
  cliente: 'Cliente',
  inactivo: 'Inactivo',
}

const INTEREST_LEVELS = ['bajo', 'medio', 'alto'] as const
const INTEREST_LABELS: Record<string, string> = {
  bajo: 'Bajo',
  medio: 'Medio',
  alto: 'Alto',
}

type Props = {
  contacts: Contact[]
  onChanged: () => void
  onOpenChat: (phone: string) => void
}

export default function Contacts({ contacts, onChanged, onOpenChat }: Props) {
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editing, setEditing] = useState<Contact | null>(null)
  const [error, setError] = useState('')
  const [importErrors, setImportErrors] = useState<string[]>([])
  const [importCount, setImportCount] = useState<number | null>(null)

  // Ficha ampliada (tarjeta de contacto)
  const [detail, setDetail] = useState<Contact | null>(null)
  const [cards, setCards] = useState<ContactCard[]>([])
  const [cardForm, setCardForm] = useState({
    lead_source: '',
    follow_up_date: '',
    interest_level: 'medio',
    details: '',
  })
  const [cardSaving, setCardSaving] = useState(false)

  // Formulario de contacto
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    notes: '',
    tags: '',
  })
  const [saving, setSaving] = useState(false)

  // Importación CSV
  const [parsed, setParsed] = useState<{ name: string; phone: string }[]>([])

  const [tagFilter, setTagFilter] = useState('')

  useEffect(() => {
    if (showImport) {
      setParsed([])
      setImportErrors([])
      setImportCount(null)
    }
  }, [showImport])

  const allTags = Array.from(new Set(contacts.flatMap((c) => c.tags))).sort()

  const filtered = contacts
    .filter((c) => !tagFilter || c.tags.includes(tagFilter))
    .filter((c) => {
      const q = search.toLowerCase()
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.company ?? '').toLowerCase().includes(q) ||
        (c.notes ?? '').toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      )
    })

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!isValidPhone(form.phone)) {
      setError('El teléfono no es válido. Ejemplo: 5215512345678 (con código de país, sin +).')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await updateContact(editing.id, {
          name: form.name,
          phone: form.phone,
          email: form.email,
          company: form.company,
          notes: form.notes,
          tags: form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        })
      } else {
        await createContact({
          name: form.name,
          phone: form.phone,
          email: form.email,
          company: form.company,
          notes: form.notes,
          tags: form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        })
      }
      setShowForm(false)
      setEditing(null)
      setForm({ name: '', phone: '', email: '', company: '', notes: '', tags: '' })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  function startEdit(c: Contact) {
    setEditing(c)
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email ?? '',
      company: c.company ?? '',
      notes: c.notes ?? '',
      tags: c.tags.join(', '),
    })
    setShowForm(true)
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este contacto? Esta acción no se puede deshacer.')) return
    try {
      await deleteContact(id)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  function onFileChosen(file: File | null) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result)
      const { contacts: rows, errors } = parseCsvContacts(text)
      setParsed(rows)
      setImportErrors(errors)
      setImportCount(null)
    }
    reader.readAsText(file)
  }

  async function confirmImport() {
    if (parsed.length === 0) return
    try {
      await createContactsMany(
        parsed.map((r) => ({ name: r.name, phone: r.phone })),
      )
      setImportCount(parsed.length)
      setParsed([])
      onChanged()
    } catch (err) {
      setImportErrors([err instanceof Error ? err.message : 'Error al importar'])
    }
  }

  async function handleStageChange(c: Contact, stage: string) {
    try {
      await updateContact(c.id, { stage })
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar')
    }
  }

  function exportCsv() {
    if (filtered.length === 0) return
    const csv = contactsToCsv(
      filtered.map((c) => ({
        name: c.name,
        phone: c.phone,
        email: c.email ?? '',
        company: c.company ?? '',
        tags: c.tags,
        stage: STAGE_LABELS[c.stage] ?? c.stage,
        notes: c.notes ?? '',
      })),
    )
    downloadFile('contactos_waplus.csv', csv)
  }

  async function openDetail(c: Contact) {
    setDetail(c)
    try {
      const fresh = await getContactCards()
      setCards(fresh)
      const card = fresh.find((item) => item.contact_id === c.id)
      setCardForm({
        lead_source: card?.lead_source ?? '',
        follow_up_date: card?.follow_up_date?.slice(0, 10) ?? '',
        interest_level: card?.interest_level ?? 'medio',
        details: card?.details ? JSON.stringify(card.details, null, 2) : '',
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la ficha')
    }
  }

  async function handleSaveCard(e: React.FormEvent) {
    e.preventDefault()
    if (!detail) return
    setCardSaving(true)
    try {
      let parsedDetails: Record<string, unknown> = {}
      if (cardForm.details.trim()) {
        try {
          parsedDetails = JSON.parse(cardForm.details)
        } catch {
          parsedDetails = { nota: cardForm.details.trim() }
        }
      }
      await upsertContactCard({
        contact_id: detail.id,
        lead_source: cardForm.lead_source || null,
        follow_up_date: cardForm.follow_up_date || null,
        interest_level: cardForm.interest_level,
        details: parsedDetails,
      })
      setCards(await getContactCards())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la ficha')
    } finally {
      setCardSaving(false)
    }
  }

  async function handleDeleteCard() {
    if (!detail) return
    const existing = cards.find((card) => card.contact_id === detail.id)
    if (!existing) return
    if (!confirm('¿Eliminar la ficha de este contacto?')) return
    try {
      await deleteContactCard(existing.id)
      setCards(await getContactCards())
      setCardForm({ lead_source: '', follow_up_date: '', interest_level: 'medio', details: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar la ficha')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, teléfono, empresa o etiqueta..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button
          onClick={() => downloadCsvTemplate()}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
        >
          <Download className="w-4 h-4" /> Plantilla CSV
        </button>
        <button
          onClick={() => setShowImport(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
        >
          <FileUp className="w-4 h-4" /> Importar CSV
        </button>
        <button
          onClick={exportCsv}
          disabled={filtered.length === 0}
          title="Descargar los contactos filtrados como CSV"
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" /> Exportar CSV
        </button>
        <button
          onClick={() => {
            setEditing(null)
            setForm({ name: '', phone: '', email: '', company: '', notes: '', tags: '' })
            setShowForm(true)
          }}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Nuevo contacto
        </button>
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5" /> Etiquetas:
          </span>
          <button
            onClick={() => setTagFilter('')}
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              tagFilter === ''
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todas
          </button>
          {allTags.map((t) => (
            <button
              key={t}
              onClick={() => setTagFilter(tagFilter === t ? '' : t)}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                tagFilter === t
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Teléfono</th>
              <th className="px-4 py-3 font-medium">Empresa</th>
              <th className="px-4 py-3 font-medium">Etiquetas</th>
              <th className="px-4 py-3 font-medium">Notas</th>
              <th className="px-4 py-3 font-medium">Etapa</th>
              <th className="px-4 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No hay contactos todavía. Crea uno o importa un CSV.
                </td>
              </tr>
            )}
            {filtered.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">
                  <button
                    onClick={() => openDetail(c)}
                    className="text-left text-emerald-700 hover:underline"
                    title="Ver ficha del contacto"
                  >
                    {c.name || '(sin nombre)'}
                  </button>
                </td>
                <td className="px-4 py-3 text-slate-600">{c.phone}</td>
                <td className="px-4 py-3 text-slate-600">{c.company || '—'}</td>
                <td className="px-4 py-3">
                  {c.tags.length === 0 ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {c.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-xs"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600 max-w-[160px]">
                  <span className="line-clamp-2">{c.notes || '—'}</span>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={c.stage}
                    onChange={(e) => handleStageChange(c, e.target.value)}
                    className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <a
                      href={waLink(c.phone)}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir chat en WhatsApp (sin agregar contacto)"
                      className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                    <button
                      onClick={() => onOpenChat(c.phone)}
                      title="Enviar mensaje rápido"
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                    >
                      <MessageCircle className="w-4 h-4 text-slate-400" />
                    </button>
                    <button
                      onClick={() => startEdit(c)}
                      title="Editar"
                      className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      title="Eliminar"
                      className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal nuevo/editar contacto */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">
                {editing ? 'Editar contacto' : 'Nuevo contacto'}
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
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nombre"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Teléfono (ej. 5215512345678)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Email (opcional)"
                type="email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Empresa (opcional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="Etiquetas separadas por coma (ej. vip, mayorista)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Notas (opcional)"
                rows={3}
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

      {/* Modal ficha de contacto */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Ficha de contacto</h3>
              <button
                onClick={() => setDetail(null)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 mb-4 text-sm">
              <p className="font-medium text-slate-800">{detail.name || '(sin nombre)'}</p>
              <p className="text-slate-600">{detail.phone}</p>
              {detail.email && <p className="text-slate-600">{detail.email}</p>}
              {detail.company && <p className="text-slate-600">{detail.company}</p>}
              <p className="text-xs text-slate-400">Registrado el {formatDateTime(detail.created_at)}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {detail.tags.map((t) => (
                  <span key={t} className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-xs">
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <a
                  href={waLink(detail.phone)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Abrir en WhatsApp
                </a>
                <button
                  onClick={() => {
                    startEdit(detail)
                    setDetail(null)
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Editar contacto
                </button>
              </div>
            </div>
            <form onSubmit={handleSaveCard} className="space-y-3 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold text-slate-700">Ficha comercial</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500">Origen del contacto</label>
                  <input
                    value={cardForm.lead_source}
                    onChange={(e) => setCardForm({ ...cardForm, lead_source: e.target.value })}
                    placeholder="ej. feria, referencia, anuncio"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500">Próximo seguimiento</label>
                  <input
                    type="date"
                    value={cardForm.follow_up_date}
                    onChange={(e) => setCardForm({ ...cardForm, follow_up_date: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500">Nivel de interés</label>
                <select
                  value={cardForm.interest_level}
                  onChange={(e) => setCardForm({ ...cardForm, interest_level: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {INTEREST_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {INTEREST_LABELS[level]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500">Datos extra (texto libre o JSON)</label>
                <textarea
                  value={cardForm.details}
                  onChange={(e) => setCardForm({ ...cardForm, details: e.target.value })}
                  rows={3}
                  placeholder="ej. compró 2 veces, prefiere mayoreo los martes"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="flex justify-between gap-2 pt-1">
                {cards.some((card) => card.contact_id === detail.id) ? (
                  <button
                    type="button"
                    onClick={handleDeleteCard}
                    className="px-4 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50"
                  >
                    Eliminar ficha
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={cardSaving}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {cardSaving ? 'Guardando...' : 'Guardar ficha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal importación CSV */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Importar contactos desde CSV</h3>
              <button
                onClick={() => setShowImport(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-3">
              Sube un archivo CSV con columnas de nombre y teléfono. Puedes descargar la plantilla
              de ejemplo con el botón "Plantilla CSV".
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => onFileChosen(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-4 file:py-2 file:text-white file:text-sm file:cursor-pointer"
            />
            {parsed.length > 0 && (
              <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
                {parsed.length} contacto(s) listos para importar.
              </div>
            )}
            {importErrors.length > 0 && (
              <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800 max-h-40 overflow-y-auto">
                {importErrors.map((e, i) => (
                  <p key={i}>{e}</p>
                ))}
              </div>
            )}
            {importCount !== null && (
              <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
                Se importaron {importCount} contacto(s) correctamente.
              </div>
            )}
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setShowImport(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                onClick={confirmImport}
                disabled={parsed.length === 0}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
              >
                Importar {parsed.length > 0 ? `(${parsed.length})` : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
