'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Activity, BarChart3, Bell, CalendarDays, Camera, ChartCandlestick, CircleDollarSign, CircleHelp, Coins, Gauge, Globe2, LayoutDashboard, LineChart, Newspaper, RefreshCw, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/context/auth-provider'
import { DataSkeleton, MetricSkeleton } from '@/app/dashboard/components/data-skeleton'
import MarketSections, { marketTabs, type MarketTab } from './market-sections'
import IntradayChart, { type IntradaySymbol, type OverviewTable } from './intraday-chart'
import { ScreenshotButton } from '@/components/screenshot-button'
import SnapshotActions from '@/components/snapshot-actions'
import MarketSnapshot from './market-snapshot'
import MarketView, { marketViewSignals } from './market-view'

type Quote = {
  price: number
  change: number | null
  open: number | null
  previousClose?: number | null
  high: number | null
  low: number | null
  source: string
  asOf: string | null
}

type Instrument = { name: string; symbol: string; group: string; quote: Quote | null }
type Snapshot = {
  checkedAt: string
  breadth?: { advances: number; declines: number; unchanged: number; asOf: string | null } | null
  sources: { source: string; state: 'available' | 'unavailable' | 'unauthorized' }[]
  instruments: Instrument[]
}

const backend = (process.env.NEXT_PUBLIC_BACKEND_URL || 'https://backend.mytradejournal.co.in').replace(/\/+$/, '')
const price = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ist = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
})
const istDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
const tabIcons = {
  overview: LayoutDashboard, options: ChartCandlestick, movers: TrendingUp, global: Globe2, mcx: Coins,
  liquidity: CircleDollarSign, news: Newspaper, calendar: CalendarDays, ipo: BarChart3, technicals: LineChart, briefing: Bell,
}
const chartSymbols: IntradaySymbol[] = ['nifty', 'bank', 'sensex', 'vix']
const expiryColumns = ['Index', 'Expiry', 'Cycle', 'DTE', 'Future', 'Max pain', 'Future − max pain', 'ATM IV %', 'PCR', 'OI bias']

function value(number: number | null | undefined) {
  return number == null ? '—' : price.format(number)
}

