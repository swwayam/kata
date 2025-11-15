"use client"

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useSession, signIn as nextAuthSignIn, signOut as nextAuthSignOut } from 'next-auth/react'
import { Session } from 'next-auth'
import { AuthState, AuthStatus, AuthError, AuthErrorCode, AppUser } from '@/lib/auth-types'
import { authErrorHandler, EnhancedAuthError, createTokenExpiredError, createNetworkError } from '@/lib/auth-error-handler'

// Authentication context interface
interface AuthContextType {
  user: AppUser | null
  session: Session | null
  status: AuthStatus
  isLoading: boolean
  isAuthenticated: boolean
  isGuest: boolean
  error: EnhancedAuthError | null
  signIn: (provider?: string, options?: { callbackUrl?: string }) => Promise<void>
  signOut: (options?: { callbackUrl?: string }) => Promise<void>
  clearError: () => void
  refreshSession: () => Promise<void>
  retryLastAction: () => Promise<void>
  getErrorStats: () => any
}

// Create the authentication context
const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Authentication provider props
interface AuthProviderProps {
  children: React.ReactNode
}

// Cross-tab session synchronization key
const SESSION_SYNC_KEY = 'auth-session-sync'
const SESSION_SYNC_EVENT = 'auth-session-change'

export function AuthProvider({ children }: AuthProviderProps) {
  const { data: session, status: sessionStatus, update: updateSession } = useSession()
  const [error, setError] = useState<EnhancedAuthError | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [lastAction, setLastAction] = useState<{ type: 'signIn' | 'signOut' | 'refresh', params?: any } | null>(null)

  // Convert NextAuth session status to our AuthStatus
  const status: AuthStatus = sessionStatus === 'loading' 
    ? 'loading' 
    : sessionStatus === 'authenticated' 
      ? 'authenticated' 
      : 'unauthenticated'

  // Derived state
  const isAuthenticated = status === 'authenticated' && !!session
  const isGuest = session?.user?.isGuest ?? false

  // Convert NextAuth session user to AppUser
  const user: AppUser | null = session?.user ? {
    id: session.user.id,
    email: session.user.email || '',
    name: session.user.name || '',
    image: session.user.image || undefined,
    tenantId: session.user.tenantId,
    isGuest: session.user.isGuest,
    roles: [], // TODO: Add roles when implemented
    lastLogin: new Date(), // TODO: Get from session when available
    createdAt: new Date(), // TODO: Get from session when available
  } : null

  // Handle cross-tab session synchronization
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SESSION_SYNC_KEY && e.newValue !== e.oldValue) {
        // Session changed in another tab, refresh current session
        updateSession()
      }
    }

    const handleCustomEvent = (e: CustomEvent) => {
      if (e.type === SESSION_SYNC_EVENT) {
        updateSession()
      }
    }

    // Listen for storage changes (cross-tab)
    window.addEventListener('storage', handleStorageChange)
    
    // Listen for custom events (same tab)
    window.addEventListener(SESSION_SYNC_EVENT as any, handleCustomEvent)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener(SESSION_SYNC_EVENT as any, handleCustomEvent)
    }
  }, [updateSession])

  // Broadcast session changes to other tabs
  const broadcastSessionChange = useCallback(() => {
    // Update localStorage to trigger storage event in other tabs
    localStorage.setItem(SESSION_SYNC_KEY, Date.now().toString())
    
    // Dispatch custom event for same tab
    window.dispatchEvent(new CustomEvent(SESSION_SYNC_EVENT))
  }, [])

  // Enhanced sign in function with comprehensive error handling
  const signIn = useCallback(async (provider?: string, options?: { callbackUrl?: string }) => {
    try {
      setError(null)
      setIsLoading(true)
      setLastAction({ type: 'signIn', params: { provider, options } })

      const result = await nextAuthSignIn(provider, {
        redirect: false,
        callbackUrl: options?.callbackUrl || '/',
      })

      if (result?.error) {
        // Handle specific OAuth errors
        const enhancedError = authErrorHandler.handleError(result, {
          provider,
          url: window.location.href,
          additionalData: { callbackUrl: options?.callbackUrl },
        })
        setError(enhancedError)
        throw enhancedError
      }

      // Clear last action on success
      setLastAction(null)
      
      // Broadcast session change
      broadcastSessionChange()

      // Redirect if successful and URL provided
      if (result?.url && !result.error) {
        // Wait a bit for the session to be established before redirecting
        setTimeout(() => {
          window.location.href = result.url
        }, 100)
      }
    } catch (err) {
      // Handle network and other errors
      let enhancedError: EnhancedAuthError
      
      if (err instanceof Error && err.name === 'NetworkError') {
        enhancedError = createNetworkError(err, {
          provider,
          url: window.location.href,
        })
      } else if (err.severity) {
        // Already an enhanced error
        enhancedError = err as EnhancedAuthError
      } else {
        enhancedError = authErrorHandler.handleError(err, {
          provider,
          url: window.location.href,
        })
      }
      
      setError(enhancedError)
      throw enhancedError
    } finally {
      setIsLoading(false)
    }
  }, [broadcastSessionChange])

  // Enhanced sign out function with comprehensive error handling
  const signOut = useCallback(async (options?: { callbackUrl?: string }) => {
    try {
      setError(null)
      setIsLoading(true)
      setLastAction({ type: 'signOut', params: { options } })

      await nextAuthSignOut({
        redirect: false,
        callbackUrl: options?.callbackUrl || '/signin',
      })

      // Clear last action on success
      setLastAction(null)
      
      // Broadcast session change
      broadcastSessionChange()

      // Redirect to sign-in page
      window.location.href = options?.callbackUrl || '/signin'
    } catch (err) {
      const enhancedError = authErrorHandler.handleError(err, {
        url: window.location.href,
        additionalData: { action: 'signOut', callbackUrl: options?.callbackUrl },
      })
      setError(enhancedError)
      throw enhancedError
    } finally {
      setIsLoading(false)
    }
  }, [broadcastSessionChange])

  // Clear error function
  const clearError = useCallback(() => {
    setError(null)
  }, [])

  // Refresh session function with enhanced error handling
  const refreshSession = useCallback(async () => {
    try {
      setError(null)
      setLastAction({ type: 'refresh' })
      
      await updateSession()
      
      // Clear last action on success
      setLastAction(null)
      broadcastSessionChange()
    } catch (err) {
      const enhancedError = authErrorHandler.handleError(err, {
        url: window.location.href,
        additionalData: { action: 'refreshSession' },
      })
      setError(enhancedError)
      throw enhancedError
    }
  }, [updateSession, broadcastSessionChange])

  // Retry last failed action
  const retryLastAction = useCallback(async () => {
    if (!lastAction) {
      throw new Error('No action to retry')
    }

    switch (lastAction.type) {
      case 'signIn':
        return signIn(lastAction.params?.provider, lastAction.params?.options)
      case 'signOut':
        return signOut(lastAction.params?.options)
      case 'refresh':
        return refreshSession()
      default:
        throw new Error('Unknown action type')
    }
  }, [lastAction, signIn, signOut, refreshSession])

  // Get error statistics for debugging
  const getErrorStats = useCallback(() => {
    return authErrorHandler.getErrorStats()
  }, [])

  // Update loading state based on session status
  useEffect(() => {
    setIsLoading(sessionStatus === 'loading')
  }, [sessionStatus])

  // Handle session errors and token expiry
  useEffect(() => {
    if (sessionStatus === 'unauthenticated' && error?.code === AuthErrorCode.TOKEN_EXPIRED) {
      // Clear expired token error when user becomes unauthenticated
      setError(null)
      setLastAction(null)
    }
  }, [sessionStatus, error])

  // Monitor session expiry and create appropriate errors
  useEffect(() => {
    if (session && isAuthenticated) {
      const checkSessionExpiry = () => {
        const expiryTime = new Date(session.expires).getTime()
        const currentTime = Date.now()
        const timeUntilExpiry = expiryTime - currentTime
        
        // If session expires in less than 5 minutes, create a warning
        if (timeUntilExpiry > 0 && timeUntilExpiry < 5 * 60 * 1000) {
          const tokenExpiredError = createTokenExpiredError({
            sessionId: session.user?.id,
            additionalData: { 
              expiryTime: session.expires,
              timeUntilExpiry,
              warningType: 'approaching_expiry'
            },
          })
          // Don't set as error yet, just log for monitoring
          console.warn('Session expiring soon:', tokenExpiredError)
        }
        
        // If session is already expired, create error
        if (timeUntilExpiry <= 0) {
          const tokenExpiredError = createTokenExpiredError({
            sessionId: session.user?.id,
            additionalData: { 
              expiryTime: session.expires,
              expiredBy: Math.abs(timeUntilExpiry)
            },
          })
          setError(tokenExpiredError)
        }
      }

      // Check immediately and then every minute
      checkSessionExpiry()
      const interval = setInterval(checkSessionExpiry, 60 * 1000)
      
      return () => clearInterval(interval)
    }
  }, [session, isAuthenticated])

  // Context value
  const contextValue: AuthContextType = {
    user,
    session,
    status,
    isLoading,
    isAuthenticated,
    isGuest,
    error,
    signIn,
    signOut,
    clearError,
    refreshSession,
    retryLastAction,
    getErrorStats,
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook to use the authentication context
export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext)
  
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider')
  }
  
  return context
}

// Export the context for testing purposes
export { AuthContext }