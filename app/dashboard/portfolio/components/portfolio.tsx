'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, BriefcaseBusiness, Ellipsis, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAuth } from '@/context/auth-provider'
import { ChartSkeleton, DataSkeleton, MetricSkeleton, TableSkeleton } from '@/app/dashboard/components/data-skeleton'
import { portfolioSession, type Listing, type PortfolioData, type Range } from '../portfolio-model'
import { CompanyDetails } from './company-details'
import { PortfolioMovers, PortfolioTotals } from './portfolio-analytics'
import { portfolioRequest } from './portfolio-api'
import { AddCompanies, RemoveCompany } from './portfolio-editor'
import { CompanyComparison, PortfolioHistoryChart, usePortfolioHistory } from './portfolio-history'
import { control, panel, percent, tone, tradeTime } from './portfolio-format'

type OpenDialog = { type: 'add' } | { type: 'details' | 'remove'; isin: string }

export default function Portfolio() {
  const { token } = useAuth()
  return <main className="min-h-full bg-[#0b111d] text-slate-100">
    {token ? <PortfolioWorkspace key={token} token={token} />
      : <div className="p-3 sm:p-6"><PortfolioSkeleton /></div>}
  </main>
}

function PortfolioSkeleton() {
  return <div className="space-y-4" role="status" aria-label="Loading your portfolio">
    <div className={panel + ' flex flex-wrap items-center justify-between gap-3 p-3'}>
      <DataSkeleton className="h-8 w-52 max-w-full" /><DataSkeleton className="h-8 w-48 max-w-full" />
    </div>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {[0, 1, 2, 3].map(index => <MetricSkeleton key={index} />)}
    </div>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <ChartSkeleton />
      <TableSkeleton rows={4} />
    </div>
    <TableSkeleton />
  </div>
}