function changeText(change: number | null | undefined) {
  return change == null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(2)}%`
}

function changeColor(change: number | null | undefined) {
  if (change == null || change === 0) return 'text-slate-400'
  return change > 0 ? 'text-emerald-400' : 'text-rose-400'
}

function oiBias(pcr: number) {
  return pcr < 0.75 ? { label: 'Call-heavy', style: 'text-rose-300', fill: 'bg-gradient-to-r from-rose-500 to-amber-400' }
    : pcr > 1.15 ? { label: 'Put-heavy', style: 'text-emerald-300', fill: 'bg-gradient-to-r from-emerald-500 to-teal-300' }
      : { label: 'Balanced', style: 'text-amber-300', fill: 'bg-gradient-to-r from-amber-500 to-yellow-300' }
}

const istClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

function MarketClock() {
  const [now, setNow] = useState<Date>()
  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now ? <time dateTime={now.toISOString()} className="whitespace-nowrap text-xs tabular-nums text-slate-300">{istClock.format(now)} IST</time> : null
}

export default function MarketPulse() {
  const { isAuthenticated, token } = useAuth()
  const [request, setRequest] = useState(0)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [group, setGroup] = useState('All')
  const [tab, setTab] = useState<MarketTab>('overview')
  const [chartSymbol, setChartSymbol] = useState<IntradaySymbol>('nifty')
  const [overview, setOverview] = useState<OverviewTable[]>([])
  const [viewTables, setViewTables] = useState<OverviewTable[]>([])
  const [dialog, setDialog] = useState<'guide' | 'snapshot'>()
  const captureTarget = useRef<HTMLElement>(null)
  const [interval, setIntervalMs] = useState(20_000)

  useEffect(() => {
    if (!isAuthenticated || !token) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      setLoading(true)
      try {
        const response = await fetch(`${backend}/market-pulse`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
        })
        if (!response.ok) throw new Error('Market data request failed')
        const result: Snapshot = await response.json()
        if (!controller.signal.aborted) {
          setSnapshot(result)
          setError('')
        }
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not reach the market data service.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
          if (interval) timer = setTimeout(refresh, interval)
        }
      }
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [isAuthenticated, token, request, interval])

  const items = snapshot?.instruments ?? []
  const headline = ['Nifty 50', 'Bank Nifty', 'Sensex', 'India VIX'].map(name =>
    items.find(item => item.name === name) ?? { name, symbol: name, quote: null })
  const live = !!interval && !error && headline.some(({ quote }) => {
    const age = Date.now() - Date.parse(quote?.asOf ?? '')
    return age >= 0 && age < 5 * 60_000
  })
  const sectorMoves = items.filter((item) => item.group === 'Sector')
  const rows = group === 'All' ? items : items.filter((item) => item.group === group)
  const optionRows = overview.find(table => table.title === 'Options positioning')?.rows ?? []
  const niftyOptions = optionRows.find(row => row.Index === 'Nifty 50')
  const flowRows = overview.find(table => table.title === 'Latest reported institutional cash flows')?.rows ?? []
  const usdInr = overview.find(table => table.title === 'FX reference rates · daily')?.rows.find(row => row.Pair === 'USD/INR')
  const hasFlows = flowRows.length > 1 && flowRows.every(row => typeof row['Net (₹ Cr)'] === 'number' && row.Date === flowRows[0].Date)
  const combinedFunds = hasFlows ? flowRows.reduce((sum, row) => sum + Number(row['Net (₹ Cr)']), 0) : null
  const previousCloses = Object.fromEntries(chartSymbols.map((key, index) => {
    const quote = headline[index].quote
    return [key, typeof quote?.previousClose === 'number' && quote.asOf ? { value: quote.previousClose, date: istDay.format(new Date(quote.asOf)) } : null]
  }))
  const optionBias = typeof niftyOptions?.PCR === 'number' ? oiBias(niftyOptions.PCR) : null
  const zeroDte = optionRows.filter(row => row.Expiry === istDay.format(new Date())).map(row => row.Index).join(', ')
  const sortedSectors = sectorMoves.filter(item => typeof item.quote?.change === 'number').sort((a, b) => Number(a.quote?.change) - Number(b.quote?.change))
  const view = marketViewSignals(viewTables)
  const overviewBlocks = [
    { label: 'Benchmark indices', lines: headline.map(({ name, quote }) => `${name} · ${value(quote?.price)} · ${changeText(quote?.change)}`) },
    ...(view.count ? [{ label: 'Market mood · ' + view.mood, lines: view.signals.filter(signal => signal.level !== null).map(signal => signal.detail) }] : []),
    { label: 'Sector performance', lines: sectorMoves.map(({ name, quote }) => `${name} · ${changeText(quote?.change)}`) },
    ...(optionRows.length ? [{ label: 'Options positioning · Upstox', lines: optionRows.map(row => `${row.Index} · ${row.Expiry} · PCR ${row.PCR ?? '—'}`) }] : []),
    ...(flowRows.length ? [{ label: 'Institutional flows · NSE', lines: flowRows.map(row => `${row.Category} · ₹${row['Net (₹ Cr)'] ?? '—'} Cr · ${row.Date ?? '—'}`) }] : []),
  ]
  const maxSectorMove = Math.max(0.1, ...sectorMoves.map(({ quote }) => Math.abs(quote?.change ?? 0)))
  const status = snapshot?.sources.length === 0 ? 'No provider configured'
    : snapshot?.sources.some((source) => source.state === 'available') ? 'Quotes received'
      : snapshot ? 'Feeds unavailable' : loading && !error ? 'Connecting…' : 'Disconnected'

  return (
    <main ref={captureTarget} className="min-h-full bg-[#0b0f17] p-3 text-slate-100 sm:px-4 sm:py-3">
      <div className="mx-auto max-w-[96rem] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#111a28] px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/logo2.png" alt="" width={48} height={48} className="object-contain" />
            <div>
              <p className="text-xl font-bold text-white sm:text-2xl">MyTradeJournal</p>
              <p className="text-xs font-medium text-emerald-300">www.mytradejournal.co.in</p>
            </div>
          </div>
          <span className="text-sm font-semibold text-slate-200">{marketTabs.find(([id]) => id === tab)?.[1]}</span>
        </div>
        <header className="space-y-3 border-b border-slate-800/80 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-900/30">
              <Activity size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">India Market Pulse</h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> NSE · BSE
                </span>
                {live && <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-300">● Live</span>}
                <MarketClock />
              </div>
              <p className="text-[11px] tabular-nums text-slate-400">
                {snapshot ? `Snapshot · ${ist.format(new Date(snapshot.checkedAt))} IST` : 'NSE and BSE quote snapshots'}
                {typeof usdInr?.Rate === 'number' && <span title={`ECB reference rate · ${usdInr.Date}`}> · USD/INR ₹{value(usdInr.Rate)}</span>}
                {snapshot?.breadth && ` · Adv ${snapshot.breadth.advances} / Dec ${snapshot.breadth.declines}`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3" data-html2canvas-ignore>
            <ScreenshotButton target={captureTarget} filename={'mytradejournal-market-pulse-' + tab} label="Screenshot this tab" />
            <Button asChild size="sm" variant="outline" className="h-7 border-blue-500/40 bg-blue-500/10 px-2 text-xs text-blue-200 hover:bg-blue-900 hover:text-white">
              <Link href="/dashboard/portfolio">My Portfolio</Link>
            </Button>
            <Button size="sm" variant="outline" className="h-7 border-sky-500/35 bg-sky-500/10 px-2 text-xs text-sky-200 hover:bg-sky-900 hover:text-white" onClick={() => setDialog('guide')}>
              <CircleHelp size={13} /> Guide
            </Button>
            <Button size="sm" variant="outline" className="h-7 border-amber-500/35 bg-amber-500/10 px-2 text-xs text-amber-200 hover:bg-amber-900 hover:text-white" onClick={() => setDialog('snapshot')}>
              <Camera size={13} /> Snapshot
            </Button>
            <Button variant="outline" size="sm" className="h-7 border-blue-500/40 bg-blue-500/10 px-2 text-xs text-blue-200 hover:bg-blue-900 hover:text-white" disabled={loading && tab === 'overview'} onClick={() => setRequest((id) => id + 1)}>
              <RefreshCw className={loading ? 'animate-spin' : ''} size={13} /> Refresh
            </Button>
            <span role="status" className="rounded border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300">
              {error ? 'Refresh unavailable' : status}
            </span>
            <select aria-label="Auto-refresh interval" title="Dashboard polling interval. Provider timestamps show when data last updated."
              className="h-7 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs" value={interval} onChange={(event) => setIntervalMs(Number(event.target.value))}>
              <option value={5_000}>Every 5s</option><option value={15_000}>Every 15s</option>
              <option value={20_000}>Every 20s</option><option value={60_000}>Every 60s</option><option value={0}>Paused</option>
            </select>
            {optionBias && <span className={'rounded-md border border-slate-800 px-2 py-1 text-xs font-semibold ' + optionBias.style}>Nifty OI · {optionBias.label}</span>}
            {zeroDte && <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-200">{zeroDte} · expiry today</span>}
          </div>
        </header>
        {tab === 'overview' && snapshot && items.some(item => item.quote) && <SnapshotActions
          compact title="India Market Pulse · Overview" date={ist.format(new Date(snapshot.checkedAt)) + ' IST'}
          file="india-market-pulse" blocks={overviewBlocks} quoteStatus={live ? 'Live' : undefined} />}

        {error && <p role="alert" className="rounded-md border border-amber-900 bg-amber-950/30 p-3 text-sm text-amber-200">{error} {snapshot && 'Showing the last received snapshot.'}</p>}
        {snapshot?.sources.length === 0 && (
          <p className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm text-slate-300">
            Connect Upstox or Zerodha Kite on the server to receive market quotes.
          </p>
        )}

        <nav data-html2canvas-ignore aria-label="Market sections" className="flex gap-1 overflow-x-auto rounded-lg border border-slate-800 bg-[#111a28] p-1">
          {marketTabs.map(([id, label]) => {
            const Icon = tabIcons[id]
            return <button key={id} type="button" aria-current={id === tab ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-2.5 text-sm font-medium ${id === tab
                ? 'border-blue-500/40 bg-blue-500/15 text-blue-100'
                : id === 'briefing' ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  : 'border-transparent text-slate-300 hover:bg-slate-800'}`}
              onClick={() => setTab(id)}><Icon aria-hidden size={14} />{label}</button>
          })}
        </nav>
        <section aria-label="Key indices" aria-busy={!snapshot && loading} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {!snapshot && loading && !error ? Array.from({ length: 6 }, (_, index) => <MetricSkeleton key={index} />) : <>
          {headline.map(({ name, symbol, quote }, index) => (
            <article key={symbol} className="relative rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5 hover:border-slate-600">
              <button type="button" onClick={() => { setChartSymbol(chartSymbols[index]); setTab('overview') }} aria-label={`Open ${name} chart`}
                className="absolute inset-0 rounded-[0.875rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400" />
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{name}</h2>
              <div className="mt-1.5 text-xl font-bold tabular-nums sm:text-2xl">{value(quote?.price)}</div>
              <div className={`mt-1 text-xs font-semibold tabular-nums ${changeColor(quote?.change)}`}>
                {typeof quote?.previousClose === 'number' && `${quote.price >= quote.previousClose ? '+' : ''}${value(quote.price - quote.previousClose)} `}
                {changeText(quote?.change)}
              </div>
              {quote && <p className="mt-1 text-[10px] text-slate-400" title={`${quote.source}${quote.asOf ? ' · ' + ist.format(new Date(quote.asOf)) + ' IST' : ''}`}>
                L {value(quote.low)} · H {value(quote.high)} · <span className="text-slate-500">{quote.source}</span>
              </p>}
            </article>
          ))}
          <article className="relative rounded-[0.875rem] border border-amber-900/75 bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5 hover:border-amber-600">
            <button type="button" onClick={() => setTab('options')} aria-label="Open options positioning"
              className="absolute inset-0 rounded-[0.875rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400" />
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Nifty PCR (OI)</h2>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-amber-300">{value(typeof niftyOptions?.PCR === 'number' ? niftyOptions.PCR : null)}</p>
            <p className="mt-1 text-xs text-slate-300">Max pain {value(typeof niftyOptions?.['Max pain'] === 'number' ? niftyOptions['Max pain'] : null)}</p>
            <p className="mt-1 text-[10px] text-slate-400">{niftyOptions?.Expiry ? `Upstox · ${niftyOptions.Expiry} expiry` : 'Option chain snapshot'}</p>
          </article>
          <article className="relative rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5 hover:border-slate-600">
            <button type="button" onClick={() => setTab('liquidity')} aria-label="Open institutional cash flows"
              className="absolute inset-0 rounded-[0.875rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400" />
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">FII + DII Cash</h2>
            <p className={'mt-2 text-xl font-semibold tabular-nums ' + changeColor(combinedFunds)}>{combinedFunds == null ? '—' : `₹${value(combinedFunds)} Cr`}</p>
            <p className="mt-1 text-[10px] text-slate-300">{flowRows.map(row => `${row.Category} ${row['Net (₹ Cr)'] ?? '—'}`).join(' · ')}</p>
            <p className="mt-1 text-[10px] text-slate-400">{flowRows[0]?.Date ? `NSE · ${flowRows[0].Date}` : 'Cash market net flows'}</p>
          </article>
          </>}
        </section>

        {tab !== 'overview' && <MarketSections key={tab} tab={tab} token={isAuthenticated ? token : null} backend={backend} refresh={request} interval={interval} />}
        {tab === 'overview' && <MarketView backend={backend} token={isAuthenticated ? token : null} refresh={request} interval={interval}
          onOptions={() => setTab('options')} onSnapshot={setViewTables} />}
        {tab === 'overview' && <div className="grid min-w-0 gap-4 xl:grid-cols-[2fr_1fr]">
          <IntradayChart key={chartSymbol} symbol={chartSymbol} onSymbol={setChartSymbol} backend={backend}
            token={isAuthenticated ? token : null} refresh={request} interval={interval} onOverview={setOverview} previousCloses={previousCloses} />
          <div className="grid">
            <section className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold"><Gauge size={15} className="text-amber-300" /> PCR signal</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">Put open interest divided by call open interest. Below 0.75 is call-heavy. Above 1.15 is put-heavy.</p>
              {optionRows.length ? <div className="mt-4 space-y-4">
                {optionRows.map(row => {
                  const pcr = typeof row.PCR === 'number' ? row.PCR : null
                  const bias = pcr != null ? oiBias(pcr) : null
                  const future = typeof row.Future === 'number' ? row.Future : null
                  const gap = typeof row['Future − max pain'] === 'number' ? row['Future − max pain'] : null
                  return <div key={row.Index}>
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="font-semibold">{row.Index} <span className="font-normal text-slate-400">
                        {row.Expiry}{typeof row.DTE === 'number' ? ' · ' + row.DTE + 'd' : ''}
                      </span></span>
                      <span className={bias?.style ?? 'text-slate-400'}>{pcr == null ? '—' : `${pcr.toFixed(2)} · ${bias?.label}`}</span>
                    </div>
                    <div className="my-1 h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div className={'h-full rounded-full ' + (bias?.fill ?? '')} style={{ width: `${Math.min(100, (pcr ?? 0) / 2 * 100)}%` }} />
                    </div>
                    <p className="flex flex-wrap justify-between gap-x-2 text-[10px] text-slate-400">
                      <span>Max pain {value(typeof row['Max pain'] === 'number' ? row['Max pain'] : null)}</span>
                      {future !== null && <span title="Futures quote and distance from max pain">
                        Fut {value(future)}{gap === null ? '' : ` (${gap > 0 ? '+' : ''}${value(gap)})`}
                      </span>}
                    </p>
                  </div>
                })}
              </div> : !overview.length && loading && !error ? <div className="mt-4 space-y-4">
                {[0, 1, 2].map(index => <div key={index} className="space-y-2">
                  <DataSkeleton className="h-3 w-4/5" /><DataSkeleton className="h-2.5 w-full" /><DataSkeleton className="h-2 w-24" />
                </div>)}
              </div> : <p className="mt-4 text-xs text-slate-400">No option-chain snapshot.</p>}
              {snapshot?.breadth && <div className="mt-4 rounded-lg border border-slate-800 bg-[#0f172a] px-3 py-2 text-xs text-slate-300">
                <strong>Nifty breadth</strong> · <span className="text-emerald-300">{snapshot.breadth.advances} advancing</span>
                {' · '}<span className="text-rose-300">{snapshot.breadth.declines} declining</span>
                {' · '}{snapshot.breadth.unchanged} unchanged
                <div aria-hidden="true" className="my-2 flex h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div className="bg-emerald-400" style={{ flexGrow: snapshot.breadth.advances }} />
                  <div className="bg-rose-400" style={{ flexGrow: snapshot.breadth.declines }} />
                  <div className="bg-slate-500" style={{ flexGrow: snapshot.breadth.unchanged }} />
                </div>
                <p className="text-[10px] text-slate-400">NSE{snapshot.breadth.asOf && ` · ${ist.format(new Date(snapshot.breadth.asOf))} IST`}</p>
              </div>}
            </section>
          </div>
        </div>}
        {tab === 'overview' && snapshot && <>
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
              <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Market context</h2>
                <button type="button" onClick={() => setTab('news')} className="text-xs text-sky-300 underline">Full news</button></div>
              <ul className="mt-3 space-y-3 text-xs leading-relaxed text-slate-300">
                {headline[0].quote && <li>Nifty 50 is <span className={changeColor(headline[0].quote.change)}>{changeText(headline[0].quote.change)}</span> against its previous close.</li>}
                {snapshot.breadth && <li>Nifty 50 breadth shows <strong>{snapshot.breadth.advances} advancing</strong> and <strong>{snapshot.breadth.declines} declining</strong> constituents.</li>}
                {sortedSectors[0] && <li>{sortedSectors[0].name} has the weakest move among tracked sectors at <span className={changeColor(sortedSectors[0].quote?.change)}>{changeText(sortedSectors[0].quote?.change)}</span>.</li>}
                {combinedFunds !== null && <li>Reported net FII and DII cash flow was <strong>₹{value(combinedFunds)} Cr</strong> on {flowRows[0]?.Date}.</li>}
              </ul>
            </section>
            {(['Nifty 50 gainers', 'Nifty 50 losers'] as const).map((title) => {
              const movers = overview.find(table => table.title === title)?.rows ?? []
              return <section key={title} className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">{title}</h2>
                  <button type="button" onClick={() => setTab('movers')} className="text-xs text-sky-300 underline">All movers</button>
                </div>
                {movers.length ? <ul className="mt-3 space-y-2">
                  {movers.slice(0, 5).map(row => <li key={String(row.Symbol)} className="flex justify-between gap-3 rounded-md border border-slate-800 bg-[#0d1521] px-2.5 py-2 text-xs">
                    <span className="font-semibold">{row.Symbol}</span>
                    <div className="text-right"><span className="tabular-nums">₹{value(typeof row.Last === 'number' ? row.Last : null)}</span>
                      <span className={'ml-2 tabular-nums ' + changeColor(Number(row['Change %']))}>{changeText(Number(row['Change %']))}</span></div>
                  </li>)}
                </ul> : <p className="mt-3 text-xs text-slate-400">No current NSE readings.</p>}
              </section>
            })}
          </div>
          <section className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
            <div className="flex items-center justify-between gap-2"><h2 id="nearest-expiry-heading" className="text-sm font-semibold">Nearest expiry and max pain summary</h2>
              <button type="button" onClick={() => setTab('options')} className="text-xs text-sky-300 underline">Open option chain</button></div>
            {optionRows.length ? <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
              <table aria-labelledby="nearest-expiry-heading" className="w-full whitespace-nowrap text-left text-xs tabular-nums">
                <thead className="bg-[#0d1521] text-slate-400">
                  <tr>{expiryColumns.map(column => <th scope="col" key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {optionRows.map(row => {
                    const bias = typeof row.PCR === 'number' ? oiBias(row.PCR) : null
                    return <tr key={row.Index}>
                      <th scope="row" className="px-3 py-2 font-semibold">{row.Index}</th>
                      {expiryColumns.slice(1, -1).map(column => {
                        const metric = row[column]
                        const display = typeof metric === 'number' && column !== 'DTE' ? value(metric) : metric ?? '—'
                        return <td key={column} title={column === 'Future' && typeof row['Futures trade date'] === 'string'
                          ? 'Futures trade date · ' + row['Futures trade date'] : undefined}
                          className={'px-3 py-2 ' + (column === 'Max pain' ? 'text-violet-200' : 'text-slate-300')}>{display}</td>
                      })}
                      <td className={'px-3 py-2 font-semibold ' + (bias?.style ?? 'text-slate-400')}>{bias?.label ?? '—'}</td>
                    </tr>
                  })}
                </tbody>
              </table>
            </div> : <p className="mt-3 text-xs text-slate-400">No options positioning snapshot.</p>}
          </section>
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-lg border border-slate-800 bg-[#111a28] p-4 lg:col-span-2">
              <h2 className="mb-4 text-sm font-semibold">Sector performance</h2>
              <div className="space-y-3">
                {sectorMoves.map(({ name, quote }) => {
                  const change = quote?.change
                  return <div key={name} className="grid grid-cols-[6rem_1fr_4.5rem] items-center gap-3 text-sm">
                    <span className="text-slate-300">{name}</span>
                    <div aria-hidden="true" className="relative h-3 rounded bg-slate-800">
                      <span className="absolute left-1/2 h-full w-px bg-slate-500" />
                      {change != null && <span className={`absolute h-full rounded ${change >= 0 ? 'left-1/2 bg-emerald-500' : 'right-1/2 bg-rose-500'}`} style={{ width: `${Math.abs(change) / maxSectorMove * 50}%` }} />}
                    </div>
                    <span className={`text-right tabular-nums ${changeColor(change)}`}>{changeText(change)}</span>
                  </div>
                })}
              </div>
            </section>
            <section className="rounded-lg border border-slate-800 bg-[#111a28] p-4">
              <h2 className="mb-4 text-sm font-semibold">Data sources</h2>
              {snapshot.sources.length === 0 && <p className="text-sm text-slate-400">Awaiting configuration</p>}
              {snapshot.sources.map(({ source, state }) => (
                <div key={source} className="mb-2 flex justify-between gap-2 text-sm">
                  <span>{source}</span><span className={state === 'available' ? 'text-teal-300' : 'text-amber-300'}>{state === 'available' ? 'Quotes received' : state === 'unauthorized' ? 'Token rejected' : 'Unavailable'}</span>
                </div>
              ))}
              <p className="mt-4 text-xs text-slate-400">Last checked {ist.format(new Date(snapshot.checkedAt))} IST</p>
            </section>
          </div>
          <section className="rounded-lg border border-slate-800 bg-[#111a28]">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <h2 className="text-sm font-semibold">Market quotes</h2>
              <select aria-label="Filter instruments" value={group} onChange={(event) => setGroup(event.target.value)} className="rounded border border-slate-700 bg-[#0a101a] px-2 py-1 text-sm">
                {['All', 'Benchmark', 'Volatility', 'Sector', 'Watchlist'].map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="border-y border-slate-800 bg-[#0d1521] text-xs text-slate-400">
                  <tr>{['Instrument', 'Last', 'Change', 'Open', 'High', 'Low', 'Source', 'Quote time (IST)'].map((column) => <th scope="col" key={column} className="px-4 py-3 font-medium">{column}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {rows.map(({ name, symbol, quote }) => (
                    <tr key={symbol} className="tabular-nums">
                      <th scope="row" className="px-4 py-3 font-medium">{name}<span className="ml-2 text-xs text-slate-400">{symbol.split(':')[0]}</span></th>
                      <td className="px-4 py-3">{value(quote?.price)}</td>
                      <td className={`px-4 py-3 ${changeColor(quote?.change)}`}>{changeText(quote?.change)}</td>
                      <td className="px-4 py-3">{value(quote?.open)}</td>
                      <td className="px-4 py-3">{value(quote?.high)}</td>
                      <td className="px-4 py-3">{value(quote?.low)}</td>
                      <td className="px-4 py-3 text-slate-400">{quote?.source ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-400">{quote?.asOf ? ist.format(new Date(quote.asOf)) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>}
        <Dialog open={!!dialog} onOpenChange={(open) => { if (!open) setDialog(undefined) }}>
          <DialogContent className="max-h-[85vh] overflow-y-auto border-slate-700 bg-[#111a28] text-slate-100">
            <DialogHeader>
              <DialogTitle>{dialog === 'guide' ? 'Market Pulse guide' : 'Market snapshot'}</DialogTitle>
              <DialogDescription className="text-slate-400">{dialog === 'guide' ? 'Read the data and choose a section.' : 'Copy or download the latest overview.'}</DialogDescription>
            </DialogHeader>
            {dialog === 'guide' ? <ul className="space-y-3 text-sm text-slate-300">
              <li><strong className="text-white">Overview</strong> · read the five-signal Market View and select a benchmark for five-minute candles.</li>
              <li><strong className="text-white">Options</strong> · compare monthly positioning and the Nifty weekly ladder, then select an expiry for the full chain and max pain curve.</li>
              <li><strong className="text-white">Movers</strong> · switch segments or select a sector on the heatmap. Open a stock row for its chart.</li>
              <li><strong className="text-white">Global and MCX</strong> · compare equity and commodity moves, yield curves, FX reference rates and futures expiries.</li>
              <li><strong className="text-white">FII / DII</strong> · read the latest flows and compare them with prior sessions. The coverage labels show which reports contributed to each total.</li>
              <li><strong className="text-white">News and IPOs</strong> · filter headlines by category or IPOs by stage. Open a GMP row for the reported history and subscriptions.</li>
              <li><strong className="text-white">EMA &amp; Ind</strong> · use the last completed session’s pivot levels and 5 EMA alongside the longer-term indicators.</li>
              <li><strong className="text-white">Calendar and Briefing</strong> · check upcoming releases, holidays and expiries before copying the market briefing.</li>
              <li><strong className="text-white">Snapshot</strong> · copy or download the latest figures with their sources.</li>
            </ul> : dialog === 'snapshot' && <MarketSnapshot backend={backend} token={token} tab={tab}
              overview={overviewBlocks} checkedAt={snapshot?.checkedAt} live={live} />}
          </DialogContent>
        </Dialog>
      </div>
    </main>
  )
}
