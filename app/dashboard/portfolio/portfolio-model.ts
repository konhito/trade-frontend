export type Listing = {
  isin: string
  instrumentKey: string
  symbol: string
  name: string
  exchange: 'NSE' | 'BSE'
}

export type Quote = {
  last: number
  previousClose: number | null
  lastTradeAt: string | null
  sessionDate: string | null
  open: number | null
  high: number | null
  low: number | null
  yearHigh: number | null
  yearLow: number | null
  volume: number | null
}

export type PortfolioData = {
  holdings: Listing[]
  market: { state: 'empty' | 'available' | 'unconfigured' | 'unavailable'; checkedAt: string; quotes: Record<string, Quote> }
}

export type Range = '1m' | '3m' | '1y'
export type RangeMetrics = { returnPct: number; maxDrawdown: number; volatility: number | null }
export type Performance = {
  state: 'available' | 'empty' | 'unconfigured' | 'unavailable' | 'no-overlap'
  rows: { date: string; portfolio: number; benchmark: number | null; performance: Record<string, number> }[]
  companies: ({ isin: string } & RangeMetrics)[]
  summary: RangeMetrics | null
  coverage: number
  total: number
}

export function sessionChange(quote?: Quote) {
  return quote?.previousClose && quote.previousClose > 0 ? (quote.last / quote.previousClose - 1) * 100 : null
}

export function portfolioSession(companies: Listing[], quotes: Record<string, Quote>) {
  const date = companies.map(company => quotes[company.instrumentKey]?.sessionDate)
    .filter((date): date is string => Boolean(date)).sort().at(-1)
  const returns = companies.flatMap(company => {
    const quote = quotes[company.instrumentKey]
    const change = sessionChange(quote)
    return date && quote?.sessionDate === date && change !== null ? [{ company, change }] : []
  })
  const byIsin = new Map(returns.map(row => [row.company.isin, row.change]))
  const advances = returns.filter(row => row.change > 0).length
  const declines = returns.filter(row => row.change < 0).length
  return {
    date, byIsin, advances, declines, flat: returns.length - advances - declines,
    coverage: returns.length, total: companies.length,
    average: returns.length ? returns.reduce((sum, row) => sum + row.change, 0) / returns.length : null,
  }
}

export function portfolioMovers(companies: Listing[], changes: Map<string, number>) {
  const ranked = companies.flatMap(company => {
    const change = changes.get(company.isin)
    return change === undefined || change === 0 ? [] : [{ company, change }]
  }).sort((a, b) => b.change - a.change || a.company.symbol.localeCompare(b.company.symbol))
  return { gainers: ranked.filter(row => row.change > 0), losers: ranked.filter(row => row.change < 0).reverse() }
}
