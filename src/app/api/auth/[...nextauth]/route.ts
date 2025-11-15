import NextAuth from "next-auth"
import { authOptions } from "@/lib/auth"
import { AuthErrorCode } from "@/lib/auth-types"

// Create the NextAuth handler
const handler = NextAuth(authOptions)

// Export named handlers for App Router
export { handler as GET, handler as POST }

// Error handling wrapper for OAuth callbacks
export async function handleAuthError(error: any, req: Request): Promise<Response> {
  console.error("Authentication error:", error)
  
  // Determine error type and create appropriate response
  let errorCode: AuthErrorCode
  let errorMessage: string
  
  if (error.type === 'OAuthAccountNotLinked') {
    errorCode = AuthErrorCode.OAUTH_ERROR
    errorMessage = 'Account linking failed. Please try signing in again.'
  } else if (error.type === 'OAuthCallback') {
    errorCode = AuthErrorCode.OAUTH_ERROR
    errorMessage = 'OAuth callback failed. Please check your configuration.'
  } else if (error.type === 'AccessDenied') {
    errorCode = AuthErrorCode.OAUTH_ERROR
    errorMessage = 'Access denied. You may not have permission to access this application.'
  } else if (error.name === 'TokenError') {
    errorCode = AuthErrorCode.TOKEN_EXPIRED
    errorMessage = 'Token validation failed. Please sign in again.'
  } else if (error.name === 'NetworkError') {
    errorCode = AuthErrorCode.NETWORK_ERROR
    errorMessage = 'Network error occurred. Please check your connection and try again.'
  } else {
    errorCode = AuthErrorCode.OAUTH_ERROR
    errorMessage = 'An unexpected error occurred during authentication.'
  }
  
  // Redirect to sign-in page with error
  const url = new URL('/signin', req.url)
  url.searchParams.set('error', errorCode)
  url.searchParams.set('message', errorMessage)
  
  return Response.redirect(url.toString())
}

// Custom error handling for OAuth failures
export async function middleware(req: Request) {
  try {
    // Validate callback URL to prevent open redirect attacks
    if (req.url.includes('callback')) {
      const url = new URL(req.url)
      const callbackUrl = url.searchParams.get('callbackUrl')
      
      if (callbackUrl) {
        const callbackURL = new URL(callbackUrl, req.url)
        const requestURL = new URL(req.url)
        
        // Only allow same-origin callbacks
        if (callbackURL.origin !== requestURL.origin) {
          console.warn(`Blocked external callback URL: ${callbackUrl}`)
          return Response.redirect(new URL('/signin?error=invalid_callback', req.url))
        }
      }
    }
    
    return null // Continue with normal processing
  } catch (error) {
    return handleAuthError(error, req)
  }
}