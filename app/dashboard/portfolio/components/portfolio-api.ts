const backend = (process.env.NEXT_PUBLIC_BACKEND_URL || 'https://backend.mytradejournal.co.in').replace(/\/+$/, '')

export async function portfolioRequest<T>(token: string, path = '', init: RequestInit = {}, timeout = 22_000): Promise<T> {
  const response = await fetch(backend + '/portfolio' + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + token, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    signal: init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new Error(response.status < 500 && typeof payload?.error === 'string'
      ? payload.error : 'The portfolio service is temporarily unavailable. Try again.')
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
