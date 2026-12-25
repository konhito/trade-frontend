'use client'

import { useEffect, useState } from 'react'
import { Check, Plus, Search } from 'lucide-react'
import { DataSkeleton } from '@/app/dashboard/components/data-skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Listing } from '../portfolio-model'
import { portfolioRequest } from './portfolio-api'
import { control } from './portfolio-format'

export function AddCompanies({ token, saved, onAdd, onClose }: {
  token: string; saved: Set<string>; onAdd: (company: Listing) => void; onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [exchange, setExchange] = useState('')
  const [results, setResults] = useState<Listing[]>([])
  const [searching, setSearching] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string>()
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')

  useEffect(() => {
    if (query.trim().length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query.trim(), ...(exchange ? { exchange } : {}) })
        const data = await portfolioRequest<{ results: Listing[]; partial: boolean }>(token, '/search?' + params, { signal: controller.signal })
        if (controller.signal.aborted) return
        setResults(data.results)
        setNotice(data.partial ? 'One exchange catalogue is unavailable.' : data.results.length ? '' : 'No matching companies.')
      } catch (error) {
        if (!controller.signal.aborted) setNotice((error as Error).message)
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 240)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [token, query, exchange])

  function changeSearch(nextQuery: string, nextExchange: string) {
    setQuery(nextQuery)
    setExchange(nextExchange)
    setResults([])
    setNotice('')
    setError('')
    setSearching(nextQuery.trim().length >= 2)
  }

  async function add(company: Listing) {
    setBusy(company.isin)
    setError('')
    try {
      const result = await portfolioRequest<{ holding: Listing }>(token, '', {
        method: 'POST',
        body: JSON.stringify({ instrumentKey: company.instrumentKey }),
      })
      onAdd(result.holding)
      setAdded(result.holding.symbol)
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(undefined)
    }
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-44 flex-1">
        <Search aria-hidden size={15} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
        <Input autoFocus aria-label="Search NSE and BSE companies" placeholder="Company name or symbol" value={query}
          maxLength={80} onChange={event => changeSearch(event.target.value, exchange)} className={control + ' pl-9'} />
      </div>
      <select aria-label="Search exchange" value={exchange} onChange={event => changeSearch(query, event.target.value)}
        className={'rounded-md border px-2 text-sm ' + control}>
        <option value="">NSE and BSE</option>
        <option>NSE</option>
        <option>BSE</option>
      </select>
    </div>
    {searching && <div role="status" aria-label="Searching exchanges" className="space-y-1.5">
      {[0, 1, 2].map(index => <div key={index} className="space-y-2 rounded-lg border border-slate-800 bg-[#0d1625] p-3">
        <DataSkeleton className="h-3 w-20" /><DataSkeleton className="h-2.5 w-40 max-w-full" />
      </div>)}
    </div>}
    {notice && <p role="status" className="text-sm text-slate-400">{notice}</p>}
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    {results.length > 0 && <ul aria-label="Matching companies" className="max-h-[45vh] space-y-1.5 overflow-y-auto pr-1">
      {results.map(company => {
        const exists = saved.has(company.isin)
        const label = exists ? 'Saved' : busy === company.isin ? 'Adding…' : 'Add'
        return <li key={company.instrumentKey}>
          <button type="button" disabled={exists || Boolean(busy)} onClick={() => void add(company)}
            aria-label={label + ' ' + company.symbol + ' (' + company.exchange + ')'}
            className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0d1625] p-3 text-left hover:border-blue-400/60 disabled:opacity-60">
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{company.symbol} <span className="ml-1 text-xs font-normal text-slate-400">{company.exchange}</span></span>
              <span className="block break-words text-xs text-slate-400">{company.name}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-xs text-blue-300">
              {exists ? <Check size={13} /> : !busy && <Plus size={13} />}{label}
            </span>
          </button>
        </li>
      })}
    </ul>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="text-xs text-emerald-300">{added && added + ' added to your portfolio.'}</p>
      <Button type="button" size="sm" variant="outline" onClick={onClose} className="ml-auto border-slate-700 bg-[#101929]">Done</Button>
    </div>
  </div>
}

export function RemoveCompany({ company, token, onCancel, onRemove }: {
  company: Listing; token: string; onCancel: () => void; onRemove: (isin: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await portfolioRequest(token, '/' + company.isin, { method: 'DELETE' })
      onRemove(company.isin)
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-3">
    <p className="text-sm text-slate-300">Remove {company.symbol} from your saved companies?</p>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
      <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>
        {busy ? 'Removing…' : 'Remove company'}
      </Button>
    </div>
  </div>
}
