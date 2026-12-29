'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Upload } from 'lucide-react'
import { getStrategyCsv, importStrategyCsv } from '@/lib/services/strategies'
import { filterCsvRows, type CsvPreview, type CsvSeries, type CsvSources, type CsvTrade } from '@/lib/strategy-csv'
import { toast } from 'sonner'
import { indiaToday } from '@/lib/dashboard-report'

const money = (value: number) => value.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function StrategyCsvDialog({ strategy, open, onOpenChange, onSuccess }: {
  strategy: { id: string; name: string }; open: boolean; onOpenChange: (open: boolean) => void; onSuccess: (series: CsvSeries) => void
}) {
  const [tab, setTab] = useState('upload')
  const [series, setSeries] = useState<CsvSeries | ''>('')
  const [file, setFile] = useState<{ name: string; csv: string; positions: boolean } | null>(null)
  const [reportingDate, setReportingDate] = useState('')
  const [preview, setPreview] = useState<CsvPreview | null>(null)
  const [sources, setSources] = useState<CsvSources>({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sourceError, setSourceError] = useState('')
  const [viewSeries, setViewSeries] = useState<CsvSeries>('live')
  const fileInput = useRef<HTMLInputElement>(null)

  async function loadSources() {
    setLoading(true)
    setSourceError('')
    try {
      const result = await getStrategyCsv(strategy.id)
      setSources(result.csvSources)
      setViewSeries(result.csvSources.live ? 'live' : 'backtest')
    } catch { setSourceError('Could not load imported CSV data. Try again.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (open) void loadSources() }, [open, strategy.id])

  async function readFile(selected?: File) {
    setPreview(null); setFile(null); setError(''); setReportingDate('')
    if (!selected) return
    if (!/\.csv$/i.test(selected.name) || selected.size > 5 * 1024 * 1024) { setError('Choose a CSV file up to 5 MB.'); return }
    setBusy(true)
    try {
      const csv = await selected.text()
      const headers = csv.trimStart().split(/\r?\n/, 1)[0].split(',').map(header => header.toLowerCase().replace(/[^a-z0-9]/g, ''))
      const positions = ['name', 'netshares', 'profitloss', 'status'].every(header => headers.includes(header))
      setFile({ name: selected.name, csv, positions })
    }
    catch { setError('Could not read this file. Please select it again.') }
    finally { setBusy(false) }
  }

  async function submit(save: boolean) {
    if (!file || !series || (file.positions && !reportingDate)) return
    setBusy(true); setError('')
    try {
      const result = await importStrategyCsv(strategy.id, { csv: file.csv, fileName: file.name, series, preview: !save,
        reportingDate: file.positions ? reportingDate : undefined })
      if (result.saved) {
        toast.success(`${result.preview.dateCount} dates backfilled for ${strategy.name}`)
        setPreview(null); setFile(null)
        if (fileInput.current) fileInput.current.value = ''
        onSuccess(series)
        await loadSources()
        setViewSeries(series)
        setTab('data')
      } else setPreview(result.preview)
    } catch (error) {
      let message = error instanceof Error ? error.message : 'Could not import CSV. Please try again.'
      try { const body = JSON.parse(message); if (typeof body.error === 'string') message = body.error } catch {}
      setError(message)
    } finally { setBusy(false) }
  }

  return <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value) }}>
    <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-6xl overflow-y-auto bg-background text-foreground">
      <DialogHeader>
        <DialogTitle>CSV data · {strategy.name}</DialogTitle>
        <DialogDescription>Upload a strategy trade export or a broker Positions CSV. Imported P&amp;L updates daily history and the original CSV fields stay available below.</DialogDescription>
      </DialogHeader>
      <Tabs value={tab} onValueChange={setTab} className="min-w-0">
        <TabsList><TabsTrigger value="upload">Upload CSV</TabsTrigger><TabsTrigger value="data">Imported data</TabsTrigger></TabsList>
        <TabsContent value="upload" className="space-y-4 pt-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="csv-series">Import into</Label>
              <select id="csv-series" className={selectClass} value={series} disabled={busy} onChange={event => { setSeries(event.target.value as CsvSeries | ''); setPreview(null) }}>
                <option value="">Choose Live or Backtest</option><option value="live">Live history</option><option value="backtest">Backtest history</option>
              </select>
            </div>
            <div className="space-y-2"><Label htmlFor="strategy-csv-file">Strategy CSV (up to 5 MB)</Label><Input ref={fileInput} id="strategy-csv-file" type="file" accept=".csv,text/csv" disabled={busy} onChange={event => void readFile(event.target.files?.[0])} /></div>
          </div>
          {file && <p className="break-all text-sm text-muted-foreground">Selected: {file.name}</p>}
          {file?.positions && <div className="max-w-xs space-y-2">
            <Label htmlFor="positions-date">Reporting date (IST)</Label>
            <Input id="positions-date" type="date" required max={indiaToday()} disabled={busy} value={reportingDate}
              onChange={event => { setReportingDate(event.target.value); setPreview(null) }} />
          </div>}
          <p className="text-sm leading-6 text-muted-foreground">{file?.positions
            ? 'This file has no dates. Choose the date of the broker snapshot. Its reported P&L includes open positions.'
            : 'P&L is grouped by exit date. Include all trades for each imported date.'} Uploading replaces the selected series on those dates, including any manual values. Other dates and the other series are preserved.</p>
          {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
          {preview && <div className="space-y-4 rounded-lg border border-border p-4">
            <div className="flex flex-wrap justify-between gap-3 text-sm"><strong>{preview.from} – {preview.to}</strong><strong>{money(preview.pnl)} total P&amp;L</strong></div>
            <p className="text-sm text-muted-foreground">{csvCounts(preview)} · {preview.dateCount} dates · {preview.replacedDates} existing dates to update</p>
            <p className="text-sm font-medium">First {preview.sample.length} rows · {preview.columns.length} CSV fields</p>
            <CsvRows columns={preview.columns} rows={preview.sample} />
          </div>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={busy || !file || !series || (file.positions && !reportingDate)} onClick={() => void submit(false)}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Preview CSV</Button>
            <Button disabled={busy || !preview || !file || !series} onClick={() => void submit(true)}><Upload className="mr-2 h-4 w-4" />{busy ? 'Working…' : `Backfill ${series || 'strategy'} data`}</Button>
          </div>
        </TabsContent>
        <TabsContent value="data" className="space-y-4 pt-3">
          {loading ? <p role="status" className="text-sm text-muted-foreground">Loading CSV history…</p> : sourceError ? <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{sourceError}</p><Button variant="outline" onClick={() => void loadSources()}>Try again</Button></div> : <>
            <div className="max-w-xs space-y-2"><Label htmlFor="view-csv-series">Data series</Label><select id="view-csv-series" className={selectClass} value={viewSeries} onChange={event => setViewSeries(event.target.value as CsvSeries)}><option value="live">Live</option><option value="backtest">Backtest</option></select></div>
            {sources[viewSeries] ? <ImportedCsv key={viewSeries} source={sources[viewSeries]!} /> : <p className="py-8 text-center text-sm text-muted-foreground">No {viewSeries} CSV imported for this strategy yet.</p>}
          </>}
        </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>
}

function csvCounts(summary: CsvPreview | NonNullable<CsvSources[CsvSeries]>['summary']) {
  const parts = []
  if (summary.positionCount) parts.push(summary.positionCount.toLocaleString() + ' positions')
  if (summary.tradeCount || !summary.positionCount) parts.push(summary.tradeCount.toLocaleString() + ' trades')
  if (summary.legCount) parts.push(summary.legCount.toLocaleString() + ' option legs')
  return parts.join(' · ')
}

function CsvRows({ columns, rows }: { columns: string[]; rows: CsvTrade[] }) {
  return <div className="max-h-[45dvh] overflow-auto rounded-md border border-border" tabIndex={0} aria-label="CSV fields and trade rows">
    <table className="w-full min-w-max whitespace-nowrap text-left text-sm"><thead className="sticky top-0 bg-muted text-muted-foreground"><tr><th className="px-3 py-2 font-medium">Row type</th>{columns.map(column => <th key={column} className="px-3 py-2 font-medium">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={`${row.exitDate}-${row.index}-${i}`} className="border-t border-border"><td className="px-3 py-2 font-medium">{row.kind === 'position' ? 'Position' : row.kind === 'total' ? 'Broker total' : row.parentIndex ? `Leg of ${row.parentIndex}` : 'Trade summary'}</td>{columns.map(column => <td key={column} className="px-3 py-2 tabular-nums">{row.fields[column] || '—'}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

function ImportedCsv({ source }: { source: NonNullable<CsvSources[CsvSeries]> }) {
  const [filters, setFilters] = useState({ from: '', to: '', dateBy: 'exitDate' as 'exitDate' | 'entryDate', kind: 'all', search: '' })
  const [page, setPage] = useState(0)
  const rows = useMemo(() => filterCsvRows(source.rows, filters), [source, filters])
  const pages = Math.max(1, Math.ceil(rows.length / 50))
  const update = (patch: Partial<typeof filters>) => { setFilters(current => ({ ...current, ...patch })); setPage(0) }
  const invalidRange = !!filters.from && !!filters.to && filters.from > filters.to
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">{csvCounts(source.summary)} · {source.summary.from} – {source.summary.to} · {money(source.summary.pnl)} reported P&amp;L</p>
    <p className="break-all text-xs text-muted-foreground">Last upload: {source.fileName} · {new Date(source.importedAt).toLocaleString()}</p>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
      <div className="space-y-1"><Label htmlFor="csv-date-by">Filter dates by</Label><select id="csv-date-by" className={selectClass} value={filters.dateBy} onChange={event => update({ dateBy: event.target.value as 'exitDate' | 'entryDate' })}><option value="exitDate">Exit date</option><option value="entryDate">Entry date</option></select></div>
      <div className="space-y-1"><Label htmlFor="csv-from">From</Label><Input id="csv-from" type="date" value={filters.from} onChange={event => update({ from: event.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="csv-to">To</Label><Input id="csv-to" type="date" value={filters.to} onChange={event => update({ to: event.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="csv-kind">Rows</Label><select id="csv-kind" className={selectClass} value={filters.kind} onChange={event => update({ kind: event.target.value })}><option value="all">All rows</option><option value="trades">Trade summaries</option><option value="legs">Option legs</option></select></div>
      <div className="space-y-1"><Label htmlFor="csv-search">Search any field</Label><Input id="csv-search" value={filters.search} onChange={event => update({ search: event.target.value })} placeholder="CE, Sell, stop loss…" /></div>
    </div>
    {invalidRange && <p role="alert" className="text-sm text-destructive">Choose an end date on or after the start date.</p>}
    {!invalidRange && (rows.length ? <CsvRows columns={source.columns} rows={rows.slice(page * 50, (page + 1) * 50)} /> : <p className="py-6 text-center text-sm text-muted-foreground">No rows match these filters.</p>)}
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{rows.length.toLocaleString()} matching rows · Page {page + 1} of {pages}</span><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div></div>
  </div>
}
