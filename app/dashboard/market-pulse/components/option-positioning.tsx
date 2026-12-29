'use client'

import { ScreenshotSection } from '@/components/screenshot-button'
import { useState } from 'react'
import { Scale, Target } from 'lucide-react'
import type { MarketRow } from './market-chart'

const labels = [['nifty', 'Nifty 50'], ['bank', 'Bank Nifty'], ['sensex', 'Sensex']] as const
type OptionIndex = typeof labels[number][0]
const formatted = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
const shell = 'rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5 sm:p-4'
const card = 'min-w-0 rounded-xl border border-slate-800 bg-slate-950/65 p-3'
const number = (amount: MarketRow[string] | undefined, short = false) =>
  typeof amount === 'number' ? (short ? compact : formatted).format(amount) : '—'

function oiSplit(row: MarketRow) {
  const call = row['Call OI']
  const put = row['Put OI']
  if (typeof call !== 'number' || typeof put !== 'number' || call + put <= 0) return null
  const percent = call / (call + put) * 100
  return { call, put, percent, bias: percent >= 53 ? 'Call-heavy' : percent <= 47 ? 'Put-heavy' : 'Balanced' }
}

export default function OptionPositioning({ rows, ladder, onSelect }: {
  rows: MarketRow[]; ladder: MarketRow[]; onSelect: (symbol: OptionIndex, expiry: string) => void
}) {
  const [filter, setFilter] = useState<OptionIndex | 'all'>('all')
  const monthly = rows.filter(row => row.Cycle === 'Monthly')
  const bias = monthly.flatMap(row => {
    const split = oiSplit(row)
    return split ? [split.bias] : []
  })
  const calls = bias.filter(value => value === 'Call-heavy').length
  const puts = bias.filter(value => value === 'Put-heavy').length
  const summary = bias.length === 0 ? 'OI unavailable' : calls > puts ? 'Call-heavy' : puts > calls ? 'Put-heavy' : 'Mixed / balanced'
  const shown = rows.filter(row => filter === 'all' || labels.find(([key]) => key === filter)?.[1] === row.Index)

  return <div className="space-y-4">
    <ScreenshotSection title="Who Is Heavier? Call vs Put Open Interest" share={bias.length > 0} className={shell}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base"><Scale size={16} className="text-amber-300" /> Who Is Heavier? Call vs Put Open Interest</h2>
          <p className="mt-1 text-xs text-slate-400">Nearest monthly expiry per index · Upstox</p>
        </div>
        <span className="rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-200">Overall · {summary}</span>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {labels.map(([, label]) => {
          const row = monthly.find(item => item.Index === label)
          if (!row) return <article className={card} key={label}>
            <h3 className="text-sm font-semibold">{label}</h3>
            <p className="mt-2 text-xs text-slate-400">Monthly expiry data is unavailable.</p>
          </article>
          const split = oiSplit(row)
          return <article className={card} key={row.Index}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{row.Index}</h3>
              <span className="text-[11px] text-slate-400">{row.Expiry} · Monthly</span>
            </div>
            {split && <>
              <p className="mt-3 flex flex-wrap justify-between gap-1 text-xs tabular-nums">
                <span className="text-rose-300">Call {number(split.call, true)} · {split.percent.toFixed(1)}%</span>
                <span className="text-emerald-300">Put {number(split.put, true)} · {(100 - split.percent).toFixed(1)}%</span>
              </p>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden>
                <span className="bg-rose-500" style={{ width: split.percent + '%' }} />
                <span className="flex-1 bg-emerald-500" />
              </div>
            </>}
            <p className="mt-2 text-xs tabular-nums text-slate-300">{split?.bias ?? 'OI unavailable'} · PCR {number(row.PCR)}</p>
          </article>
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-400">Every open contract has a long and a short side. The split measures outstanding OI by option type.</p>
    </ScreenshotSection>
    <section className={shell}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base"><Target size={16} className="text-rose-300" /> Monthly &amp; Next-Weekly Max OI</h2>
          <p className="mt-1 text-xs text-slate-400">Largest open-interest strikes per expiry · Upstox</p>
        </div>
        <div role="group" aria-label="Positioning index" className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          {([['all', 'All'], ...labels] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={filter === id}
            onClick={() => setFilter(id)} className={'rounded-md px-2.5 py-1 text-xs ' +
              (filter === id ? 'bg-indigo-600 font-semibold text-white' : 'font-medium text-slate-300 hover:text-white')}>{name}</button>)}
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {shown.map(row => <article key={String(row.Index) + row.Expiry} className={card}>
          <div className="flex flex-wrap items-start justify-between gap-1">
            <h3 className="text-xs font-bold">{row.Index} · {row.Cycle}</h3>
            <span className="text-[11px] text-violet-200">{row.Expiry}{typeof row.Days === 'number' ? ' · ' + row.Days + 'd' : ''}</span>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-1 text-center text-[11px] tabular-nums">
            {[['Spot', 'Spot'], ['Max pain', 'Max pain'], ['PCR', 'PCR']].map(([label, key]) => <div key={label} className="rounded-md bg-slate-800/50 px-1 py-1.5">
              <dt className="text-slate-400">{label}</dt><dd className="font-semibold text-slate-100">{number(row[key])}</dd>
            </div>)}
          </dl>
          {typeof row.Futures === 'number' && <p className="mt-2 text-[11px] text-slate-400">Futures {number(row.Futures)}{row['Futures trade date'] ? ' · ' + row['Futures trade date'] : ''}</p>}
          {(['Call', 'Put'] as const).map(side => {
            const levels = [1, 2, 3].filter(index => typeof row[side + ' strike ' + index] === 'number')
            const change = row[side + ' OI change']
            return <div key={side} className={'mt-3 rounded-md border p-2 text-[11px] ' +
              (side === 'Call' ? 'border-rose-900/60 bg-rose-950/20' : 'border-emerald-900/60 bg-emerald-950/20')}>
              <p className={'mb-1 font-semibold ' + (side === 'Call' ? 'text-rose-300' : 'text-emerald-300')}>{side} OI
                {typeof change === 'number' ? <span className="ml-1 font-normal">· Δ {change > 0 ? '+' : ''}{number(change, true)}</span> : null}</p>
              {levels.length ? <ol className="space-y-1 tabular-nums">
                {levels.map(index => <li key={index} className="flex items-center justify-between gap-1">
                  <span>{number(row[side + ' strike ' + index])} {side === 'Call' ? 'CE' : 'PE'}</span>
                  <strong>{number(row[side + ' OI ' + index], true)}</strong>
                </li>)}
              </ol> : <p className="text-slate-400">Unavailable</p>}
            </div>
          })}
          {typeof row['Implied low'] === 'number' && <p className="mt-2 text-[11px] text-slate-300">
            Implied ±1σ {number(row['Implied low'])}–{number(row['Implied high'])} · ATM IV {number(row['ATM IV %'])}%
          </p>}
          <p className="mt-1 text-[11px] tabular-nums text-slate-400">ATM straddle {number(row['ATM straddle'])} · Lot {number(row['Lot size'])}</p>
          <button type="button" onClick={() => {
            const match = labels.find(([, label]) => label === row.Index)
            if (match && typeof row.Expiry === 'string') onSelect(match[0], row.Expiry)
          }} className="mt-2 text-[11px] font-semibold text-indigo-300 hover:underline">View {row.Index} {row.Cycle?.toString().toLowerCase()} chain</button>
        </article>)}
      </div>
      {!shown.length && <p className="mt-2 text-sm text-slate-400">No positioning data for this selection.</p>}
      {(filter === 'all' || filter === 'nifty') && ladder.length > 0 && <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full whitespace-nowrap text-left text-[11px] tabular-nums">
          <caption className="bg-slate-900/80 px-3 py-2 text-left text-xs font-semibold text-indigo-200">Nifty Forward Expiry Ladder</caption>
          <thead className="bg-slate-950/80 text-slate-400"><tr>
            {['Expiry', 'Cycle', 'Max pain', 'Spot − max pain', 'PCR'].map(column => <th key={column} scope="col" className="px-3 py-2">{column}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-800">{ladder.map(row => <tr key={row.Expiry}>
            <th scope="row" className="px-3 py-2 font-medium">{row.Expiry}</th><td className="px-3 py-2">{row.Cycle ?? '—'}</td>
            <td className="px-3 py-2">{number(row['Max pain'])}</td><td className="px-3 py-2">{number(row['Spot − max pain'])}</td>
            <td className="px-3 py-2">{number(row.PCR)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <p className="mt-3 text-[11px] text-slate-400">The implied range uses ATM IV and calendar days to expiry. OI concentrations are reference levels.</p>
    </section>
  </div>
}
