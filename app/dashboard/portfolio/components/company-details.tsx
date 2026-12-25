'use client'

import { useEffect, useState } from 'react'
import { ChartSkeleton } from '@/app/dashboard/components/data-skeleton'
import { MarketChart } from '../../market-pulse/components/market-chart'
import { sessionChange, type Listing, type Quote, type Range } from '../portfolio-model'
import { portfolioRequest } from './portfolio-api'
import { panel, percent, formatDay, tone, tradeTime } from './portfolio-format'

const ranges = { '1m': '1M', '3m': '3M', '1y': '1Y' } as const
type History = { state: string; rows: { date: string; close: number; volume: number }[] }
const volume = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })

export function CompanyDetails({ company, quote, token }: {
  company: Listing; quote?: Quote; token: string
}) {
  const [range, setRange] = useState<Range>('3m')
  const [history, setHistory] = useState<History>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    portfolioRequest<History>(token, '/' + company.isin + '/history?range=' + range, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setHistory(result) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [token, company.isin, range])

  const session = sessionChange(quote)
  const closes = history?.rows.filter(row => Number.isFinite(row.close) && row.close > 0) ?? []
  const base = closes[0]?.close
  let peak = base
  let drawdown = 0
  const chartRows = closes.map(row => {
    peak = Math.max(peak, row.close)
    drawdown = Math.min(drawdown, (row.close / peak - 1) * 100)
    return { Date: formatDay(row.date), Return: (row.close / base - 1) * 100 }
  })
  const periodChange = chartRows.length > 1 ? chartRows.at(-1)!.Return : null
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="text-xs font-medium text-slate-400">Session move</p>
        <p className={'mt-1 text-3xl font-semibold tabular-nums ' + tone(session)}>{percent(session)}</p>
        <p className="mt-1 text-xs text-slate-400">
          {quote?.lastTradeAt && 'Last trade ' + tradeTime.format(new Date(quote.lastTradeAt)) + ' IST'}
        </p>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label="Company history range" className="flex gap-1 rounded-lg border border-slate-800 bg-[#0d1625] p-1">
        {Object.entries(ranges).map(([value, label]) => <button key={value} type="button" aria-pressed={range === value}
          className={'rounded-md px-3 py-1.5 text-xs font-medium ' + (range === value ? 'bg-blue-500/20 text-blue-100' : 'text-slate-300 hover:bg-slate-800')}
          onClick={() => {
            if (range === value) return
            setHistory(undefined)
            setError(false)
            setRange(value as Range)
          }}>{label}</button>)}
      </div>
    </div>
    {chartRows.length >= 2 ? <MarketChart title={company.symbol + ' performance'} subtitle="Daily price change from the first close shown"
      x="Date" rows={chartRows} suffix="%"
      series={[{ key: 'Return', color: '#66a1ff', type: 'area' }]} centered />
      : !history && !error ? <div aria-busy="true" role="status" aria-label="Loading daily prices"><ChartSkeleton /></div>
        : <p role="status" className={panel + ' px-3 py-5 text-sm text-slate-400'}>
        {error || history?.state === 'unavailable' ? 'Price history is temporarily unavailable.'
          : history?.state === 'unconfigured' ? 'The price history feed is not configured.'
            : 'Fewer than two closes are available for this range.'}
      </p>}
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {[
        ['Range return', percent(periodChange)], ['Max drawdown', percent(chartRows.length > 1 ? drawdown : null)],
        ['Session volume', quote?.volume == null ? '—' : volume.format(quote.volume)],
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-800 bg-[#0d1625] p-2.5">
        <dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 text-sm tabular-nums">{value}</dd>
      </div>)}
    </dl>
  </div>
}
