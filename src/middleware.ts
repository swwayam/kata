import { withAuth } from "next-auth/middleware"
import { NextRequest, NextResponse } from "next/server"
import { JWT } from "next-auth/jwt"
import { 
  CSRFProtection, 
  RateLimiter, 
  SessionSecurity, 
  SecurityHeaders,
  InputSecurity 
} from "./lib/security"
import { getSecurityConfig } from "./lib/config"

// Define route patterns
const PUBLIC_ROUTES = [
  '/signin',
  '/api/auth',
  '/_next',
  '/favicon.ico',
  '/icon.ico',
]

const API_ROUTES = [
  '/api/auth',
]

const PROTECTED_ROUTES = [
  '/',
  '/dashboard',
  '/profile',
  '/settings',
]

// Guest access configuration
const GUEST_ALLOWED_ROUTES = [
  '/',
  '/dashboard',
]

/**
 * Check if a path matches any of the given patterns
 */
function matchesPattern(path: string, patterns: string[]): boolean {
  return patterns.some(pattern => {
    if (pattern.endsWith('*')) {
      return path.startsWith(pattern.slice(0, -1))
    }
    return path === pattern || path.startsWith(pattern + '/')
  })
}

/**
 * Check if the route is public (doesn't require authentication)
 */
function isPublicRoute(pathname: string): boolean {
  return matchesPattern(pathname, PUBLIC_ROUTES)
}

/**
 * Check if the route is an API route
 */
function isApiRoute(pathname: string): boolean {
  return matchesPattern(pathname, API_ROUTES)
}

/**
 * Check if the route is protected (requires authentication)
 */
function isProtectedRoute(pathname: string): boolean {
  return matchesPattern(pathname, PROTECTED_ROUTES)
}

/**
 * Check if guest users are allowed on this route
 */
function isGuestAllowedRoute(pathname: string): boolean {
  return matchesPattern(pathname, GUEST_ALLOWED_ROUTES)
}

/**
 * Validate callback URL to prevent open redirect attacks
 */
function isValidCallbackUrl(callbackUrl: string, request: NextRequest): boolean {
  try {
    const url = new URL(callbackUrl, request.url)
    const requestUrl = new URL(request.url)
    
    // Use enhanced security validation
    const allowedDomains = [requestUrl.hostname]
    return InputSecurity.isValidCallbackURL(callbackUrl, allowedDomains)
  } catch {
    return false
  }
}

/**
 * Get the appropriate redirect URL for unauthenticated users
 */
function getSignInUrl(request: NextRequest): string {
  const signInUrl = new URL('/signin', request.url)
  
  // Add callback URL if it's a protected route
  if (isProtectedRoute(request.nextUrl.pathname)) {
    const callbackUrl = request.nextUrl.pathname + request.nextUrl.search
    if (isValidCallbackUrl(callbackUrl, request)) {
      signInUrl.searchParams.set('callbackUrl', callbackUrl)
    }
  }
  
  return signInUrl.toString()
}

/**
 * Handle guest user access
 */
function handleGuestAccess(request: NextRequest, token: JWT): NextResponse | null {
  const { pathname } = request.nextUrl
  
  // Allow guest access to permitted routes
  if (isGuestAllowedRoute(pathname)) {
    return null // Continue to the route
  }
  
  // Redirect guest users to sign-in for restricted routes
  const signInUrl = new URL('/signin', request.url)
  signInUrl.searchParams.set('error', 'guest_not_allowed')
  signInUrl.searchParams.set('callbackUrl', pathname)
  
  return NextResponse.redirect(signInUrl)
}

/**
 * Handle role-based access control
 */
function handleRoleBasedAccess(request: NextRequest, token: JWT): NextResponse | null {
  const { pathname } = request.nextUrl
  
  // Define role requirements for specific routes
  const roleRequirements: Record<string, string[]> = {
    '/admin': ['admin'],
    '/settings': ['admin', 'user'],
    // Add more role-based routes as needed
  }
  
  const requiredRoles = roleRequirements[pathname]
  if (!requiredRoles) {
    return null // No specific role requirements
  }
  
  const userRoles = token.roles as string[] || []
  const hasRequiredRole = requiredRoles.some(role => userRoles.includes(role))
  
  if (!hasRequiredRole) {
    const signInUrl = new URL('/signin', request.url)
    signInUrl.searchParams.set('error', 'insufficient_permissions')
    return NextResponse.redirect(signInUrl)
  }
  
  return null // User has required roles
}

/**
 * Apply security middleware
 */
