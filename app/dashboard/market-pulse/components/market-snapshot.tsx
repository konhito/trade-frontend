'use client'

import { useEffect, useState } from 'react'
import { ChartSkeleton } from '@/app/dashboard/components/data-skeleton'
import { marketTabs, type MarketTab } from './market-sections'
import SnapshotActions from '@/components/snapshot-actions'

type Block = { label: string; lines: string[] }
type SnapshotTable = {
  title: string
  source: string
  rows: Record<string, string | number | null>[]
}

const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' })
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export default function MarketSnapshot({ backend, token, tab, overview, checkedAt, live }: {
  backend: string; token: string | null; tab: MarketTab; overview: Block[]; checkedAt?: string; live: boolean
}) {
  const [section, setSection] = useState<MarketTab>(tab)
  const [report, setReport] = useState<{ tables: SnapshotTable[]; checkedAt: string }>()
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!token || section === 'overview') return
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(backend + '/market-pulse/section?' + new URLSearchParams({ section }), {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]),
        })
        if (!response.ok) throw new Error('Snapshot unavailable')
        const result = await response.json()
        if (!controller.signal.aborted) setReport(result)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [backend, section, token])

  const title = 'India Market Pulse · ' + marketTabs.find(([id]) => id === section)?.[1]
  const timestamp = section === 'overview' ? checkedAt : report?.checkedAt
  const blocks = section === 'overview' ? overview : report?.tables.filter(table => table.rows.length && table.title !== 'Available expiries').slice(0, 6)
    .map(table => ({ label: table.title + ' · ' + table.source, lines: table.rows.slice(0, 4).map(row =>
      Object.entries(row).filter(([key, value]) => !['ID', 'Link', 'Instrument key', 'Sector key'].includes(key) && value !== null).slice(0, 4)
        .map(([key, value], index) => (index ? key + ' ' : '') + (typeof value === 'number' ? number.format(value) : value)).join(' · ')) })) ?? []
  return <div className="space-y-3">
    <label className="flex items-center gap-2 text-sm">
      <span>Section</span>
      <select value={section} className="rounded border border-slate-700 bg-[#0a101a] px-2 py-1 text-sm" onChange={event => {
        setReport(undefined)
        setError(false)
        setSection(event.target.value as MarketTab)
      }}>
        {marketTabs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    {timestamp && blocks.length ? <SnapshotActions title={title} quoteStatus={section === 'overview' && live ? 'Live' : undefined} date={clock.format(new Date(timestamp)) + ' IST'}
      file={'market-pulse-' + section + '-' + day.format(new Date(timestamp))} blocks={blocks} showSummary showPreview />
      : !error && !report ? <div role="status" aria-label="Loading the latest snapshot"><ChartSkeleton /></div>
        : <p role="status" className="text-sm text-slate-400">{error ? 'Could not load the section.' : 'No provider records for this section.'}</p>}
  </div>
}
