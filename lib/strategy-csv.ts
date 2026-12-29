export type CsvSeries = 'live' | 'backtest'
export type CsvTrade = {
  index: string; parentIndex: string | null; entryDate: string; exitDate: string
  entryTime: string; exitTime: string; pnl: number; fields: Record<string, string>; kind?: 'position' | 'total'
}
export type CsvSummary = { rowCount: number; tradeCount: number; legCount: number; from: string; to: string; pnl: number; positionCount?: number }
export type CsvPreview = CsvSummary & { dateCount: number; replacedDates: number; columns: string[]; sample: CsvTrade[] }
export type CsvSource = { columns: string[]; rows: CsvTrade[]; fileName: string; importedAt: string; summary: CsvSummary }
export type CsvSources = Partial<Record<CsvSeries, CsvSource>>

export function filterCsvRows(rows: CsvTrade[], filters: { from: string; to: string; dateBy: 'exitDate' | 'entryDate'; kind: string; search: string }) {
  const query = filters.search.trim().toLowerCase()
  return rows.filter(row => (!filters.from || row[filters.dateBy] >= filters.from) && (!filters.to || row[filters.dateBy] <= filters.to) &&
    (filters.kind === 'all' || (filters.kind === 'trades' ? !row.parentIndex : !!row.parentIndex)) &&
    (!query || Object.values(row.fields).some(value => value.toLowerCase().includes(query))))
}