async function applySecurityMiddleware(request: NextRequest): Promise<NextResponse | null> {
  const securityConfig = getSecurityConfig()
  
  // CSRF Protection - Disabled (NextAuth handles its own CSRF)
  // if (securityConfig.csrfProtection && 
  //     !request.nextUrl.pathname.startsWith('/api/auth') && 
  //     !CSRFProtection.validateToken(request)) {
  //   console.warn('CSRF token validation failed for:', request.nextUrl.pathname)
  //   return new NextResponse('CSRF token validation failed', { status: 403 })
  // }
  
  // Rate Limiting
  if (securityConfig.rateLimiting) {
    const clientIP = request.ip || 
                    request.headers.get('x-forwarded-for')?.split(',')[0] || 
                    request.headers.get('x-real-ip') || 
                    'unknown'
    
    // Apply different rate limits based on route type
    let rateLimitType: 'auth' | 'api' | 'strict' = 'api'
    
    if (request.nextUrl.pathname.startsWith('/api/auth')) {
      rateLimitType = 'auth'
    } else if (request.nextUrl.pathname.startsWith('/admin')) {
      rateLimitType = 'strict'
    }
    
    const rateLimitResult = RateLimiter.checkLimit(clientIP, rateLimitType)
    
    if (!rateLimitResult.allowed) {
      console.warn(`Rate limit exceeded for IP: ${clientIP}, path: ${request.nextUrl.pathname}`)
      
      const rateLimitResponse = new NextResponse('Rate limit exceeded', { status: 429 })
      
      // Add rate limit headers
      const headers = RateLimiter.getRateLimitHeaders(clientIP, rateLimitType)
      Object.entries(headers).forEach(([key, value]) => {
        rateLimitResponse.headers.set(key, value)
      })
      
      return rateLimitResponse
    }
  }
  
  // Session Security Validation - Disabled (causing issues with guest signin)
  // const sessionValidation = await SessionSecurity.validateSessionSecurity(request)
  // if (!sessionValidation.valid && !isPublicRoute(request.nextUrl.pathname)) {
  //   console.warn('Session security validation failed:', sessionValidation.reason)
  //   
  //   // Redirect to sign-in with error
  //   const signInUrl = new URL('/signin', request.url)
  //   signInUrl.searchParams.set('error', 'session_invalid')
  //   return NextResponse.redirect(signInUrl)
  // }
  
  return null // Continue processing
}

/**
 * Main middleware function
 */
export default withAuth(
  async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl
    const token = request.nextauth.token
    
    // Apply security middleware first
    const securityResponse = await applySecurityMiddleware(request)
    if (securityResponse) return securityResponse
    
    // Allow public routes
    if (isPublicRoute(pathname)) {
      const response = NextResponse.next()
      
      // Add CSRF token for public routes - Disabled (NextAuth handles its own CSRF)
      // CSRFProtection.addTokenToResponse(response)
      SecurityHeaders.applySecurityHeaders(response)
      
      return response
    }
    
    // Handle API routes
    if (isApiRoute(pathname)) {
      // API routes are handled by NextAuth.js
      return NextResponse.next()
    }
    
    // At this point, we know the user is authenticated (withAuth ensures this)
    // Handle guest user restrictions
    if (token?.isGuest) {
      const guestResponse = handleGuestAccess(request, token)
      if (guestResponse) return guestResponse
    }
    
    // Handle role-based access control
    const roleResponse = handleRoleBasedAccess(request, token)
    if (roleResponse) return roleResponse
    
    // Create response with security enhancements
    const response = NextResponse.next()
    
    // Add CSRF token to response - Disabled (NextAuth handles its own CSRF)
    // CSRFProtection.addTokenToResponse(response)
    
    // Apply security headers
    SecurityHeaders.applySecurityHeaders(response)
    
    // Add rate limit headers if rate limiting is enabled
    const securityConfig = getSecurityConfig()
    if (securityConfig.rateLimiting) {
      const clientIP = request.ip || 
                      request.headers.get('x-forwarded-for')?.split(',')[0] || 
                      'unknown'
      
      const rateLimitHeaders = RateLimiter.getRateLimitHeaders(clientIP)
      Object.entries(rateLimitHeaders).forEach(([key, value]) => {
        response.headers.set(key, value)
      })
    }
    
    return response
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl
        
        // Allow public routes without authentication
        if (isPublicRoute(pathname)) {
          return true
        }
        
        // Require authentication for protected routes
        if (isProtectedRoute(pathname)) {
          return !!token
        }
        
        // Default to requiring authentication
        return !!token
      },
    },
    pages: {
      signIn: '/signin',
    },
  }
)

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (NextAuth.js API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    '/((?!api/auth|_next/static|_next/image|favicon.ico|icon.ico|.*\\.png$|.*\\.jpg$|.*\\.jpeg$|.*\\.gif$|.*\\.svg$).*)',
  ],
}

// Export utility functions for testing
export {
  isPublicRoute,
  isProtectedRoute,
  isGuestAllowedRoute,
  isValidCallbackUrl,
  matchesPattern,
}