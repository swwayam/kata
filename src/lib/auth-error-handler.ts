import { AuthErrorCode, AuthError } from './auth-types'

// Enhanced error messages for user-friendly display
export const AUTH_ERROR_MESSAGES = {
  [AuthErrorCode.OAUTH_ERROR]: {
    title: 'Sign-in Failed',
    message: 'Unable to sign in with your organization account. Please try again.',
    action: 'Try Again',
    recoverable: true,
  },
  [AuthErrorCode.TOKEN_EXPIRED]: {
    title: 'Session Expired',
    message: 'Your session has expired for security reasons. Please sign in again.',
    action: 'Sign In',
    recoverable: true,
  },
  [AuthErrorCode.INVALID_SESSION]: {
    title: 'Invalid Session',
    message: 'Your session is no longer valid. Please sign in again.',
    action: 'Sign In',
    recoverable: true,
  },
  [AuthErrorCode.NETWORK_ERROR]: {
    title: 'Connection Error',
    message: 'Unable to connect to authentication services. Please check your internet connection and try again.',
    action: 'Retry',
    recoverable: true,
  },
  [AuthErrorCode.CONFIGURATION_ERROR]: {
    title: 'Configuration Error',
    message: 'Authentication is not properly configured. Please contact your system administrator.',
    action: 'Contact Support',
    recoverable: false,
  },
  [AuthErrorCode.GUEST_DISABLED]: {
    title: 'Guest Access Unavailable',
    message: 'Guest access is not available in this environment. Please use your organization account.',
    action: 'Use SSO',
    recoverable: true,
  },
  [AuthErrorCode.CSRF_ERROR]: {
    title: 'Security Error',
    message: 'A security validation failed. Please refresh the page and try again.',
    action: 'Refresh Page',
    recoverable: true,
  },
  [AuthErrorCode.RATE_LIMIT_EXCEEDED]: {
    title: 'Too Many Requests',
    message: 'You have made too many requests. Please wait a moment and try again.',
    action: 'Wait and Retry',
    recoverable: true,
  },
  [AuthErrorCode.SECURITY_VIOLATION]: {
    title: 'Security Violation',
    message: 'A security policy violation was detected. Please contact support if this continues.',
    action: 'Contact Support',
    recoverable: false,
  },
  [AuthErrorCode.SESSION_SECURITY_ERROR]: {
    title: 'Session Security Error',
    message: 'Your session failed security validation. Please sign in again.',
    action: 'Sign In Again',
    recoverable: true,
  },
} as const

// Additional error codes for specific OAuth scenarios
export enum OAuthErrorCode {
  ACCESS_DENIED = 'access_denied',
  INVALID_REQUEST = 'invalid_request',
  UNAUTHORIZED_CLIENT = 'unauthorized_client',
  UNSUPPORTED_RESPONSE_TYPE = 'unsupported_response_type',
  INVALID_SCOPE = 'invalid_scope',
  SERVER_ERROR = 'server_error',
  TEMPORARILY_UNAVAILABLE = 'temporarily_unavailable',
  INTERACTION_REQUIRED = 'interaction_required',
  LOGIN_REQUIRED = 'login_required',
  ACCOUNT_SELECTION_REQUIRED = 'account_selection_required',
  CONSENT_REQUIRED = 'consent_required',
  INVALID_REQUEST_URI = 'invalid_request_uri',
  INVALID_REQUEST_OBJECT = 'invalid_request_object',
  REQUEST_NOT_SUPPORTED = 'request_not_supported',
  REQUEST_URI_NOT_SUPPORTED = 'request_uri_not_supported',
  REGISTRATION_NOT_SUPPORTED = 'registration_not_supported',
}

// OAuth error message mappings
export const OAUTH_ERROR_MESSAGES = {
  [OAuthErrorCode.ACCESS_DENIED]: {
    title: 'Access Denied',
    message: 'You denied access to the application. Please try signing in again and grant the necessary permissions.',
    action: 'Try Again',
    recoverable: true,
  },
  [OAuthErrorCode.INVALID_REQUEST]: {
    title: 'Invalid Request',
    message: 'The authentication request was invalid. Please try again.',
    action: 'Try Again',
    recoverable: true,
  },
  [OAuthErrorCode.UNAUTHORIZED_CLIENT]: {
    title: 'Unauthorized Client',
    message: 'This application is not authorized to access your organization. Please contact your administrator.',
    action: 'Contact Admin',
    recoverable: false,
  },
  [OAuthErrorCode.SERVER_ERROR]: {
    title: 'Server Error',
    message: 'The authentication server encountered an error. Please try again in a few moments.',
    action: 'Try Again',
    recoverable: true,
  },
  [OAuthErrorCode.TEMPORARILY_UNAVAILABLE]: {
    title: 'Service Unavailable',
    message: 'Authentication services are temporarily unavailable. Please try again later.',
    action: 'Try Later',
    recoverable: true,
  },
  [OAuthErrorCode.INTERACTION_REQUIRED]: {
    title: 'Interaction Required',
    message: 'Additional authentication steps are required. Please try signing in again.',
    action: 'Sign In',
    recoverable: true,
  },
  [OAuthErrorCode.LOGIN_REQUIRED]: {
    title: 'Login Required',
    message: 'You need to sign in to access this application.',
    action: 'Sign In',
    recoverable: true,
  },
  [OAuthErrorCode.CONSENT_REQUIRED]: {
    title: 'Consent Required',
    message: 'You need to grant permissions to access this application.',
    action: 'Grant Permissions',
    recoverable: true,
  },
} as const

