import { describe, it, expect, beforeEach } from 'vitest'
import { authErrorHandler, AuthErrorHandler, createTokenExpiredError, createNetworkError, createConfigurationError } from '../auth-error-handler'
import { AuthErrorCode } from '../auth-types'

describe('AuthErrorHandler', () => {
  beforeEach(() => {
    // Clear error log before each test
    authErrorHandler.clearErrorLog()
  })

  describe('Error Handling', () => {
    it('should handle OAuth errors correctly', () => {
      const oauthError = {
        error: 'access_denied',
        error_description: 'User denied access',
      }

      const enhancedError = authErrorHandler.handleError(oauthError)

      expect(enhancedError.code).toBe(AuthErrorCode.OAUTH_ERROR)
      expect(enhancedError.message).toContain('denied access')
      expect(enhancedError.isRecoverable).toBe(true)
      expect(enhancedError.details.oauthError).toBe('access_denied')
    })

    it('should handle network errors correctly', () => {
      const networkError = {
        name: 'NetworkError',
        message: 'Failed to fetch',
        status: 500,
      }

      const enhancedError = authErrorHandler.handleError(networkError)

      expect(enhancedError.code).toBe(AuthErrorCode.NETWORK_ERROR)
      expect(enhancedError.isRecoverable).toBe(true)
      expect(enhancedError.details.status).toBe(500)
    })

    it('should handle configuration errors correctly', () => {
      const configError = {
        code: 'CONFIGURATION_ERROR',
        message: 'Missing required environment variables: AZURE_AD_CLIENT_ID',
      }

      const enhancedError = authErrorHandler.handleError(configError)

      expect(enhancedError.code).toBe(AuthErrorCode.CONFIGURATION_ERROR)
      expect(enhancedError.isRecoverable).toBe(false)
      expect(enhancedError.severity).toBe('critical')
    })
  })

  describe('User-Friendly Messages', () => {
    it('should provide user-friendly messages for OAuth errors', () => {
      const oauthError = {
        error: 'access_denied',
        error_description: 'User denied access',
      }

      const enhancedError = authErrorHandler.handleError(oauthError)
      const userMessage = authErrorHandler.getUserFriendlyMessage(enhancedError)

      expect(userMessage.title).toBe('Access Denied')
      expect(userMessage.message).toContain('denied access')
      expect(userMessage.recoverable).toBe(true)
    })

    it('should provide user-friendly messages for network errors', () => {
      const networkError = {
        name: 'NetworkError',
        message: 'Failed to fetch',
      }

      const enhancedError = authErrorHandler.handleError(networkError)
      const userMessage = authErrorHandler.getUserFriendlyMessage(enhancedError)

      expect(userMessage.title).toBe('Connection Error')
      expect(userMessage.message).toContain('internet connection')
      expect(userMessage.recoverable).toBe(true)
    })
  })

  describe('Error Logging', () => {
    it('should log errors to memory', () => {
      const error = { message: 'Test error' }
      authErrorHandler.handleError(error)

      const errorLog = authErrorHandler.getErrorLog()
      expect(errorLog).toHaveLength(1)
      expect(errorLog[0].message).toBe('Test error')
    })

    it('should provide error statistics', () => {
      // Create different types of errors
      authErrorHandler.handleError({ error: 'access_denied' })
      authErrorHandler.handleError({ name: 'NetworkError' })
      authErrorHandler.handleError({ code: 'CONFIGURATION_ERROR' })

      const stats = authErrorHandler.getErrorStats()
      expect(stats.total).toBe(3)
      expect(stats.byCode[AuthErrorCode.OAUTH_ERROR]).toBe(1)
      expect(stats.byCode[AuthErrorCode.NETWORK_ERROR]).toBe(1)
      expect(stats.byCode[AuthErrorCode.CONFIGURATION_ERROR]).toBe(1)
    })
  })

  describe('Helper Functions', () => {
    it('should create token expired error', () => {
      const error = createTokenExpiredError({ userId: 'test-user' })

      expect(error.code).toBe(AuthErrorCode.TOKEN_EXPIRED)
      expect(error.context.userId).toBe('test-user')
    })

    it('should create network error', () => {
      const originalError = new Error('Network failed')
      const error = createNetworkError(originalError, { url: 'https://example.com' })

      expect(error.code).toBe(AuthErrorCode.NETWORK_ERROR)
      expect(error.context.url).toBe('https://example.com')
    })

    it('should create configuration error', () => {
      const missingVars = ['AZURE_AD_CLIENT_ID', 'AZURE_AD_CLIENT_SECRET']
      const error = createConfigurationError(missingVars)

      expect(error.code).toBe(AuthErrorCode.CONFIGURATION_ERROR)
      expect(error.details.missingVars).toEqual(missingVars)
    })
  })
})