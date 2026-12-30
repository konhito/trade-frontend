'use client'

import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { indiaToday } from '@/lib/dashboard-report'
import { importTradePositions } from '@/lib/services/trades'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export function PositionsImport({ onImported }: { onImported: () => void }) {
  const [open, setOpen] = useState(false)
  const [csv, setCsv] = useState('')
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof importTradePositions>>>()

  async function select(file?: File) {
    setCsv('')
    setPreview(undefined)
    setMessage('')
    setError('')
    if (!file) return
    if (!/\.csv$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setError('Choose a CSV file up to 5 MB.')
      return
    }
    setBusy(true)
    try { setCsv(await file.text()) }
    catch { setError('Could not read this file.') }
    finally { setBusy(false) }
  }

  async function submit(save: boolean) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await importTradePositions({ csv, reportingDate: date, preview: !save })
      if (!save) setPreview(result)
      else {
        setPreview(undefined)
        setMessage(result.imported ? `Imported ${result.imported} positions into Trades.` : 'These positions were already imported.')
        onImported()
      }
    } catch (failure) {
      const detail = failure instanceof Error ? failure.message : 'The import failed.'
      try {
        const parsed = JSON.parse(detail.slice(detail.indexOf('{')))
        setError(typeof parsed.error === 'string' ? parsed.error : detail)
      } catch { setError(detail) }
    } finally { setBusy(false) }
  }

  return <Dialog open={open} onOpenChange={next => {
    if (busy) return
    if (!next) { setCsv(''); setDate(''); setPreview(undefined); setMessage(''); setError('') }
    setOpen(next)
  }}>
    <DialogTrigger asChild><Button size="sm" variant="outline"><Upload size={15} /> Import CSV</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto bg-background text-foreground">
      <DialogHeader>
        <DialogTitle>Import positions into Trades</DialogTitle>
        <DialogDescription>Upload a broker Positions CSV and choose its reporting date in IST. Each row is a position snapshot with the broker’s reported P&amp;L.</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); void submit(false) }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Positions CSV
            <Input type="file" required accept=".csv,text/csv" disabled={busy} onChange={event => void select(event.target.files?.[0])} />
          </label>
          <label className="grid gap-1 text-sm">Reporting date (IST)
            <Input type="date" required max={indiaToday()} value={date} disabled={busy} onChange={event => {
              setDate(event.target.value); setPreview(undefined); setMessage(''); setError('')
            }} />
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        {preview && <div className="space-y-2">
          <p className="text-sm font-semibold">{date} · {preview.positions.length} positions · {money.format(preview.pnl)} reported P&amp;L</p>
          <div className="max-h-72 overflow-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b bg-muted"><th className="p-2">Position</th><th className="p-2">Status</th><th className="p-2">Qty</th><th className="p-2">P&amp;L</th></tr></thead>
              <tbody>{preview.positions.map((row, index) => <tr key={index} className="border-b last:border-b-0">
                <th scope="row" className="p-2 font-medium">{row.symbol}</th>
                <td className="p-2">{row.status}</td><td className="p-2">{row.quantity}</td>
                <td className="whitespace-nowrap p-2 tabular-nums">{money.format(row.pnl)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </div>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="submit" variant="outline" disabled={busy || !csv || !date}>{busy ? 'Working…' : 'Preview CSV'}</Button>
          <Button type="button" disabled={busy || !preview} onClick={() => void submit(true)}>Import into Trades</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