// Error severity levels for logging and handling
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

// Error context for debugging and logging
export interface ErrorContext {
  timestamp: Date
  userAgent?: string
  url?: string
  userId?: string
  sessionId?: string
  provider?: string
  additionalData?: Record<string, any>
}

// Enhanced auth error interface
export interface EnhancedAuthError extends AuthError {
  severity: ErrorSeverity
  context: ErrorContext
  isRecoverable: boolean
  retryCount?: number
  maxRetries?: number
}

/**
 * Authentication Error Handler Class
 * Provides comprehensive error handling, logging, and recovery mechanisms
 */
export class AuthErrorHandler {
  private static instance: AuthErrorHandler
  private errorLog: EnhancedAuthError[] = []
  private maxLogSize = 100

  private constructor() {}

  static getInstance(): AuthErrorHandler {
    if (!AuthErrorHandler.instance) {
      AuthErrorHandler.instance = new AuthErrorHandler()
    }
    return AuthErrorHandler.instance
  }

  /**
   * Handle authentication errors with comprehensive logging and user-friendly messages
   */
  handleError(error: any, context?: Partial<ErrorContext>): EnhancedAuthError {
    const enhancedError = this.createEnhancedError(error, context)
    this.logError(enhancedError)
    return enhancedError
  }

  /**
   * Create an enhanced error object with additional context and metadata
   */
  private createEnhancedError(error: any, context?: Partial<ErrorContext>): EnhancedAuthError {
    let authError: AuthError
    let severity: ErrorSeverity = ErrorSeverity.MEDIUM
    let isRecoverable = true

    // Determine error type and create appropriate AuthError
    if (this.isOAuthError(error)) {
      authError = this.handleOAuthError(error)
      severity = this.getOAuthErrorSeverity(error.error)
      isRecoverable = this.isOAuthErrorRecoverable(error.error)
    } else if (this.isNetworkError(error)) {
      authError = this.handleNetworkError(error)
      severity = ErrorSeverity.MEDIUM
      isRecoverable = true
    } else if (this.isConfigurationError(error)) {
      authError = this.handleConfigurationError(error)
      severity = ErrorSeverity.CRITICAL
      isRecoverable = false
    } else {
      authError = this.handleGenericError(error)
      severity = ErrorSeverity.MEDIUM
      isRecoverable = true
    }

    const enhancedError: EnhancedAuthError = {
      ...authError,
      severity,
      isRecoverable,
      context: {
        timestamp: new Date(),
        userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
        url: typeof window !== 'undefined' ? window.location.href : undefined,
        ...context,
      },
    }

    return enhancedError
  }

  /**
   * Handle OAuth-specific errors
   */
  private handleOAuthError(error: any): AuthError {
    const oauthErrorCode = error.error as OAuthErrorCode
    const errorInfo = OAUTH_ERROR_MESSAGES[oauthErrorCode]

    if (errorInfo) {
      return {
        code: AuthErrorCode.OAUTH_ERROR,
        message: errorInfo.message,
        details: {
          oauthError: oauthErrorCode,
          description: error.error_description,
          uri: error.error_uri,
        },
      }
    }

    return {
      code: AuthErrorCode.OAUTH_ERROR,
      message: AUTH_ERROR_MESSAGES[AuthErrorCode.OAUTH_ERROR].message,
      details: error,
    }
  }

  /**
   * Handle network-related errors
   */
  private handleNetworkError(error: any): AuthError {
    return {
      code: AuthErrorCode.NETWORK_ERROR,
      message: AUTH_ERROR_MESSAGES[AuthErrorCode.NETWORK_ERROR].message,
      details: {
        status: error.status,
        statusText: error.statusText,
        url: error.url,
      },
    }
  }

  /**
   * Handle configuration-related errors
   */
  private handleConfigurationError(error: any): AuthError {
    return {
      code: AuthErrorCode.CONFIGURATION_ERROR,
      message: AUTH_ERROR_MESSAGES[AuthErrorCode.CONFIGURATION_ERROR].message,
      details: error,
    }
  }

