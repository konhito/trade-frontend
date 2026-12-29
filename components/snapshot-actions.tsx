'use client'

import { useEffect, useRef, useState } from 'react'
import { Clipboard, Download, ImageDown, Send, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type SnapshotStatus = 'Live' | 'Backtest'

type SnapshotChart = {
  rows: Record<string, string | number | null>[]
  x: string
  series: { key: string; color: string; label?: string; type?: 'line' | 'area' | 'bar'; signed?: boolean; dashed?: boolean }[]
  suffix?: string
}

export function SnapshotBrand({ status }: { status?: SnapshotStatus }) {
  return <span className="inline-flex items-center gap-2 text-xs font-semibold">
    <img src="/logo2.png" alt="" width={26} height={26} className="object-contain" />
    MyTradeJournal
    {status && <span className={status === 'Live' ? 'rounded-full bg-emerald-500/15 px-2 py-1 text-emerald-600 dark:text-emerald-300' : 'rounded-full bg-slate-500/15 px-2 py-1 text-muted-foreground'}>{status}</span>}
  </span>
}

function drawChart(context: CanvasRenderingContext2D, chart: SnapshotChart) {
  const { rows, series, suffix = '' } = chart
  const values = rows.flatMap(row => series.flatMap(({ key }) => {
    const value = row[key]
    return typeof value === 'number' && Number.isFinite(value) ? [value] : []
  }))
  if (!values.length) return
  if (series.some(item => item.type === 'bar')) values.push(0)
  const min = values.reduce((a, b) => Math.min(a, b))
  const max = values.reduce((a, b) => Math.max(a, b))
  const padding = (max - min || Math.max(Math.abs(max), 1)) * 0.05
  const high = max + padding
  const low = min - padding
  const left = 145, top = 178, width = 884, height = 288
  const hasBars = series.some(item => item.type === 'bar')
  const x = (index: number) => left + width * (hasBars ? (index + 0.5) / rows.length : rows.length === 1 ? 0.5 : index / (rows.length - 1))
  const y = (value: number) => top + (high - value) / (high - low) * height
  const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
  context.font = '16px system-ui'
  for (let step = 0; step <= 4; step++) {
    const value = high - (high - low) * step / 4
    context.fillStyle = '#26364b'
    context.fillRect(left, y(value), width, 1)
    context.fillStyle = '#cbd5e1'
    context.textAlign = 'right'
    context.fillText(number.format(value) + suffix, left - 12, y(value) + 5, 101)
  }
  const bars = series.filter(item => item.type === 'bar')
  const barWidth = Math.min(35, width / rows.length * 0.75 / Math.max(1, bars.length))
  series.forEach((item, index) => {
    context.lineWidth = 3
    context.strokeStyle = item.color
    context.setLineDash(item.dashed ? [6, 5] : [])
    context.beginPath()
    let connected = false
    rows.forEach((row, rowIndex) => {
      const value = row[item.key]
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        connected = false
        return
      }
      context.fillStyle = item.signed ? (value < 0 ? '#fb7185' : '#34d399') : item.color
      if (item.type === 'bar') {
        const offset = (bars.indexOf(item) - bars.length / 2) * barWidth
        context.fillRect(x(rowIndex) + offset, Math.min(y(0), y(value)), Math.max(1, barWidth - 1), Math.abs(y(0) - y(value)))
      } else if (connected) {
        context.lineTo(x(rowIndex), y(value))
      } else {
        context.fillRect(x(rowIndex) - 2, y(value) - 2, 4, 4)
        context.moveTo(x(rowIndex), y(value))
      }
      connected = true
    })
    context.stroke()
    const columns = Math.min(series.length, 4)
    const legendWidth = 1008 / columns
    const legendX = 36 + index % columns * legendWidth
    const legendY = 531 + Math.floor(index / columns) * 26
    context.textAlign = 'left'
    context.fillStyle = item.color
    context.fillRect(legendX, legendY - 10, 12, 12)
    context.fillStyle = '#e2e8f0'
    context.fillText(item.label ?? item.key, legendX + 20, legendY, legendWidth - 30)
  })
  context.setLineDash([])
  context.textAlign = 'center'
  context.fillStyle = '#cbd5e1'
  const ticks = Math.min(5, rows.length)
  for (let tick = 0; tick < ticks; tick++) {
    const index = ticks === 1 ? 0 : Math.round(tick * (rows.length - 1) / (ticks - 1))
    context.fillText(String(rows[index][chart.x] ?? ''), Math.min(x(index), 992), 494, 95)
  }
  context.textAlign = 'left'
}


