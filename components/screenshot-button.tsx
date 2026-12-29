'use client'

import { useState, type RefObject } from 'react'
import { Camera } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ScreenshotButton({ target, filename, label = 'Screenshot' }: {
  target: RefObject<HTMLElement | null>
  filename: string
  label?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function capture() {
    const element = target.current
    if (!element || busy) return
    setBusy(true)
    setError('')
    try {
      const { default: html2canvas } = await import('html2canvas')
      await document.fonts.ready
      const width = element.offsetWidth
      const height = element.offsetHeight
      const scale = Math.min(2, 8192 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)))
      const canvas = await html2canvas(element, {
        backgroundColor: getComputedStyle(element).backgroundColor,
        logging: false,
        scale,
      })
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Screenshot could not be created')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Screenshot failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="inline-flex flex-wrap items-center gap-2" data-html2canvas-ignore>
    <Button type="button" variant="outline" size="sm" className="gap-2" disabled={busy} onClick={capture}>
      <Camera size={15} /> {busy ? 'Capturing…' : label}
    </Button>
    {error && <span role="alert" className="text-xs text-rose-400">{error}</span>}
  </div>
}