  /**
   * Handle generic authentication errors
   */
  private handleGenericError(error: any): AuthError {
    return {
      code: AuthErrorCode.OAUTH_ERROR,
      message: error.message || 'An unexpected authentication error occurred.',
      details: error,
    }
  }

  /**
   * Check if error is an OAuth error
   */
  private isOAuthError(error: any): boolean {
    return error && typeof error.error === 'string' && Object.values(OAuthErrorCode).includes(error.error as OAuthErrorCode)
  }

  /**
   * Check if error is a network error
   */
  private isNetworkError(error: any): boolean {
    return error && (
      error.name === 'NetworkError' ||
      error.code === 'NETWORK_ERROR' ||
      (error.status && error.status >= 500) ||
      error.message?.includes('fetch')
    )
  }

  /**
   * Check if error is a configuration error
   */
  private isConfigurationError(error: any): boolean {
    return error && (
      error.code === 'CONFIGURATION_ERROR' ||
      error.message?.includes('environment') ||
      error.message?.includes('configuration') ||
      error.message?.includes('Missing required')
    )
  }

  /**
   * Get severity level for OAuth errors
   */
  private getOAuthErrorSeverity(oauthError: string): ErrorSeverity {
    switch (oauthError) {
      case OAuthErrorCode.UNAUTHORIZED_CLIENT:
      case OAuthErrorCode.INVALID_SCOPE:
        return ErrorSeverity.CRITICAL
      case OAuthErrorCode.SERVER_ERROR:
      case OAuthErrorCode.TEMPORARILY_UNAVAILABLE:
        return ErrorSeverity.HIGH
      case OAuthErrorCode.ACCESS_DENIED:
      case OAuthErrorCode.CONSENT_REQUIRED:
        return ErrorSeverity.LOW
      default:
        return ErrorSeverity.MEDIUM
    }
  }

  /**
   * Check if OAuth error is recoverable
   */
  private isOAuthErrorRecoverable(oauthError: string): boolean {
    const nonRecoverableErrors = [
      OAuthErrorCode.UNAUTHORIZED_CLIENT,
      OAuthErrorCode.UNSUPPORTED_RESPONSE_TYPE,
      OAuthErrorCode.INVALID_SCOPE,
    ]
    return !nonRecoverableErrors.includes(oauthError as OAuthErrorCode)
  }

  /**
   * Log error for debugging and monitoring
   */
  private logError(error: EnhancedAuthError): void {
    // Add to in-memory log
    this.errorLog.unshift(error)
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize)
    }

    // Console logging with appropriate level
    const logLevel = this.getLogLevel(error.severity)
    const logMessage = `[AUTH ERROR] ${error.code}: ${error.message}`
    const logData = {
      error,
      context: error.context,
      details: error.details,
    }

    switch (logLevel) {
      case 'error':
        console.error(logMessage, logData)
        break
      case 'warn':
        console.warn(logMessage, logData)
        break
      default:
        console.log(logMessage, logData)
    }

    // In production, you might want to send errors to a monitoring service
    if (process.env.NODE_ENV === 'production' && error.severity === ErrorSeverity.CRITICAL) {
      this.reportToMonitoring(error)
    }
  }

  /**
   * Get appropriate log level based on error severity
   */
  private getLogLevel(severity: ErrorSeverity): 'error' | 'warn' | 'log' {
    switch (severity) {
      case ErrorSeverity.CRITICAL:
      case ErrorSeverity.HIGH:
        return 'error'
      case ErrorSeverity.MEDIUM:
        return 'warn'
      default:
        return 'log'
    }
  }

  /**
   * Report critical errors to monitoring service (placeholder)
   */
  private reportToMonitoring(error: EnhancedAuthError): void {
    // Placeholder for external monitoring service integration
    // e.g., Sentry, DataDog, etc.
    console.error('[MONITORING] Critical auth error:', error)
  }

  /**
   * Get user-friendly error message for display
   */
  getUserFriendlyMessage(error: EnhancedAuthError): {
    title: string
    message: string
    action: string
    recoverable: boolean
  } {
    // Check for OAuth-specific messages first
    if (error.details?.oauthError && OAUTH_ERROR_MESSAGES[error.details.oauthError as OAuthErrorCode]) {
      return OAUTH_ERROR_MESSAGES[error.details.oauthError as OAuthErrorCode]
    }

    // Fall back to general auth error messages
    const errorInfo = AUTH_ERROR_MESSAGES[error.code as AuthErrorCode]
    if (errorInfo) {
      return errorInfo
    }

    // Default fallback
    return {
      title: 'Authentication Error',
      message: 'An unexpected error occurred during authentication. Please try again.',
      action: 'Try Again',
      recoverable: true,
    }
  }

  /**
   * Get recent error log for debugging
   */
  getErrorLog(): EnhancedAuthError[] {
    return [...this.errorLog]
  }

  /**
   * Clear error log
   */
  clearErrorLog(): void {
    this.errorLog = []
  }

  /**
   * Get error statistics for monitoring
   */
  getErrorStats(): {
    total: number
    bySeverity: Record<ErrorSeverity, number>
    byCode: Record<string, number>
    recent: number
  } {
    const now = Date.now()
    const oneHourAgo = now - (60 * 60 * 1000)

    const stats = {
      total: this.errorLog.length,
      bySeverity: {
        [ErrorSeverity.LOW]: 0,
        [ErrorSeverity.MEDIUM]: 0,
        [ErrorSeverity.HIGH]: 0,
        [ErrorSeverity.CRITICAL]: 0,
      },
      byCode: {} as Record<string, number>,
      recent: 0,
    }

    this.errorLog.forEach(error => {
      stats.bySeverity[error.severity]++
      stats.byCode[error.code] = (stats.byCode[error.code] || 0) + 1
      
      if (error.context.timestamp.getTime() > oneHourAgo) {
        stats.recent++
      }
    })

    return stats
  }
}

