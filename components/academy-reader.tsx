'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Minus, Plus, Maximize2, Minimize2, Scan } from 'lucide-react'

// Self-host matching PDF.js and worker versions so the course doesn't depend on a CDN.
const runtime = '/pdfjs-5.4.624'
type DocumentHandle = {
  numPages: number
  getData: () => Promise<Uint8Array>
  getPage: (page: number) => Promise<{
    getViewport: (options: { scale: number }) => { width: number; height: number }
    render: (options: object) => { promise: Promise<void>; cancel: () => void }
    getTextContent: () => Promise<{ items: { str?: string }[] }>
  }>
}

const control =
  'grid size-7 sm:size-8 place-items-center rounded-lg hover:bg-white/15 disabled:opacity-30 disabled:cursor-default focus-visible:ring-2'

function Sheet({
  doc,
  number,
  title,
  visible,
}: {
  doc: DocumentHandle
  number: number
  title: string
  visible: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [text, setText] = useState('')
  const [status, setStatus] = useState('loading')
  const [ratio, setRatio] = useState('595 / 842')
  useEffect(() => {
    const el = canvas.current
    if (!visible || !el) return
    let stopped = false
    let job: { promise: Promise<void>; cancel: () => void } | undefined
    async function draw(target: HTMLCanvasElement) {
      const page = await doc.getPage(number)
      if (stopped) return
      const size = page.getViewport({ scale: 1 })
      setRatio(String(size.width / size.height))
      const viewport = page.getViewport({
        scale: Math.min(1700 / size.width, Math.sqrt(4300000 / (size.width * size.height))),
      })
      target.width = Math.ceil(viewport.width)
      target.height = Math.ceil(viewport.height)
      job = page.render({ canvas: target, viewport })
      await job.promise
      if (stopped) return
      setStatus('ready')
      const content = await page.getTextContent().catch(() => null)
      if (!stopped) setText(content?.items.map((item) => item.str).join(' ') || '')
    }
    setStatus('loading')
    draw(el).catch(() => {
      if (!stopped) setStatus('failed')
    })
    return () => {
      stopped = true
      job?.cancel()
    }
  }, [doc, number, visible])
  return (
    <div
      data-page={number}
      className="relative overflow-hidden rounded-sm bg-white shadow-md"
      style={{ aspectRatio: ratio }}
    >
      {visible && (
        <canvas
          ref={canvas}
          aria-label={title + ' page ' + number}
          className="absolute inset-0 h-full w-full"
        />
      )}
      {status !== 'ready' && (
        <span className="absolute left-0 top-8 w-full text-center text-sm text-zinc-600">
          {status === 'failed' ? 'Could not display this page.' : 'Loading page…'}
        </span>
      )}
      <p className="sr-only">{text}</p>
    </div>
  )
}

export default function AcademyReader({ url, title }: { url: string; title: string }) {
  const [doc, setDoc] = useState<DocumentHandle>()
  const [number, setNumber] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [failed, setFailed] = useState(false)
  const [focus, setFocus] = useState(false)
  const [fit, setFit] = useState(false)
  const [downloadState, setDownloadState] = useState<'idle' | 'saving' | 'error'>('idle')
  const viewport = useRef<HTMLDivElement>(null)
  const pages = useRef<HTMLDivElement>(null)
  const anchor = useRef({ page: number, offset: 0 })
  useEffect(() => {
    let disposed = false
    let task: { promise: Promise<DocumentHandle>; destroy: () => Promise<void> } | undefined
    async function load() {
      const path = runtime + '/pdf.min.mjs'
      const pdf = await import(/* webpackIgnore: true */ path)
      if (disposed) return
      pdf.GlobalWorkerOptions.workerSrc = runtime + '/pdf.worker.min.mjs'
      task = pdf.getDocument({ url, isEvalSupported: false })
      const loaded = await task!.promise
      if (!disposed) setDoc(loaded)
    }
    load().catch(() => {
      if (!disposed) setFailed(true)
    })
    return () => {
      disposed = true
      void task?.destroy()
    }
  }, [url])

  async function downloadPdf() {
    if (!doc) return
    setDownloadState('saving')
    try {
      // Use PDF.js bytes so downloads also work for cross-origin admin uploads.
      const bytes = await doc.getData()
      const link = document.createElement('a')
      link.download = title.replace(/[\\/:*?"<>|]/g, '-').replace(/\.pdf$/i, '') + '.pdf'
      link.href = URL.createObjectURL(new Blob([bytes.slice()], { type: 'application/pdf' }))
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      setDownloadState('idle')
    } catch {
      setDownloadState('error')
    }
  }

  function jump(page: number, offset = 0) {
    const root = viewport.current
    const sheet = pages.current?.children[page - 1] as HTMLElement | undefined
    if (!root || !sheet) return
    root.scrollTop = sheet.offsetTop + offset * sheet.offsetHeight
    root.scrollLeft = (root.scrollWidth - root.clientWidth) / 2
    setNumber(page)
  }

  useLayoutEffect(() => {
    if (!doc) return
    jump(1)
  }, [doc])

  useLayoutEffect(() => {
    const { page, offset } = anchor.current
    jump(page, offset)
  }, [zoom, focus, fit])

  useEffect(() => {
    if (!focus) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocus(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [focus])

  function track() {
    const root = viewport.current
    const list = pages.current
    if (!root || !list) return
    let current = number
    const marker = root.scrollTop + root.clientHeight * 0.33
    while (current < list.childElementCount && (list.children[current] as HTMLElement).offsetTop <= marker)
      current++
    while (current > 1 && (list.children[current - 1] as HTMLElement).offsetTop > marker) current--
    const sheet = list.children[current - 1] as HTMLElement
    if (!sheet) return
    anchor.current = { page: current, offset: (root.scrollTop - sheet.offsetTop) / sheet.offsetHeight }
    if (current !== number) setNumber(current)
  }

  if (failed)
    return (
      <div className="p-8 text-sm" role="alert">
        This lesson could not be displayed. Check your connection or ask the course administrator to upload
        the PDF directly.
      </div>
    )
  return (
    <div
      className={
        (focus ? 'fixed inset-0 z-[100]' : 'min-h-0 flex-1 rounded-xl') +
        ' flex flex-col overflow-hidden bg-[#202626] text-white'
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-1 bg-[#141919] px-1 py-1.5 text-xs font-medium tabular-nums sm:px-3">
        <div className="flex items-center gap-0.5">
          <button
            className={control}
            aria-label="Previous page"
            disabled={!doc || number <= 1}
            onClick={() => jump(number - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span aria-live="polite" className="whitespace-nowrap">
            <span className="max-sm:sr-only">Page </span>{number} / {doc?.numPages ?? '…'}
          </span>
          <button
            className={control}
            aria-label="Next page"
            disabled={!doc || number >= doc.numPages}
            onClick={() => jump(number + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="flex items-center">
          <button
            className={control}
            aria-label="Zoom out"
            disabled={!fit && zoom <= 65}
            onClick={() => {
              setFit(false)
              setZoom(fit ? 65 : zoom - 15)
            }}
          >
            <Minus size={16} />
          </button>
          <button
            className="w-10"
            aria-label="Reset zoom"
            onClick={() => {
              setFit(false)
              setZoom(100)
            }}
          >
            {fit ? 'Fit' : zoom + '%'}
          </button>
          <button
            className={control}
            aria-label="Zoom in"
            disabled={!fit && zoom >= 250}
            onClick={() => {
              setFit(false)
              setZoom(fit ? 100 : zoom + 15)
            }}
          >
            <Plus size={16} />
          </button>
          <button
            className={control}
            title="Fit page"
            aria-label="Fit page"
            aria-pressed={fit}
            onClick={() => setFit(!fit)}
          >
            <Scan size={16} />
          </button>
          <button
            className={control}
            title="Download PDF"
            aria-label="Download PDF"
            disabled={!doc || downloadState === 'saving'}
            onClick={downloadPdf}
          >
            <Download size={16} />
          </button>
          <button
            className={control}
            title={focus ? 'Exit focus mode' : 'Focus mode'}
            aria-label={focus ? 'Exit focus mode' : 'Focus mode'}
            onClick={() => setFocus(!focus)}
          >
            {focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </div>
      {downloadState === 'error' && (
        <p role="alert" className="px-3 py-1 text-xs">Couldn’t download this PDF. Please try again.</p>
      )}
      <div
        ref={viewport}
        tabIndex={0}
        aria-label={title}
        onScroll={track}
        className="min-h-0 flex-1 overflow-auto overscroll-contain [container-type:size] [overflow-anchor:none]"
      >
        {!doc ? (
          <div role="status" className="p-10 text-center text-sm">
            Loading lesson…
          </div>
        ) : (
          <div
            ref={pages}
            className="relative mx-auto grid gap-3 py-3"
            style={{
              width: fit
                ? 'min(98cqw, calc((100cqh - 24px) * 0.706))'
                : 'calc(min(98cqw, 840px) * ' + zoom / 100 + ')',
            }}
          >
            {Array.from({ length: doc.numPages }, (_, i) => (
              <Sheet key={i} doc={doc} title={title} number={i + 1} visible={Math.abs(number - i - 1) <= 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
