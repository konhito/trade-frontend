'use client'

import { ScreenshotSection } from '@/components/screenshot-button'
import { useEffect, useMemo, useState } from 'react'
import { ChartSkeleton, MetricSkeleton, TableSkeleton } from '@/app/dashboard/components/data-skeleton'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MarketChart } from './market-chart'
import { SectionCharts, SectionHighlights } from './market-section-visuals'
import SnapshotActions from '@/components/snapshot-actions'
import EquityTrend from './equity-trend'
import IpoHistory from './ipo-history'
import OptionPositioning from './option-positioning'

export const marketTabs = [
  ['overview', 'Overview'], ['options', 'Option Chain'], ['movers', 'Gainers'], ['global', 'Global'],
  ['mcx', 'MCX'], ['liquidity', 'FII / DII'], ['news', 'News'], ['ipo', 'IPO & Corp'],
  ['technicals', 'EMA & Ind'], ['calendar', 'Calendar'], ['briefing', 'Briefing'],
] as const

export type MarketTab = typeof marketTabs[number][0]
type Cell = string | number | null
type Row = Record<string, Cell>
type Table = { title: string; source: string; sourceUrl?: string; note?: string; rows: Row[]; state: 'available' | 'unavailable' | 'unconfigured' }
type Section = { tables: Table[]; checkedAt: string }
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 })
const inputClass = 'rounded border border-slate-700 bg-[#0a101a] px-2 py-1.5 text-sm text-slate-100'
const privateColumns = new Set(['ID', 'Instrument key', 'Sector key'])
const headlineTables = ['Live market headlines', 'News for tracked equities', 'Moneycontrol headlines', 'ET Markets headlines']
const newsCategories = ['All', 'Macro', 'Derivatives', 'IPO & Stocks'] as const
const marketSegments = [
  ['nifty50', 'Nifty 50'], ['midcap', 'Midcap 100'], ['smallcap', 'Smallcap 100'], ['nifty500', 'Nifty 500'], ['cash', 'Cash / most active'],
] as const
const ipoStatuses = [['all', 'All'], ['open', 'Open'], ['upcoming', 'Upcoming'], ['allotment', 'Allotment'], ['listed', 'Listed']] as const
const indexSymbols = { 'Nifty 50': 'nifty', 'Bank Nifty': 'bank', Sensex: 'sensex' } as const
const sectionTitles: Record<Exclude<MarketTab, 'overview'>, string> = {
  options: 'Option Chain OI, Max Pain & PCR Analyzer',
  movers: 'Market Tracker',
  global: 'Global Markets, Yields, Forex & Macro',
  mcx: 'MCX Commodities Terminal',
  liquidity: 'Institutional Liquidity',
  news: 'Market News & Sector Analysis',
  calendar: 'Quarterly Results & Economic Calendar',
  ipo: 'IPO Watch, Recent Listings & Corporate Actions',
  technicals: 'Moving Averages & Technical Indicators',
  briefing: 'Before the Bell',
}

function display(value: Cell | undefined) {
  if (typeof value === 'number') return number.format(value)
  return value ?? '—'
}

function SegmentCards({ active, levels, onChoose }: {
  active: string; levels: Row[]; onChoose: (segment: string) => void
}) {
  return <div role="group" aria-label="Market segment cards" className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
    {marketSegments.map(([segment, name]) => {
      const quote = levels.find(row => row.Segment === segment)
      const change = quote?.['Change %']
      return <button key={segment} type="button" aria-pressed={segment === active} onClick={() => onChoose(segment)}
        className={'min-w-0 rounded-xl border p-2.5 text-left ' + (segment === active
          ? 'border-blue-400/80 bg-blue-500/15 ring-1 ring-blue-500/30' : 'border-slate-700 bg-slate-900/70 hover:border-slate-500')}>
        <span className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-[11px] font-bold uppercase text-slate-100">{name}</span>
          {typeof change === 'number' && <span className={'text-[10px] font-semibold tabular-nums ' + (change < 0 ? 'text-rose-300' : change > 0 ? 'text-emerald-300' : 'text-slate-300')}>
            {change > 0 ? '+' : ''}{display(change)}%
          </span>}
        </span>
        <span className="mt-1 block text-sm font-semibold tabular-nums text-slate-100">{segment === 'cash' ? 'Volume & turnover' : display(quote?.Last)}</span>
        <span className="mt-0.5 block text-[10px] text-slate-400">{quote?.['Snapshot (IST)'] ?? (segment === 'cash' ? 'NSE cash market' : 'Awaiting index quote')}</span>
      </button>
    })}
  </div>
}

