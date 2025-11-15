import { describe, it, expect, beforeEach } from 'vitest'
import { validateAuthConfig, isGuestAccessEnabled, getSessionConfig } from '../auth'
import { shouldEnableGuestAccess, createGuestUser, GuestAuthUtils } from '../guest-auth'

describe('Authentication Configuration', () => {
  beforeEach(() => {
    // Reset environment variables
    delete process.env.NEXTAUTH_URL
    delete process.env.NEXTAUTH_SECRET
    delete process.env.AZURE_AD_CLIENT_ID
    delete process.env.AZURE_AD_CLIENT_SECRET
    delete process.env.AZURE_AD_TENANT_ID
    delete process.env.GUEST_AUTH_ENABLED
  })

  describe('validateAuthConfig', () => {
    it('should return valid when all required env vars are set', () => {
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'
      process.env.NODE_ENV = 'development'

      const result = validateAuthConfig()
      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('should return invalid when required env vars are missing', () => {
      const result = validateAuthConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('should require Azure AD config in production', () => {
      process.env.NODE_ENV = 'production'
      process.env.NEXTAUTH_URL = 'http://localhost:9002'
      process.env.NEXTAUTH_SECRET = 'test-secret'

      const result = validateAuthConfig()
      expect(result.isValid).toBe(false)
      expect(result.errors.some(error => error.includes('AZURE_AD_CLIENT_ID'))).toBe(true)
    })
  })

  describe('Guest Authentication', () => {
    it('should enable guest access in development by default', () => {
      process.env.NODE_ENV = 'development'
      expect(shouldEnableGuestAccess()).toBe(true)
      expect(isGuestAccessEnabled()).toBe(true)
    })

    it('should disable guest access in production by default', () => {
      process.env.NODE_ENV = 'production'
      expect(shouldEnableGuestAccess()).toBe(false)
    })

    it('should allow explicit guest access control', () => {
      process.env.NODE_ENV = 'development'
      process.env.GUEST_AUTH_ENABLED = 'false'
      expect(shouldEnableGuestAccess()).toBe(false)

      process.env.NODE_ENV = 'production'
      process.env.GUEST_AUTH_ENABLED = 'true'
      expect(shouldEnableGuestAccess()).toBe(true)
    })

    it('should create guest user with correct properties', () => {
      process.env.NODE_ENV = 'development'
      const guestUser = createGuestUser('default')
      
      expect(guestUser.isGuest).toBe(true)
      expect(guestUser.id).toBe('guest-user')
      expect(guestUser.email).toBe('guest@katalyst.dev')
      expect(guestUser.name).toBe('Guest User')
      expect(guestUser.tenantId).toBeUndefined()
    })

    it('should create different guest user types', () => {
      process.env.NODE_ENV = 'development'
      
      const demoUser = GuestAuthUtils.createDemoUser()
      expect(demoUser.id).toBe('demo-user')
      expect(demoUser.email).toBe('demo@katalyst.dev')

      const testUser = GuestAuthUtils.createTestUser()
      expect(testUser.id).toBe('test-user')
      expect(testUser.email).toBe('test@katalyst.dev')
    })
  })

  describe('Session Configuration', () => {
    it('should return different session config for guest users', () => {
      const regularConfig = getSessionConfig(false)
      const guestConfig = getSessionConfig(true)

      expect(regularConfig.maxAge).toBe(24 * 60 * 60) // 24 hours
      expect(guestConfig.maxAge).toBe(8 * 60 * 60) // 8 hours (default guest)
    })
  })
})