'use client'

import { ScreenshotSection } from '@/components/screenshot-button'
import { MarketChart, type MarketRow } from './market-chart'

const colors = { cyan: '#38bdf8', green: '#34d399', red: '#fb7185', violet: '#a78bfa', gold: '#fbbf24' }
const signed = { key: 'Change %', type: 'bar', color: colors.green, signed: true } as const
const numeric = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

type Highlight = { label: string; value: number | string | null | undefined; status?: string; change?: number | null }

export function SectionHighlights({ tab, data }: {
  tab: string; data: { title: string; rows: MarketRow[] }[]
}) {
  const rows = (title: string) => data.find(table => table.title === title)?.rows ?? []
  let highlights: Highlight[] = []
  if (tab === 'news') {
    const benchmark = rows('Market segment benchmarks').find(row => row.Index === 'NIFTY 50')
    const sectors = rows('NSE sectoral indices').filter(row => typeof row['Change %'] === 'number')
    highlights = [
      { label: 'Nifty 50', value: benchmark?.Last, change: typeof benchmark?.['Change %'] === 'number' ? benchmark['Change %'] : null,
        status: benchmark?.['Snapshot (IST)'] ? 'NSE · ' + benchmark['Snapshot (IST)'] : 'NSE' },
      { label: 'Sector breadth', value: sectors.length ? String(sectors.filter(row => Number(row['Change %']) > 0).length) + ' / ' + sectors.length + ' up' : null, status: 'NSE sectoral indices' },
      ...rows('Latest reported institutional cash flows').map(row => ({
        label: String(row.Category) + ' net cash',
        value: typeof row['Net (₹ Cr)'] === 'number' ? '₹' + numeric.format(row['Net (₹ Cr)']) + ' Cr' : null,
        status: row.Date ? 'NSE · ' + row.Date : 'NSE',
      })),
    ]
  }
  if (tab === 'global' || tab === 'briefing') {
    const global = rows(tab === 'global' ? 'Global equity indices and futures' : 'Global cues')
    const gift = global.find(row => row.Symbol === 'SGX NIFTY')
    const fx = rows('FX reference rates · daily').find(row => row.Pair === 'USD/INR')
    const oil = rows('Oil benchmark spot prices · daily').find(row => row.Benchmark === 'Brent')
    const treasury = rows('US Treasury yield curve · daily').find(row => row.Tenor === '10 Yr')
    highlights = [
      { label: 'GIFT Nifty', value: gift?.Last, status: 'Upstox', change: Number(gift?.['Change %']) },
      { label: 'USD / INR', value: fx?.Rate, status: fx?.Date ? 'ECB · ' + fx.Date : undefined },
      { label: 'Brent crude', value: oil?.['USD / barrel'], status: oil?.Date ? 'USD / barrel · ' + oil.Date : undefined },
      { label: 'U.S. 10Y Treasury', value: treasury ? numeric.format(Number(treasury['Yield %'])) + '%' : null, status: treasury?.Date ? 'Treasury · ' + treasury.Date : undefined },
    ]
    if (tab === 'global') {
      const macro = rows('U.S. macro readings')
      const cpi = macro.find(row => row.Indicator === 'U.S. CPI inflation (year over year)')
      const labor = macro.find(row => row.Indicator === 'U.S. unemployment rate')
      const rate = rows('U.S. monetary policy')[0]
      highlights = [
        { label: 'Fed funds target', value: typeof rate?.['Lower %'] === 'number' && typeof rate?.['Upper %'] === 'number'
          ? `${numeric.format(rate['Lower %'])}–${numeric.format(rate['Upper %'])}%` : null, status: rate?.Date ? 'Fed · ' + rate.Date : undefined },
        { label: 'U.S. inflation (YoY)', value: typeof cpi?.['Reading %'] === 'number' ? numeric.format(cpi['Reading %']) + '%' : null,
          status: cpi?.Period ? 'BLS · ' + cpi.Period : undefined },
        { label: 'U.S. unemployment', value: typeof labor?.['Reading %'] === 'number' ? numeric.format(labor['Reading %']) + '%' : null,
          status: labor?.Period ? 'BLS · ' + labor.Period : undefined },
        highlights[1],
      ]
    }
  }
  if (tab === 'mcx') {
    const futures = rows('MCX futures quotes')
    highlights = ['CRUDEOIL', 'NATURALGAS', 'GOLD', 'SILVERM'].map((key) => {
      const quote = futures.find(row => String(row.Symbol).split(' FUT')[0] === key)
      return { label: key, value: quote?.Last, status: quote?.Expiry ? 'Expiry · ' + quote.Expiry : undefined, change: Number(quote?.['Change %']) }
    })
    const expiries = rows('MCX futures and options expiry calendar')
    const nearest = expiries.filter(row => typeof row.Expiry === 'string').sort((a, b) => String(a.Expiry).localeCompare(String(b.Expiry)))[0]
    const brent = rows('Oil benchmark spot prices · daily').find(row => row.Benchmark === 'Brent')
    if (nearest) highlights.push({ label: 'Nearest MCX expiry', value: nearest.Expiry, status: String(nearest.Contract ?? '') })
    if (brent) highlights.push({ label: 'Global reference · Brent', value: brent['USD / barrel'], status: 'USD / barrel · ' + brent.Date })
  }
  if (tab === 'liquidity') {
    highlights = rows('Latest reported institutional cash flows').map(row => ({
      label: String(row.Category) + ' net cash', value: typeof row['Net (₹ Cr)'] === 'number' ? '₹' + numeric.format(row['Net (₹ Cr)']) + ' Cr' : null,
      status: String(row.Date ?? ''), change: null,
    }))
    for (const summary of rows('Institutional cash totals')) {
      const total = summary['Total net (₹ Cr)']
      highlights.push({ label: String(summary.Period), value: typeof total === 'number' ? '₹' + numeric.format(total) + ' Cr' : null,
        status: String(summary.Coverage ?? '') })
    }
  }
  if (tab === 'ipo') {
    const gmp = rows('IPO grey market premium')
    const ranking = gmp.filter(row => typeof row['GMP %'] === 'number').sort((a, b) => Number(b['GMP %']) - Number(a['GMP %']))
    highlights = [
      { label: 'Open in GMP feed', value: gmp.length ? gmp.filter(row => row.Status === 'open').length : null, status: 'IPO Radar' },
      { label: 'Upcoming in GMP feed', value: gmp.length ? gmp.filter(row => row.Status === 'upcoming').length : null, status: 'IPO Radar' },
      { label: 'Highest unofficial GMP', value: ranking.length ? numeric.format(Number(ranking[0]['GMP %'])) + '%' : null, status: String(ranking[0]?.Company ?? '') },
    ]
  }
  if (tab === 'technicals') {
    highlights = rows('Completed daily moving averages').map(row => ({
      label: String(row.Period) + '-day EMA', value: row.EMA, status: typeof row.SMA === 'number' ? 'SMA ' + numeric.format(row.SMA) : undefined,
    }))
  }
  const shown = highlights.filter(item => item.value !== undefined && item.value !== null)
  if (!shown.length) return null
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {shown.map(({ label, value, status, change }) => <article key={label} className="rounded-[0.875rem] border border-[#1f2a3d] bg-gradient-to-b from-[#111827] to-[#0d131f] p-3.5">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</h3>
      <p className="mt-1.5 text-xl font-bold tabular-nums">{typeof value === 'number' ? numeric.format(value) : value}</p>
      {typeof change === 'number' && Number.isFinite(change) && <p className={'mt-1 text-xs font-semibold ' + (change < 0 ? 'text-rose-300' : 'text-emerald-300')}>
        {change > 0 ? '+' : ''}{change.toFixed(2)}%
      </p>}
      {status && <p className="mt-1 text-[10px] text-slate-400">{status}</p>}
    </article>)}
  </div>
}

