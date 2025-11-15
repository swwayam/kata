import { DefaultSession, DefaultUser } from "next-auth"
import { JWT, DefaultJWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string
      tenantId?: string
      isGuest: boolean
    } & DefaultSession["user"]
  }

  interface User extends DefaultUser {
    tenantId?: string
    isGuest: boolean
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    tenantId?: string
    isGuest: boolean
    accessToken?: string
    refreshToken?: string
  }
}

// Azure AD specific types
export interface AzureADProfile {
  sub: string
  name: string
  email: string
  picture?: string
  tid: string // tenant ID
  oid: string // object ID
  preferred_username: string
}

// Authentication configuration types
export interface AuthConfig {
  providers: any[]
  session: {
    strategy: 'jwt'
    maxAge: number
  }
  callbacks: {
    jwt: any
    session: any
    signIn: any
  }
  pages: {
    signIn: string
    error: string
  }
}

// Session and user types for the application
export interface AppUser {
  id: string
  email: string
  name: string
  image?: string
  tenantId?: string
  isGuest: boolean
  roles?: string[]
  lastLogin: Date
  createdAt: Date
}

export interface AppSession {
  user: AppUser
  expires: string
  accessToken?: string
  refreshToken?: string
  sessionId: string
  isGuest: boolean
}

// Authentication state types
export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthState {
  status: AuthStatus
  user: AppUser | null
  session: AppSession | null
  error: AuthError | null
}

export interface AuthError {
  code: string
  message: string
  details?: any
}

// OAuth error types
export enum AuthErrorCode {
  OAUTH_ERROR = 'OAUTH_ERROR',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  INVALID_SESSION = 'INVALID_SESSION',
  NETWORK_ERROR = 'NETWORK_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  GUEST_DISABLED = 'GUEST_DISABLED',
  CSRF_ERROR = 'CSRF_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  SECURITY_VIOLATION = 'SECURITY_VIOLATION',
  SESSION_SECURITY_ERROR = 'SESSION_SECURITY_ERROR'
}