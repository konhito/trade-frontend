'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

type Company = { isin: string; symbol: string; name: string; instrumentKey: string }

function headers() {
  return { Authorization: 'Bearer ' + localStorage.getItem('adminToken'), 'Content-Type': 'application/json' }
}

export default function PortfolioAdmin({ userId, backend }: { userId: number; backend: string }) {
  const url = backend + '/admin/users/' + userId + '/portfolio'
  const [companies, setCompanies] = useState<Company[]>()
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    fetch(url, { headers: headers(), signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error()
      const rows = await response.json()
      if (!controller.signal.aborted) setCompanies(rows)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load this portfolio.')
    })
    return () => controller.abort()
  }, [url, revision])

  async function update(company: Company, exchange?: string) {
    if (!exchange && !window.confirm('Remove ' + company.symbol + ' from this user’s portfolio?')) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(url + '/' + company.isin, {
        method: exchange ? 'PATCH' : 'DELETE', headers: headers(),
        body: exchange ? JSON.stringify({ exchange }) : undefined,
      })
      if (!response.ok) {
        setError(response.status === 422 ? 'Listing unavailable on that exchange.' : 'Could not update this portfolio.')
        return
      }
      setEditing('')
      setCompanies(undefined)
      setRevision(value => value + 1)
    } catch {
      setError('Connection failed. Refresh to check the saved companies.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="rounded-xl border bg-card p-5">
    <h3 className="text-lg font-semibold">My Portfolio</h3>
    {error && <div role="alert">{error} <Button variant="outline" onClick={() => setRevision(value => value + 1)}>Refresh</Button></div>}
    {!companies && !error && <p role="status">Loading companies…</p>}
    {companies?.length === 0 && <p>No saved companies.</p>}
    {companies?.map(company => {
      const exchange = company.instrumentKey.slice(0, 3)
      const alternate = exchange === 'NSE' ? 'BSE' : 'NSE'
      return <div key={company.isin} className="flex flex-wrap items-center gap-2 border-t py-3">
        <div className="flex-1 text-sm"><strong>{company.symbol} · {exchange}</strong><p>{company.name}</p></div>
        {editing === company.isin ? <>
          <Button disabled={busy} onClick={() => update(company, alternate)}>Switch to {alternate}</Button>
          <Button disabled={busy} variant="outline" onClick={() => setEditing('')}>Cancel</Button>
        </> : <>
          <Button disabled={busy} variant="outline" onClick={() => setEditing(company.isin)}>Edit</Button>
          <Button disabled={busy} variant="destructive" onClick={() => update(company)}>Delete</Button>
        </>}
      </div>
    })}
  </section>
}
