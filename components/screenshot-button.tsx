'use client'

import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { Camera, ImageDown, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

const sectionButton = 'gap-2 border-slate-500/50 bg-transparent text-inherit shadow-none hover:bg-slate-500/10 hover:text-inherit'

export function ScreenshotButton({ target, filename, label = 'Screenshot', section, live }: {
  target: RefObject<HTMLElement | null>
  filename: string
  label?: string
  section?: string
  live?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function capture(share = false) {
    const element = target.current
    if (!element || busy) return
    setBusy(true)
    setError('')
    try {
      const { default: html2canvas } = await import('html2canvas')
      await document.fonts.ready
      const width = element.offsetWidth
      const brandHeight = element.querySelector('[data-capture-brand]') ? 90 : 0
      const height = Array.from(element.querySelectorAll<HTMLElement>('[data-capture-expand]'))
        .reduce((total, node) => total + Math.max(0, node.scrollHeight - node.clientHeight), element.offsetHeight + brandHeight)
      const scale = Math.min(2, 8192 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)))
      const { backgroundColor: background, color } = getComputedStyle(element)
      const captureBackground = section && background === 'rgba(0, 0, 0, 0)' ? '#111827' : background
      const captured = await html2canvas(element, {
        backgroundColor: captureBackground,
        logging: false,
        scale,
        onclone: (_, clone) => {
          const brand = clone.querySelector<HTMLElement>('[data-capture-brand]')
          if (brand) brand.style.display = 'flex'
          // Expand only the exported copy. Keep the user's chart scroll position intact.
          clone.querySelectorAll<HTMLElement>('[data-capture-expand]').forEach(node => {
            node.scrollTop = 0
            node.style.height = 'auto'
            node.style.overflow = 'visible'
          })
          clone.querySelectorAll('.recharts-tooltip-wrapper').forEach(node => node.remove())
        },
      })
      const canvas = section ? await brandSection(captured, section, captureBackground, color, live) : captured
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Screenshot could not be created')
      const file = new File([blob], filename + '.png', { type: 'image/png' })
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ title: section, files: [file] })
          return
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Screenshot failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="inline-flex flex-wrap items-center gap-2" data-html2canvas-ignore>
    {section ? <>
      <Button type="button" variant="outline" size="sm" className={sectionButton} disabled={busy} onClick={() => void capture(true)}>
        <Share2 size={14} /> Share image
      </Button>
      <Button type="button" variant="outline" size="sm" className={sectionButton} disabled={busy} onClick={() => void capture()}>
        <ImageDown size={14} /> {busy ? 'Capturing…' : 'Download PNG'}
      </Button>
    </> : <Button type="button" variant="outline" size="sm" className="gap-2" disabled={busy} onClick={() => void capture()}>
      <Camera size={15} /> {busy ? 'Capturing…' : label}
    </Button>}
    {error && <span role="alert" className="text-xs text-rose-400">{error}</span>}
  </div>
}

async function brandSection(captured: HTMLCanvasElement, section: string, background: string, foreground: string, live?: boolean) {
  const logo = new Image()
  logo.src = '/logo2.png'
  await logo.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(560, captured.width)
  canvas.height = captured.height + 106
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not render branding')
  context.fillStyle = background
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(logo, 16, 12, 56, 56)
  context.fillStyle = foreground
  context.font = 'bold 24px system-ui'
  context.fillText('MyTradeJournal', 80, 33)
  context.font = '14px system-ui'
  context.fillText('www.mytradejournal.co.in', 80, 55)
  context.font = 'bold 15px system-ui'
  context.fillText(section, 18, 83, canvas.width - 36)
  if (live) {
    context.fillStyle = '#14532d'
    context.fillRect(canvas.width - 83, 15, 67, 24)
    context.fillStyle = '#4ade80'
    context.textAlign = 'right'
    context.fillText('● Live', canvas.width - 23, 33)
  }
  context.drawImage(captured, (canvas.width - captured.width) / 2, 106)
  return canvas
}

export function ScreenshotSection({ title, live, className = '', actionsClassName = 'pt-4', share = true, children }: {
  title: string
  live?: boolean
  className?: string
  actionsClassName?: string
  share?: boolean
  children: ReactNode
}) {
  const target = useRef<HTMLElement>(null)
  return <section ref={target} className={share ? 'flex min-w-0 flex-col ' + className : className}>
    {children}
    {share && <div className={'mt-auto ' + actionsClassName} data-html2canvas-ignore>
      <ScreenshotButton target={target} filename={'mytradejournal-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
        section={title} live={live} />
    </div>}
  </section>
}