function PortfolioWorkspace({ token }: { token: string }) {
  const [data, setData] = useState<PortfolioData>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('symbol')
  const [range, setRange] = useState<Range>('1m')
  const [dialog, setDialog] = useState<OpenDialog>()
  const active = useRef<AbortController | undefined>(undefined)

  const refresh = useCallback(async (showLoading = true) => {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    if (showLoading) setLoading(true)
    try {
      const response = await portfolioRequest<PortfolioData>(token, '', { signal: controller.signal })
      if (!controller.signal.aborted) {
        setData(response)
        setError('')
      }
    } catch (error) {
      if (!controller.signal.aborted) setError((error as Error).message)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      if (!document.hidden) void refresh(false)
    }, 30_000)
    return () => { active.current?.abort(); clearInterval(timer) }
  }, [refresh])

  const companies = data?.holdings ?? []
  const quotes = data?.market.quotes ?? {}
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const visible = companies.filter(company => {
    const text = [company.symbol, company.name, company.exchange, company.isin].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
  const session = portfolioSession(visible, quotes)
  const history = usePortfolioHistory(visible, token, range)
  const performance = new Map(history.history?.companies.map(company => [company.isin, company]))
  const rows = visible.map(company => ({
    company, session: session.byIsin.get(company.isin), range: performance.get(company.isin),
  }))
    .sort((a, b) => {
      const nameOrder = a.company.symbol.localeCompare(b.company.symbol)
      if (sort === 'symbol') return nameOrder
      if (sort === 'session') return (b.session ?? -Infinity) - (a.session ?? -Infinity) || nameOrder
      if (sort === 'worst') return (a.range?.returnPct ?? Infinity) - (b.range?.returnPct ?? Infinity) || nameOrder
      return (b.range?.returnPct ?? -Infinity) - (a.range?.returnPct ?? -Infinity) || nameOrder
    })
  const selectedCompany = dialog && dialog.type !== 'add' ? companies.find(company => company.isin === dialog.isin) : undefined
  const checkedAt = data?.market.checkedAt
  const quoteState = data?.market.state
  const showDetails = (isin: string) => setDialog({ type: 'details', isin })

  function applyChange(update: (rows: Listing[]) => Listing[]) {
    active.current?.abort()
    setData(current => current && { ...current, holdings: update(current.holdings) })
    void refresh()
  }

  return <div aria-busy={loading} className="mx-auto max-w-[100rem] space-y-5 px-3 py-4 sm:px-6 sm:py-6">
    <header className="overflow-hidden rounded-2xl border border-[#2b3d5c] bg-[#111a2a] bg-[radial-gradient(ellipse_at_top_right,#20406b_0%,transparent_65%)] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-blue-400/30 bg-blue-500/15 text-blue-200">
            <BriefcaseBusiness size={21} aria-hidden />
          </span>
          <div><h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">My Portfolio</h1>
            <p className="mt-1 text-sm text-slate-300 sm:text-base">Add your stocks and track your portfolio in one place</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => { history.retry(); void refresh() }} disabled={loading} className="border-slate-600 bg-[#16243a] text-slate-100 hover:bg-slate-700 hover:text-white">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button type="button" onClick={() => setDialog({ type: 'add' })} disabled={!data} className="bg-blue-600 text-white hover:bg-blue-500">
            <Plus size={16} /> Add company
          </Button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-slate-700/70 pt-3 text-sm text-slate-300">
        <p className="flex flex-wrap items-center gap-x-2">
          <span className="h-2 w-2 rounded-full bg-blue-300" aria-hidden />
          <span>Upstox market data</span>
          {checkedAt && companies.length > 0 && <span className="text-slate-400">· Checked {tradeTime.format(new Date(checkedAt))} IST</span>}
        </p>
        <Link href="/dashboard/market-pulse" className="inline-flex items-center gap-1 text-blue-200 hover:underline">Market Pulse <ArrowUpRight size={13} /></Link>
      </div>
    </header>

    {error && <p role="alert" className="rounded-lg border border-amber-800/70 bg-amber-950/40 p-3 text-sm text-amber-200">{error}
      {data && ' Showing the last received snapshot.'}</p>}
    {(quoteState === 'unavailable' || quoteState === 'unconfigured') && companies.length > 0 &&
      <p role="status" className="rounded-lg border border-amber-800/70 bg-amber-950/40 p-3 text-sm text-amber-200">
        {quoteState === 'unavailable' ? 'Upstox quotes are temporarily unavailable.' : 'Upstox quotes are not configured on the server.'}
      </p>}
    {loading && !data && !error && <PortfolioSkeleton />}

    {data && companies.length === 0 && <section className={panel + ' grid justify-items-center px-5 py-14 text-center'}>
      <BriefcaseBusiness className="mb-4 text-blue-300" size={32} aria-hidden />
      <h2 className="text-lg font-semibold">Add your first company</h2>
      <p className="mt-2 max-w-sm text-sm text-slate-400">Search by name or ticker to see company performance, market movers, and return comparisons.</p>
      <Button type="button" className="mt-4 bg-blue-600 text-white hover:bg-blue-500" onClick={() => setDialog({ type: 'add' })}><Plus size={16} /> Find a company</Button>
    </section>}

    {companies.length > 0 && <>
      <section aria-label="Portfolio search" className={panel + ' flex flex-wrap items-center justify-between gap-3 p-3'}>
        <p className="px-1 text-xs font-medium text-slate-200" aria-live="polite">
          {words.length ? 'Showing ' + visible.length + ' of ' + companies.length + ' companies'
            : companies.length + (companies.length === 1 ? ' company' : ' companies') + ' in your portfolio'}
        </p>
        <div className="relative min-w-48 flex-1 sm:max-w-72">
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-3 text-slate-400" />
          <Input value={search} onChange={event => setSearch(event.target.value)} aria-label="Search my portfolio"
            placeholder="Search my portfolio" className={control + ' pl-9'} />
        </div>
      </section>
      {visible.length > 0 && <PortfolioTotals session={session} />}
      {visible.length > 0 && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <PortfolioHistoryChart {...history} range={range} onRange={setRange} />
        <PortfolioMovers session={session} companies={visible} history={history.history} range={range} onCompany={showDetails} />
      </div>}
      {history.history?.state === 'available' && <CompanyComparison companies={visible} history={history.history} />}
      <section className={panel + ' overflow-hidden'}>
        <div className="flex flex-wrap items-center justify-between gap-2 p-4">
          <h2 className="text-base font-semibold">Companies</h2>
          {rows.length > 0 && <select aria-label="Sort companies" value={sort} onChange={event => setSort(event.target.value)}
            className={'rounded-md border px-2 py-1.5 text-xs ' + control}>
            <option value="symbol">Ticker A–Z</option><option value="gain">Best range return</option>
            <option value="worst">Worst range return</option><option value="session">Session move</option>
          </select>}
        </div>
        {rows.length > 0 ? <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="border-y border-slate-800 bg-[#0d1625] text-xs text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-3 sm:px-4">Company</th>
                <th scope="col" className="whitespace-nowrap px-2 py-3 text-right">Session</th>
                <th scope="col" className="whitespace-nowrap px-2 py-3 text-right">{range.toUpperCase()} return</th>
                <th scope="col" className="hidden px-2 py-3 text-right md:table-cell">Max drawdown</th>
                <th scope="col" className="hidden px-2 py-3 text-right lg:table-cell">Annualized volatility</th>
                <th scope="col" className="w-12 px-2 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map(({ company, session: change, range: stats }) => <tr key={company.isin} className="hover:bg-blue-950/20">
                <th scope="row" className="px-3 py-3 font-normal sm:px-4">
                  <button type="button" onClick={() => showDetails(company.isin)}
                    aria-label={'View ' + company.symbol + ' details'} className="text-left font-semibold text-blue-200 hover:underline">{company.symbol}</button>
                  <p className="max-w-[7.5rem] truncate text-xs text-slate-400 sm:max-w-56" title={company.name}>
                    {company.exchange} · {company.name}
                  </p>
                </th>
                <td className={'whitespace-nowrap px-2 py-3 text-right ' + tone(change)}>{percent(change)}</td>
                <td className={'whitespace-nowrap px-2 py-3 text-right ' + tone(stats?.returnPct)}>{percent(stats?.returnPct)}</td>
                <td className={'hidden whitespace-nowrap px-2 py-3 text-right md:table-cell ' + tone(stats?.maxDrawdown)}>{percent(stats?.maxDrawdown)}</td>
                <td className="hidden whitespace-nowrap px-2 py-3 text-right text-slate-300 lg:table-cell">{percent(stats?.volatility, false)}</td>
                <td className="px-2 py-3 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="icon" variant="ghost" aria-label={company.symbol + ' actions'} className="h-7 w-7 text-slate-300">
                        <Ellipsis size={16} aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="border-slate-700 bg-[#111a2a] text-slate-100">
                      <DropdownMenuItem onSelect={() => setDialog({ type: 'remove', isin: company.isin })} className="text-rose-300">
                        <Trash2 size={14} /> Remove company
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>)}
            </tbody>
          </table>
        </div> : <p className="border-t border-slate-800 px-4 py-6 text-sm text-slate-400">No saved companies match these filters.</p>}
      </section>
    </>}

    <Dialog open={!!dialog} onOpenChange={open => { if (!open) setDialog(undefined) }}>
      <DialogContent className="max-h-[88vh] overflow-y-auto border-slate-700 bg-[#111a2a] text-slate-100 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{dialog?.type === 'add' ? 'Add companies'
            : dialog?.type === 'remove' ? 'Remove ' + selectedCompany?.symbol : selectedCompany?.symbol}</DialogTitle>
          <DialogDescription className="text-slate-400">{dialog?.type === 'add' ? 'Search by name or ticker, then select Add.'
            : selectedCompany && selectedCompany.name + ' · ' + selectedCompany.exchange}</DialogDescription>
        </DialogHeader>
        {dialog?.type === 'details' && selectedCompany && <CompanyDetails key={selectedCompany.isin} token={token} company={selectedCompany}
          quote={quotes[selectedCompany.instrumentKey]} />}
        {dialog?.type === 'add' && <AddCompanies token={token} saved={new Set(companies.map(company => company.isin))}
          onClose={() => setDialog(undefined)}
          onAdd={saved => applyChange(current => current.some(company => company.isin === saved.isin) ? current : [saved, ...current])} />}
        {dialog?.type === 'remove' && selectedCompany && <RemoveCompany token={token} company={selectedCompany}
          onCancel={() => setDialog(undefined)} onRemove={isin => {
            applyChange(current => current.filter(company => company.isin !== isin))
            setDialog(undefined)
          }} />}
      </DialogContent>
    </Dialog>
  </div>
}
