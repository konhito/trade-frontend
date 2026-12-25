'use client'

import { useState } from 'react'
import { Activity, BriefcaseBusiness, TrendingDown, TrendingUp } from 'lucide-react'
import { portfolioMovers, type Listing, type Performance, type Range, type portfolioSession } from '../portfolio-model'
import { formatDay, panel, percent, tone } from './portfolio-format'

type Session = ReturnType<typeof portfolioSession>

export function PortfolioTotals({ session }: { session: Session }) {
  const { date, total, coverage, average, advances, declines, flat } = session
  const cards = [
    { name: 'Tracked companies', value: String(total), detail: 'NSE and BSE', icon: BriefcaseBusiness },
    { name: 'Average session move', value: percent(average), detail: (date ? formatDay(date) + ' · ' : '') + coverage + ' of ' + total + ' quoted',
      icon: Activity, color: tone(average) },
    { name: 'Advancing', value: coverage ? String(advances) : '—', detail: (coverage ? flat + ' unchanged' : 'Awaiting quotes'), icon: TrendingUp,
      color: advances ? 'text-emerald-300' : undefined },
    { name: 'Declining', value: coverage ? String(declines) : '—', detail: date ? formatDay(date) : 'Awaiting quotes', icon: TrendingDown,
      color: declines ? 'text-rose-300' : undefined },
  ]
  return <section aria-label="Portfolio totals" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {cards.map(({ name, value, detail, icon: Icon, color }) => <article key={name} className={panel + ' p-3 sm:p-4'}>
      <div className="flex items-start justify-between gap-1">
        <h2 className="text-xs font-medium text-slate-300 sm:text-sm">{name}</h2>
        <Icon className="hidden shrink-0 text-blue-300 sm:block" aria-hidden size={16} />
      </div>
      <p className={'mt-2 break-words text-base font-semibold tracking-tight tabular-nums sm:text-xl ' + (color ?? 'text-white')}>{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </article>)}
  </section>
}

export function PortfolioMovers({ session, companies, history, range, onCompany }: {
  session: Session; companies: Listing[]; history?: Performance; range: Range; onCompany: (isin: string) => void
}) {
  const [period, setPeriod] = useState<'session' | 'range'>('session')
  const changes = period === 'session' ? session.byIsin : new Map(history?.companies.map(company => [company.isin, company.returnPct]))
  const { gainers, losers } = portfolioMovers(companies, changes)
  const coverage = changes.size
  return <section className={panel + ' p-4'} aria-label="Portfolio movers">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold">Portfolio movers</h2>
        <p className="mt-1 text-xs text-slate-400">
          {period === 'session' ? (session.date ? formatDay(session.date) : 'Latest session') : range.toUpperCase() + ' chart range'}
          {coverage < companies.length && ' · ' + coverage + ' of ' + companies.length + ' companies'}
        </p>
      </div>
      <div role="group" aria-label="Mover comparison" className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0d1625] p-1">
        {([['session', 'Session'], ['range', 'Chart range']] as const).map(([value, label]) =>
          <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}
            className={'rounded-md px-2 py-1 text-xs font-medium ' + (period === value ? 'bg-blue-500/20 text-blue-100' : 'text-slate-300 hover:bg-slate-800')}>
            {label}
          </button>)}
      </div>
    </div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
      {([['Top gainers', gainers, TrendingUp, 'text-emerald-300'], ['Top losers', losers, TrendingDown, 'text-rose-300']] as const)
        .map(([heading, rows, Icon, color]) => <div key={heading} className="rounded-lg border border-slate-800 bg-[#0d1625] px-3 py-2.5">
          <h3 className={'flex items-center gap-1.5 text-xs font-semibold ' + color}><Icon size={14} aria-hidden /> {heading}</h3>
          {rows.length ? <ol className="mt-2 divide-y divide-slate-800">
            {rows.slice(0, 5).map(row => <li key={row.company.isin}>
              <button type="button" onClick={() => onCompany(row.company.isin)}
                className="flex w-full justify-between gap-2 py-2 text-left text-xs hover:text-blue-200">
                <span className="min-w-0"><strong>{row.company.symbol}</strong>
                  <span className="mt-0.5 block truncate text-[10px] text-slate-400" title={row.company.name}>{row.company.name}</span>
                </span>
                <strong className={'shrink-0 tabular-nums ' + color}>{percent(row.change)}</strong>
              </button>
            </li>)}
          </ol> : <p className="mt-2 text-xs text-slate-400">{coverage === 0 ? 'Awaiting market data.' : heading === 'Top gainers' ? 'No rising companies.' : 'No falling companies.'}</p>}
        </div>)}
    </div>
  </section>
}
