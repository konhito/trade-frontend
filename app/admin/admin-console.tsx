'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import BacktestAdmin from '@/components/backtest-admin'
import PublicTrackerAdmin from '@/components/public-tracker-admin'
import AcademyAdmin from '@/components/academy-admin'
import { trackerApiBase } from '@/lib/public-tracker'
import PlatformDashboard from './platform/platform-dashboard'

const sections = ['Tracker', 'Finance Academy', 'Backtest reports', 'Users & portfolios'] as const
type Session = { email: string }

export default function AdminConsole() {
  const [session, setSession] = useState<Session | null>()
  const [section, setSection] = useState<typeof sections[number]>('Tracker')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const error = new URLSearchParams(window.location.search).get('error')
    fetch(trackerApiBase + '/admin/session', { credentials: 'include', signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (response.ok) {
          const current: Session = await response.json()
          if (!controller.signal.aborted) setSession(current)
        } else if (!controller.signal.aborted) {
          setSession(null)
          setMessage(error === 'account' ? 'This Google account does not have admin access.'
            : error === 'signin' ? 'Google sign-in could not be completed. Please try again.' : '')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSession(null)
          setMessage('The admin service could not be reached. Refresh to try again.')
        }
      })
    return () => controller.abort()
  }, [])

  async function signOut() {
    try {
      const response = await fetch(trackerApiBase + '/admin/logout', { method: 'POST', credentials: 'include' })
      if (!response.ok && response.status !== 401) throw new Error()
      setMessage('')
      setSession(null)
    } catch {
      setMessage('Sign-out failed. Please try again.')
    }
  }

  if (!session) return <main className="mx-auto max-w-md space-y-4 px-6 py-16">
    <h1 className="text-3xl font-bold">MyTradeJournal Admin</h1>
    {session === undefined ? <p role="status">Checking admin session…</p> : <>
      <p>Sign in with the authorized Google account.</p>
      <Button asChild><a href={trackerApiBase + '/api/auth/google?next=%2Fadmin'}>Continue with Google</a></Button>
    </>}
    {message && <p role="alert">{message}</p>}
  </main>

  return <main className="min-h-screen bg-background">
    <header className="mx-auto max-w-7xl space-y-4 px-4 pt-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">MyTradeJournal Admin</h1><p className="text-sm text-muted-foreground">{session.email}</p></div>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
        {sections.map(item => <Button key={item} variant={section === item ? 'default' : 'outline'}
          aria-pressed={section === item} onClick={() => setSection(item)}>{item}</Button>)}
      </nav>
      {message && <p role="alert">{message}</p>}
    </header>
    {section === 'Tracker' && <PublicTrackerAdmin />}
    {section === 'Finance Academy' && <AcademyAdmin />}
    {section === 'Backtest reports' && <div className="mx-auto max-w-7xl px-4 sm:px-6"><BacktestAdmin /></div>}
    {section === 'Users & portfolios' && <PlatformDashboard />}
  </main>
}