function SegmentLeaders({ rows, name, onDetails }: { rows: Row[]; name: string; onDetails: (row: Row) => void }) {
  const sorted = rows.filter(row => typeof row['Change %'] === 'number').slice().sort((a, b) => Number(b['Change %']) - Number(a['Change %']))
  const winners = sorted.filter(row => Number(row['Change %']) > 0).slice(0, 5)
  const losers = sorted.filter(row => Number(row['Change %']) < 0).reverse().slice(0, 5)
  return <section className="rounded-xl border border-slate-800 bg-[#111a28] p-3.5">
    <h2 className="text-sm font-semibold">{name} segment movers</h2>
    <div className="mt-2 grid gap-3 md:grid-cols-2">
      {([[winners, 'Top gainers', 'text-emerald-300', '+'], [losers, 'Top losers', 'text-rose-300', '']] as const).map(([leaders, title, color, prefix]) =>
        <div key={title} className="rounded-lg border border-slate-800 bg-[#0d1521] p-3">
          <h3 className={'text-xs font-semibold ' + color}>{title}</h3>
          {leaders.length ? <ul className="mt-1 divide-y divide-slate-800">
            {leaders.map(row => <li key={row.Symbol} className="flex items-center justify-between gap-2 py-1.5 text-xs tabular-nums">
              <button type="button" onClick={() => onDetails(row)} className="truncate text-left font-medium text-slate-100 hover:text-blue-200">{row.Symbol}</button>
              <span className="shrink-0 text-slate-300">{display(row.Last)} <strong className={'ml-1 ' + color}>{prefix}{display(row['Change %'])}%</strong></span>
            </li>)}
          </ul> : <p className="mt-1 text-xs text-slate-400">No matching companies.</p>}
        </div>)}
    </div>
  </section>
}

const shareableTables = new Set([
  'Latest reported institutional cash flows',
  'IPO issues',
  'Daily pivots and 5 EMA',
  'India macro releases',
  'RBI monetary policy calendar',
  'India Union Budget',
  'U.S. Federal Reserve calendar',
  'U.S. inflation and employment releases',
  'U.S. GDP, income and trade releases',
  'Exchange holidays',
  'Quarterly results filings',
  'Board meetings and results filings',
  'Upcoming IPO events',
  'Index option expiry schedule · next 45 days',
  'Index option expiries in the next 7 days',
])

