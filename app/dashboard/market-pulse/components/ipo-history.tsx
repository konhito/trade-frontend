'use client'

import { useEffect, useState } from 'react'
import { MarketChart, type MarketRow } from './market-chart'

export default function IpoHistory({ backend, token, company }: {
  backend: string; token: string | null; company: string
}) {
  const [tables, setTables] = useState<{ title: string; rows: MarketRow[] }[]>()
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const params = new URLSearchParams({ section: 'gmp-history', issuer: company })
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?' + params, {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25_000)]),
        })
        if (!response.ok) throw new Error('IPO history unavailable')
        const data = await response.json()
        if (!controller.signal.aborted) setTables(data.tables)
      } catch {
        if (!controller.signal.aborted) setTables([])
      }
    }
    void load()
    return () => controller.abort()
  }, [backend, token, company])

  if (!tables) return <p role="status" className="text-sm text-slate-400">Loading IPO history…</p>
  const history = tables.find(table => table.title === 'Unofficial GMP history')?.rows ?? []
  const subscriptions = tables.find(table => table.title === 'IPO subscription by category')?.rows ?? []
  if (!history.length && !subscriptions.length) return <p className="text-sm text-slate-400">No historical readings are available.</p>
  return <div className="space-y-3">
    <MarketChart title="Unofficial GMP history" subtitle="Latest reported mark by day · IPO Radar" x="Date" rows={history}
      series={[{ key: 'GMP (₹)', color: '#a78bfa', type: 'area' }]} />
    {subscriptions.length > 0 && <dl className="grid grid-cols-3 gap-2">
      {subscriptions.map(row => <div key={row.Category} className="rounded-md border border-slate-800 bg-[#0d1521] p-2.5">
        <dt className="text-xs text-slate-400">{row.Category}</dt>
        <dd className="mt-1 text-sm font-medium tabular-nums">{Number(row['Subscription (×)']).toFixed(2)}×</dd>
      </div>)}
    </dl>}
  </div>
}
