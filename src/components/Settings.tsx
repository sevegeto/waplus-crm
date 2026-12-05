import { useEffect, useState } from 'react'
import { Bot, Check, Eye, EyeOff, KeyRound, Loader2, LogOut, MessageCircle, Settings as SettingsIcon, Shield } from 'lucide-react'
import { getUserSecrets, saveUserSecrets } from '@/lib/api'
import { waLink } from '@/lib/utils'

type Props = {
  userEmail: string
  onSignOut: () => void
}

export default function Settings({ userEmail, onSignOut }: Props) {
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('Hola, ¿cómo estás?')
  const [copied, setCopied] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [hasKey, setHasKey] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [savingKey, setSavingKey] = useState(false)
  const [keySaved, setKeySaved] = useState(false)
  const [keyError, setKeyError] = useState('')

  useEffect(() => {
    getUserSecrets()
      .then((secrets) => setHasKey(secrets.hasKey))
      .catch(() => setHasKey(false))
  }, [])

  async function handleSaveKey() {
    const trimmed = apiKey.trim()
    setKeyError('')
    if (!trimmed) {
      setKeyError('Pega tu clave de DeepSeek o elimina la actual.')
      return
    }
    setSavingKey(true)
    setKeySaved(false)
    try {
      await saveUserSecrets(trimmed)
      setHasKey(true)
      setApiKey('')
      setKeySaved(true)
      setTimeout(() => setKeySaved(false), 2500)
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'No se pudo guardar la clave')
    } finally {
      setSavingKey(false)
    }
  }

  async function handleRemoveKey() {
    setKeyError('')
    setSavingKey(true)
    try {
      await saveUserSecrets('')
      setHasKey(false)
      setApiKey('')
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'No se pudo eliminar la clave')
    } finally {
      setSavingKey(false)
    }
  }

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
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="flex items-center gap-2 text-base font-semibold text-white mb-1">
          <Bot className="h-4 w-4 text-emerald-400" /> Chatbot IA — tu clave de DeepSeek
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Pega tu clave de DeepSeek para que el chatbot responda con IA real. Se guarda de forma
          privada en tu cuenta y solo la usa el servidor: nunca se muestra completa ni se comparte
          con la extensión.
        </p>
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={hasKey ? 'Clave guardada (escribe una nueva para reemplazarla)' : 'sk-...'}
                autoComplete="off"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 pr-10 text-sm text-slate-200 placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((value) => !value)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-300"
                aria-label={showKey ? 'Ocultar clave' : 'Mostrar clave'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              onClick={handleSaveKey}
              disabled={savingKey}
              className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingKey ? <Loader2 className="h-4 w-4 animate-spin" /> : keySaved ? <Check className="h-4 w-4" /> : null}
              {savingKey ? 'Guardando...' : keySaved ? 'Guardada' : 'Guardar clave'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className={`text-xs ${hasKey ? 'text-emerald-400' : 'text-slate-500'}`}>
              {hasKey ? 'Tienes una clave configurada: el chatbot usa IA real.' : 'Sin clave configurada: el chatbot responde con el mensaje de respaldo.'}
            </span>
            {hasKey && (
              <button
                onClick={handleRemoveKey}
                disabled={savingKey}
                className="text-xs font-medium text-red-400 hover:text-red-300 disabled:opacity-50"
              >
                Eliminar clave
              </button>
            )}
          </div>
          {keyError && <p className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-200">{keyError}</p>}
          <p className="text-[11px] leading-5 text-slate-500">
            Consigue tu clave en platform.deepseek.com, en el apartado de claves de API. Cada
            respuesta del chatbot consume un pequeño costo de tu saldo DeepSeek.
          </p>
        </div>
      </div>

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
