import type { dashboardReport } from './dashboard-report'

export type Report = ReturnType<typeof dashboardReport>
type Days = Report['curve']
export const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export function yearRows(report: Report) {
  const years = new Map<string, (number | null)[]>()
  for (const { name, pnl } of report.months) {
    const year = name.slice(0, 4)
    const values = years.get(year) ?? Array(12).fill(null)
    values[Number(name.slice(5)) - 1] = pnl
    years.set(year, values)
  }
  return [...years]
}

export function summarize(days: Days) {
  let wins = 0, losses = 0, gain = 0, loss = 0, fees = 0, trades = 0
  let winRun = 0, lossRun = 0, maxWins = 0, maxLosses = 0, peak = 0, underwater = 0, longest = 0
  let best = days[0], worst = days[0]
  for (const day of days) {
    const cents = Math.round(day.pnl * 100)
    if (cents > 0) { wins++; gain += cents }
    if (cents < 0) { losses++; loss -= cents }
    fees += Math.round(day.fees * 100)
    trades += day.trades
    winRun = cents > 0 ? winRun + 1 : 0
    lossRun = cents < 0 ? lossRun + 1 : 0
    maxWins = Math.max(winRun, maxWins)
    maxLosses = Math.max(lossRun, maxLosses)
    if (day.pnl > best.pnl) best = day
    if (day.pnl < worst.pnl) worst = day
    peak = Math.max(peak, day.balance)
    underwater = day.balance < peak ? underwater + 1 : 0
    longest = Math.max(longest, underwater)
  }
  return {
    wins, losses, trades, best, worst, maxWins, maxLosses, longest,
    fees: fees / 100, gain: gain / 100, loss: loss / 100, net: (gain - loss) / 100,
    rate: wins + losses ? 100 * wins / (wins + losses) : null,
    factor: loss ? gain / loss : gain ? Infinity : null,
  }
}

export function periodRows(days: Days, period: 'daily' | 'weekly' | 'monthly') {
  const groups = new Map<string, Days>()
  for (const day of days) {
    let key = day.name
    if (period === 'monthly') key = key.slice(0, 7)
    if (period === 'weekly') {
      const date = new Date(key)
      date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
      key = date.toISOString().slice(0, 10)
    }
    const group = groups.get(key) ?? []
    group.push(day)
    groups.set(key, group)
  }
  return [...groups].map(([key, group]) => ({ key, ...summarize(group) }))
}
