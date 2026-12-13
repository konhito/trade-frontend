import { useState } from 'react'
import { CartesianGrid, LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveStrategyCapital } from '@/lib/services/strategies'
import { roi } from '@/lib/dashboard-report'
import { rupees, type ReportData } from '../components/performance-card'

type Item = { id: string; name: string; report: ReportData }
const colors = ['#24c89b', '#aa88ff', '#579bff', '#f8ab55', '#e573b9', '#38bed8']

export function StrategyCapital({ item, saved }: { item: Item; saved: (amount: number | null) => void }) {
  const { capital, net, todayNet } = item.report
  const [value, setValue] = useState(String(capital ?? ''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const amount = value ? Number(value) : null
  return <form className="mb-4 space-y-2" onSubmit={async event => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await saveStrategyCapital(item.id, amount); saved(amount) }
    catch (cause) {
      setError(cause instanceof Error && cause.message === '{"error":"Not found"}'
        ? 'Capital saving is unavailable on this server. Your changes are unsaved.'
        : 'Capital could not be saved. Retry.')
    }
    finally { setBusy(false) }
  }}>
    <div className="flex justify-between gap-2 text-sm">
      <span>Today <b>{rupees(todayNet)}</b></span>
      <span>{amount === capital ? 'Total ROI' : 'ROI preview'} <b>{roi(net, amount)}</b></span>
    </div>
    <div className="flex items-center gap-2">
      <label className="text-sm shrink-0" htmlFor={'capital-' + item.id}>Capital ₹</label>
      <Input id={'capital-' + item.id} type="number" min="0.01" step="0.01" max="1000000000000" placeholder="Set capital" value={value} disabled={busy} onChange={e => setValue(e.target.value)} />
      <Button type="submit" size="sm" disabled={busy || amount === capital}>{busy ? 'Saving…' : 'Save'}</Button>
    </div>
    {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
  </form>
}

export function Comparison({ items, series }: { items: Item[]; series: string }) {
  const [ids, setIds] = useState<string[] | null>(null)
  const [mode, setMode] = useState<'balance' | 'drawdown' | 'consistency'>('balance')
  const available = items.filter(item => item.report.curve.length)
  if (available.length < 2) return <p className="mb-5 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
    Strategy comparison needs two strategies with {series} results. Add history or broaden your filters.
  </p>
  const selected = available.filter((item, i) => ids ? ids.includes(item.id) : i < 3)
  const dates = [...new Set(selected.flatMap(s => s.report.curve.map(day => day.name)))].sort()
  const rows: Record<string, string | number>[] = dates.map(date => ({ date }))
  selected.forEach(({ report }, i) => {
    let peak = 0, wins = 0, index = 0
    rows.forEach(row => {
      if (report.curve[index]?.name === row.date) {
        const day = report.curve[index++]
        if (day.pnl > 0) wins++
        peak = Math.max(peak, day.balance)
      }
      if (!index) return
      const value = report.curve[index - 1].balance
      row['s' + i] = mode === 'balance' ? value : mode === 'drawdown' ? value - peak : wins / index * 100
    })
  })
  const leader = Math.max(...selected.map(item => item.report.net))
  return <section className="mb-6 rounded-xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div><h2 className="font-semibold">Strategy comparison</h2>
        <p className="text-xs text-muted-foreground capitalize">{series} · {dates.length} reporting dates</p></div>
      <select className="rounded-md border bg-background p-2 text-sm" aria-label="Comparison metric" value={mode} onChange={e => setMode(e.target.value as typeof mode)}>
        <option value="balance">Cumulative P&L</option><option value="drawdown">Drawdown</option><option value="consistency">Consistency · profitable days %</option>
      </select>
    </div>
    <div className="flex gap-2 overflow-x-auto pb-3">
      {available.map(item => {
        const i = selected.indexOf(item)
        const color = colors[i % colors.length]
        const d = item.report
        return <button key={item.id} aria-pressed={i >= 0} className="flex-1 min-w-44 rounded-lg border p-3 text-left text-xs" style={i >= 0 ? { borderColor: color, backgroundColor: color + '0c' } : undefined}
          onClick={() => setIds(i >= 0 ? selected.filter(s => s !== item).map(s => s.id) : [...selected.map(s => s.id), item.id])}>
          <span className="block truncate font-medium">{i >= 0 && <span style={{ color }}>● </span>}{item.name}</span>
          <strong className="block my-1 text-lg" style={{ color }}>{rupees(d.net)}</strong>
          <span className="text-muted-foreground">{i >= 0 && selected.length > 1 && d.net === leader && 'Top P&L · '}WR {d.rate == null ? '—' : d.rate.toFixed(1) + '%'} · PF {d.factor === Infinity ? '∞' : d.factor?.toFixed(2) ?? '—'}</span>
        </button>
      })}
    </div>
    {selected.length < 2 ? <p className="py-6 text-center text-sm">Select at least two strategies above.</p> :
      <div className="h-64"><ResponsiveContainer><LineChart data={rows} margin={{ right: 12, top: 10 }}>
        <CartesianGrid strokeDasharray="3 5" opacity={0.15}/>
        <XAxis dataKey="date" fontSize={11} minTickGap={32}/>
        <YAxis fontSize={11} width={64} tickFormatter={v => mode === 'consistency' ? v + '%' : v.toLocaleString('en-IN', { notation: 'compact' })}/>
        <Tooltip contentStyle={{ background: 'hsl(var(--card))', borderRadius: 10 }} formatter={v => mode === 'consistency' ? Number(v).toFixed(1) + '%' : rupees(Number(v))}/>
        {selected.map((s, i) => <Line key={s.id} dataKey={'s' + i} name={s.name} stroke={colors[i % colors.length]} strokeWidth={2} dot={s.report.curve.length === 1} isAnimationActive={false}/>)}
      </LineChart></ResponsiveContainer></div>}
  </section>
}
