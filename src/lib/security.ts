/**
 * Security Utilities
 * 
 * This module provides security-related utilities including:
 * - CSRF protection
 * - Rate limiting
 * - Session security
 * - Token validation
 */

import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getSecurityConfig } from './config'

/**
 * CSRF Token Management
 */
export class CSRFProtection {
  private static readonly CSRF_HEADER = 'x-csrf-token'
  private static readonly CSRF_COOKIE = 'csrf-token'

  /**
   * Generate a CSRF token
   */
  static generateToken(): string {
    return crypto.randomUUID()
  }

  /**
   * Validate CSRF token from request
   */
  static validateToken(request: NextRequest): boolean {
    const securityConfig = getSecurityConfig()

    if (!securityConfig.csrfProtection) {
      return true // CSRF protection disabled
    }

    // Skip CSRF validation for GET requests
    if (request.method === 'GET') {
      return true
    }

    const headerToken = request.headers.get(this.CSRF_HEADER)
    const cookieToken = request.cookies.get(this.CSRF_COOKIE)?.value

    if (!headerToken || !cookieToken) {
      return false
    }

    return headerToken === cookieToken
  }

  /**
   * Add CSRF token to response
   */
  static addTokenToResponse(response: NextResponse): NextResponse {
    const securityConfig = getSecurityConfig()

    if (!securityConfig.csrfProtection) {
      return response
    }

    const token = this.generateToken()

    // Set CSRF token as HTTP-only cookie
    response.cookies.set(this.CSRF_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24, // 24 hours
    })

    // Also set as header for client access
    response.headers.set(this.CSRF_HEADER, token)

    return response
  }
}

/**
 * Rate Limiting
 */
interface RateLimitConfig {
  windowMs: number
  maxRequests: number
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
}

interface RateLimitEntry {
  count: number
  resetTime: number
}

export class RateLimiter {
  private static store = new Map<string, RateLimitEntry>()

  /**
   * Default rate limit configurations
   */
  private static readonly configs: Record<string, RateLimitConfig> = {
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 5, // 5 attempts per window
      skipSuccessfulRequests: true,
    },
    api: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 100, // 100 requests per minute
    },
    strict: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10, // 10 requests per minute
    }
  }

  /**
   * Check if request should be rate limited
   */
  static checkLimit(
    identifier: string,
    configName: keyof typeof this.configs = 'api'
  ): { allowed: boolean; resetTime?: number; remaining?: number } {
    const securityConfig = getSecurityConfig()

    if (!securityConfig.rateLimiting) {
      return { allowed: true }
    }

    const config = this.configs[configName]
    const now = Date.now()
    const key = `${configName}:${identifier}`

    // Clean up expired entries
    this.cleanup()

    const entry = this.store.get(key)

    if (!entry || now > entry.resetTime) {
      // Create new entry or reset expired entry
      this.store.set(key, {
        count: 1,
        resetTime: now + config.windowMs
      })

      return {
        allowed: true,
        remaining: config.maxRequests - 1,
        resetTime: now + config.windowMs
      }
    }

    if (entry.count >= config.maxRequests) {
      return {
        allowed: false,
        resetTime: entry.resetTime,
        remaining: 0
      }
    }

    // Increment counter
    entry.count++

    return {
      allowed: true,
      remaining: config.maxRequests - entry.count,
      resetTime: entry.resetTime
    }
  }

  /**
   * Clean up expired entries
   */
  private static cleanup(): void {
    const now = Date.now()

    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key)
      }
    }
  }

  /**
   * Get rate limit headers
   */
  static getRateLimitHeaders(
    identifier: string,
    configName: keyof typeof this.configs = 'api'
  ): Record<string, string> {
    const result = this.checkLimit(identifier, configName)
    const config = this.configs[configName]

    return {
      'X-RateLimit-Limit': config.maxRequests.toString(),
      'X-RateLimit-Remaining': (result.remaining || 0).toString(),
      'X-RateLimit-Reset': result.resetTime ? Math.ceil(result.resetTime / 1000).toString() : '0',
    }
  }
}

/**
 * Session Security
 */
