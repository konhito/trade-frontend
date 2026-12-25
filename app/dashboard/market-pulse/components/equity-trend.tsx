'use client'

import { useEffect, useState } from 'react'
import { MarketChart, type MarketRow } from './market-chart'

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export default function EquityTrend({ backend, token, instrument, name }: {
  backend: string; token: string | null; instrument: string; name: string
}) {
  const [report, setReport] = useState<{ rows: MarketRow[]; state: string }>()
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const params = new URLSearchParams({ section: 'equity', equity: instrument })
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?' + params, {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]),
        })
        if (!response.ok) throw new Error('Quote history failed')
        const data = await response.json()
        if (!controller.signal.aborted) setReport(data.tables[0])
      } catch {
        if (!controller.signal.aborted) setReport({ rows: [], state: 'unavailable' })
      }
    }
    void load()
    return () => controller.abort()
  }, [backend, token, instrument])

  if (!report) return <p role="status" className="text-sm text-slate-400">Loading five-minute history…</p>
  if (!report.rows.length) return <p role="status" className="text-sm text-slate-400">No intraday history is available for this quote.</p>
  const rows = report.rows.map(row => ({ ...row, Time: time.format(new Date(String(row.Timestamp))) }))
  return <MarketChart title={name + ' intraday price action'}
    subtitle={'Upstox · 5-minute closes · ' + String(report.rows[0]?.Timestamp).slice(0, 10) + ' · IST'}
    rows={rows} x="Time" series={[{ key: 'Close', color: '#38bdf8', type: 'area' }]} truncateAxis precise />
}
