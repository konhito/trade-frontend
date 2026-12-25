'use client'

import { useEffect, useState } from 'react'
import { ChartSkeleton } from '@/app/dashboard/components/data-skeleton'
import { MarketChart } from '../../market-pulse/components/market-chart'
import type { Listing, Performance, Range } from '../portfolio-model'
import { portfolioRequest } from './portfolio-api'
import { formatDay, panel, percent, tone } from './portfolio-format'

const ranges = [['1m', '1M'], ['3m', '3M'], ['1y', '1Y']] as const
const lineColors = ['#60a5fa', '#34d399', '#fbbf24', '#c084fc', '#fb7185', '#22d3ee', '#fb923c', '#a3e635']

export function usePortfolioHistory(companies: Listing[], token: string, range: Range) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; history?: Performance }>()
  const isins = companies.map(company => company.isin).sort().join(',')
  const key = [range, attempt, isins].join('/')
  useEffect(() => {
    if (!isins) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      portfolioRequest<Performance>(token, '/history?' + new URLSearchParams({ range, isins }), { signal: controller.signal }, 55_000)
        .then(history => { if (!controller.signal.aborted) setResult({ key, history }) })
        .catch(() => { if (!controller.signal.aborted) setResult({ key }) })
    }, 275)
    return () => { clearTimeout(timer); controller.abort() }
  }, [token, isins, range, key])
  return { history: result?.key === key ? result.history : undefined, loading: result?.key !== key, retry: () => setAttempt(value => value + 1) }
}

export function PortfolioHistoryChart({ history, loading, retry, range, onRange }: {
  history?: Performance; loading: boolean; retry: () => void; range: Range; onRange: (range: Range) => void
}) {
  const controls = <div role="group" aria-label="Portfolio chart range" className="flex gap-1 rounded-lg border border-slate-800 bg-[#0d1625] p-1">
    {ranges.map(([value, name]) => <button key={value} type="button" aria-pressed={range === value}
      onClick={() => onRange(value)} className={'rounded-md px-2.5 py-1.5 text-xs font-medium ' +
        (range === value ? 'bg-blue-500/20 text-blue-100' : 'text-slate-300 hover:bg-slate-800')}>{name}</button>)}
  </div>

  if (history?.state !== 'available') {
    const status = history?.state === 'no-overlap' ? 'The selected companies have fewer than two shared trading dates.'
      : history?.state === 'unconfigured' ? 'The history feed is not configured.' : 'Company performance is temporarily unavailable.'
    return <section className={panel + ' p-4'} aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">Portfolio performance</h2>{controls}</div>
      {loading ? <div role="status" aria-label="Loading portfolio performance"><ChartSkeleton className="mt-2 border-0 p-0 !bg-transparent" /></div>
        : <div className="space-y-2 py-6 text-sm text-slate-400">
          <p role="status">{status}</p>
          {history?.state !== 'unconfigured' && <button type="button" onClick={retry}
            className="text-xs font-medium text-blue-200 underline hover:text-white">Retry chart</button>}
        </div>}
    </section>
  }

  const last = history.rows.at(-1)!
  const hasBenchmark = last.benchmark !== null
  const comparison = hasBenchmark ? last.portfolio - last.benchmark! : null
  const series = [{ key: 'Portfolio', color: '#60a5fa', type: 'area' as const }]
  const subtitle = formatDay(history.rows[0].date) + ' – ' + formatDay(last.date) + ' · ' + history.coverage + ' of ' + history.total + ' companies'
  return <section aria-label="Portfolio history" className="min-w-0 space-y-2">
    <MarketChart title="Portfolio performance" subtitle={subtitle}
      x="Date" rows={history.rows.map(row => ({ Date: formatDay(row.date), Portfolio: row.portfolio, 'Nifty 50': row.benchmark }))}
      series={hasBenchmark ? [...series, { key: 'Nifty 50', color: '#fbbf24', dashed: true }] : series}
      controls={controls} suffix="%" centered tall />
    <dl className={panel + ' grid grid-cols-2 gap-3 p-4 sm:grid-cols-4'}>
      {([
        ['Range return', percent(last.portfolio), tone(last.portfolio)],
        ['Vs Nifty 50', comparison === null ? '—' : percent(comparison).replace(/%$/, ' pp'), tone(comparison)],
        ['Max drawdown', percent(history.summary?.maxDrawdown), tone(history.summary?.maxDrawdown)],
        ['Annualized volatility', percent(history.summary?.volatility, false), 'text-slate-100'],
      ] as const).map(([label, value, color]) => <div key={label} className="min-w-0">
        <dt className="text-xs text-slate-400">{label}</dt>
        <dd className={'mt-1 text-sm font-semibold tabular-nums ' + color}>{value}</dd>
      </div>)}
    </dl>
    <p className="px-1 text-xs text-slate-400">Price performance with equal starting weights, measured from the first shared close.</p>
  </section>
}

export function CompanyComparison({ history, companies }: { history: Performance; companies: Listing[] }) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set())
  const covered = new Set(history.companies.map(company => company.isin))
  const lines = companies.filter(company => covered.has(company.isin)).map((company, index) => ({
    key: company.isin, label: company.symbol, color: lineColors[index] ?? `hsl(${Math.round(index * 137.508) % 360} 80% 64%)`,
  }))
  const selected = lines.filter(line => !hidden.has(line.key))
  if (!lines.length) return null

  const rows = history.rows.map(row => ({ Date: formatDay(row.date), ...row.performance }))
  return <section className="min-w-0 space-y-2" aria-label="Compare saved companies">
    <div className={panel + ' p-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-300">{selected.length} of {lines.length} lines shown</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setHidden(new Set())} disabled={selected.length === lines.length}
            className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 disabled:opacity-50">Show all</button>
          <button type="button" onClick={() => setHidden(new Set(lines.map(line => line.key)))} disabled={!selected.length}
            className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 disabled:opacity-50">Hide all</button>
        </div>
      </div>
      <div role="group" aria-label="Company chart lines" className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-auto">
        {lines.map(line => <button key={line.key} type="button" aria-pressed={!hidden.has(line.key)}
          onClick={() => setHidden(current => {
            const next = new Set(current)
            if (next.has(line.key)) next.delete(line.key)
            else next.add(line.key)
            return next
          })}
          className={'flex items-center gap-1.5 rounded-md border border-slate-700 px-2 py-1 text-xs font-medium ' +
            (hidden.has(line.key) ? 'text-slate-400' : 'bg-slate-800 text-slate-100')}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: hidden.has(line.key) ? undefined : line.color }} aria-hidden />
          {line.label}
        </button>)}
      </div>
    </div>
    {selected.length ? <MarketChart title="Company performance comparison" subtitle="Daily price changes from the same starting date"
      x="Date" rows={rows} series={selected} suffix="%" centered tall showLegend={false} />
      : <section className={panel + ' p-4'}>
        <h2 className="text-sm font-semibold">Company performance comparison</h2>
        <p className="mt-2 text-xs text-slate-400">Select a company above to show its line.</p>
      </section>}
  </section>
}