export function SectionCharts({ tab, data, sector, onSector, moverRows }: {
  tab: string; data: { title: string; rows: MarketRow[] }[]
  sector?: string; onSector?: (sector: string) => void; moverRows?: MarketRow[]
}) {
  const rows = (title: string) => data.find(table => table.title === title)?.rows ?? []
  if (tab === 'global') return <div className="grid min-w-0 gap-4 xl:grid-cols-2">
    <MarketChart title="Global benchmark performance" rows={rows('Global equity indices and futures')} x="Symbol" series={[signed]} centered suffix="%" />
    <MarketChart title="U.S. Treasury yield curve" rows={rows('US Treasury yield curve · daily')} x="Tenor"
      series={[{ key: 'Yield %', color: colors.cyan, type: 'area' }]} truncateAxis suffix="%" />
  </div>
  if (tab === 'mcx') {
    const roots = new Set<string>()
    const front = rows('MCX futures quotes').filter(row => {
      const root = String(row.Symbol).split(' FUT')[0]
      if (roots.has(root)) return false
      roots.add(root)
      return true
    }).map(row => ({ ...row, Commodity: String(row.Symbol).split(' FUT')[0] }))
    return <MarketChart title="MCX front-month performance" subtitle="Nearest quoted future for each commodity"
      rows={front} x="Commodity" series={[signed]} centered suffix="%" />
  }
  if (tab === 'movers') {
    const table = data.find(item => /^(Nifty .*|NSE cash market) quotes$/.test(item.title))
    const equities = moverRows ?? table?.rows ?? []
    const ranked = equities.filter(row => typeof row['Change %'] === 'number').sort((a, b) => Number(b['Change %']) - Number(a['Change %']))
    const extremes = [...new Set([...ranked.slice(0, 5), ...ranked.slice(-5)])]
    return <div className="grid min-w-0 gap-4">
      <SectorHeatmap rows={rows('NSE sectoral indices')} selected={sector} onSelect={onSector} />
      <MarketChart title="Intraday performance comparison" subtitle={sector || table?.title}
        rows={extremes} x="Symbol" series={[signed]} centered suffix="%" />
    </div>
  }
  if (tab === 'liquidity') {
    const history = rows('Institutional cash flow log').slice(0, 14).reverse()
    const derivatives = rows('FII derivatives positioning')
    return <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
      <MarketChart title="Daily FII and DII net cash flows" subtitle="Last 14 reported sessions · ₹ crore"
        rows={history} x="Date" centered series={[
          { key: 'FII net (₹ Cr)', label: 'FII', color: colors.cyan, type: 'bar' },
          { key: 'DII net (₹ Cr)', label: 'DII', color: colors.violet, type: 'bar' },
          { key: 'Combined net (₹ Cr)', label: 'Combined', color: colors.green, dashed: true },
        ]} />
      {derivatives.length > 0 && <ScreenshotSection title="FII net derivatives exposure" className="rounded-[0.875rem] border border-[#1f2a3d] bg-[#111827] p-4">
        <h2 className="text-sm font-semibold">FII net derivatives exposure</h2>
        <p className="mt-1 text-xs text-slate-400">Reported long minus short contracts</p>
        <dl className="mt-3 space-y-2">
          {derivatives.flatMap(row => (['Net futures', 'Net calls', 'Net puts'] as const).flatMap(key => {
            const net = row[key]
            return typeof net === 'number' ? [<div key={String(row.Segment) + key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d1521] p-2.5">
              <dt className="text-xs text-slate-200">
                {String(row.Segment).startsWith('INDEX') ? 'Index ' : 'Stock '}{key.slice(4)}
                {row.Date && <span className="mt-0.5 block text-[10px] text-slate-400">{row.Date}</span>}
              </dt>
              <dd className={'text-xs font-semibold tabular-nums ' + (net < 0 ? 'text-rose-300' : net > 0 ? 'text-emerald-300' : 'text-slate-300')}>
                {net > 0 ? '+' : ''}{numeric.format(net)}
              </dd>
            </div>] : []
          }))}
        </dl>
      </ScreenshotSection>}
    </div>
  }
  if (tab === 'technicals') return <MarketChart title="Index trend and 200-day EMA" subtitle="Last 60 completed sessions"
    rows={rows('Closing price and 200-day EMA')} x="Date" truncateAxis
    series={[{ key: 'Close', color: colors.cyan }, { key: 'EMA 200', color: colors.gold }]} />
  if (tab === 'briefing') return <MarketChart title="Global cues at a glance" subtitle="Latest provider snapshots"
    rows={rows('Global cues')} x="Symbol" series={[signed]} centered suffix="%" />
  if (tab === 'news') return <div className="grid min-w-0 gap-4 xl:grid-cols-2">
    <MarketChart title="Sectoral indices performance" rows={rows('NSE sectoral indices')} x="Sector" series={[signed]} centered suffix="%" />
    <MarketChart title="Global market cues" rows={rows('Global cues')} x="Symbol" series={[signed]} centered suffix="%" />
  </div>
  return null
}

