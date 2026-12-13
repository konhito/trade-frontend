'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/context/auth-provider'
import { listStrategies } from '@/lib/services/strategies'
import { listTrades } from '@/lib/services/trades'
import { dashboardReport, indiaToday } from '@/lib/dashboard-report'
import Report from './report'

export default function Home() {
  const { user } = useAuth()
  const userId = String(user?.id ?? '')
  const [result, setResult] = useState<{
    userId: string
    today: string
    strategies: number
    data: ReturnType<typeof dashboardReport>
  }>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!userId) return
    let active = true
    const params = { userId, forceRefresh: true }
    Promise.all([listTrades(params), listStrategies(params)]).then(([{ trades }, { strategies }]) => {
      if (!active) return
      const today = indiaToday()
      setResult({ userId, today, strategies: strategies.length, data: dashboardReport(trades, strategies, today) })
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [userId, retry])

  if (failed) return <div role="alert" className="p-6">Could not load the full trading history. <button className="underline" onClick={() => { setFailed(false); setRetry(n => n + 1) }}>Retry</button></div>
  if (!result || result.userId !== userId) return <div role="status" className="p-6">Loading trading history…</div>
  return <Report {...result} />
}
