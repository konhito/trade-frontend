'use client'

import { useEffect, useState } from 'react'
import { Compass } from 'lucide-react'
import { DataSkeleton, TableSkeleton } from '@/app/dashboard/components/data-skeleton'
import type { MarketRow } from './market-chart'
import type { OverviewTable } from './intraday-chart'

const prices = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const n = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null
const amount = (value: unknown) => typeof value === 'number' ? prices.format(value) : '—'
const signed = (value: unknown, unit = '') => typeof value === 'number' ? (value > 0 ? '+' : '') + amount(value) + unit : '—'
const assess = (value: number | null, margin: number) => value === null ? null : value < -margin ? -1 : value > margin ? 1 : 0
const signalStyle = {
  1: 'bg-emerald-500/15 text-emerald-200',
  0: 'bg-indigo-500/15 text-indigo-200',
  '-1': 'bg-rose-500/15 text-rose-200',
} as const
type OpeningView =
  | { state: 'pending' | 'missed'; session: string }
  | { state: 'captured'; session: string; capturedAt: string; openingGap: number | null; tables: OverviewTable[] }
type MarketViewSnapshot = { tables: OverviewTable[]; checkedAt: string; opening?: OpeningView }

export function marketViewSignals(tables: OverviewTable[]) {
  const rows = (title: string) => tables.find(table => table.title === title)?.rows ?? []
  const options = rows('Monthly option positioning')
  const nifty = options.find(row => row.Index === 'Nifty 50')
  const pcr = n(nifty?.PCR)
  const trend = rows('Index technical comparison').find(row => row.Index === 'Nifty 50')
  const close = n(trend?.Close)
  const ema = n(trend?.['EMA 200'])
  const trendMove = close !== null && ema !== null && ema > 0 ? (close / ema - 1) * 100 : null
  const gift = rows('Global cues').find(row => row.Symbol === 'SGX NIFTY' || row.Symbol === 'GIFT NIFTY')
  const giftMove = n(gift?.['Change %'])
  const yield10 = rows('US Treasury yield curve · daily').find(row => row.Tenor === '10 Yr')
  const brent = rows('Oil benchmark spot prices · daily').find(row => row.Benchmark === 'Brent')
  const oilChange = n(brent?.['Change %'])
  const flows = rows('Latest reported institutional cash flows')
  const fii = flows.find(row => /FII|FPI/i.test(String(row.Category)))
  const dii = flows.find(row => /DII/i.test(String(row.Category)))
  const foreign = n(fii?.['Net (₹ Cr)'])
  const domestic = n(dii?.['Net (₹ Cr)'])
  const flow = foreign !== null && domestic !== null && fii?.Date && fii.Date === dii?.Date ? foreign + domestic : null
  const signals = [
    { label: 'Option positioning', level: pcr === null ? null : pcr < 0.75 ? -1 : pcr > 1.15 ? 1 : 0,
      detail: pcr === null ? 'Monthly Nifty PCR unavailable' : 'Nifty monthly PCR ' + amount(pcr) + ' · expiry ' + nifty?.Expiry },
    { label: 'Chart trend · 200 EMA', level: assess(trendMove, 0.25),
      detail: trendMove === null ? 'Completed-session trend unavailable' : 'Nifty ' + signed(trendMove, '%') + ' vs 200 EMA · ' + trend?.Date },
    { label: 'Global cues & bond yields', level: assess(giftMove, 0.25),
      detail: [giftMove !== null ? 'GIFT Nifty ' + signed(giftMove, '%') + (gift?.['Trade date (IST)'] ? ' · ' + gift['Trade date (IST)'] : '') : 'GIFT Nifty change unavailable',
        yield10 ? 'U.S. 10Y ' + amount(yield10['Yield %']) + '% · ' + yield10.Date : ''].filter(Boolean).join(' | ') },
    { label: 'Brent crude', level: assess(oilChange === null ? null : -oilChange, 0.5),
      detail: brent ? '$' + amount(brent['USD / barrel']) + (oilChange === null ? '' : ' · ' + signed(oilChange, '%')) + ' · ' + brent.Date + ' · EIA'
        : 'Brent spot reading unavailable' },
    { label: 'FII / DII cash flow', level: assess(flow, 0),
      detail: flow === null ? 'Paired exchange cash flows unavailable' : 'Net ' + signed(flow, ' Cr') + ' · FII ' + signed(foreign)
        + ' / DII ' + signed(domestic) + ' · ' + fii?.Date + ' · NSE' },
  ]
  const positive = signals.filter(row => row.level === 1).length
  const negative = signals.filter(row => row.level === -1).length
  const mixed = signals.filter(row => row.level === 0).length
  const count = positive + negative + mixed
  const mood = count < 3 ? 'Insufficient data'
    : positive - negative >= 2 ? 'Bullish' : negative - positive >= 2 ? 'Bearish' : 'Sideways'
  return { options, signals, positive, negative, mixed, count, mood, sessions: rows('Last three Nifty sessions') }
}

