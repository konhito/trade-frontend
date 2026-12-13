import { formatCurrency as cash } from '@/lib/currency'
import { months, summarize, yearRows, type Report } from '@/lib/report-periods'

export const ratio = (value: number | null) => value == null ? '—' : value === Infinity ? '∞' : value.toFixed(2)
export const percent = (value: number | null) => value == null ? '—' : value.toFixed(2) + '%'
export const tone = (value: number) => value > 0 ? 'text-emerald-600 dark:text-emerald-400' : value < 0 ? 'text-red-500' : ''

export function YearSummary({ report }: { report: Report }) {
  return <div className="rounded-xl border bg-card min-w-0">
    <h3 className="p-4 font-semibold">Monthly P&L by year</h3>
    <div className="overflow-x-auto" tabIndex={0} aria-label="Monthly P&L by year">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <thead><tr className="border-y bg-muted text-muted-foreground">
          <th className="sticky left-0 bg-muted p-3">Year</th>
          {months.map(month => <th scope="col" className="p-3" key={month}>{month}</th>)}
          <th className="p-3">Total</th>
        </tr></thead>
        <tbody>{yearRows(report).map(([year, values]) => <tr key={year} className="border-b">
          <th scope="row" className="sticky left-0 bg-card p-3">{year}</th>
          {values.map((value, i) => <td key={i} className={'p-3 ' + (value == null ? 'text-muted-foreground' : tone(value))}>{value == null ? '—' : cash(value)}</td>)}
          <td className="p-3 font-semibold">{cash(values.reduce<number>((sum, value) => sum + Math.round((value ?? 0) * 100), 0) / 100)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="p-3 text-xs text-muted-foreground">A dash means no records. ₹0 means the month closed flat.</p>
  </div>
}

export function Values({ rows }: { rows: [string, string | number][] }) {
  return <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {rows.map(([name, value]) => <div className="rounded-xl border bg-card p-4" key={name}>
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd>
    </div>)}
  </dl>
}

export function Overview({ report: d }: { report: Report }) {
  const { best, worst } = summarize(d.curve)
  return <Values rows={[
    ['Net P&L', cash(d.net)], ['Reporting days', d.curve.length], ['Average daily P&L', cash(d.average)], ['Win rate', percent(d.rate)],
    ['Winning days', d.wins], ['Losing days', d.losses], ['Flat days', d.flat], ['Profit factor', ratio(d.factor)],
    ['Best day · ' + best.name, cash(best.pnl)], ['Worst day · ' + worst.name, cash(worst.pnl)],
    ['Max drawdown', cash(d.drawdown)], ['Average win / average loss', ratio(d.avgWin && d.avgLoss ? d.avgWin / -d.avgLoss : null)],
  ]}/>
}

export function Performance({ report: d }: { report: Report }) {
  const s = summarize(d.curve)
  return <Values rows={[
    ['Winning days', d.wins], ['Losing days', d.losses], ['Win rate', percent(d.rate)], ['Loss rate', percent(d.rate == null ? null : 100 - d.rate)],
    ['Average win', d.avgWin == null ? '—' : cash(d.avgWin)], ['Average loss', d.avgLoss == null ? '—' : cash(d.avgLoss)],
    ['Largest win', d.wins ? cash(s.best.pnl) : '—'], ['Largest loss', d.losses ? cash(s.worst.pnl) : '—'],
    ['Longest winning streak', s.maxWins], ['Longest losing streak', s.maxLosses], ['Max drawdown', cash(d.drawdown)], ['Longest drawdown (days)', s.longest],
    ['Recovery factor', ratio(d.drawdown ? d.net / d.drawdown : null)], ['Profit factor', ratio(d.factor)],
    ['Daily expectancy', cash(d.average)], ['Mean daily P&L / std. dev.', ratio(d.ratio)],
  ]}/>
}
