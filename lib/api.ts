// Hardcoded backend URL (closed repo - no need for env vars)
export const backendBaseUrl = 'https://backend.mytradejournal.co.in'

// Force log on module load to verify it's being used
if (typeof window !== 'undefined') {
  console.log('🔧 [api.ts] MODULE LOADED - Backend URL is:', backendBaseUrl)
  console.log('🔧 [api.ts] Type:', typeof backendBaseUrl)
  console.log('🔧 [api.ts] Length:', backendBaseUrl?.length)
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

// Get auth token from localStorage or cookies
function getAuthToken(): string | undefined {
  if (typeof window === 'undefined') {
    console.warn('[getAuthToken] Running server-side - cannot access localStorage')
    return undefined
  }
  
  // Try localStorage first (client-side auth)
  let token = localStorage.getItem('token')
  
  // If no token in localStorage, check URL (might be from OAuth redirect)
  if (!token && typeof window !== 'undefined') {
    const urlParams = new URLSearchParams(window.location.search)
    const urlToken = urlParams.get('token')
    if (urlToken) {
      console.log('[getAuthToken] 🔍 Found token in URL! Storing in localStorage...')
      try {
        token = decodeURIComponent(urlToken)
        localStorage.setItem('token', token)
        localStorage.setItem('oauth_token_fresh', 'true')
        // Dispatch event to trigger validation
        setTimeout(() => {
          window.dispatchEvent(new Event('auth-token-stored'))
        }, 50)
      } catch (e) {
        console.warn('[getAuthToken] Failed to decode token from URL')
        token = urlToken
        localStorage.setItem('token', token)
      }
    }
  }
  
  if (token) {
    console.log('[getAuthToken] ✅ Found token, length:', token.length)
    console.log('[getAuthToken] Token preview:', token.substring(0, 30) + '...')
    return token
  }
  
  // Log what keys are available for debugging
  console.error('[getAuthToken] ❌ No token found in localStorage or URL!')
  console.error('[getAuthToken] localStorage keys:', Object.keys(localStorage))
  console.error('[getAuthToken] localStorage.getItem("token"):', localStorage.getItem('token'))
  console.error('[getAuthToken] URL search:', window.location.search)
  // Fallback: try to get from cookies (this won't work in client-side JS, but keep for completeness)
  return undefined
}

export async function apiFetch<T>(path: string, options: {
  method?: HttpMethod
  token?: string
  body?: unknown
  headers?: Record<string, string>
} = {}): Promise<T> {
  const { method = 'GET', token: providedToken, body, headers } = options
  // Use provided token or try to get from localStorage
  const token = providedToken || getAuthToken()
  
  const backendBase = (process.env.NEXT_PUBLIC_BACKEND_URL || 'https://backend.mytradejournal.co.in').replace(/\/+$/, '')
  const cleanPath = path.startsWith('/') ? path : '/' + path
  const finalUrl = backendBase + cleanPath
  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  }
  if (token) requestHeaders.Authorization = 'Bearer ' + token

  const res = await fetch(finalUrl, {
    method,
    headers: requestHeaders,
    credentials: 'include', // Include cookies in the request
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  })
  
  // Log response headers for debugging
  console.log('[apiFetch] Response status:', res.status)
  console.log('[apiFetch] Response headers:', Object.fromEntries(res.headers.entries()))

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    console.error('[apiFetch] Request failed:', res.status, text)
    
    // Handle 401 Unauthorized - token expired or invalid
    if (res.status === 401) {
      console.error('[apiFetch] ❌ Got 401 Unauthorized')
      console.error('[apiFetch] Response text:', text)
      console.error('[apiFetch] URL:', finalUrl)
      console.error('[apiFetch] Token was provided?', !!token)
      
      // Check if this is a fresh OAuth token (from URL params or localStorage flag)
      const isFreshOAuthToken = typeof window !== 'undefined' && 
        (window.location.search.includes('token=') || 
         localStorage.getItem('oauth_token_fresh') === 'true' ||
         document.referrer.includes('google.com') ||
         document.referrer.includes('accounts.google.com'))
      
      if (isFreshOAuthToken) {
        console.warn('[apiFetch] ⚠️ Got 401 but token is fresh from OAuth - NOT clearing token, might be timing issue')
        console.warn('[apiFetch] ⚠️ Token will be kept - validation will retry')
        // Don't clear the token - it might be valid but the backend needs a moment
        // Or there might be a CORS/preflight issue
      } else {
        // Clear invalid token from localStorage only if it's not a fresh token
        console.warn('[apiFetch] Clearing invalid token from localStorage')
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token')
          localStorage.removeItem('userId')
          localStorage.removeItem('userEmail')
          // Dispatch event to notify auth system
          window.dispatchEvent(new CustomEvent('auth-token-expired'))
        }
      }
      
      // Try to parse error message
      let errorMessage = 'Your session has expired. Please sign in again.'
      try {
        const errorData = JSON.parse(text)
        if (errorData.error === 'Invalid token') {
          errorMessage = 'Your session has expired. Please sign in again.'
        } else if (errorData.error) {
          errorMessage = errorData.error
        }
      } catch {
        // Use default message
      }
      throw new Error(errorMessage)
    }
    
    throw new Error(text || `Request failed: ${res.status}`)
  }
  return (await res.json()) as T
}


