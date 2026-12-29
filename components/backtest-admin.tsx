'use client'

import { useEffect, useState } from 'react'
import { reportsBase, reportTitle, rupees, reportPrice, type ReportSettings } from '@/lib/backtest-reports'

export default function BacktestAdmin() {
  const [reports, setReports] = useState<ReportSettings[]>([])
  const [draft, setDraft] = useState<ReportSettings>()
  const [files, setFiles] = useState<Record<number, File | undefined>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  useEffect(() => { fetch(reportsBase, { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error(); setReports(await r.json()) }).catch(() => setMessage('Could not load backtest settings. Check the backend and database setup.')) }, [])
  async function remove(report: ReportSettings) {
    if (!window.confirm('Delete ' + reportTitle(report) + '? This removes its uploaded PDF and hides the report.')) return
    setSaving(report.id)
    try {
      const response = await fetch(reportsBase + '/' + report.id, {
        method: 'DELETE', credentials: 'include',
      })
      if (!response.ok) throw new Error()
      setFiles(current => ({ ...current, [report.id]: undefined }))
      setReports(current => current.map(item => item.id === report.id ? { ...item, deleted: true, hasPdf: false } : item))
      setMessage('Report deleted. Restore to publish it again.')
    } catch {
      setMessage('Delete failed. Refresh /admin to check your session.')
    } finally { setSaving(null) }
  }
  async function save(report: ReportSettings, form: HTMLFormElement) {
    const adding = report.id === 0
    setSaving(report.id); setMessage('')
    try {
      const file = files[report.id]
      if (file && (file.size > 5 * 1024 * 1024 || !file.name.toLowerCase().endsWith('.pdf'))) throw new Error('Choose a PDF up to 5 MB.')
      const pdf = file ? await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error('Could not read the PDF.')); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(file) }) : undefined
      const response = await fetch(adding ? reportsBase : `${reportsBase}/${report.id}`, { method: adding ? 'POST' : 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ price: report.price, discount: report.discount, title: report.title ?? undefined, pdf }) })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error || 'Could not save report.')
      }
      if (adding) {
        const created: ReportSettings = await response.json()
        setReports(current => [...current, created])
        setDraft(undefined)
      } else {
        setReports(current => current.map(item => item.id === report.id ? { ...report, deleted: false, hasPdf: report.hasPdf || !!file } : item))
      }
      setFiles(current => ({ ...current, [report.id]: undefined }))
      const fileInput = form.querySelector<HTMLInputElement>('input[type="file"]'); if (fileInput) fileInput.value = ''
      setMessage(`${reportTitle(report)} saved.`)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save report.') } finally { setSaving(null) }
  }
  function update(report: ReportSettings, changes: Partial<ReportSettings>) {
    if (report.id === 0) setDraft({ ...report, ...changes })
    else setReports(items => items.map(item => item.id === report.id ? { ...item, ...changes } : item))
  }

  return <section className="mt-5 rounded-2xl border border-[#e1e8df] bg-white p-5">
    <h2 className="text-xl font-black">Backtest reports</h2>
    <p className="mt-2 text-sm text-[#52645a]">Add reports or update their titles, prices, discounts and PDFs.</p>
    {!draft && <button type="button" onClick={() => setDraft({ id: 0, title: '', price: 0, discount: 0, hasPdf: false })}
      className="mt-3 rounded-xl bg-[#1c7c55] px-4 py-2 text-sm font-bold text-white">Add new backtest</button>}
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    <div className="mt-4 grid gap-4 md:grid-cols-3">{(draft ? [draft, ...reports] : reports).map(report => <form key={report.id + String(!!report.deleted)} className="grid content-start gap-3 rounded-xl border border-[#d9e3d9] p-4" onSubmit={e => { e.preventDefault(); void save(report, e.currentTarget) }}>
      <h3 className="font-bold">{report.id ? reportTitle(report) : 'New backtest'}</h3>
      <label className="grid gap-1 text-sm">Report title<input required maxLength={160} value={reportTitle(report)} onChange={e => update(report, { title: e.target.value })} className="rounded-lg border p-2" /></label>
      {report.deleted && <p className="text-sm">Deleted · {report.id > 3 ? 'Upload a PDF to restore this report.' : 'Restore uses the original PDF unless you select a replacement.'}</p>}
      <label className="grid gap-1 text-sm">Price (₹)<input required type="number" min="0" max="100000000" step="1" value={report.price} onChange={e => update(report, { price: Number(e.target.value) })} className="rounded-lg border p-2" /></label>
      <label className="grid gap-1 text-sm">Discount (%)<input required type="number" min="0" max="100" step="1" value={report.discount} onChange={e => update(report, { discount: Number(e.target.value) })} className="rounded-lg border p-2" /></label>
      <p className="text-sm">Customer pays {rupees(reportPrice(report))}</p>
      <label className="grid gap-1 text-sm">{report.hasPdf ? 'Replace PDF' : 'Upload PDF'} (max 5 MB)<input required={report.id === 0 || (report.id > 3 && !!report.deleted)} type="file" accept="application/pdf,.pdf" onChange={e => setFiles(current => ({ ...current, [report.id]: e.target.files?.[0] }))} className="w-full text-xs" /></label>
      <button disabled={saving !== null} className="rounded-xl bg-[#1c7c55] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving === report.id ? 'Saving…' : !report.id ? 'Add report' : report.deleted ? 'Restore report' : 'Save edits'}</button>
      {!report.id && <button type="button" disabled={saving !== null} onClick={() => { setDraft(undefined); setFiles(current => ({ ...current, 0: undefined })) }} className="rounded-xl border p-2 text-sm">Cancel</button>}
      {!!report.id && !report.deleted && <button type="button" disabled={saving !== null} onClick={() => remove(report)}
        className="rounded-xl border border-red-200 p-2 text-sm font-semibold text-red-700 disabled:opacity-50">Delete report</button>}
    </form>)}</div>
  </section>
}
