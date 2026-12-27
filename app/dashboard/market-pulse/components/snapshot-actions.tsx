'use client'

import { useEffect, useRef, useState } from 'react'
import { Clipboard, Download, ImageDown, Send, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type SnapshotStatus = 'Live'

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

function drawSnapshot(canvas: HTMLCanvasElement, title: string, date: string, blocks: SnapshotBlock[], logo: HTMLImageElement, quoteStatus?: SnapshotStatus) {
    canvas.width = 1080
    canvas.height = 168 + Math.ceil(blocks.length / 2) * 196 + 35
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
      context.fillStyle = '#4ade80'
      context.fillText(quoteStatus, canvas.width - 36, 52)
      context.textAlign = 'left'
    }
    context.font = 'bold 34px system-ui'
    context.fillStyle = '#f1f5f9'
    context.fillText(title, 36, 105, canvas.width - 72)
    context.font = '17px system-ui'
    context.fillStyle = '#94a3b8'
    context.fillText(date, 36, 140)
    blocks.forEach(({ label, lines }, index) => {
      const x = 36 + index % 2 * 514
      const y = 168 + Math.floor(index / 2) * 196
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

export default function SnapshotActions({ title, date, file, blocks, exportText, showSummary = false, showPreview = false, quoteStatus }: {
  title: string; date: string; file: string; blocks: SnapshotBlock[]; exportText?: string; showSummary?: boolean; showPreview?: boolean; quoteStatus?: SnapshotStatus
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
    if (logo && preview.current && showPreview) drawSnapshot(preview.current, title, date, blocks, logo, quoteStatus)
  }, [title, date, blocks, showPreview, logo, quoteStatus])
  if (!blocks.length) return null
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
    if (!logo || !drawSnapshot(canvas, title, date, blocks, logo, quoteStatus)) { setStatus('Could not create an image'); return }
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

  return <section className="space-y-3 rounded-xl border border-slate-800 bg-[#111a28] p-4">
    {showSummary && <><h2 className="text-sm font-semibold">{title}</h2>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-[#0a101a] p-3 font-sans text-sm text-slate-300">{summary}</pre></>}
    {showPreview && <canvas ref={preview} role="img" aria-label={quoteStatus ? `Snapshot PNG preview · ${quoteStatus}` : "Snapshot PNG preview"} className="h-auto w-full rounded-lg border border-slate-700" />}
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" className={button} onClick={copy}><Clipboard size={14} /> Copy summary</Button>
      <Button variant="outline" size="sm" className={button} disabled={!logo} onClick={image}><ImageDown size={14} /> Download PNG</Button>
      {showSummary && <>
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
