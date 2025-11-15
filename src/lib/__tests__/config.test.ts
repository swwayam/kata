import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { 
  getConfig, 
  validateConfig, 
  getEnvironmentConfig, 
  isFeatureEnabled,
  getSecurityConfig,
  getSessionConfig,
  ConfigurationError,
  requireValidConfig
} from '../config'

// Mock environment variables
const originalEnv = process.env

describe('Configuration System', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  describe('validateConfig', () => {
    it('should pass validation with all required variables in development', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret-32-characters-long'

      const result = validateConfig()
      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should fail validation with missing NEXTAUTH_URL', () => {
      process.env.NODE_ENV = 'development'
      delete process.env.NEXTAUTH_URL
      process.env.NEXTAUTH_SECRET = 'test-secret-32-characters-long'

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Missing required environment variable: NEXTAUTH_URL')
    })

    it('should fail validation with missing NEXTAUTH_SECRET', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      delete process.env.NEXTAUTH_SECRET

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Missing required environment variable: NEXTAUTH_SECRET')
    })

    it('should require Azure AD configuration in production', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'https://example.com'
      process.env.NEXTAUTH_SECRET = 'production-secret-32-characters-long'

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Missing required environment variable: AZURE_AD_CLIENT_ID')
      expect(result.errors).toContain('Missing required environment variable: AZURE_AD_CLIENT_SECRET')
      expect(result.errors).toContain('Missing required environment variable: AZURE_AD_TENANT_ID')
    })

    it('should validate NEXTAUTH_URL format', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'invalid-url'
      process.env.NEXTAUTH_SECRET = 'test-secret-32-characters-long'

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('NEXTAUTH_URL must be a valid URL')
    })

    it('should validate NEXTAUTH_SECRET length in production', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'https://example.com'
      process.env.NEXTAUTH_SECRET = 'short'
      process.env.AZURE_AD_CLIENT_ID = '12345678-1234-5678-9abc-123456789012'
      process.env.AZURE_AD_CLIENT_SECRET = 'secret'
      process.env.AZURE_AD_TENANT_ID = '87654321-4321-8765-cba9-210987654321'

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('NEXTAUTH_SECRET must be at least 32 characters in production')
    })

    it('should validate Azure AD GUID format', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'https://example.com'
      process.env.NEXTAUTH_SECRET = 'production-secret-32-characters-long'
      process.env.AZURE_AD_CLIENT_ID = 'invalid-guid'
      process.env.AZURE_AD_CLIENT_SECRET = 'secret'
      process.env.AZURE_AD_TENANT_ID = 'invalid-guid'

      const result = validateConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('AZURE_AD_CLIENT_ID must be a valid GUID')
      expect(result.errors).toContain('AZURE_AD_TENANT_ID must be a valid GUID')
    })

    it('should warn about placeholder values', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'your-secret-here'

      const result = validateConfig()
      expect(result.warnings).toContain('Environment variable NEXTAUTH_SECRET appears to use placeholder value')
    })
  })

  describe('getConfig', () => {
    it('should return development configuration', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret-32-characters-long'

      const config = getConfig()
      expect(config.features.guestAccess).toBe(true)
      expect(config.features.debug).toBe(true)
      expect(config.security.rateLimiting).toBe(false)
    })

    it('should return production configuration', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'https://example.com'
      process.env.NEXTAUTH_SECRET = 'production-secret-32-characters-long'
      process.env.AZURE_AD_CLIENT_ID = '12345678-1234-5678-9abc-123456789012'
      process.env.AZURE_AD_CLIENT_SECRET = 'secret'
      process.env.AZURE_AD_TENANT_ID = '87654321-4321-8765-cba9-210987654321'

      const config = getConfig()
      expect(config.features.guestAccess).toBe(false)
      expect(config.features.debug).toBe(false)
      expect(config.security.rateLimiting).toBe(true)
      expect(config.security.secureHeaders).toBe(true)
    })

    it('should throw in production with invalid configuration', () => {
      process.env.NODE_ENV = 'production'
      delete process.env.NEXTAUTH_URL

      expect(() => getConfig()).toThrow()
    })
  })

  describe('getEnvironmentConfig', () => {
    it('should return environment-specific configuration', () => {
      process.env.NODE_ENV = 'development'
      
      const envConfig = getEnvironmentConfig()
      expect(envConfig.environment).toBe('development')
      expect(envConfig.features.guestAccess).toBe(true)
    })
  })

  describe('isFeatureEnabled', () => {
    it('should return correct feature status', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'

      expect(isFeatureEnabled('guestAccess')).toBe(true)
      expect(isFeatureEnabled('debug')).toBe(true)
    })
  })

  describe('getSecurityConfig', () => {
    it('should return security configuration', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'

      const securityConfig = getSecurityConfig()
      expect(securityConfig.csrfProtection).toBe(true)
      expect(securityConfig.secureHeaders).toBe(false)
      expect(securityConfig.rateLimiting).toBe(false)
    })
  })

  describe('getSessionConfig', () => {
    it('should return regular session configuration', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'

      const sessionConfig = getSessionConfig(false)
      expect(sessionConfig.maxAge).toBe(24 * 60 * 60) // 24 hours
    })

    it('should return guest session configuration', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'

      const sessionConfig = getSessionConfig(true)
      expect(sessionConfig.maxAge).toBe(8 * 60 * 60) // 8 hours
    })

    it('should not allow guest sessions in production', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'https://example.com'
      process.env.NEXTAUTH_SECRET = 'production-secret-32-characters-long'
      process.env.AZURE_AD_CLIENT_ID = '12345678-1234-5678-9abc-123456789012'
      process.env.AZURE_AD_CLIENT_SECRET = 'secret'
      process.env.AZURE_AD_TENANT_ID = '87654321-4321-8765-cba9-210987654321'

      const sessionConfig = getSessionConfig(true)
      expect(sessionConfig.maxAge).toBe(8 * 60 * 60) // Falls back to regular session
    })
  })

  describe('requireValidConfig', () => {
    it('should return config when valid', () => {
      process.env.NODE_ENV = 'development'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret-32-characters-long'

      expect(() => requireValidConfig()).not.toThrow()
    })

    it('should throw ConfigurationError when invalid', () => {
      process.env.NODE_ENV = 'development'
      delete process.env.NEXTAUTH_URL

      expect(() => requireValidConfig()).toThrow(ConfigurationError)
    })
  })
})