"use client"

import { useCallback, useEffect } from 'react'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { EnhancedAuthError } from '@/lib/auth-error-handler'
import { AuthErrorCode } from '@/lib/auth-types'

// Toast configuration for different authentication events
const AUTH_TOAST_CONFIG = {
  signInSuccess: {
    title: 'Welcome!',
    description: 'You have successfully signed in.',
    variant: 'default' as const,
    duration: 3000,
  },
  signInSuccessGuest: {
    title: 'Guest Access',
    description: 'You are signed in as a guest user.',
    variant: 'default' as const,
    duration: 4000,
  },
  signOutSuccess: {
    title: 'Signed Out',
    description: 'You have been successfully signed out.',
    variant: 'default' as const,
    duration: 3000,
  },
  sessionExpired: {
    title: 'Session Expired',
    description: 'Your session has expired. Please sign in again.',
    variant: 'destructive' as const,
    duration: 5000,
  },
  sessionExpiringWarning: {
    title: 'Session Expiring Soon',
    description: 'Your session will expire in 5 minutes. Click to extend.',
    variant: 'default' as const,
    duration: 10000,
  },
  sessionRefreshed: {
    title: 'Session Refreshed',
    description: 'Your session has been successfully refreshed.',
    variant: 'default' as const,
    duration: 2000,
  },
  authError: {
    title: 'Authentication Error',
    description: 'An error occurred during authentication.',
    variant: 'destructive' as const,
    duration: 6000,
  },
  networkError: {
    title: 'Connection Error',
    description: 'Please check your internet connection and try again.',
    variant: 'destructive' as const,
    duration: 5000,
  },
  configurationError: {
    title: 'Configuration Error',
    description: 'Please contact your system administrator.',
    variant: 'destructive' as const,
    duration: 8000,
  },
} as const

// Authentication toast hook interface
export interface UseAuthToastReturn {
  showSignInSuccess: (isGuest?: boolean) => void
  showSignOutSuccess: () => void
  showSessionExpired: () => void
  showSessionExpiringWarning: (onExtend?: () => void) => void
  showSessionRefreshed: () => void
  showAuthError: (error: EnhancedAuthError) => void
  showRetryableError: (error: EnhancedAuthError, onRetry?: () => void) => void
  showNetworkError: (onRetry?: () => void) => void
  showConfigurationError: () => void
}

/**
 * Custom hook for authentication-related toast notifications
 * 
 * This hook provides convenient methods for showing toast notifications
 * for various authentication events and automatically handles some
 * authentication state changes.
 */
