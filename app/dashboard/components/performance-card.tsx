'use client'

import { useEffect, useState } from 'react'
import { Camera, Download, Share2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { roi, type dashboardReport } from '@/lib/dashboard-report'

export type ReportData = ReturnType<typeof dashboardReport>
export const rupees = (n: number) => n.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
const shade = (n: number) => n < 0 ? '#ff796b' : n > 0 ? '#42d6a1' : '#d3d9e5'

async function drawCard(data: ReportData, label: string, capital: number | null, showCapital = true) {
  const logo = new Image()
  logo.src = '/logo2.png'
  const hasLogo = await logo.decode().then(() => true, () => false)
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 760
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0c1016'
  ctx.fillRect(0, 0, 1440, 760)
  const text = (value: string, x: number, y: number, size: number, color = '#a7b2c3', max = 1200) => {
    ctx.font = '600 ' + size + 'px "Segoe UI", sans-serif'
    ctx.fillStyle = color
    ctx.fillText(value, x, y, max)
  }
  if (hasLogo) ctx.drawImage(logo, 52, 42, 88, 88)
  text('MyTradeJournal', hasLogo ? 150 : 64, 98, 34, 'white')
  const title = label.endsWith('/ Live') ? label.slice(0, -4) : label
  text(title, 64, 197, 28, '#c5cee0', 580)
  if (title !== label) text('Live', 64 + ctx.measureText(title).width, 197, 28, '#4ade80')
  text(data.today + '  ·  IST', 1085, 94, 28)
  text("TODAY’S P&L", 64, 305, 24)
  text(rupees(data.todayNet), 60, 407, 79, shade(data.todayNet), 570)
  const points = data.curve.length ? [0, ...data.curve.map(d => d.balance)] : [0, 0]
  const low = Math.min(...points), high = Math.max(...points)
  const tint = shade(data.net)
  const fill = ctx.createLinearGradient(0, 200, 0, 495)
  fill.addColorStop(0, tint + '55')
  fill.addColorStop(1, tint + '05')
  ctx.beginPath()
  points.forEach((value, i) => ctx.lineTo(680 + 690 * i / Math.max(1, points.length - 1), high === low ? 350 : 485 - 260 * (value - low) / (high - low)))
  ctx.strokeStyle = tint
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.lineTo(1370, 500)
  ctx.lineTo(680, 500)
  ctx.fillStyle = fill
  ctx.fill()
  text('Cumulative P&L  ·  ' + (data.curve[0]?.name ?? data.today) + ' – ' + data.today, 680, 545, 22)
  ctx.fillStyle = '#28313d'
  ctx.fillRect(64, 581, 1312, 2)
  const stats = [
    ['TOTAL P&L', rupees(data.net)],
    ...(showCapital ? [['CAPITAL', capital ? rupees(capital) : '—']] : []),
    ['TOTAL ROI', roi(data.net, capital)],
    ['WIN RATE · DAYS', data.rate == null ? '—' : data.rate.toFixed(1) + '%'],
  ]
  const step = stats.length === 3 ? 450 : 336
  const max = stats.length === 3 ? 410 : 315
  stats.forEach(([key, value], i) => {
    text(key, 64 + i * step, 639, 21)
    text(value, 64 + i * step, 701, 38, 'white', max)
  })
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png')
  })
}

export function ShareCard({ data, label }: { data: ReportData; label: string }) {
  const [open, setOpen] = useState(false)
  const [showCapital, setShowCapital] = useState(true)
  const [card, setCard] = useState<{ url: string; file: File; data: ReportData; label: string; showCapital: boolean }>()
  const [error, setError] = useState('')
  const filename = 'MyTradeJournal-' + data.today + '.png'
  const image = card?.data === data && card.label === label && card.showCapital === showCapital ? card : undefined
  useEffect(() => {
    if (!open) return
    let active = true
    let url = ''
    setCard(undefined)
    setError('')
    drawCard(data, label, data.capital, showCapital)
      .then(blob => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setCard({ url, file: new File([blob], filename, { type: 'image/png' }), data, label, showCapital })
      })
      .catch(() => { if (active) setError('Could not create the card. Please retry.') })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, showCapital, data, label, filename])
  async function share() {
    if (!image) return
    try {
      await navigator.share({ files: [image.file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('Sharing unavailable. Download the PNG instead.')
    }
  }
  return <>
    <Button type="button" variant="outline" size="sm" className="gap-1 px-2 text-xs" onClick={() => setOpen(true)}>
      <Camera size={16}/>Share today
    </Button>
    <Dialog open={open} onOpenChange={next => { setOpen(next); if (!next) { setCard(undefined); setError('') } }}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto">
        <DialogTitle>Today’s performance</DialogTitle>
        {image ? <img className="rounded-xl w-full" src={image.url} alt={label + ' today ' + rupees(data.todayNet)}/>
          : !error && <p role="status" className="py-12 text-center text-sm text-muted-foreground">Preparing card…</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <Checkbox checked={showCapital} onCheckedChange={checked => setShowCapital(checked === true)} />
            <span>Show capital</span>
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            {image && navigator.canShare?.({ files: [image.file] }) && (
              <Button variant="outline" onClick={share}><Share2 size={16} className="mr-2"/>Share</Button>
            )}
            {image ? (
              <Button asChild><a href={image.url} download={filename}><Download size={16} className="mr-2"/>Download PNG</a></Button>
            ) : (
              <Button disabled><Download size={16} className="mr-2"/>Download PNG</Button>
            )}
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  </>
}

export function useTradeCapital(userId: string) {
  const key = 'journal-capital-' + userId
  const [value, setValue] = useState('')
  useEffect(() => {
    try { setValue(localStorage.getItem(key) ?? '') } catch { setValue('') }
  }, [key])
  const change = (next: string) => {
    setValue(next)
    try { localStorage.setItem(key, next) } catch { /* Keep the current edit in memory. */ }
  }
  return { value, change, amount: Number(value) > 0 ? Number(value) : null }
}

export function TradeCapital({ capital, net }: { capital: ReturnType<typeof useTradeCapital>; net: number }) {
  return <div className="rounded-xl border bg-card p-4 space-y-1">
    <label className="text-xs text-muted-foreground" htmlFor="journal-capital">Trade capital (₹) · this device</label>
    <input id="journal-capital" className="w-full rounded border bg-background p-1 text-sm" type="number" min="0.01" max="1000000000000" step="0.01" placeholder="Set capital" value={capital.value}
      onChange={e => { if (e.target.validity.valid) capital.change(e.target.value) }} />
    <p className="text-sm">Total ROI <b>{roi(net, capital.amount)}</b></p>
  </div>
}

export function TodayCard({ data, label }: { data: ReportData; label: string }) {
  return <div className="rounded-xl border bg-card p-4 flex flex-col items-start gap-1 min-w-0">
    <span className="text-sm text-muted-foreground">Today’s P&L · IST</span>
    <strong className={'text-xl break-all ' + (data.todayNet < 0 ? 'text-red-500' : 'text-emerald-500')}>{rupees(data.todayNet)}</strong>
    <ShareCard data={data} label={label}/>
  </div>
}
