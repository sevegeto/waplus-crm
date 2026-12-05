import { CheckCircle2, ExternalLink, Globe2, MessageCircle, Puzzle, ShieldCheck, Users } from 'lucide-react'

type Props = {
  aiEnabled: boolean
  onNavigate: (tab: 'chatbot' | 'contacts' | 'settings') => void
}

const integrations = [
  { name: 'WhatsApp Web', detail: 'Envío desde tu propia sesión, sin API de Meta.', icon: MessageCircle, status: 'Conector de Chrome', action: 'Abrir WhatsApp Web', actionType: 'whatsapp' as const },
  { name: 'Google Contacts', detail: 'Prepara una sincronización ordenada de contactos y notas.', icon: Users, status: 'Disponible próximamente', action: 'Ir a Contactos', actionType: 'contacts' as const },
  { name: 'Chatbot IA', detail: 'Asistente para atención, ventas y soporte en español.', icon: Puzzle, status: 'Configurable', action: 'Configurar chatbot', actionType: 'chatbot' as const },
]

export default function IntegrationCenter({ aiEnabled, onNavigate }: Props) {
  return (
    <div className="space-y-5">
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">Conexiones</p><h1 className="mt-2 text-2xl font-bold text-white">Centro de integración</h1><p className="mt-1 max-w-2xl text-sm text-slate-400">Conecta WAPlus CRM con las herramientas que acompañan tu operación diaria.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        {integrations.map((integration) => { const Icon = integration.icon; const isAi = integration.actionType === 'chatbot'; return <div key={integration.name} className="flex flex-col rounded-xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-start justify-between"><span className="rounded-xl bg-slate-800 p-3 text-emerald-300"><Icon className="h-6 w-6" /></span><span className="flex items-center gap-1 rounded-full bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-400"><CheckCircle2 className="h-3 w-3 text-emerald-400" /> {isAi && aiEnabled ? 'Activo' : integration.status}</span></div><h2 className="mt-5 text-base font-semibold text-white">{integration.name}</h2><p className="mt-2 min-h-10 text-sm leading-6 text-slate-400">{integration.detail}</p><button onClick={() => integration.actionType === 'whatsapp' ? window.open('https://web.whatsapp.com', '_blank') : onNavigate(integration.actionType)} className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-400 hover:text-emerald-300">{integration.action} {integration.actionType === 'whatsapp' && <ExternalLink className="h-3.5 w-3.5" />}</button></div> })}
      </div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="flex items-center gap-2 text-base font-semibold text-white"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Privacidad primero</h2><p className="mt-2 text-sm leading-6 text-slate-400">Tus mensajes se procesan desde tu cuenta de WhatsApp Web. WAPlus CRM no necesita registrar tu sesión ni usar la API oficial para las funciones del conector.</p></div><div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="flex items-center gap-2 text-base font-semibold text-white"><Globe2 className="h-4 w-4 text-sky-300" /> Estado del espacio</h2><p className="mt-2 text-sm leading-6 text-slate-400">La aplicación y la extensión comparten tus datos del CRM. Mantén WhatsApp Web abierto para procesar envíos pendientes.</p></div></div>
    </div>
  )
}