type SnapshotBlock = { label: string; lines: string[] }
const button = 'gap-2 border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-white'

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function drawSnapshot(canvas: HTMLCanvasElement, title: string, date: string, blocks: SnapshotBlock[], logo: HTMLImageElement, quoteStatus?: SnapshotStatus, chart?: SnapshotChart) {
    canvas.width = 1080
    const blockTop = chart ? 550 + Math.ceil(chart.series.length / 4) * 26 : 168
    canvas.height = blockTop + Math.ceil(blocks.length / 2) * 196 + 35
    const context = canvas.getContext('2d')
    if (!context) return false
    context.fillStyle = '#0a101a'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#38bdf8'
    context.fillRect(0, 0, canvas.width, 5)
    context.drawImage(logo, 30, 12, 62, 62)
    context.font = 'bold 24px system-ui'
    context.fillStyle = '#ffffff'
    context.fillText('MyTradeJournal', 100, 52)
    if (quoteStatus) {
      context.textAlign = 'right'
      context.fillStyle = quoteStatus === 'Live' ? '#4ade80' : '#cbd5e1'
      context.fillText(quoteStatus, canvas.width - 36, 52)
      context.textAlign = 'left'
    }
    context.font = 'bold 34px system-ui'
    context.fillStyle = '#f1f5f9'
    context.fillText(title, 36, 105, canvas.width - 72)
    context.font = '17px system-ui'
    context.fillStyle = '#94a3b8'
    context.fillText(date, 36, 140, canvas.width - 72)
    if (chart) drawChart(context, chart)
    blocks.forEach(({ label, lines }, index) => {
      const x = 36 + index % 2 * 514
      const y = blockTop + Math.floor(index / 2) * 196
      context.fillStyle = '#111a28'
      context.fillRect(x, y, 494, 176)
      context.font = 'bold 19px system-ui'
      context.fillStyle = '#e2e8f0'
      context.fillText(label, x + 17, y + 30, 460)
      context.font = '16px system-ui'
      context.fillStyle = '#cbd5e1'
      lines.slice(0, 5).forEach((line, i) => context.fillText(line, x + 17, y + 57 + i * 24, 460))
    })
    return true
}

export default function SnapshotActions({ title, date, file, blocks = [], exportText, showSummary = false, showPreview = false, quoteStatus, chart, compact = false }: {
  title: string; date: string; file: string; blocks?: SnapshotBlock[]; chart?: SnapshotChart; compact?: boolean; exportText?: string; showSummary?: boolean; showPreview?: boolean; quoteStatus?: SnapshotStatus
}) {
  const [status, setStatus] = useState('')
  const [logo, setLogo] = useState<HTMLImageElement>()
  useEffect(() => {
    const image = new Image()
    image.onload = () => setLogo(image)
    image.onerror = () => setStatus('Could not load the snapshot logo. Refresh and try again.')
    image.src = '/logo2.png'
  }, [])
  const preview = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (logo && preview.current && showPreview) drawSnapshot(preview.current, title, date, blocks, logo, quoteStatus, chart)
  }, [title, date, blocks, showPreview, logo, quoteStatus, chart])
  if (!blocks.length && !chart) return null
  const summary = ['MyTradeJournal', title, date, ...(quoteStatus ? [quoteStatus] : []), '', ...blocks.flatMap(({ label, lines }) => [label, ...lines, ''])].join('\n').trim()
  const post = Array.from(summary).slice(0, 270).join('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary)
      setStatus('Summary copied')
    } catch {
      setStatus('Clipboard access unavailable')
    }
  }

  function completeImage(blob: Blob | null) {
      if (blob) { save(blob, file + '.png'); setStatus('PNG downloaded') }
      else setStatus('Could not create an image')
  }

  function image() {
    const canvas = preview.current ?? document.createElement('canvas')
    if (!logo || !drawSnapshot(canvas, title, date, blocks, logo, quoteStatus, chart)) { setStatus('Could not create an image'); return }
    if (!canvas.toBlob) {
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = file + '.png'
      link.click()
      setStatus('PNG downloaded')
      return
    }
    canvas.toBlob(completeImage, 'image/png')
  }

  async function shareImage() {
    const canvas = preview.current ?? document.createElement('canvas')
    if (!logo || !drawSnapshot(canvas, title, date, blocks, logo, quoteStatus, chart)) {
      setStatus('Could not create an image')
      return
    }
    try {
      const png = atob(canvas.toDataURL('image/png').split(',')[1])
      const attachment = new File([Uint8Array.from(png, character => character.charCodeAt(0))], file + '.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [attachment] })) {
        await navigator.share({ files: [attachment], title })
      } else {
        save(attachment, attachment.name)
        setStatus('PNG downloaded. Attach it to your post.')
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setStatus('Could not share. Try Download PNG.')
    }
  }

  return <section data-html2canvas-ignore className={compact ? 'px-4 pb-3' : 'space-y-3 rounded-xl border border-slate-800 bg-[#111a28] p-4 text-slate-100'}>
    {!compact && <SnapshotBrand status={quoteStatus} />}
    {showSummary && <><h2 className="text-sm font-semibold">{title}</h2>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-[#0a101a] p-3 font-sans text-sm text-slate-300">{summary}</pre></>}
    {showPreview && <canvas ref={preview} role="img" aria-label={quoteStatus ? `Snapshot PNG preview · ${quoteStatus}` : "Snapshot PNG preview"} className="h-auto w-full rounded-lg border border-slate-700" />}
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" className={button} disabled={!logo} onClick={shareImage}><Share2 size={14} /> Share {chart ? 'graph' : 'image'}</Button>
      {!compact && <Button variant="outline" size="sm" className={button} onClick={copy}><Clipboard size={14} /> Copy summary</Button>}
      <Button variant="outline" size="sm" className={button} disabled={!logo} onClick={image}><ImageDown size={14} /> Download PNG</Button>
      {!compact && <>
        <Button asChild variant="outline" size="sm" className={button}>
          <a href={`https://t.me/share/url?url=&text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer">
            <Send size={14} /> Telegram
          </a>
        </Button>
        <Button asChild variant="outline" size="sm" className={button}>
          <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post)}`} target="_blank" rel="noopener noreferrer">
            <Share2 size={14} /> Share on X
          </a>
        </Button>
      </>}
      {exportText && <Button variant="outline" size="sm" className={button}
        onClick={() => save(new Blob([exportText], { type: 'text/plain;charset=utf-8' }), file + '.txt')}><Download size={14} /> Export section</Button>}
      <span role="status" className="text-xs text-slate-400">{status}</span>
    </div>
  </section>
}
