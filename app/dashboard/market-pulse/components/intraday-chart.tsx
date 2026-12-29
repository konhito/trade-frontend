'use client'

import { useEffect, useState } from 'react'
import { ChartSkeleton } from '@/app/dashboard/components/data-skeleton'
import { MarketChart, type MarketRow } from './market-chart'

const indices = [
  ['nifty', 'Nifty 50'], ['bank', 'Bank Nifty'], ['sensex', 'Sensex'], ['vix', 'India VIX'],
] as const
export type IntradaySymbol = typeof indices[number][0]
const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export type OverviewTable = { title: string; rows: MarketRow[]; state: string }

export default function IntradayChart({ backend, token, refresh, interval, onOverview, previousCloses, symbol, onSymbol }: {
  backend: string; token: string | null; refresh: number; interval: number
  onOverview: (tables: OverviewTable[]) => void
  previousCloses: Record<string, { value: number; date: string } | null>
  symbol: IntradaySymbol
  onSymbol: (symbol: IntradaySymbol) => void
}) {
  const [table, setTable] = useState<OverviewTable>()
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?section=overview&intraday=' + symbol, {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]),
        })
        if (!response.ok) throw new Error('Unable to load intraday prices')
        const data: { tables: OverviewTable[] } = await response.json()
        if (!controller.signal.aborted) {
          setTable(data.tables[0])
          onOverview(data.tables)
          setError(false)
        }
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted && interval) timer = setTimeout(load, interval)
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [backend, token, refresh, interval, symbol, onOverview])

  const previous = previousCloses[symbol]
  const session = String(table?.rows[0]?.Timestamp ?? '').slice(0, 10)
  const close = previous?.date === session ? previous.value : null
  const rows: MarketRow[] = table?.rows.flatMap((row) => {
    const date = new Date(String(row.Timestamp))
    return Number.isFinite(date.getTime()) ? [{ ...row, Time: time.format(date), 'Previous close': close }] : []
  }) ?? []
  const name = indices.find(([key]) => key === symbol)?.[1]
  const candleAge = Date.now() - Date.parse(String(rows.at(-1)?.Timestamp ?? ''))
  const live = !error && !!interval && candleAge >= 0 && candleAge <= 10 * 60_000
  const finalPrice = rows.at(-1)?.Close
  const priceColor = close !== null && typeof finalPrice === 'number' ? (finalPrice < close ? '#fb7185' : '#34d399') : '#38bdf8'
  const controls = <div className="flex flex-wrap gap-1 rounded-md border border-slate-800 bg-[#0f172a] p-1" aria-label="Intraday index">
        {indices.map(([key, label]) => <button type="button" key={key} aria-pressed={symbol === key}
          onClick={() => onSymbol(key)}
          className={'rounded-md border px-3 py-1.5 text-xs font-medium ' + (symbol === key
            ? 'border-sky-600/50 bg-sky-950 text-sky-200' : 'border-slate-800 bg-[#111a28] text-slate-300 hover:border-slate-600')}>
          {label}
        </button>)}
      </div>
  return (
    <div className="min-w-0 space-y-2">
      {error && <p role="alert" className="text-xs text-amber-300">Intraday refresh failed.{rows.length > 0 && ' Showing the last snapshot.'}</p>}
      {rows.length ? <MarketChart title={name + ' intraday price action'}
        subtitle={'Upstox · 5-minute closes · ' + session + ' · ' + rows.at(-1)?.Time + ' IST'}
        rows={rows} x="Time" controls={controls} live={live} precise truncateAxis tall
        series={[{ key: 'Close', color: priceColor, type: 'area' },
          ...(close !== null ? [{ key: 'Previous close', color: '#94a3b8', dashed: true }] : [])]} />
        : <section aria-busy={!table && !error} className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
          {controls}
          <h2 className="text-sm font-semibold">{name} intraday price action</h2>
          {!table && !error ? <><p role="status" className="sr-only">Loading 5-minute candles…</p><ChartSkeleton className="mt-3 border-0 !bg-transparent p-0" /></>
            : <p className="mt-6 text-sm text-slate-400">{error || table?.state === 'unavailable' ? 'Intraday data is currently unavailable.'
              : table?.state === 'unconfigured' ? 'Connect Upstox to load intraday prices.' : 'No candles returned for the latest session.'}</p>}
        </section>}
    </div>
  )
}
