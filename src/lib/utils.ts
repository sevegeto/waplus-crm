export function normalizePhone(phone: string): string {
  const trimmed = phone.trim().replace(/[\s\-().]/g, '')
  if (trimmed.startsWith('+')) return trimmed.slice(1)
  return trimmed
}

export function isValidPhone(phone: string): boolean {
  const normalized = normalizePhone(phone)
  return /^\d{8,15}$/.test(normalized)
}

export function waLink(phone: string, text?: string): string {
  const normalized = normalizePhone(phone)
  const base = `https://wa.me/${normalized}`
  return text ? `${base}?text=${encodeURIComponent(text)}` : base
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export type CsvContact = { name: string; phone: string }

export function parseCsvContacts(csv: string): { contacts: CsvContact[]; errors: string[] } {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length === 0) return { contacts: [], errors: ['El archivo está vacío'] }

  const errors: string[] = []
  const contacts: CsvContact[] = []

  lines.forEach((line, i) => {
    const parts = line.split(/[,;]/).map((p) => p.trim().replace(/^"|"$/g, ''))
    if (i === 0 && !parts.some((p) => isValidPhone(p))) {
      // Encabezado detectado, se ignora
      return
    }
    const phone = parts.find((p) => isValidPhone(p))
    if (!phone) {
      errors.push(`Línea ${i + 1}: teléfono no válido ("${line.slice(0, 40)}")`)
      return
    }
    const name = parts.find((p) => p !== phone && p !== '') ?? ''
    contacts.push({ name, phone: normalizePhone(phone) })
  })

  return { contacts, errors }
}

export function downloadCsvTemplate(): void {
  const csv = 'nombre,telefono\nJuan Perez,5215512345678\nMaria Garcia,5215587654321\n'
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'plantilla_contactos.csv'
  a.click()
  URL.revokeObjectURL(url)
}
