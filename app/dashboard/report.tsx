import { useRef } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesColumn, ChartPie, ChartArea, ChartBar, CalendarDays } from 'lucide-react'
import type { dashboardReport } from '@/lib/dashboard-report'
import { ShareCard, useTradeCapital } from './components/performance-card'
import { ScreenshotButton } from '@/components/screenshot-button'
import { roi } from '@/lib/dashboard-report'
import styles from './report.module.css'

const blue = '#719ffd', green = '#41ce87', red = '#ee6454', amber = '#edaf52'
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })
const cash = (n: number | null) => n == null ? '—' : money.format(n)
const sign = (n: number) => n < 0 ? red : n > 0 ? green : '#a0a8ba'
const axis = { tick: { fill: '#98a2b8', fontSize: 10 }, axisLine: false, tickLine: false }
const numeric = { ...axis, tickFormatter: (v: number) => '₹' + compact.format(v) }
const tip = { contentStyle: { background: '#1c2130', border: '1px solid #364057', borderRadius: 8, fontSize: 12 }, itemStyle: { color: '#fff' }, cursor: { fill: '#ffffff08' } }
const month = (date: string) => new Date(date.slice(0, 7) + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' })

function Bars({ data, horizontal = false, monthly = false }: { data: { name: string, pnl: number }[], horizontal?: boolean, monthly?: boolean }) {
  const category = { ...axis, dataKey: 'name', tickFormatter: monthly ? month : undefined }
  return <div className={styles.plot} style={horizontal ? { minHeight: Math.max(200, data.length * 28) } : undefined}>
    <ResponsiveContainer>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ right: 14, top: 10 }}>
        <CartesianGrid stroke="#242936" horizontal={!horizontal} vertical={horizontal} />
        {horizontal ? <XAxis {...numeric} type="number" /> : <XAxis {...category} minTickGap={10} />}
        {horizontal ? <YAxis {...category} type="category" width={106} interval={0} tickFormatter={v => v.length > 18 ? v.slice(0, 17) + '…' : v} /> : <YAxis {...numeric} width={55} />}
        <Tooltip {...tip} formatter={v => [cash(Number(v)), 'Net P&L']} />
        <ReferenceLine {...(horizontal ? { x: 0 } : { y: 0 })} stroke="#42495b" />
        <Bar dataKey="pnl" maxBarSize={horizontal ? 14 : 36} radius={3} isAnimationActive={false}>
          {data.map(row => <Cell key={row.name} fill={sign(row.pnl)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export default function Report({ data: d, strategies, today, userId }: { userId: string; data: ReturnType<typeof dashboardReport>, strategies: number, today: string }) {
  const screenshotTarget = useRef<HTMLElement>(null)
  const trades = useTradeCapital(userId)
  const capital = (strategies && !d.capital) || ((d.closed || d.open) && !trades.amount)
    ? null : (d.capital ?? 0) + (trades.amount ?? 0) || null
  const rate = d.rate == null ? '—' : d.rate.toFixed(1) + '%'
  const cards = [
    ['Total trades', (d.closed + d.open).toLocaleString('en-IN'), d.closed + ' closed · ' + d.open + ' open', blue],
    ['Win rate', rate, d.wins + 'W / ' + d.losses + 'L · ' + d.flat + ' flat', blue],
    ['Today’s P&L', cash(d.todayNet), 'India time', sign(d.todayNet)],
    ['Net P&L', cash(d.net), d.curve.length + ' reporting days', sign(d.net)],
    ['Total ROI', roi(d.net, capital), capital ? 'On ' + cash(capital) : 'Set capital on each page', blue],
    ['Profit factor', d.factor === Infinity ? '∞' : d.factor?.toFixed(2) ?? '—', 'Gross win / loss', amber],
    ['Max drawdown', cash(d.drawdown), d.drawdown ? 'Recovery ' + (d.net / d.drawdown).toFixed(2) : 'Peak to trough', red],
    ['Daily P&L ratio', d.ratio?.toFixed(2) ?? '—', 'Mean / std. dev.', amber],
    ['Avg win / loss', cash(d.avgWin), cash(d.avgLoss), blue],
    ['Expectancy', d.curve.length ? cash(d.average) : '—', 'Per reporting day', sign(d.average)],
  ]
  const slices = [{ name: 'Winning days', value: d.wins, color: green }, { name: 'Losing days', value: d.losses, color: red }]
  return <main ref={screenshotTarget} className={styles.report}>
    <header>
      <div data-capture-brand className={styles.exportBrand} aria-hidden="true">
        <img src="/logo2.png" width={52} height={52} alt="" />
        <div><strong>MyTradeJournal</strong><small>www.mytradejournal.co.in</small></div>
        <span>{today} · IST</span>
      </div>
      <div className={styles.actions}>
        <h1>Dashboard</h1>
        <ScreenshotButton target={screenshotTarget} filename={'MyTradeJournal-dashboard-' + today} label="Screenshot dashboard" />
      </div>
      <p>All time through {today} <b>·</b> <a href="/dashboard/trades">Trades {cash(d.tradeNet)}</a> <b>·</b> <a href="/dashboard/strategies">{strategies} strategies {cash(d.strategyNet)}</a>{d.capital && <> <b>·</b> Strategy ROI {roi(d.strategyNet, d.capital)}</>}</p>
    </header>
    {d.skipped > 0 && <p role="alert">{d.skipped} invalid records excluded. Check dates and P&L values.</p>}
    <div className={styles.metrics}>
      {cards.map(([label, value, note, color]) => <section key={label} style={{ borderRight: '3px solid ' + color }}>
        {label === 'Total trades' ? <div className={styles.metricActions}>
          <h2>{label}</h2>
          <div data-html2canvas-ignore><ShareCard data={{ ...d, capital }} label="Trades + live strategies" /></div>
        </div> : <h2>{label}</h2>}
        <strong style={{ color: label === 'Avg win / loss' ? green : ['Net P&L', 'Max drawdown', 'Expectancy'].includes(label) || label.startsWith('Today') ? color : undefined }}>{value}</strong>
        <small style={label === 'Avg win / loss' ? { color: red, fontWeight: 700 } : undefined}>{note}</small>
      </section>)}
    </div>
    {!d.curve.length ? <section>No realized results yet. <a href="/dashboard/trades">Add a trade</a> or <a href="/dashboard/strategies">import live strategy history</a>.</section> : <>
      <div className={styles.top}>
        <section><h2><ChartArea />Cumulative net P&L</h2>
          <div className={styles.plot}><ResponsiveContainer>
            <AreaChart data={d.curve} margin={{ top: 10, right: 18 }}>
              <defs><linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={blue} stopOpacity={0.24}/><stop offset="100%" stopColor={blue} stopOpacity={0.01}/></linearGradient></defs>
              <CartesianGrid stroke="#242936" />
              <XAxis {...axis} dataKey="name" minTickGap={30} tickFormatter={v => v.slice(8) + ' ' + month(v)} />
              <YAxis {...numeric} width={58} />
              <ReferenceLine y={0} stroke="#515868" strokeDasharray="4 4"/>
              <Tooltip {...tip} formatter={(v, _, item) => [cash(Number(v)), 'Cumulative · day ' + cash(item.payload.pnl)]} />
              <Area type="linear" dataKey="balance" stroke={blue} strokeWidth={2} fill="url(#netFill)" dot={d.curve.length === 1} isAnimationActive={false}/>
            </AreaChart>
          </ResponsiveContainer></div>
        </section>
        <section><h2><ChartNoAxesColumn />P&L by month</h2><Bars data={d.months} monthly /></section>
      </div>
      <div className={styles.bottom}>
        <section><h2><ChartPie />Win / loss by day</h2>
          <div className={styles.ring}>
            <ResponsiveContainer><PieChart>
              <Pie data={d.rate == null ? [{ name: 'Flat days', value: d.flat }] : slices} dataKey="value" innerRadius="58%" outerRadius="84%" stroke="none" isAnimationActive={false}>
                {d.rate == null ? <Cell fill="#394052"/> : slices.map(s => <Cell key={s.name} fill={s.color}/>)}
              </Pie>
              <Tooltip {...tip} />
            </PieChart></ResponsiveContainer>
            <div><strong>{rate}</strong><small>{d.wins}W / {d.losses}L</small></div>
          </div>
        </section>
        <section><h2><ChartBar />P&L by symbol & strategy</h2><div data-capture-expand className={styles.scroll} tabIndex={0} aria-label="All symbols and strategies"><Bars data={d.sources} horizontal /></div></section>
        <section><h2><CalendarDays />P&L by weekday</h2><Bars data={d.weekdays} /></section>
      </div>
      <p>Daily results combine closed trades after commission and live strategy P&L. Win rate excludes flat days. Backtests are excluded.</p>
    </>}
  </main>
}