export class SessionSecurity {
  /**
   * Validate session token security
   */
  static async validateSessionSecurity(request: NextRequest): Promise<{
    valid: boolean
    reason?: string
  }> {
    try {
      const token = await getToken({
        req: request,
        secret: process.env.NEXTAUTH_SECRET
      })

      if (!token) {
        return { valid: false, reason: 'No valid token' }
      }

      // Check token expiration
      if (token.exp && typeof token.exp === 'number' && Date.now() >= token.exp * 1000) {
        return { valid: false, reason: 'Token expired' }
      }

      // Additional security checks for guest sessions
      if (token.isGuest) {
        const securityConfig = getSecurityConfig()

        // In production, guest sessions should not be allowed
        if (process.env.NODE_ENV === 'production' && !securityConfig.csrfProtection) {
          return { valid: false, reason: 'Guest sessions not allowed in production' }
        }
      }

      return { valid: true }
    } catch (error) {
      return {
        valid: false,
        reason: error instanceof Error ? error.message : 'Token validation failed'
      }
    }
  }

  /**
   * Generate secure session configuration
   */
  static getSecureSessionConfig(isGuest: boolean = false) {
    const baseConfig = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
    }

    if (isGuest) {
      return {
        ...baseConfig,
        maxAge: process.env.NODE_ENV === 'production' ? 0 : 8 * 60 * 60, // 8 hours in dev, none in prod
      }
    }

    return {
      ...baseConfig,
      maxAge: process.env.NODE_ENV === 'production' ? 8 * 60 * 60 : 24 * 60 * 60, // 8h prod, 24h dev
    }
  }
}

/**
 * Security Headers Utility
 */
export class SecurityHeaders {
  /**
   * Get Content Security Policy
   */
  static getCSP(): string {
    const isDevelopment = process.env.NODE_ENV === 'development'

    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline'", // Relaxed for Next.js
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https: blob:",
      "connect-src 'self' https://login.microsoftonline.com https://*.microsoft.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]

    if (isDevelopment) {
      // Allow webpack dev server in development
      csp.push("connect-src 'self' ws: wss:")
    }

    return csp.join('; ')
  }

  /**
   * Apply security headers to response
   */
  static applySecurityHeaders(response: NextResponse): NextResponse {
    const securityConfig = getSecurityConfig()

    if (!securityConfig.secureHeaders) {
      return response
    }

    // Content Security Policy
    response.headers.set('Content-Security-Policy', this.getCSP())

    // Additional security headers are handled in next.config.ts
    return response
  }
}

/**
 * Input Validation and Sanitization
 */
export class InputSecurity {
  /**
   * Sanitize string input
   */
  static sanitizeString(input: string): string {
    return input
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .trim()
  }

  /**
   * Validate email format
   */
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  /**
   * Validate URL format
   */
  static isValidURL(url: string): boolean {
    try {
      const parsedUrl = new URL(url)

      // Reject dangerous protocols
      const dangerousProtocols = ['javascript:', 'data:', 'vbscript:', 'file:']
      if (dangerousProtocols.some(protocol => parsedUrl.protocol === protocol)) {
        return false
      }

      return true
    } catch {
      return false
    }
  }

  /**
   * Validate callback URL for OAuth
   */
  static isValidCallbackURL(url: string, allowedDomains: string[]): boolean {
    if (!this.isValidURL(url)) {
      return false
    }

    try {
      const parsedURL = new URL(url)

      // Check if domain is in allowed list
      return allowedDomains.some(domain =>
        parsedURL.hostname === domain ||
        parsedURL.hostname.endsWith(`.${domain}`)
      )
    } catch {
      return false
    }
  }
}

/**
 * Security middleware factory
 */
export function createSecurityMiddleware() {
  return async (request: NextRequest) => {
    const response = NextResponse.next()

    // Apply CSRF protection
    if (!CSRFProtection.validateToken(request)) {
      return new NextResponse('CSRF token validation failed', { status: 403 })
    }

    // Apply rate limiting
    const clientIP = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    const rateLimitResult = RateLimiter.checkLimit(clientIP)

    if (!rateLimitResult.allowed) {
      const rateLimitResponse = new NextResponse('Rate limit exceeded', { status: 429 })

      // Add rate limit headers
      const headers = RateLimiter.getRateLimitHeaders(clientIP)
      Object.entries(headers).forEach(([key, value]) => {
        rateLimitResponse.headers.set(key, value)
      })

      return rateLimitResponse
    }

    // Add CSRF token to response
    CSRFProtection.addTokenToResponse(response)

    // Apply security headers
    SecurityHeaders.applySecurityHeaders(response)

    // Add rate limit headers to successful responses
    const rateLimitHeaders = RateLimiter.getRateLimitHeaders(clientIP)
    Object.entries(rateLimitHeaders).forEach(([key, value]) => {
      response.headers.set(key, value)
    })

    return response
  }
}