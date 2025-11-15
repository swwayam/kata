import { NextAuthOptions } from "next-auth"
import AzureADProvider from "next-auth/providers/azure-ad"
import CredentialsProvider from "next-auth/providers/credentials"

import { JWT } from "next-auth/jwt"
import { Session } from "next-auth"
import { AuthErrorCode } from "./auth-types"
import {
  shouldEnableGuestAccess,
  createGuestUser,
  validateGuestSession,
  logGuestAccessStatus
} from "./guest-auth"
import { authErrorHandler } from "./auth-error-handler"
import { getConfig, validateConfig, getSessionConfig, isFeatureEnabled } from "./config"

// Validate configuration on module load (skip during build or with placeholders)
const hasPlaceholderValues = process.env.AZURE_AD_CLIENT_ID?.includes('your-azure') ||
  process.env.AZURE_AD_CLIENT_ID?.includes('0000') ||
  process.env.NEXTAUTH_SECRET?.includes('development-secret')
const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build'
const isClientSide = typeof window !== 'undefined'

// Only validate on server side and not during build
if (!isBuildTime && !isClientSide) {
  const configValidation = validateConfig()
  if (!configValidation.isValid) {
    console.error('Authentication configuration validation failed:', configValidation.errors)
    if (process.env.NODE_ENV === 'production' && !hasPlaceholderValues) {
      throw new Error(`Configuration validation failed: ${configValidation.errors.join(', ')}`)
    }
  }

  if (configValidation.warnings.length > 0) {
    console.warn('Authentication configuration warnings:', configValidation.warnings)
  }
}

// Get validated configuration (with build-time and client-side safety)
const config = (isBuildTime || isClientSide) ? {
  azureAd: {
    clientId: process.env.AZURE_AD_CLIENT_ID || '',
    clientSecret: process.env.AZURE_AD_CLIENT_SECRET || '',
    tenantId: process.env.AZURE_AD_TENANT_ID || '',
  },
  session: { maxAge: 24 * 60 * 60, updateAge: 60 * 60 },
  features: { debug: process.env.NODE_ENV === 'development', guestAccess: process.env.NODE_ENV === 'development' },
} : getConfig()

// Azure AD OAuth configuration
const azureADConfig = {
  clientId: config.azureAd.clientId,
  clientSecret: config.azureAd.clientSecret,
  tenantId: config.azureAd.tenantId,
  authorization: {
    params: {
      scope: "openid profile email User.Read",
      response_type: "code",
      response_mode: "query",
    },
  },
}

// Log guest access status in development
if (isFeatureEnabled('debug')) {
  logGuestAccessStatus()
}

// Build providers array
const providers: any[] = [
  // Azure AD OAuth provider
  AzureADProvider({
    ...azureADConfig,
    profile(profile: any) {
      return {
        id: profile.oid || profile.sub,
        email: profile.email,
        name: profile.name,
        image: profile.picture,
        tenantId: profile.tid,
        isGuest: false,
      }
    },
  }),
]

// Add guest provider if enabled
const guestAccessEnabled = shouldEnableGuestAccess()
console.log('Guest access enabled:', guestAccessEnabled)

if (guestAccessEnabled) {
  console.log('Adding guest credentials provider')
  providers.push(
    CredentialsProvider({
      id: "guest",
      name: "Guest Access",
      credentials: {
        guest: { label: "Guest", type: "hidden", value: "true" }
      },
      async authorize(credentials, req) {
        try {
          console.log('=== Guest authorize function called ===')
          console.log('Credentials:', credentials)
          console.log('Request URL:', req?.url)

          // Create guest user with default configuration
          const guestUser = createGuestUser('default')
          console.log('Guest user created successfully:', {
            id: guestUser.id,
            email: guestUser.email,
            name: guestUser.name,
            isGuest: guestUser.isGuest
          })
          return guestUser
        } catch (error) {
          console.error("=== Guest authentication error ===", error)
          return null
        }
      },
    })
  )
} else {
  console.log('Guest access disabled, not adding guest provider')
}

console.log('Final providers array length:', providers.length)

export const authOptions: NextAuthOptions = {
  providers,

  session: {
    strategy: "jwt" as const,
    maxAge: config.session.maxAge,
    updateAge: config.session.updateAge,
  },

  callbacks: {
    async jwt({ token, user, account }): Promise<JWT> {
      // Initial sign in
      if (user) {
        token.id = user.id
        token.tenantId = user.tenantId
        token.isGuest = user.isGuest

        // Store Azure AD tokens for API access
        if (account?.provider === "azure-ad") {
          token.accessToken = account.access_token
          token.refreshToken = account.refresh_token
        }
      }

      return token
    },

    async session({ session, token }): Promise<Session> {
      // Send properties to the client
      if (token) {
        session.user.id = token.id as string
        session.user.tenantId = token.tenantId as string
        session.user.isGuest = token.isGuest as boolean
      }

      return session
    },

    async signIn({ user, account }) {
      try {
        console.log('SignIn callback - Provider:', account?.provider, 'User:', user?.email)

        // Handle guest access
        if (account?.provider === "guest") {
          console.log('Processing guest sign-in')

          if (!shouldEnableGuestAccess()) {
            const error = authErrorHandler.handleError({
              code: AuthErrorCode.GUEST_DISABLED,
              message: "Guest access attempted but not enabled"
            }, { provider: 'guest' })
            console.warn("Guest access error:", error)
            return false
          }

          // Validate guest session
          const isValid = validateGuestSession(user)
          console.log('Guest session validation result:', isValid)
          return isValid
        }

        // Validate Azure AD sign-in
        if (account?.provider === "azure-ad") {
          console.log('Processing Azure AD sign-in')
          // Additional validation can be added here
          // e.g., check if user belongs to specific tenant or has required roles
          return true
        }

        console.warn('Unknown provider or missing account:', account?.provider)
        return false
      } catch (error) {
        const enhancedError = authErrorHandler.handleError(error, {
          provider: account?.provider,
          userId: user?.id,
        })
        console.error("Sign-in error:", enhancedError)
        return false
      }
    },
  },

  pages: {
    signIn: "/signin",
    error: "/signin",
  },

  events: {
    async signIn({ user, account, isNewUser }) {
      console.log(`User signed in: ${user.email} via ${account?.provider}`)

      // Log successful authentication for monitoring
      if (process.env.NODE_ENV === 'production') {
        // In production, you might want to send this to a monitoring service
        console.info('Authentication success:', {
          userId: user.id,
          provider: account?.provider,
          isNewUser,
          timestamp: new Date().toISOString(),
        })
      }
    },
    async signOut({ session, token }) {
      console.log(`User signed out: ${session?.user?.email || token?.email}`)

      // Log sign-out for monitoring
      if (process.env.NODE_ENV === 'production') {
        console.info('User signed out:', {
          userId: session?.user?.id || token?.sub,
          timestamp: new Date().toISOString(),
        })
      }
    },
  },

  debug: isFeatureEnabled('debug'),

  // Disable CSRF for development to avoid conflicts with guest signin
  useSecureCookies: process.env.NODE_ENV === 'production',
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
}

// Helper function to validate authentication configuration
export function validateAuthConfig() {
  return validateConfig()
}

// Helper function to check if guest access is available
export function isGuestAccessEnabled(): boolean {
  return shouldEnableGuestAccess()
}

// Export session configuration helper
export { getSessionConfig } from "./config"