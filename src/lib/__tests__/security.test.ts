import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { 
  CSRFProtection, 
  RateLimiter, 
  SessionSecurity, 
  SecurityHeaders,
  InputSecurity 
} from '../security'

// Mock the config module
vi.mock('../config', () => ({
  getSecurityConfig: vi.fn(() => ({
    csrfProtection: true,
    secureHeaders: true,
    rateLimiting: true,
  }))
}))

describe('Security Utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('CSRFProtection', () => {
    it('should generate a valid CSRF token', () => {
      const token = CSRFProtection.generateToken()
      expect(token).toBeTruthy()
      expect(typeof token).toBe('string')
      expect(token.length).toBeGreaterThan(0)
    })

    it('should validate CSRF token correctly', () => {
      const token = 'test-csrf-token'
      
      // Mock request with matching header and cookie
      const request = new NextRequest('http://localhost:3000/api/test', {
        method: 'POST',
        headers: {
          'x-csrf-token': token,
          'cookie': `csrf-token=${token}`,
        },
      })
      
      const isValid = CSRFProtection.validateToken(request)
      expect(isValid).toBe(true)
    })

    it('should reject mismatched CSRF tokens', () => {
      // Mock request with mismatched header and cookie
      const request = new NextRequest('http://localhost:3000/api/test', {
        method: 'POST',
        headers: {
          'x-csrf-token': 'header-token',
          'cookie': 'csrf-token=cookie-token',
        },
      })
      
      const isValid = CSRFProtection.validateToken(request)
      expect(isValid).toBe(false)
    })

    it('should allow GET requests without CSRF token', () => {
      const request = new NextRequest('http://localhost:3000/api/test', {
        method: 'GET',
      })
      
      const isValid = CSRFProtection.validateToken(request)
      expect(isValid).toBe(true)
    })
  })

  describe('RateLimiter', () => {
    beforeEach(() => {
      // Clear the rate limiter store
      RateLimiter['store'].clear()
    })

    it('should allow requests within rate limit', () => {
      const result = RateLimiter.checkLimit('test-ip', 'api')
      
      expect(result.allowed).toBe(true)
      expect(result.remaining).toBeDefined()
      expect(result.resetTime).toBeDefined()
    })

    it('should block requests exceeding rate limit', () => {
      const identifier = 'test-ip'
      
      // Make requests up to the limit
      for (let i = 0; i < 100; i++) {
        RateLimiter.checkLimit(identifier, 'api')
      }
      
      // Next request should be blocked
      const result = RateLimiter.checkLimit(identifier, 'api')
      expect(result.allowed).toBe(false)
      expect(result.remaining).toBe(0)
    })

    it('should reset rate limit after window expires', () => {
      const identifier = 'test-ip'
      
      // Exhaust rate limit
      for (let i = 0; i < 100; i++) {
        RateLimiter.checkLimit(identifier, 'api')
      }
      
      // Manually expire the entry
      const store = RateLimiter['store']
      const entry = store.get(`api:${identifier}`)
      if (entry) {
        entry.resetTime = Date.now() - 1000 // Expired 1 second ago
      }
      
      // Should allow requests again
      const result = RateLimiter.checkLimit(identifier, 'api')
      expect(result.allowed).toBe(true)
    })

    it('should provide correct rate limit headers', () => {
      const headers = RateLimiter.getRateLimitHeaders('test-ip', 'api')
      
      expect(headers['X-RateLimit-Limit']).toBe('100')
      expect(headers['X-RateLimit-Remaining']).toBeDefined()
      expect(headers['X-RateLimit-Reset']).toBeDefined()
    })
  })

  describe('SecurityHeaders', () => {
    it('should generate valid CSP header', () => {
      const csp = SecurityHeaders.getCSP()
      
      expect(csp).toContain("default-src 'self'")
      expect(csp).toContain("frame-ancestors 'none'")
      expect(csp).toContain("base-uri 'self'")
    })
  })

  describe('InputSecurity', () => {
    it('should sanitize string input', () => {
      const input = '<script>alert("xss")</script>Hello World'
      const sanitized = InputSecurity.sanitizeString(input)
      
      expect(sanitized).not.toContain('<script>')
      expect(sanitized).not.toContain('</script>')
      expect(sanitized).toContain('Hello World')
    })

    it('should validate email format', () => {
      expect(InputSecurity.isValidEmail('test@example.com')).toBe(true)
      expect(InputSecurity.isValidEmail('invalid-email')).toBe(false)
      expect(InputSecurity.isValidEmail('test@')).toBe(false)
      expect(InputSecurity.isValidEmail('@example.com')).toBe(false)
    })

    it('should validate URL format', () => {
      expect(InputSecurity.isValidURL('https://example.com')).toBe(true)
      expect(InputSecurity.isValidURL('http://localhost:3000')).toBe(true)
      expect(InputSecurity.isValidURL('invalid-url')).toBe(false)
      expect(InputSecurity.isValidURL('javascript:alert(1)')).toBe(false)
    })

    it('should validate callback URLs against allowed domains', () => {
      const allowedDomains = ['example.com', 'localhost']
      
      expect(InputSecurity.isValidCallbackURL(
        'https://example.com/callback', 
        allowedDomains
      )).toBe(true)
      
      expect(InputSecurity.isValidCallbackURL(
        'http://localhost:3000/callback', 
        allowedDomains
      )).toBe(true)
      
      expect(InputSecurity.isValidCallbackURL(
        'https://malicious.com/callback', 
        allowedDomains
      )).toBe(false)
    })
  })

  describe('SessionSecurity', () => {
    it('should generate secure session configuration', () => {
      const config = SessionSecurity.getSecureSessionConfig(false)
      
      expect(config.httpOnly).toBe(true)
      expect(config.sameSite).toBe('strict')
      expect(config.maxAge).toBeDefined()
    })

    it('should handle guest session configuration', () => {
      const guestConfig = SessionSecurity.getSecureSessionConfig(true)
      const regularConfig = SessionSecurity.getSecureSessionConfig(false)
      
      expect(guestConfig.httpOnly).toBe(true)
      expect(guestConfig.sameSite).toBe('strict')
      
      // In development, guest sessions should have shorter duration
      if (process.env.NODE_ENV === 'development') {
        expect(guestConfig.maxAge).toBeLessThanOrEqual(regularConfig.maxAge!)
      }
    })
  })
})