export function useAuthToast(): UseAuthToastReturn {
  const { toast } = useToast()
  const { error, status, isGuest, user, getTimeUntilExpiry, refreshSession, retryLastAction } = useAuth()

  // Show sign-in success toast
  const showSignInSuccess = useCallback((isGuestUser?: boolean) => {
    const config = isGuestUser 
      ? AUTH_TOAST_CONFIG.signInSuccessGuest 
      : AUTH_TOAST_CONFIG.signInSuccess
    
    toast({
      title: config.title,
      description: isGuestUser 
        ? config.description 
        : `${config.description} Welcome back, ${user?.name || 'User'}!`,
      variant: config.variant,
      duration: config.duration,
    })
  }, [toast, user])

  // Show sign-out success toast
  const showSignOutSuccess = useCallback(() => {
    const config = AUTH_TOAST_CONFIG.signOutSuccess
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
    })
  }, [toast])

  // Show session expired toast
  const showSessionExpired = useCallback(() => {
    const config = AUTH_TOAST_CONFIG.sessionExpired
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
      action: {
        altText: 'Sign In',
        onClick: () => window.location.href = '/signin',
        children: 'Sign In',
      },
    })
  }, [toast])

  // Show session expiring warning with option to extend
  const showSessionExpiringWarning = useCallback((onExtend?: () => void) => {
    const config = AUTH_TOAST_CONFIG.sessionExpiringWarning
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
      action: onExtend ? {
        altText: 'Extend Session',
        onClick: onExtend,
        children: 'Extend',
      } : undefined,
    })
  }, [toast])

  // Show session refreshed toast
  const showSessionRefreshed = useCallback(() => {
    const config = AUTH_TOAST_CONFIG.sessionRefreshed
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
    })
  }, [toast])

  // Show authentication error toast
  const showAuthError = useCallback((authError: EnhancedAuthError) => {
    const errorMessage = authError.details?.oauthError 
      ? `OAuth Error: ${authError.details.oauthError}`
      : authError.message

    toast({
      title: 'Authentication Failed',
      description: errorMessage,
      variant: 'destructive',
      duration: 6000,
    })
  }, [toast])

  // Show retryable error toast with retry action
  const showRetryableError = useCallback((authError: EnhancedAuthError, onRetry?: () => void) => {
    const canRetry = authError.isRecoverable && (onRetry || retryLastAction)
    
    toast({
      title: authError.code === AuthErrorCode.NETWORK_ERROR ? 'Connection Error' : 'Authentication Error',
      description: authError.message,
      variant: 'destructive',
      duration: canRetry ? 8000 : 5000,
      action: canRetry ? {
        altText: 'Retry',
        onClick: onRetry || retryLastAction,
        children: 'Retry',
      } : undefined,
    })
  }, [toast, retryLastAction])

  // Show network error toast
  const showNetworkError = useCallback((onRetry?: () => void) => {
    const config = AUTH_TOAST_CONFIG.networkError
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
      action: onRetry ? {
        altText: 'Retry',
        onClick: onRetry,
        children: 'Retry',
      } : undefined,
    })
  }, [toast])

  // Show configuration error toast
  const showConfigurationError = useCallback(() => {
    const config = AUTH_TOAST_CONFIG.configurationError
    toast({
      title: config.title,
      description: config.description,
      variant: config.variant,
      duration: config.duration,
    })
  }, [toast])

  // Automatically handle authentication state changes
  useEffect(() => {
    // Handle authentication errors
    if (error) {
      switch (error.code) {
        case AuthErrorCode.TOKEN_EXPIRED:
          showSessionExpired()
          break
        case AuthErrorCode.NETWORK_ERROR:
          showRetryableError(error)
          break
        case AuthErrorCode.CONFIGURATION_ERROR:
          showConfigurationError()
          break
        case AuthErrorCode.OAUTH_ERROR:
          if (error.isRecoverable) {
            showRetryableError(error)
          } else {
            showAuthError(error)
          }
          break
        default:
          showAuthError(error)
      }
    }
  }, [error, showSessionExpired, showRetryableError, showConfigurationError, showAuthError])

  // Monitor session expiry and show warnings
  useEffect(() => {
    if (status === 'authenticated' && !isGuest) {
      const checkSessionExpiry = () => {
        const timeUntilExpiry = getTimeUntilExpiry()
        
        if (timeUntilExpiry !== null) {
          // Show warning when 5 minutes remain
          if (timeUntilExpiry > 0 && timeUntilExpiry <= 5 * 60 * 1000 && timeUntilExpiry > 4.5 * 60 * 1000) {
            showSessionExpiringWarning(() => {
              refreshSession().then(() => {
                showSessionRefreshed()
              }).catch(() => {
                // Error will be handled by the error effect above
              })
            })
          }
        }
      }

      // Check every 30 seconds
      const interval = setInterval(checkSessionExpiry, 30 * 1000)
      
      return () => clearInterval(interval)
    }
  }, [status, isGuest, getTimeUntilExpiry, showSessionExpiringWarning, refreshSession, showSessionRefreshed])

  return {
    showSignInSuccess,
    showSignOutSuccess,
    showSessionExpired,
    showSessionExpiringWarning,
    showSessionRefreshed,
    showAuthError,
    showRetryableError,
    showNetworkError,
    showConfigurationError,
  }
}

// Additional utility hooks for specific use cases

/**
 * Hook that automatically shows authentication success toasts
 */
export function useAuthSuccessToasts() {
  const { showSignInSuccess } = useAuthToast()
  const { status, isGuest, user } = useAuth()
  
  useEffect(() => {
    if (status === 'authenticated' && user) {
      // Show success toast on authentication
      showSignInSuccess(isGuest)
    }
  }, [status, user, isGuest, showSignInSuccess])
}

/**
 * Hook for manual authentication toast triggers
 */
export function useManualAuthToasts() {
  const authToast = useAuthToast()
  
  return {
    onSignInSuccess: (isGuest?: boolean) => authToast.showSignInSuccess(isGuest),
    onSignOutSuccess: () => authToast.showSignOutSuccess(),
    onSessionRefresh: () => authToast.showSessionRefreshed(),
    onAuthError: (error: EnhancedAuthError) => authToast.showAuthError(error),
    onNetworkError: (onRetry?: () => void) => authToast.showNetworkError(onRetry),
  }
}

/**
 * Hook for session monitoring toasts only
 */
export function useSessionMonitoringToasts() {
  const { showSessionExpiringWarning, showSessionExpired, showSessionRefreshed } = useAuthToast()
  const { getTimeUntilExpiry, refreshSession, status, isGuest } = useAuth()
  
  // Manual session extension function
  const extendSession = useCallback(async () => {
    try {
      await refreshSession()
      showSessionRefreshed()
    } catch (error) {
      // Error will be handled by the main error handling
      console.error('Failed to extend session:', error)
    }
  }, [refreshSession, showSessionRefreshed])
  
  return {
    extendSession,
    showExpiryWarning: () => showSessionExpiringWarning(extendSession),
    showExpired: showSessionExpired,
    getTimeUntilExpiry,
  }
}