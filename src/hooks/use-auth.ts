"use client"

import { useCallback, useMemo } from 'react'
import { useAuthContext } from '@/contexts/auth-context'
import { AuthStatus, AppUser, AuthError } from '@/lib/auth-types'
import { EnhancedAuthError } from '@/lib/auth-error-handler'
import { Session } from 'next-auth'

// Sign-in options interface
export interface SignInOptions {
  callbackUrl?: string
  redirect?: boolean
}

// Sign-out options interface
export interface SignOutOptions {
  callbackUrl?: string
  redirect?: boolean
}

// Return type for the useAuth hook
export interface UseAuthReturn {
  // Core authentication state
  user: AppUser | null
  session: Session | null
  status: AuthStatus
  isLoading: boolean
  isAuthenticated: boolean
  isGuest: boolean
  error: EnhancedAuthError | null

  // Authentication actions
  signIn: (provider?: string, options?: SignInOptions) => Promise<void>
  signOut: (options?: SignOutOptions) => Promise<void>
  clearError: () => void
  refreshSession: () => Promise<void>
  retryLastAction: () => Promise<void>

  // Helper functions for authentication checks
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: string[]) => boolean
  hasAllRoles: (roles: string[]) => boolean
  isSessionExpired: () => boolean
  getTimeUntilExpiry: () => number | null
  canAccessResource: (requiredRoles?: string[]) => boolean
  
  // Error handling helpers
  getErrorMessage: () => { title: string; message: string; action: string; recoverable: boolean } | null
  isErrorRecoverable: () => boolean
  getErrorStats: () => any
}

/**
 * Custom hook for authentication state and actions
 * 
 * This hook provides a convenient interface for components to interact
 * with the authentication system, including state management, actions,
 * and helper functions for common authentication checks.
 * 
 * @returns UseAuthReturn object with authentication state and methods
 */
export function useAuth(): UseAuthReturn {
  const authContext = useAuthContext()

  // Destructure context values
  const {
    user,
    session,
    status,
    isLoading,
    isAuthenticated,
    isGuest,
    error,
    signIn: contextSignIn,
    signOut: contextSignOut,
    clearError,
    refreshSession,
    retryLastAction,
    getErrorStats,
  } = authContext

  // Enhanced sign-in function with additional options
  const signIn = useCallback(async (provider?: string, options?: SignInOptions) => {
    try {
      await contextSignIn(provider, {
        callbackUrl: options?.callbackUrl,
      })
    } catch (error) {
      // Error is already handled in context, just re-throw for component handling
      throw error
    }
  }, [contextSignIn])

  // Enhanced sign-out function with additional options
  const signOut = useCallback(async (options?: SignOutOptions) => {
    try {
      await contextSignOut({
        callbackUrl: options?.callbackUrl,
      })
    } catch (error) {
      // Error is already handled in context, just re-throw for component handling
      throw error
    }
  }, [contextSignOut])

  // Helper function to check if user has a specific role
  const hasRole = useCallback((role: string): boolean => {
    if (!user || !user.roles) return false
    return user.roles.includes(role)
  }, [user])

  // Helper function to check if user has any of the specified roles
  const hasAnyRole = useCallback((roles: string[]): boolean => {
    if (!user || !user.roles || roles.length === 0) return false
    return roles.some(role => user.roles!.includes(role))
  }, [user])

  // Helper function to check if user has all of the specified roles
  const hasAllRoles = useCallback((roles: string[]): boolean => {
    if (!user || !user.roles || roles.length === 0) return false
    return roles.every(role => user.roles!.includes(role))
  }, [user])

  // Helper function to check if session is expired
  const isSessionExpired = useCallback((): boolean => {
    if (!session || !session.expires) return true
    
    const expiryTime = new Date(session.expires).getTime()
    const currentTime = Date.now()
    
    return currentTime >= expiryTime
  }, [session])

  // Helper function to get time until session expiry in milliseconds
  const getTimeUntilExpiry = useCallback((): number | null => {
    if (!session || !session.expires) return null
    
    const expiryTime = new Date(session.expires).getTime()
    const currentTime = Date.now()
    const timeUntilExpiry = expiryTime - currentTime
    
    return timeUntilExpiry > 0 ? timeUntilExpiry : 0
  }, [session])

  // Helper function to check if user can access a resource based on roles
  const canAccessResource = useCallback((requiredRoles?: string[]): boolean => {
    // If no authentication is required, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
      return true
    }

    // If user is not authenticated, deny access
    if (!isAuthenticated || !user) {
      return false
    }

    // Guest users have limited access - only allow if explicitly permitted
    if (isGuest) {
      // You can customize this logic based on your requirements
      // For now, guest users can access resources that don't require specific roles
      return requiredRoles.length === 0
    }

    // Check if user has any of the required roles
    return hasAnyRole(requiredRoles)
  }, [isAuthenticated, user, isGuest, hasAnyRole])

  // Get user-friendly error message
  const getErrorMessage = useCallback(() => {
    if (!error) return null
    
    // Import authErrorHandler dynamically to avoid circular dependencies
    const { authErrorHandler } = require('@/lib/auth-error-handler')
    return authErrorHandler.getUserFriendlyMessage(error)
  }, [error])

  // Check if current error is recoverable
  const isErrorRecoverable = useCallback((): boolean => {
    return error?.isRecoverable ?? false
  }, [error])

  // Memoized return value to prevent unnecessary re-renders
  const authReturn = useMemo((): UseAuthReturn => ({
    // Core authentication state
    user,
    session,
    status,
    isLoading,
    isAuthenticated,
    isGuest,
    error,

    // Authentication actions
    signIn,
    signOut,
    clearError,
    refreshSession,
    retryLastAction,

    // Helper functions
    hasRole,
    hasAnyRole,
    hasAllRoles,
    isSessionExpired,
    getTimeUntilExpiry,
    canAccessResource,
    
    // Error handling helpers
    getErrorMessage,
    isErrorRecoverable,
    getErrorStats,
  }), [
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
    hasRole,
    hasAnyRole,
    hasAllRoles,
    isSessionExpired,
    getTimeUntilExpiry,
    canAccessResource,
    getErrorMessage,
    isErrorRecoverable,
    getErrorStats,
  ])

  return authReturn
}

// Additional utility hooks for specific use cases

/**
 * Hook to check if user is authenticated and optionally has required roles
 * 
 * @param requiredRoles Optional array of roles required for access
 * @returns boolean indicating if user has access
 */
export function useAuthCheck(requiredRoles?: string[]): boolean {
  const { canAccessResource } = useAuth()
  return canAccessResource(requiredRoles)
}

/**
 * Hook to get user information with loading state
 * 
 * @returns Object with user data and loading state
 */
export function useUser() {
  const { user, isLoading, isAuthenticated } = useAuth()
  
  return {
    user,
    isLoading,
    isAuthenticated,
  }
}

/**
 * Hook to get session information with expiry details
 * 
 * @returns Object with session data and expiry information
 */
export function useSession() {
  const { session, isSessionExpired, getTimeUntilExpiry } = useAuth()
  
  return {
    session,
    isExpired: isSessionExpired(),
    timeUntilExpiry: getTimeUntilExpiry(),
  }
}

/**
 * Hook for authentication actions only
 * 
 * @returns Object with authentication action functions
 */
export function useAuthActions() {
  const { signIn, signOut, clearError, refreshSession } = useAuth()
  
  return {
    signIn,
    signOut,
    clearError,
    refreshSession,
  }
}