function SectorHeatmap({ rows, selected, onSelect }: { rows: MarketRow[]; selected?: string; onSelect?: (key: string) => void }) {
  if (!rows.length) return null
  const max = Math.max(1, ...rows.map(row => Math.abs(Number(row['Change %']))))
  const gainers = rows.filter(row => Number(row['Change %']) > 0).length
  const losers = rows.filter(row => Number(row['Change %']) < 0).length
  return <ScreenshotSection title="NSE sectoral heatmap" className="rounded-xl border border-slate-800 bg-[#111a28] p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">NSE sectoral heatmap</h2>
      <p className="text-xs tabular-nums text-slate-400"><span className="text-emerald-300">{gainers} up</span>
        {' · '}<span className="text-rose-300">{losers} down</span> · {rows.length - gainers - losers} flat</p>
      {selected && onSelect && <button type="button" onClick={() => onSelect('')}
        className="rounded border border-blue-500/40 px-2 py-1 text-xs text-blue-200">Clear sector</button>}
    </div>
    {onSelect && <p className="mt-1 text-xs text-slate-400">Select a sector to filter this segment’s movers.</p>}
    <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {rows.map(row => {
        const change = Number(row['Change %'])
        const color = change < 0 ? '251, 113, 133' : '52, 211, 153'
        const intensity = 0.08 + 0.28 * Math.abs(change) / max
        const key = row['Sector key']
        const active = typeof key === 'string' && selected === key
        const style = { backgroundColor: `rgba(${color}, ${intensity})`, borderColor: active ? '#93c5fd' : `rgba(${color}, 0.25)` }
        const content = <>
          <span className="block truncate text-[11px] text-slate-200" title={String(row.Sector)}>{String(row.Sector).replace(/^NIFTY\s+/i, '')}</span>
          <span className={'mt-0.5 block text-sm font-semibold tabular-nums ' + (change < 0 ? 'text-rose-200' : 'text-emerald-200')}>
            {change > 0 ? '+' : ''}{change.toFixed(2)}%
          </span>
        </>
        return onSelect && typeof key === 'string'
          ? <button key={row.Sector} type="button" aria-pressed={active} aria-label={'Filter by ' + String(row.Sector)}
            className="min-w-0 rounded-md border px-2 py-2 text-left hover:ring-1 hover:ring-blue-300/50" style={style}
            onClick={() => onSelect(active ? '' : key)}>{content}</button>
          : <div key={row.Sector} className="min-w-0 rounded-md border px-2 py-2" style={style}>{content}</div>
      })}
    </div>
    <p className="mt-3 text-xs text-slate-400">NSE · {rows[0]['Snapshot (IST)']} IST</p>
  </ScreenshotSection>
}