function TableView({ table, rows, onDetails }: { table: Table; rows: Row[]; onDetails: (row: Row) => void }) {
  const columns = [...new Set(rows.flatMap(Object.keys))].filter((key) => !privateColumns.has(key))
  return (
    <ScreenshotSection title={table.title} share={rows.length > 0 && shareableTables.has(table.title)}
      actionsClassName="px-4 py-3" className="rounded-lg border border-slate-800 bg-[#111a28]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
        <h2 className="text-sm font-semibold">{table.title}</h2>
        {table.sourceUrl && /^https:\/\//i.test(table.sourceUrl)
          ? <a className="text-xs text-teal-300 underline" href={table.sourceUrl} target="_blank" rel="noreferrer">{table.source}</a>
          : <p className="text-xs text-slate-400">{table.source}</p>}
      </div>
      {table.note && <p className="px-4 pb-3 text-xs text-slate-400">{table.note}</p>}
      {rows.length ? (
        <div className="max-h-[34rem] overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="sticky top-0 bg-[#0d1521] text-xs text-slate-400">
              <tr>{columns.map((column) => <th key={column} scope="col" className="px-4 py-3">{column}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row, index) => <tr key={index} className="tabular-nums">
                {columns.map((column, cell) => {
                  const value = row[column]
                  const longText = column === 'Filing' || column === 'Headline'
                  const classes = 'px-4 py-2.5 ' + (longText ? 'max-w-[28rem] min-w-[16rem] whitespace-normal ' : '')
                    + (column === 'Change %' && typeof value === 'number'
                    ? (value < 0 ? 'text-rose-400' : value > 0 ? 'text-emerald-400' : '') : '')
                  const content = column === 'Link' && typeof value === 'string' && /^https:\/\//i.test(value)
                    ? <a className="text-teal-300 underline" href={value} target="_blank" rel="noreferrer">Open source</a>
                    : display(value)
                  return cell === 0
                    ? <th scope="row" key={column} className={classes + ' font-medium'}>
                      <button type="button" className="text-left hover:text-sky-200 hover:underline" onClick={() => onDetails(row)}>{content}</button>
                    </th>
                    : <td key={column} className={classes}>{content}</td>
                })}
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="border-t border-slate-800 px-4 py-5 text-sm text-slate-400">{
        table.state === 'unconfigured' ? (table.note ? 'Feed disabled' : 'Connect the provider on the server to load this feed.')
          : table.state === 'unavailable' ? 'The provider is currently unavailable.'
            : table.rows.length ? 'No rows match your search.' : 'The provider returned no records for this selection.'
      }</p>}
    </ScreenshotSection>
  )
}

function NewsCards({ title, source, rows }: { title: string; source: string; rows: Row[] }) {
  return <section className="rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <span className="text-xs text-slate-400">{source}</span>
    </div>
    <div className="mt-3 grid max-h-96 gap-2 overflow-auto pr-1 sm:grid-cols-2">
      {rows.map((row, index) => {
        const link = typeof row.Link === 'string' && /^https:\/\//i.test(row.Link) ? row.Link : null
        return <article key={index} className="rounded-lg border border-slate-800 bg-[#0d1521] p-3">
          <p className="text-xs text-slate-400">
            {row.Category ? <span className="text-blue-300">{row.Category} · </span> : null}
            {row['Published (IST)'] ?? row.Published ?? source}
          </p>
          {link ? <a href={link} target="_blank" rel="noreferrer"
            className="mt-1 block text-sm font-medium leading-snug text-sky-200 hover:underline">{row.Headline}</a>
            : <p className="mt-1 text-sm leading-snug">{row.Headline}</p>}
        </article>
      })}
    </div>
  </section>
}

function OptionSummary({ rows }: { rows: Row[] }) {
  const payouts = rows.filter((row) => typeof row['Writer payout (₹ Cr)'] === 'number')
  const maxPain = payouts.reduce<Row | undefined>((lowest, row) => !lowest || Number(row['Writer payout (₹ Cr)']) < Number(lowest['Writer payout (₹ Cr)']) ? row : lowest, undefined)
  const callOI = rows.reduce((sum, row) => sum + Number(row['Call OI'] ?? 0), 0)
  const putOI = rows.reduce((sum, row) => sum + Number(row['Put OI'] ?? 0), 0)
  const complete = rows.every((row) => typeof row['Call OI'] === 'number' && typeof row['Put OI'] === 'number')
  const spot = rows.find((row) => typeof row.Spot === 'number')?.Spot
  const nearest = typeof spot === 'number' ? rows.reduce((best, row, i) =>
    Math.abs(Number(row.Strike) - spot) < Math.abs(Number(rows[best].Strike) - spot) ? i : best, 0) : 0
  const visible = rows.slice(Math.max(nearest - 10, 0), nearest + 11)
  const payoutWindow = maxPain ? payouts.filter((row, index) => visible.includes(row) || Math.abs(index - payouts.indexOf(maxPain)) <= 10) : []
  return <section id="market-option-chain" className="scroll-mt-4 space-y-3 rounded-lg border border-slate-800 bg-[#111a28] p-4">
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
      {([['Spot', spot], ['OI put/call ratio', complete && callOI > 0 ? putOI / callOI : null],
        ['Max pain strike', maxPain?.Strike], ['Total call OI', complete ? callOI : null], ['Total put OI', complete ? putOI : null]] as const).map(([label, value]) =>
        <div key={label} className="rounded-lg border border-slate-800 bg-[#0d1521] p-3">
          <dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{display(value)}</dd>
        </div>)}
    </dl>
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <MarketChart title="Open interest near spot" subtitle="Call and put open interest · up to 21 strikes around spot"
        rows={visible} x="Strike" series={[{ key: 'Call OI', color: '#fb7185', type: 'bar' }, { key: 'Put OI', color: '#34d399', type: 'bar' }]} />
      <MarketChart title="Max pain payout curve" subtitle="Writer payout at settlement · ₹ crore"
        rows={payoutWindow} x="Strike" series={[{ key: 'Writer payout (₹ Cr)', color: '#a78bfa', type: 'area' }]} />
    </div>
  </section>
}

export default function MarketSections({ tab, token, backend, refresh, interval }: {
  tab: Exclude<MarketTab, 'overview'>; token: string | null; backend: string; refresh: number; interval: number
}) {
  const [symbol, setSymbol] = useState('nifty')
  const [expiry, setExpiry] = useState('')
  const [status, setStatus] = useState('all')
  const [ipo, setIpo] = useState('')
  const [sort, setSort] = useState('gain')
  const [universe, setUniverse] = useState('nifty50')
  const [direction, setDirection] = useState('all')
  const [sector, setSector] = useState('')
  const [newsCategory, setNewsCategory] = useState<(typeof newsCategories)[number]>('All')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Row>()
  const [data, setData] = useState<Section>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const params = useMemo(() => new URLSearchParams({ section: tab, symbol, status, universe,
    ...(expiry ? { expiry } : {}), ...(ipo ? { ipo } : {}), ...(sector ? { sector } : {}),
  }), [tab, symbol, status, universe, expiry, ipo, sector])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?' + params, {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]),
        })
        if (!response.ok) throw new Error('Section request failed')
        const result: Section = await response.json()
        if (!controller.signal.aborted) {
          setData(result)
          setError(false)
        }
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
          if (interval) timer = setTimeout(load, interval)
        }
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [token, backend, params, refresh, interval])

  function reset() {
    setData(undefined)
    setError(false)
    setLoading(true)
  }

  function changeSector(next: string) {
    setSector(next)
    setLoading(true)
    setError(false)
    setData(current => current && { ...current, tables: current.tables.filter(table => ['NSE sectoral indices', 'Market segment benchmarks'].includes(table.title)) })
  }

  function changeUniverse(next: string) {
    if (next === universe) return
    setUniverse(next)
    if (sort === 'turnover' && next !== 'cash') setSort('gain')
    setLoading(true)
    setError(false)
    setData(current => current && { ...current, tables: current.tables.filter(table => ['NSE sectoral indices', 'Market segment benchmarks'].includes(table.title)) })
  }

  const expiries = data?.tables.find((table) => table.title === 'Available expiries')
  const chain = data?.tables.find((table) => table.title === 'Option chain')
  const positioning = data?.tables.find(table => table.title === 'Monthly and weekly option positioning')
  const ladder = data?.tables.find(table => table.title === 'Nifty forward expiry ladder')
  const pivots = data?.tables.find(table => table.title === 'Daily pivots and 5 EMA')
  const segmentLevels = data?.tables.find(table => table.title === 'Market segment benchmarks')
  const issues = data?.tables.find((table) => table.title === 'IPO issues')?.rows ?? []
  const nearTermExpiries = data?.tables.find((table) => table.title === 'Index option expiries in the next 7 days')?.rows ?? []
  const upcomingHolidays = data?.tables.filter(table => /(?:Exchange holidays|Upcoming exchange holidays|NSE & BSE trading holidays)/.test(table.title))
    .flatMap(table => table.rows) ?? []
  const upcomingHoliday = upcomingHolidays.find((row) => typeof row.Date === 'string'
    && Date.parse(row.Date) <= Date.now() + 7 * 86400000)
  const nextMacro = data?.tables.flatMap(table => table.rows).filter(row => typeof row.Event === 'string' && typeof row.Date === 'string'
    && Date.parse(row.Date) <= Date.now() + 7 * 86400000)
    .sort((a, b) => String(a.Date).localeCompare(String(b.Date))).slice(0, 4) ?? []
  const shown = (data?.tables ?? []).filter((table) => (table !== expiries || table.state !== 'available')
    && table.title !== 'Closing price and 200-day EMA'
    && table !== pivots
    && !(tab === 'movers' && table === segmentLevels)
    && !(tab === 'movers' && sector && ['Nifty 50 gainers', 'Nifty 50 losers'].includes(table.title))).map((table) => {
    let rows = table.rows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(search.trim().toLowerCase())))
    if (tab === 'news' && newsCategory !== 'All' && headlineTables.includes(table.title)) {
      rows = rows.filter(row => String(row.Category ?? '').split(' · ').includes(newsCategory))
    }
    if (tab === 'movers' && /^(Nifty .*|NSE cash market) quotes$/.test(table.title)) {
      const column = sort === 'volume' ? 'Volume' : sort === 'turnover' ? 'Turnover (₹ Cr)' : sort === 'cap' ? 'Mkt cap (₹ Cr)' : 'Change %'
      rows = rows.filter((row) => typeof row[column] === 'number' && (direction === 'all'
        || (typeof row['Change %'] === 'number' && (direction === 'gainers' ? row['Change %'] > 0 : row['Change %'] < 0))))
        .sort((a, b) => (Number(a[column]) - Number(b[column])) * (sort === 'loss' ? 1 : -1))
    }
    return { table, rows }
  })
  const moverSelection = shown.find(({ table }) => /^(Nifty .*|NSE cash market) quotes$/.test(table.title))
  const rowText = (row: Row) => Object.entries(row).filter(([key, value]) => !privateColumns.has(key) && key !== 'Link' && value !== null)
    .slice(0, 4).map(([key, value], index) => index === 0 ? display(value) : key + ' ' + display(value)).join(' · ')
  const blocks = shown.filter(({ rows }) => rows.length > 0).slice(0, 6).map(({ table, rows }) => ({
    label: table.title + ' · ' + table.source, lines: rows.slice(0, 4).map(rowText),
  }))
  const exportText = shown.flatMap(({ table, rows }) => [
    table.title + ' (' + table.source + ')', ...(table.note ? [table.note] : []),
    ...rows.map((row) => Object.entries(row).filter(([key]) => !privateColumns.has(key)).map(([key, value]) => key + '=' + display(value)).join(' | ')), '',
  ]).join('\n')
  const ipoDetails = data?.tables.find(table => table.title === 'Selected IPO details')?.rows[0]
  const details = selected && ipoDetails && typeof selected.ID === 'string' && selected.ID === ipo
    ? { ...selected, ...Object.fromEntries(Object.entries(ipoDetails).filter(([, value]) => value !== null)) }
    : selected
  function chooseIndicator(row: Row) {
    const key = typeof row.Index === 'string' ? indexSymbols[row.Index as keyof typeof indexSymbols] : undefined
    if (!key || key === symbol) return
    reset()
    setSymbol(key)
  }

  return <div className="space-y-4" aria-busy={loading}>
    <div className="rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-white sm:text-base">{sectionTitles[tab]}</h2>
      {data && <p className="text-xs text-slate-400">Checked {date.format(new Date(data.checkedAt))} IST</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {tab === 'movers' && <div aria-label="Mover direction" className="flex gap-1">
        {['all', 'gainers', 'losers'].map(value => <button key={value} type="button" aria-pressed={value === direction}
          onClick={() => setDirection(value)} className={inputClass + (value === direction ? ' border-sky-600 bg-sky-950 text-sky-200' : '')}>
          {value[0].toUpperCase() + value.slice(1)}
        </button>)}
      </div>}
      {tab === 'movers' && <select aria-label="Market segment" className={inputClass} value={universe}
        onChange={(e) => changeUniverse(e.target.value)}>
        <option value="nifty50">Nifty 50</option><option value="nifty100">Nifty 100</option><option value="midcap">Midcap 100</option>
        <option value="smallcap">Smallcap 100</option><option value="nifty500">Nifty 500</option><option value="cash">NSE cash most active</option>
      </select>}
      {(tab === 'options' || tab === 'technicals') && <select aria-label="Underlying" className={inputClass} value={symbol} onChange={(e) => { reset(); setExpiry(''); setSymbol(e.target.value) }}>
        <option value="nifty">Nifty 50</option><option value="bank">Bank Nifty</option><option value="sensex">Sensex</option>
      </select>}
      {tab === 'options' && <select aria-label="Expiry" className={inputClass} value={expiry || String(expiries?.rows[0]?.Expiry ?? '')}
        disabled={!expiries?.rows.length} onChange={(e) => { reset(); setExpiry(e.target.value) }}>
        {!expiries?.rows.length && <option value={expiry}>Expiry</option>}
        {expiries?.rows.map((row) => <option key={row.Expiry}>{row.Expiry}</option>)}
      </select>}
      {tab === 'ipo' && <div role="group" aria-label="Issue status" className="flex flex-wrap gap-1">
        {ipoStatuses.map(([value, label]) => <button key={value} type="button" aria-pressed={status === value}
          onClick={() => { if (status !== value) { reset(); setIpo(''); setStatus(value) } }}
          className={'rounded-lg border px-2.5 py-1.5 text-xs ' + (status === value
            ? 'border-purple-500/50 bg-purple-500/20 font-semibold text-purple-200'
            : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-700')}>{label}</button>)}
      </div>}
      {tab === 'news' && <div role="group" aria-label="News category" className="flex flex-wrap gap-1">
        {newsCategories.map(category => <button key={category} type="button" aria-pressed={newsCategory === category}
          onClick={() => setNewsCategory(category)} className={'rounded-md px-2.5 py-1.5 text-xs font-medium ' +
            (newsCategory === category ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:text-white')}>{category}</button>)}
      </div>}
      {tab === 'ipo' && issues.length > 0 && <select aria-label="IPO details" value={ipo} className={inputClass}
        onChange={(e) => { setIpo(e.target.value); setLoading(true); setError(false) }}>
        <option value="">Choose an IPO</option>
        {issues.filter((row) => typeof row.ID === 'string').map((row) => <option key={row.ID} value={String(row.ID)}>{row.Company}</option>)}
      </select>}
      {tab === 'movers' && <select aria-label="Sort movers" value={sort} className={inputClass} onChange={(e) => setSort(e.target.value)}>
        <option value="gain">Top gainers</option><option value="loss">Top losers</option><option value="volume">Most traded by volume</option>
        {universe === 'cash' && <option value="turnover">Highest turnover</option>}
        <option value="cap">Largest market cap</option>
      </select>}
      <input aria-label="Search this section" placeholder="Search this section" value={search} className={inputClass} onChange={(e) => setSearch(e.target.value)} />
    </div>
    {tab === 'movers' && <SegmentCards active={universe} levels={segmentLevels?.rows ?? []} onChoose={changeUniverse} />}
    </div>
    {loading && <p role="status" className="sr-only">Loading {sectionTitles[tab]}…</p>}
    {loading && data === undefined && <>
      {tab !== 'news' && tab !== 'calendar' && <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map(index => <MetricSkeleton key={index} />)}
      </div>}
      {['options', 'movers', 'global', 'mcx', 'liquidity', 'news', 'technicals', 'briefing'].includes(tab) &&
        <div className="grid gap-4 lg:grid-cols-2"><ChartSkeleton /><ChartSkeleton /></div>}
      <TableSkeleton />
    </>}
    {error && <p role="alert" className="text-sm text-amber-300">Could not refresh this section.{data && ' Showing the last response.'}</p>}
    {(tab === 'calendar' || tab === 'briefing') && (nearTermExpiries.length > 0 || upcomingHoliday || nextMacro.length > 0) && (
      <section className="rounded-lg border border-amber-900 bg-amber-950/30 p-4 text-sm text-amber-100">
        <h2 className="font-semibold">Upcoming carry-forward events</h2>
        {upcomingHoliday && <p className="mt-2">{upcomingHoliday.Date} · {upcomingHoliday.Holiday} · {upcomingHoliday['Closed exchanges'] ?? upcomingHoliday.Exchanges}</p>}
        {nearTermExpiries.map((row) => <p key={String(row.Index) + row.Expiry} className="mt-1">{row.Expiry} · {row.Index} options expiry</p>)}
        {nextMacro.map((row) => <p key={String(row.Date) + row.Event} className="mt-1">{row.Date} · {row.Event}{row['Time (IST)'] && ' · ' + row['Time (IST)'] + ' IST'}</p>)}
      </section>
    )}
    <SectionHighlights tab={tab} data={data?.tables ?? []} />
    {positioning && <OptionPositioning rows={positioning.rows} ladder={ladder?.rows ?? []} onSelect={(index, date) => {
      if (index !== symbol || date !== (expiry || expiries?.rows[0]?.Expiry)) {
        setLoading(true)
        setError(false)
        setSymbol(index)
        setExpiry(date)
      }
      document.getElementById('market-option-chain')?.scrollIntoView({ behavior: 'smooth' })
    }} />}
    {!!chain?.rows.length && <OptionSummary rows={chain.rows} />}
    {pivots && <TableView table={pivots} rows={pivots.rows} onDetails={chooseIndicator} />}
    {tab === 'movers' && moverSelection && universe !== 'nifty50' && <SegmentLeaders
      rows={moverSelection.rows} name={moverSelection.table.title.replace(/ quotes$/, '')} onDetails={setSelected} />}
    <SectionCharts tab={tab} data={data?.tables ?? []} sector={sector} onSector={changeSector} moverRows={moverSelection?.rows} />
    {data && <SnapshotActions title={tab === 'briefing' ? 'Before the Bell Briefing' : 'India Market Pulse · ' + marketTabs.find(([id]) => id === tab)?.[1]}
      date={date.format(new Date(data.checkedAt)) + ' IST'} file={'market-pulse-' + tab}
      blocks={blocks} exportText={exportText} showSummary={tab === 'calendar' || tab === 'briefing'} showPreview={tab === 'briefing'} />}
    {shown.filter(({ table }) => table !== positioning && table !== ladder).map(({ table, rows }) => tab === 'news' && rows.length > 0 && (headlineTables.includes(table.title) || table.title === 'SEBI notices')
      ? <NewsCards key={table.title} title={table.title} source={table.source} rows={rows} />
      : <TableView key={table.title} table={table} rows={rows}
      onDetails={row => {
        if (table.title === 'Index technical comparison') {
          chooseIndicator(row)
          return
        }
        if ((table.title === 'IPO issues' || table.title === 'Recent listings') && typeof row.ID === 'string') {
          setIpo(row.ID)
          setLoading(true)
          setError(false)
        }
        setSelected(row)
      }} />)}
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(undefined) }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-slate-700 bg-[#111a28] text-slate-100 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{details ? display(Object.values(details)[0]) : 'Market details'}</DialogTitle>
          <DialogDescription className="text-slate-400">Details from the selected provider snapshot</DialogDescription>
        </DialogHeader>
        {typeof details?.['Instrument key'] === 'string' && <EquityTrend key={details['Instrument key']} backend={backend}
          token={token} instrument={details['Instrument key']} name={String(details.Symbol ?? 'Equity')} />}
        {details && 'GMP (₹)' in details && typeof details.Company === 'string' && <IpoHistory key={details.Company}
          backend={backend} token={token} company={details.Company} />}
        {details && data && <SnapshotActions title={display(Object.values(details)[0])}
          date={date.format(new Date(data.checkedAt)) + ' IST'} file={'india-market-pulse-' + tab}
          blocks={[{ label: sectionTitles[tab], lines: Object.entries(details)
            .filter(([key, value]) => !privateColumns.has(key) && key !== 'Link' && value !== null)
            .slice(1, 6).map(([key, value]) => key + ' · ' + display(value)) }]} />}
        <dl className="grid grid-cols-2 gap-3">
          {Object.entries(details ?? {}).filter(([key]) => !privateColumns.has(key) && key !== 'Link').map(([key, value]) => <div key={key} className="rounded-md bg-[#0d1521] p-3">
            <dt className="text-xs text-slate-400">{key}</dt><dd className="mt-1 break-words text-sm tabular-nums">{display(value)}</dd>
          </div>)}
        </dl>
        {typeof details?.Link === 'string' && /^https:\/\//i.test(details.Link) &&
          <a href={details.Link} target="_blank" rel="noreferrer" className="text-sm text-sky-300 underline">Open provider source</a>}
      </DialogContent>
    </Dialog>
  </div>
}
