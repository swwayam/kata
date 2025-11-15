/**
 * CSRF Token Hook
 * 
 * Provides client-side CSRF token management
 */

import { useState, useEffect, useCallback } from 'react'

interface CSRFState {
  token: string | null
  loading: boolean
  error: string | null
}

interface CSRFHookReturn extends CSRFState {
  refreshToken: () => Promise<void>
  getHeaders: () => Record<string, string>
}

export function useCSRF(): CSRFHookReturn {
  const [state, setState] = useState<CSRFState>({
    token: null,
    loading: true,
    error: null,
  })

  const fetchToken = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }))
      
      const response = await fetch('/api/auth/csrf-token', {
        method: 'GET',
        credentials: 'include',
      })
      
      if (!response.ok) {
        throw new Error(`Failed to fetch CSRF token: ${response.status}`)
      }
      
      const data = await response.json()
      
      setState({
        token: data.token,
        loading: false,
        error: null,
      })
    } catch (error) {
      console.error('CSRF token fetch error:', error)
      
      setState({
        token: null,
        loading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch CSRF token',
      })
    }
  }, [])

  const refreshToken = useCallback(async () => {
    await fetchToken()
  }, [fetchToken])

  const getHeaders = useCallback((): Record<string, string> => {
    if (!state.token) {
      return {}
    }
    
    return {
      'x-csrf-token': state.token,
    }
  }, [state.token])

  // Fetch token on mount
  useEffect(() => {
    fetchToken()
  }, [fetchToken])

  // Refresh token periodically (every 30 minutes)
  useEffect(() => {
    if (!state.token) return

    const interval = setInterval(() => {
      fetchToken()
    }, 30 * 60 * 1000) // 30 minutes

    return () => clearInterval(interval)
  }, [state.token, fetchToken])

  return {
    ...state,
    refreshToken,
    getHeaders,
  }
}

/**
 * Enhanced fetch function with CSRF protection
 */
export function createCSRFProtectedFetch(csrfToken: string | null) {
  return async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers)
    
    // Add CSRF token for non-GET requests
    if (csrfToken && options.method && options.method !== 'GET') {
      headers.set('x-csrf-token', csrfToken)
    }
    
    return fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    })
  }
}

/**
 * Hook for CSRF-protected API calls
 */
export function useCSRFProtectedFetch() {
  const { token, loading, error, getHeaders } = useCSRF()
  
  const protectedFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    if (loading) {
      throw new Error('CSRF token is still loading')
    }
    
    if (error) {
      throw new Error(`CSRF error: ${error}`)
    }
    
    const headers = new Headers(options.headers)
    
    // Add CSRF headers for non-GET requests
    if (options.method && options.method !== 'GET') {
      const csrfHeaders = getHeaders()
      Object.entries(csrfHeaders).forEach(([key, value]) => {
        headers.set(key, value)
      })
    }
    
    return fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    })
  }, [token, loading, error, getHeaders])
  
  return {
    protectedFetch,
    csrfReady: !loading && !error && !!token,
    csrfError: error,
  }
}