export default function MarketView({ backend, token, refresh, interval, onOptions, onSnapshot }: {
  backend: string; token: string | null; refresh: number; interval: number
  onOptions: () => void; onSnapshot: (tables: OverviewTable[]) => void
}) {
  const [snapshot, setSnapshot] = useState<MarketViewSnapshot>()
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?section=market-view', {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(27_000)]),
        })
        if (!response.ok) throw new Error('Market view unavailable')
        const latest: MarketViewSnapshot = await response.json()
        if (!controller.signal.aborted) {
          setSnapshot(latest)
          onSnapshot(latest.opening?.state === 'captured' ? latest.opening.tables : latest.tables)
          setUnavailable(false)
        }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
      } finally {
        if (!controller.signal.aborted && interval) timer = setTimeout(load, Math.max(interval, 30_000))
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [backend, token, refresh, interval, onSnapshot])

  const opening = snapshot?.opening
  const locked = opening?.state === 'captured' ? opening : null
  const { options, signals, positive, negative, mixed, count, mood } = marketViewSignals(locked?.tables ?? snapshot?.tables ?? [])
  const sessions = snapshot?.tables.find(table => table.title === 'Last three Nifty sessions')?.rows ?? []
  const moodStyle = mood === 'Bullish' ? 'text-emerald-200' : mood === 'Bearish' ? 'text-rose-200' : 'text-indigo-100'
  const styledSignal = (value: number | null) => value === null ? 'bg-slate-800 text-slate-400' : signalStyle[value]
  return <section aria-label="Today's Market View" aria-busy={!snapshot && !unavailable} className="rounded-[0.875rem] border border-indigo-500/35 bg-gradient-to-br from-[#18203a] via-[#111727] to-[#121524] p-3.5 sm:p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        {!snapshot && !unavailable ? <DataSkeleton className="h-6 w-44 rounded-full" /> : <p className={'inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ' + moodStyle}>
          <Compass size={13} aria-hidden /> Market mood · {mood}
        </p>}
        <h2 className="mt-2 text-sm font-bold text-white sm:text-base">Today&apos;s Market View — Bullish, Sideways, or Bearish?</h2>
        <p className="mt-1 text-xs text-slate-400">Five signals from options, trend, global cues, oil and institutional flows.</p>
      </div>
      {snapshot && <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-semibold text-amber-200">
          {locked ? 'Opening view locked' : opening?.state === 'pending' ? 'Live view · opening capture by 9:30 AM IST'
            : 'Live view · opening capture unavailable'}
        </span>
        <span className="rounded-md border border-slate-700 bg-slate-950/40 px-2 py-1 text-slate-300">
          {time.format(new Date(locked?.capturedAt ?? snapshot.checkedAt))} IST
        </span>
      </div>}
    </div>
    {unavailable && <p role="status" className="mt-2 text-xs text-amber-200">{snapshot ? 'Refresh failed. Showing the last available view.' : 'Market View provider data is unavailable.'}</p>}
    {!snapshot && !unavailable && <div className="mt-3 space-y-3">
      <p role="status" className="sr-only">Loading market signals…</p>
      <div className="grid gap-3 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-indigo-500/20 bg-slate-950/45 p-3">
            <DataSkeleton className="h-2.5 w-24" /><DataSkeleton className="h-6 w-36" />
            <DataSkeleton className="h-2 w-full" /><DataSkeleton className="h-2.5 w-48 max-w-full" />
          </div>
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/45 p-3">
            <DataSkeleton className="h-3 w-36" />
            {[0, 1, 2].map(index => <DataSkeleton key={index} className="h-2.5 w-4/5" />)}
          </div>
        </div>
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/45 p-3">
          <DataSkeleton className="mb-3 h-3 w-24" />
          <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3, 4].map(index => <div key={index} className={'space-y-2 rounded-lg border border-slate-800 bg-[#0e1626] px-2.5 py-2 ' + (index === 4 ? 'sm:col-span-2' : '')}>
            <div className="flex justify-between gap-1"><DataSkeleton className="h-3 w-32 max-w-[60%]" /><DataSkeleton className="h-3 w-14" /></div>
            <DataSkeleton className="h-2.5 w-3/4" />
          </div>)}
          </div>
        </div>
      </div>
      <TableSkeleton rows={3} />
    </div>}
    {snapshot && <>
      <div className="mt-3 grid gap-3 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-3">
          <div className="rounded-xl border border-indigo-500/20 bg-slate-950/45 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Today&apos;s view</p>
            <p className={'mt-1 text-xl font-bold uppercase ' + moodStyle}>{mood}</p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden>
              <span className="bg-rose-500" style={{ flexGrow: negative }} />
              <span className="bg-indigo-400" style={{ flexGrow: mixed }} />
              <span className="bg-emerald-500" style={{ flexGrow: positive }} />
            </div>
            <div aria-hidden className="mt-1.5 flex justify-between gap-1 text-[10px] font-semibold text-slate-400">
              <span>Bearish</span><span>Sideways</span><span>Bullish</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-300">{negative} bearish · {mixed} mixed · {positive} supportive · {count}/5 available</p>
            {typeof locked?.openingGap === 'number' && <p className="mt-1 text-[11px] text-slate-400">
              Nifty opening gap {signed(locked.openingGap, '%')} vs previous close
            </p>}
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/45 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">Expiry &amp; OI Balance</h3>
              <button type="button" onClick={onOptions} className="text-[11px] font-semibold text-indigo-300 underline">View Option Chain</button>
            </div>
            <dl className="mt-2 space-y-1.5 text-xs text-slate-300">
              {options.map(row => {
                const call = n(row['Call OI'])
                const put = n(row['Put OI'])
                const pct = call !== null && put !== null && call + put > 0 ? call / (call + put) * 100 : null
                return <div key={row.Index} className="flex flex-wrap justify-between gap-1.5">
                  <dt>{row.Index} <span className="text-[10px] text-slate-400">{row.Expiry}</span></dt>
                  <dd className="tabular-nums">{pct === null ? '—'
                    : <><span className="text-rose-300">{pct.toFixed(0)}% call</span> / <span className="text-emerald-300">{(100 - pct).toFixed(0)}% put</span></>}</dd>
                </div>
              })}
            </dl>
            {!options.length && <p className="mt-2 text-xs text-slate-400">No monthly chain data.</p>}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/45 p-3">
          <h3 className="text-xs font-semibold text-white">5 Quick Signals</h3>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {signals.map(({ label, level, detail }, index) => <li key={label} className={'rounded-lg border border-slate-800 bg-[#0e1626] px-2.5 py-2 ' + (index === 4 ? 'sm:col-span-2' : '')}>
              <div className="flex items-start justify-between gap-2 text-xs">
                <strong>{index + 1}. {label}</strong>
                <span className={'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] ' + styledSignal(level)}>
                  {level === null ? 'Unavailable' : level === 1 ? 'Supportive' : level === -1 ? 'Bearish' : 'Mixed'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{detail}</p>
            </li>)}
          </ol>
        </div>
      </div>
      {sessions.length > 0 && <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/45">
        <table className="w-full whitespace-nowrap text-left text-[11px] tabular-nums">
          <caption className="px-3 py-2 text-left text-xs font-semibold text-white">Last 3 Days Match Check</caption>
          <thead className="bg-slate-950/80 text-slate-400"><tr>
            {['Date', 'Nifty Close', 'Change', 'FII / DII (₹ Cr)', 'Cash vs price'].map(title => <th key={title} scope="col" className="px-3 py-2">{title}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-800">{sessions.map((row: MarketRow) => <tr key={row.Date}>
            <th scope="row" className="px-3 py-2 font-medium">{row.Date}</th><td className="px-3 py-2">{amount(row.Close)}</td>
            <td className="px-3 py-2">{signed(row['Change %'], '%')}</td>
            <td className="px-3 py-2">{signed(row['FII (₹ Cr)'])} / {signed(row['DII (₹ Cr)'])}</td>
            <td className="px-3 py-2">{row['Signal check'] ?? '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <details className="mt-3 text-[11px] leading-relaxed text-slate-400">
        <summary className="cursor-pointer text-indigo-200">How the market mood is calculated</summary>
        <p className="mt-1">The view needs at least three signals. Bullish or bearish requires two more signals in that direction than the other.
          The inputs are monthly PCR outside 0.75–1.15, Nifty versus 200 EMA and GIFT Nifty change beyond 0.25%,
          Brent moving more than 0.5% in the opposite direction, and the sign of matched FII/DII net cash.
          The yields are context. Source dates may differ.</p>
      </details>
    </>}
  </section>
}
