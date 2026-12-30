import type { Trade } from './types'

type Strategy = { name: string; historicalData?: string | { capital?: number; entries?: {
  date: string; live?: number | string; backtest?: number | string; livePnlSource?: string; backtestPnlSource?: string
}[] } | null }

export function indiaToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
}

export function roi(net: number, capital: number | null) {
  return capital && capital > 0 ? (net / capital * 100).toFixed(2) + '%' : '\u2014'
}

export function dashboardReport(trades: Trade[], strategies: Strategy[], today: string, series: 'live' | 'backtest' = 'live',
  options?: { includePositionSnapshots?: boolean }) {
  const daily = new Map<string, number>()
  const snapshotDays = new Set<string>()
  const tradesByDay = new Map<string, { count: number; fees: number }>()
  let longs = 0, shorts = 0, duration = 0, timed = 0
  const accounts = new Set<string>()
  const sources = new Map<string, number>()
  const months = new Map<string, number>()
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(name => ({ name, pnl: 0 }))
  let open = 0, closed = 0, tradeNet = 0, strategyNet = 0, skipped = 0

  function add(raw: string, amount: number, source: string) {
    const date = typeof raw === 'string' ? raw.slice(0, 10) : ''
    if (!date || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || !Number.isFinite(amount)) {
      skipped++
      return false
    }
    if (date > today) return false
    const cents = Math.round(amount * 100)
    daily.set(date, (daily.get(date) ?? 0) + cents)
    sources.set(source, (sources.get(source) ?? 0) + cents)
    return true
  }

  for (const trade of trades) {
    if (options?.includePositionSnapshots && trade.id?.startsWith('position-')) {
      const date = String(trade.createdAt ?? '').slice(0, 10)
      if (add(date, trade.pnl, trade.symbol)) {
        snapshotDays.add(date)
        tradeNet += Math.round(trade.pnl * 100)
        if (trade.status.toLowerCase() === 'open') open++
        else {
          closed++
          const day = tradesByDay.get(date) ?? { count: 0, fees: 0 }
          day.count++
          tradesByDay.set(date, day)
        }
      }
      continue
    }
    if (trade.entryDate && trade.entryDate.slice(0, 10) > today) continue
    if (trade.status?.toLowerCase() === 'open' || (trade.exitDate && trade.exitDate.slice(0, 10) > today)) {
      open++
      continue
    }
    const net = trade.pnl - (trade.commission ?? 0)
    const date = trade.exitDate || trade.entryDate || String(trade.createdAt ?? '')
    if (add(date, net, trade.symbol || 'Other trades')) {
      tradeNet += Math.round(net * 100)
      closed++
      const key = date.slice(0, 10)
      const day = tradesByDay.get(key) ?? { count: 0, fees: 0 }
      day.count++
      day.fees += Math.round((trade.commission ?? 0) * 100)
      tradesByDay.set(key, day)
      if (trade.accountNumber) accounts.add(trade.accountNumber)
      if (trade.direction?.toLowerCase() === 'long') longs++
      if (trade.direction?.toLowerCase() === 'short') shorts++
      const elapsed = Date.parse(trade.exitDate ?? '') - Date.parse(trade.entryDate ?? '')
      if (Number.isFinite(elapsed) && elapsed >= 0) {
        duration += elapsed / 86400000
        timed++
      }
    }
  }
  let capital = 0, funded = 0
  for (const strategy of strategies) {
    let history = strategy.historicalData
    if (typeof history === 'string') {
      try { history = JSON.parse(history) } catch { skipped++; continue }
    }
    if (!history || typeof history === 'string' || !Array.isArray(history.entries)) continue
    if (history.capital && history.capital > 0) {
      capital += Math.round(history.capital * 100)
      funded++
    }
    for (const entry of history.entries) {
      const raw = String(entry?.[series] ?? '').trim()
      if (!raw) continue
      const cleaned = raw.replace(/[\u20b9,\s]/g, '')
      const value = cleaned ? Number(cleaned) : NaN
      if (add(entry.date, value, 'Strategy \u00b7 ' + strategy.name)) {
        strategyNet += Math.round(value * 100)
        if (entry[series === 'live' ? 'livePnlSource' : 'backtestPnlSource'] === 'positions') snapshotDays.add(entry.date.slice(0, 10))
      }
    }
  }

  let net = 0, peak = 0, drawdown = 0, wins = 0, losses = 0, gain = 0, loss = 0
  const curve = [...daily.keys()].sort().map(date => {
    const amount = daily.get(date)!
    net += amount
    peak = Math.max(peak, net)
    drawdown = Math.max(drawdown, peak - net)
    if (amount > 0) { wins++; gain += amount }
    if (amount < 0) { losses++; loss -= amount }
    const month = date.slice(0, 7)
    months.set(month, (months.get(month) ?? 0) + amount)
    weekdays[new Date(date).getUTCDay()].pnl += amount
    const journal = tradesByDay.get(date)
    return { trades: journal?.count ?? 0, fees: (journal?.fees ?? 0) / 100, name: date, pnl: amount / 100, balance: net / 100,
      ...(snapshotDays.has(date) ? { includesPositionsSnapshot: true } : {}) }
  })
  const count = curve.length
  const average = count ? net / 100 / count : 0
  const deviation = count > 1 ? Math.sqrt(curve.reduce((sum, day) => sum + (day.pnl - average) ** 2, 0) / (count - 1)) : 0
  const rows = (map: Map<string, number>) => [...map].map(([name, value]) => ({ name, pnl: value / 100 }))
  return {
    longs, shorts, accounts, averageDuration: timed ? duration / timed : null,
    today, todayNet: (daily.get(today) ?? 0) / 100,
    capital: funded && funded === strategies.length ? capital / 100 : null,
    closed, open, skipped, tradeNet: tradeNet / 100, strategyNet: strategyNet / 100,
    net: net / 100, drawdown: drawdown / 100, wins, losses, flat: count - wins - losses,
    rate: wins + losses ? wins / (wins + losses) * 100 : null,
    factor: loss ? gain / loss : gain ? Infinity : null,
    avgWin: wins ? gain / wins / 100 : null, avgLoss: losses ? -loss / losses / 100 : null,
    average, ratio: deviation ? average / deviation : null, curve, months: rows(months),
    sources: rows(sources).sort((a, b) => b.pnl - a.pnl),
    weekdays: [...weekdays.slice(1), weekdays[0]].map(day => ({ ...day, pnl: day.pnl / 100 })),
  }
}
