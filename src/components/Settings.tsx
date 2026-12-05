import { useState } from 'react'
import { Check, KeyRound, LogOut, MessageCircle, Settings as SettingsIcon, Shield } from 'lucide-react'
import { waLink } from '@/lib/utils'

type Props = {
  userEmail: string
  onSignOut: () => void
}

export default function Settings({ userEmail, onSignOut }: Props) {
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('Hola, ¿cómo estás?')
  const [copied, setCopied] = useState(false)

  const generatedLink = phone.trim() ? waLink(phone, message || undefined) : ''

  async function copyLink() {
    if (!generatedLink) return
    try {
      await navigator.clipboard.writeText(generatedLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // El navegador bloqueó el portapapeles
    }
  }

  return (
    <div className="grid gap-4 max-w-3xl">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 font-medium text-slate-800 mb-1">
          <MessageCircle className="w-4 h-4 text-emerald-600" /> Chat sin agregar contactos
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Genera un enlace para escribir a cualquier número de WhatsApp sin necesidad de guardar el
          contacto en tu agenda.
        </p>
        <div className="space-y-3">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Número con código de país (ej. 5215512345678)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Mensaje inicial (opcional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {generatedLink && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center gap-2">
              <code className="flex-1 text-xs text-slate-600 truncate">{generatedLink}</code>
              <button
                onClick={copyLink}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copiado
                  </>
                ) : (
                  'Copiar'
                )}
              </button>
              <a
                href={generatedLink}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
              >
                Abrir chat
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 font-medium text-slate-800 mb-1">
          <Shield className="w-4 h-4 text-emerald-600" /> Privacidad y datos
        </h3>
        <ul className="text-sm text-slate-600 space-y-1 list-disc pl-5">
          <li>
            Tus datos están protegidos con políticas de acceso: solo tu cuenta puede ver o editar
            tus contactos, conversaciones y campañas.
          </li>
          <li>Todas las funciones son gratuitas: no hay pagos, suscripciones ni límites artificiales.</li>
          <li>Puedes exportar o eliminar tus contactos en cualquier momento desde la sección Contactos.</li>
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-medium text-slate-800">
            <SettingsIcon className="w-4 h-4 text-emerald-600" /> Cuenta
          </h3>
          <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
            <KeyRound className="w-3.5 h-3.5 text-slate-400" /> {userEmail}
          </p>
        </div>
        <button
          onClick={onSignOut}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" /> Cerrar sesión
        </button>
      </div>
    </div>
  )
}
