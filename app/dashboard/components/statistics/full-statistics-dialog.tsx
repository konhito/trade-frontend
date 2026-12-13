'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { BarChart3 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Overview, Performance, Values, YearSummary, percent, ratio, tone } from '@/components/report-statistics'
import { useAuth } from '@/context/auth-provider'
import { useUserStore } from '@/store/user-store'
import { listStrategies } from '@/lib/services/strategies'
import { listTrades } from '@/lib/services/trades'
import { dashboardReport, indiaToday } from '@/lib/dashboard-report'
import { formatCurrency as cash } from '@/lib/currency'
import { periodRows, summarize, type Report } from '@/lib/report-periods'

type Period = 'daily' | 'weekly' | 'monthly'

function PeriodTable({ days, period }: { days: Report['curve']; period: Period }) {
  const rows = periodRows(days, period)
  if (!rows.length) return <p className="py-6 text-center">No results in this range.</p>
  const total = summarize(days)
  return <>
    <Values rows={[
      ['Periods', rows.length], ['Net P&L', cash(total.net)], ['Reporting days', days.length],
      ['Win rate', percent(total.rate)], ['Winning days', total.wins],
      ['Losing days', total.losses], ['Flat days', days.length - total.wins - total.losses],
    ]}/>
    <div className="max-h-[48vh] overflow-auto rounded-xl border" tabIndex={0} aria-label="Period results">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <thead className="sticky top-0 bg-muted"><tr>
          {[period === 'weekly' ? 'Week starting' : 'Period', 'Net P&L', 'Winning days', 'Losing days', 'Win rate', 'Profit factor',
            ...(total.trades ? ['Closed trades', 'Commission'] : [])].map(h => <th key={h} className="p-3 first:text-left">{h}</th>)}
        </tr></thead>
        <tbody>{(period === 'daily' ? rows.reverse() : rows).map(row => <tr className="border-t" key={row.key}>
          <th className="p-3 text-left font-medium">{period === 'monthly'
            ? new Date(row.key + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
            : row.key}</th>
          <td className={'p-3 ' + tone(row.net)}>{cash(row.net)}</td>
          <td className="p-3">{row.wins}</td><td className="p-3">{row.losses}</td>
          <td className="p-3">{percent(row.rate)}</td><td className="p-3">{ratio(row.factor)}</td>
          {total.trades > 0 && <><td className="p-3">{row.trades}</td><td className="p-3">{cash(row.fees)}</td></>}
        </tr>)}</tbody>
      </table>
    </div>
  </>
}

function Statistics({ report: d, comparison }: { report: Report; comparison?: ReactNode }) {
  const [period, setPeriod] = useState<Period>('monthly')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const accounts = useUserStore(state => state.accounts)
  const stats = summarize(d.curve)
  const payouts = accounts.filter(account => d.accounts.has(account.number)).flatMap(account =>
    (account.payouts ?? []).filter(p => (!account.resetDate || new Date(p.date) >= new Date(account.resetDate)) &&
      new Date(p.date).getTime() <= Date.parse(d.today + 'T23:59:59.999+05:30')))
  const withdrawn = payouts.reduce((sum, p) => sum + Number(p.amount), 0)
  return <Tabs defaultValue="overview" className="min-w-0">
    <TabsList className={`grid h-auto grid-cols-2 ${comparison ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-5'}`}>
      <TabsTrigger value="overview">Overview</TabsTrigger>
      {comparison && <TabsTrigger value="comparison">Comparison</TabsTrigger>}
      <TabsTrigger value="period">Period Analysis</TabsTrigger>
      <TabsTrigger value="bydate">By Date</TabsTrigger>
      <TabsTrigger value="performance">Performance</TabsTrigger>
      <TabsTrigger value="detailed">Detailed Stats</TabsTrigger>
    </TabsList>
    {comparison && <TabsContent value="comparison">{comparison}</TabsContent>}
    <TabsContent value="overview" className="space-y-4">
      <Overview report={d}/>
      {!comparison && <Values rows={[['Closed trades', d.closed], ['Open trades', d.open], ['Long trades', d.longs], ['Short trades', d.shorts]]}/>}
      <YearSummary report={d}/>
    </TabsContent>
    <TabsContent value="period" className="space-y-4">
      <div className="flex gap-2">{(['daily', 'weekly', 'monthly'] as const).map(p =>
        <Button key={p} className="capitalize" size="sm" variant={period === p ? 'default' : 'outline'} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p}</Button>
      )}</div>
      {period === 'monthly' && <YearSummary report={d}/>}
      <PeriodTable days={d.curve} period={period}/>
    </TabsContent>
    <TabsContent value="bydate" className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label>From<Input type="date" max={d.today} value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To<Input type="date" max={d.today} value={to} onChange={e => setTo(e.target.value)}/></label>
        {[7, 30].map(n => <Button key={n} variant="outline" onClick={() => {
          setFrom(new Date(Date.parse(d.today) - (n - 1) * 86400000).toISOString().slice(0, 10))
          setTo(d.today)
        }}>Last {n} days</Button>)}
        <Button variant="outline" onClick={() => { setFrom(''); setTo('') }}>Clear</Button>
      </div>
      {from && to && from > to ? <p role="alert">The end date must be on or after the start date.</p> :
        <PeriodTable period="daily" days={d.curve.filter(row => (!from || row.name >= from) && (!to || row.name <= to))}/>}
    </TabsContent>
    <TabsContent value="performance"><Performance report={d}/></TabsContent>
    <TabsContent value="detailed">
      <Values rows={[
        ['Strategy P&L', cash(d.strategyNet)], ['Winning days P&L', cash(stats.gain)], ['Losing days P&L', cash(-stats.loss)],
        ['Win rate', percent(d.rate)], ['Profit factor', ratio(d.factor)], ['Longest winning streak', stats.maxWins],
      ]}/>
      {!comparison && <Values rows={[
        ['Trade P&L after commission', cash(d.tradeNet)], ['Net P&L', cash(d.net)], ['Commission included', cash(stats.fees)],
        ['Payouts (' + payouts.length + ')', cash(withdrawn)], ['After payouts', cash(d.net - withdrawn)], ['Average hold (calendar days)', ratio(d.averageDuration)],
      ]}/>}
    </TabsContent>
  </Tabs>
}

