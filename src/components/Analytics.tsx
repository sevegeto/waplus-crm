import { useEffect, useState } from 'react'
import {
  Activity,
  BarChart3,
  Clock3,
  LineChart,
  Loader2,
  MessageSquare,
  Send,
  Zap,
} from 'lucide-react'
import { getAnalytics } from '@/lib/api'
import type { AnalyticsData } from '@/lib/api'

type RangeOption = 7 | 14 | 30

const RANGE_OPTIONS: RangeOption[] = [7, 14, 30]

function ChartCard({
  title,
  detail,
  icon: Icon,
  iconColor,
  children,
}: {
  title: string
  detail: string
  icon: typeof BarChart3
  iconColor: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-4">
        <span className={`rounded-lg bg-slate-800 p-2 ${iconColor}`}><Icon className="h-4 w-4" /></span>
        <div>
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <p className="text-xs text-slate-500">{detail}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-700 px-4 py-10 text-center text-xs text-slate-500">
      {text}
    </div>
  )
}

function StackedBars({ data }: { data: { label: string; sent: number; pending: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.sent + d.pending))
  return (
    <div>
      <div className="flex h-40 items-end gap-1.5">
        {data.map((day, index) => (
          <div key={`${day.label}-${index}`} className="group relative flex h-full flex-1 flex-col justify-end gap-0.5" title={`${day.label}: ${day.sent} enviados, ${day.pending} pendientes`}>
            <div className="w-full rounded-t bg-amber-400/80" style={{ height: `${(day.pending / max) * 100}%`, minHeight: day.pending > 0 ? 3 : 0 }} />
            <div className="w-full rounded-b bg-emerald-400/90" style={{ height: `${(day.sent / max) * 100}%`, minHeight: day.sent > 0 ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 text-[9px] text-slate-500">
        {data.map((day, index) => (
          <span key={`${day.label}-label-${index}`} className="flex-1 truncate text-center">{data.length > 14 && index % 2 === 1 ? '' : day.label}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400/90" /> Enviados</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400/80" /> Pendientes</span>
      </div>
    </div>
  )
}

function LineTrend({ data, color = 'text-sky-300', stroke = 'stroke-sky-400', fill = 'fill-sky-400' }: { data: { label: string; value: number }[]; color?: string; stroke?: string; fill?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const width = 100
  const height = 40
  const step = data.length > 1 ? width / (data.length - 1) : width
  const points = data.map((d, index) => ({ x: index * step, y: height - (d.value / max) * (height - 4) - 2 }))
  const path = points.map((p, index) => `${index === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
  const area = `${path} L${width},${height} L0,${height} Z`

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-40 w-full">
        <path d={area} className={`${fill} opacity-10`} />
        <path d={path} fill="none" className={stroke} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {points.map((p, index) => (
          <circle key={index} cx={p.x} cy={p.y} r="1.2" className={fill} />
        ))}
      </svg>
      <div className="mt-2 flex gap-1.5 text-[9px] text-slate-500">
        {data.map((day, index) => (
          <span key={`${day.label}-x-${index}`} className="flex-1 truncate text-center">{data.length > 14 && index % 2 === 1 ? '' : day.label}</span>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-400">
        Máximo diario: <span className={`font-semibold ${color}`}>{max}</span>
      </p>
    </div>
  )
}

function ModeBars({ data }: { data: { label: string; ai: number; fallback: number }[] }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.ai, d.fallback)))
  return (
    <div className="space-y-3">
      {data.map((day, index) => (
        <div key={`${day.label}-${index}`} className="flex items-center gap-2 text-[10px]">
          <span className="w-14 shrink-0 truncate text-slate-500">{day.label}</span>
          <div className="flex flex-1 flex-col gap-1">
            <div className="flex items-center gap-1">
              <div className="h-2.5 rounded-full bg-emerald-400/80" style={{ width: `${(day.ai / max) * 70}%`, minWidth: day.ai > 0 ? 6 : 0 }} />
              <span className="text-emerald-300">{day.ai > 0 ? day.ai : ''}</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2.5 rounded-full bg-slate-600" style={{ width: `${(day.fallback / max) * 70}%`, minWidth: day.fallback > 0 ? 6 : 0 }} />
              <span className="text-slate-400">{day.fallback > 0 ? day.fallback : ''}</span>
            </div>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400/80" /> Respuesta IA</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-600" /> Respaldo</span>
      </div>
    </div>
  )
}

export default function Analytics() {
  const [range, setRange] = useState<RangeOption>(14)
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await getAnalytics(range)
        if (!cancelled) setData(result)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [range])

  const totalChats = data?.chatVolume.reduce((sum, day) => sum + day.count, 0) ?? 0
  const totalSent = data?.delivery.reduce((sum, day) => sum + day.sent, 0) ?? 0
  const deliveryRate = totalSent + (data?.totals.pending ?? 0) > 0
    ? Math.round((totalSent / (totalSent + (data?.totals.pending ?? 0))) * 100)
    : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">Analítica</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Estadísticas</h1>
          <p className="mt-1 text-sm text-slate-400">Volumen de chats, entregas, tiempos de respuesta y uso del chatbot.</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option}
              onClick={() => setRange(option)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${range === option ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
            >
              {option} días
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
          <button onClick={() => setRange((current) => current)} className="ml-2 underline hover:text-white">Reintentar</button>
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-16 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando estadísticas...
        </div>
      )}

      {data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="mb-5 inline-flex rounded-lg border border-sky-400/20 bg-sky-400/10 p-2 text-sky-300"><MessageSquare className="h-5 w-5" /></div>
              <p className="text-3xl font-bold text-white">{data.totals.conversations}</p>
              <p className="mt-1 text-xs text-slate-500">Conversaciones en el período</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="mb-5 inline-flex rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-2 text-emerald-300"><Send className="h-5 w-5" /></div>
              <p className="text-3xl font-bold text-white">{deliveryRate !== null ? `${deliveryRate}%` : '—'}</p>
              <p className="mt-1 text-xs text-slate-500">Tasa de entrega</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="mb-5 inline-flex rounded-lg border border-amber-400/20 bg-amber-400/10 p-2 text-amber-300"><Clock3 className="h-5 w-5" /></div>
              <p className="text-3xl font-bold text-white">{data.totals.avgResponseHours !== null ? `${data.totals.avgResponseHours}h` : '—'}</p>
              <p className="mt-1 text-xs text-slate-500">Tiempo medio de respuesta</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="mb-5 inline-flex rounded-lg border border-orange-400/20 bg-orange-400/10 p-2 text-orange-300"><Zap className="h-5 w-5" /></div>
              <p className="text-3xl font-bold text-white">{data.totals.aiReplies}</p>
              <p className="mt-1 text-xs text-slate-500">Respuestas del chatbot IA</p>
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="Volumen de chats" detail="Nuevas conversaciones por día" icon={LineChart} iconColor="text-sky-300">
              {totalChats === 0 ? <EmptyChart text="Aún no hay conversaciones registradas en este período." /> : <LineTrend data={data.chatVolume.map((day) => ({ label: day.label, value: day.count }))} />}
            </ChartCard>

            <ChartCard title="Entrega de mensajes" detail="Enviados y pendientes por día (difusiones y programados)" icon={BarChart3} iconColor="text-emerald-300">
              {totalSent + data.totals.pending === 0 ? <EmptyChart text="Aún no hay envíos registrados en este período." /> : <StackedBars data={data.delivery} />}
            </ChartCard>

            <ChartCard title="Tiempos de respuesta" detail="Horas entre la apertura y la última actualización de cada chat" icon={Activity} iconColor="text-amber-300">
              {data.totals.avgResponseHours === null ? <EmptyChart text="Sin datos de respuesta todavía." /> : <LineTrend data={data.responseTimes.map((day) => ({ label: day.label, value: day.hours }))} color="text-amber-300" stroke="stroke-amber-400" fill="fill-amber-400" />}
            </ChartCard>

            <ChartCard title="Uso del chatbot" detail="Respuestas generadas con IA frente a mensajes de respaldo" icon={MessageSquare} iconColor="text-orange-300">
              {data.totals.aiReplies + data.totals.fallbackReplies === 0 ? <EmptyChart text="El chatbot todavía no ha respondido mensajes." /> : <ModeBars data={data.chatbotUsage} />}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  )
}