// Export singleton instance
export const authErrorHandler = AuthErrorHandler.getInstance()

// Helper functions for common error scenarios
export function createTokenExpiredError(context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.TOKEN_EXPIRED,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.TOKEN_EXPIRED].message,
    details: { code: AuthErrorCode.TOKEN_EXPIRED },
    severity: ErrorSeverity.MEDIUM,
    isRecoverable: true,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  // Log the error
  authErrorHandler['logError'](enhancedError)
  
  return enhancedError
}

export function createNetworkError(error: any, context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.NETWORK_ERROR,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.NETWORK_ERROR].message,
    details: {
      status: error.status,
      statusText: error.statusText,
      url: error.url,
      originalError: error,
    },
    severity: ErrorSeverity.MEDIUM,
    isRecoverable: true,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
      additionalData: { errorType: 'network', ...context?.additionalData },
    },
  }
  
  // Log the error
  authErrorHandler['logError'](enhancedError)
  
  return enhancedError
}

export function createConfigurationError(missingVars: string[], context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.CONFIGURATION_ERROR,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.CONFIGURATION_ERROR].message,
    details: { 
      missingVars,
      originalMessage: `Missing required environment variables: ${missingVars.join(', ')}`
    },
    severity: ErrorSeverity.CRITICAL,
    isRecoverable: false,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  // Log the error
  authErrorHandler['logError'](enhancedError)
  
  return enhancedError
}

export function createCSRFError(context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.CSRF_ERROR,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.CSRF_ERROR].message,
    details: { code: AuthErrorCode.CSRF_ERROR },
    severity: ErrorSeverity.HIGH,
    isRecoverable: true,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  authErrorHandler['logError'](enhancedError)
  return enhancedError
}

export function createRateLimitError(resetTime?: number, context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.RATE_LIMIT_EXCEEDED,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.RATE_LIMIT_EXCEEDED].message,
    details: { 
      code: AuthErrorCode.RATE_LIMIT_EXCEEDED,
      resetTime: resetTime ? new Date(resetTime).toISOString() : undefined
    },
    severity: ErrorSeverity.MEDIUM,
    isRecoverable: true,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  authErrorHandler['logError'](enhancedError)
  return enhancedError
}

export function createSecurityViolationError(violation: string, context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.SECURITY_VIOLATION,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.SECURITY_VIOLATION].message,
    details: { 
      code: AuthErrorCode.SECURITY_VIOLATION,
      violation,
      timestamp: new Date().toISOString()
    },
    severity: ErrorSeverity.CRITICAL,
    isRecoverable: false,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  authErrorHandler['logError'](enhancedError)
  return enhancedError
}

export function createSessionSecurityError(reason: string, context?: Partial<ErrorContext>): EnhancedAuthError {
  const enhancedError: EnhancedAuthError = {
    code: AuthErrorCode.SESSION_SECURITY_ERROR,
    message: AUTH_ERROR_MESSAGES[AuthErrorCode.SESSION_SECURITY_ERROR].message,
    details: { 
      code: AuthErrorCode.SESSION_SECURITY_ERROR,
      reason,
      timestamp: new Date().toISOString()
    },
    severity: ErrorSeverity.HIGH,
    isRecoverable: true,
    context: {
      timestamp: new Date(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      ...context,
    },
  }
  
  authErrorHandler['logError'](enhancedError)
  return enhancedError
}