import { AuthErrorCode } from "./auth-types"

// Token refresh configuration
const REFRESH_THRESHOLD = 5 * 60 * 1000 // 5 minutes before expiry
const MAX_RETRY_ATTEMPTS = 3
const RETRY_DELAY = 1000 // 1 second

export interface TokenRefreshResult {
  success: boolean
  error?: AuthErrorCode
  message?: string
  shouldSignOut?: boolean
}

// Check if session needs refresh
export function shouldRefreshSession(expiresAt: string): boolean {
  const now = new Date().getTime()
  const expiry = new Date(expiresAt).getTime()
  const timeUntilExpiry = expiry - now
  
  return timeUntilExpiry <= REFRESH_THRESHOLD && timeUntilExpiry > 0
}

// Check if session is expired
export function isSessionExpired(expiresAt: string): boolean {
  const now = new Date().getTime()
  const expiry = new Date(expiresAt).getTime()
  
  return now >= expiry
}

// Automatic token refresh with retry logic
export async function refreshSessionWithRetry(
  retryCount: number = 0
): Promise<TokenRefreshResult> {
  try {
    const response = await fetch('/api/auth/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      
      // If it's a 401, the session is invalid and user should sign out
      if (response.status === 401) {
        return {
          success: false,
          error: errorData.error || AuthErrorCode.TOKEN_EXPIRED,
          message: errorData.message || 'Session expired',
          shouldSignOut: true
        }
      }
      
      // For other errors, retry if we haven't exceeded max attempts
      if (retryCount < MAX_RETRY_ATTEMPTS) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (retryCount + 1)))
        return refreshSessionWithRetry(retryCount + 1)
      }
      
      return {
        success: false,
        error: AuthErrorCode.NETWORK_ERROR,
        message: 'Failed to refresh session after multiple attempts'
      }
    }
    
    const data = await response.json()
    return {
      success: true,
      message: data.message || 'Session refreshed successfully'
    }
    
  } catch (error) {
    console.error('Session refresh error:', error)
    
    // Retry on network errors
    if (retryCount < MAX_RETRY_ATTEMPTS) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (retryCount + 1)))
      return refreshSessionWithRetry(retryCount + 1)
    }
    
    return {
      success: false,
      error: AuthErrorCode.NETWORK_ERROR,
      message: 'Network error during session refresh'
    }
  }
}

// Validate current session
export async function validateCurrentSession(): Promise<{
  valid: boolean
  session?: any
  error?: AuthErrorCode
  message?: string
}> {
  try {
    const response = await fetch('/api/auth/validate', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    const data = await response.json()
    
    if (!response.ok || !data.valid) {
      return {
        valid: false,
        error: data.error || AuthErrorCode.INVALID_SESSION,
        message: data.message || 'Session validation failed'
      }
    }
    
    return {
      valid: true,
      session: data
    }
    
  } catch (error) {
    console.error('Session validation error:', error)
    return {
      valid: false,
      error: AuthErrorCode.NETWORK_ERROR,
      message: 'Network error during session validation'
    }
  }
}

// Session cleanup utility
export async function cleanupSession(): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return {
        success: false,
        error: errorData.message || 'Logout failed'
      }
    }
    
    return { success: true }
    
  } catch (error) {
    console.error('Session cleanup error:', error)
    return {
      success: false,
      error: 'Network error during logout'
    }
  }
}

// Utility to handle session expiry notifications
export function getSessionExpiryWarning(expiresAt: string): {
  shouldWarn: boolean
  timeRemaining: number
  message: string
} {
  const now = new Date().getTime()
  const expiry = new Date(expiresAt).getTime()
  const timeRemaining = expiry - now
  
  // Warn when less than 10 minutes remaining
  const warningThreshold = 10 * 60 * 1000 // 10 minutes
  
  if (timeRemaining <= warningThreshold && timeRemaining > 0) {
    const minutesRemaining = Math.floor(timeRemaining / (60 * 1000))
    return {
      shouldWarn: true,
      timeRemaining,
      message: `Your session will expire in ${minutesRemaining} minute${minutesRemaining !== 1 ? 's' : ''}. Please save your work.`
    }
  }
  
  return {
    shouldWarn: false,
    timeRemaining,
    message: ''
  }
}