export default function FullStatisticsDialog({ trigger, series = 'live', comparison, strategyReport }: {
  trigger?: ReactNode
  series?: 'live' | 'backtest'
  comparison?: ReactNode
  strategyReport?: Report
}) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [combinedReport, setReport] = useState<Report>()
  const report = strategyReport ?? combinedReport
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const userId = String(user?.id ?? '')
  useEffect(() => {
    if (!open || !userId || strategyReport) return
    let active = true
    setReport(undefined)
    setFailed(false)
    const params = { userId, forceRefresh: true }
    Promise.all([listTrades(params), listStrategies(params)])
      .then(([{ trades }, { strategies }]) => {
        if (active) setReport(dashboardReport(trades, strategies, indiaToday()))
      }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [open, userId, strategyReport, retry])

  return <Dialog open={open} onOpenChange={next => { setOpen(next); if (!next) setReport(undefined) }}>
    <DialogTrigger asChild>{trigger ?? <Button variant="outline" className="gap-2"><BarChart3 className="h-4 w-4"/>Full Statistics</Button>}</DialogTrigger>
    <DialogContent className="max-w-[96vw] lg:max-w-6xl max-h-[90dvh] overflow-y-auto grid-cols-1">
      <DialogHeader>
        <DialogTitle>Full Statistics</DialogTitle>
        <DialogDescription>{strategyReport
          ? `${series === 'live' ? 'Live' : 'Backtest'} results for strategies matching your filters`
          : 'All closed trades after commission and live strategy results'}. Results are grouped by day. Win rate excludes flat days.</DialogDescription>
      </DialogHeader>
      {failed ? <div role="alert">Unable to load statistics. <Button onClick={() => setRetry(n => n + 1)}>Retry</Button></div>
        : !report ? <p role="status">Loading statistics…</p> : <>
          {report.skipped > 0 && <p role="alert">{report.skipped} invalid records excluded.</p>}
          {report.curve.length ? <Statistics report={report} comparison={comparison}/> : <p>No realized results through {report.today}.</p>}
        </>}
    </DialogContent>
  </Dialog>
}
