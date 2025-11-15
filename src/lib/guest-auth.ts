import { User } from "next-auth"
import { AuthErrorCode } from "./auth-types"

// Guest user configuration
export interface GuestUserConfig {
  id: string
  email: string
  name: string
  sessionDuration?: number // in seconds
}

// Default guest user configuration
const DEFAULT_GUEST_CONFIG: GuestUserConfig = {
  id: "guest-user",
  email: "guest@katalyst.dev", 
  name: "Guest User",
  sessionDuration: 8 * 60 * 60, // 8 hours
}

// Custom guest user configurations for different scenarios
export const GUEST_CONFIGURATIONS = {
  default: DEFAULT_GUEST_CONFIG,
  demo: {
    id: "demo-user",
    email: "demo@katalyst.dev",
    name: "Demo User",
    sessionDuration: 2 * 60 * 60, // 2 hours
  },
  testing: {
    id: "test-user",
    email: "test@katalyst.dev", 
    name: "Test User",
    sessionDuration: 1 * 60 * 60, // 1 hour
  },
} as const

// Environment-based provider selection logic
export function shouldEnableGuestAccess(): boolean {
  const nodeEnv = process.env.NODE_ENV
  const guestEnabled = process.env.GUEST_AUTH_ENABLED
  

  
  // Guest access is enabled in development by default
  if (nodeEnv === 'development') {
    const enabled = guestEnabled !== 'false'

    return enabled
  }
  
  // In production, guest access must be explicitly enabled
  if (nodeEnv === 'production') {
    const enabled = guestEnabled === 'true'

    return enabled
  }
  
  // In test environment, guest access is enabled
  if (nodeEnv === 'test') {
    console.log('Test environment - guest access enabled: true')
    return true
  }
  
  console.log('Unknown environment - guest access disabled')
  return false
}

// Create guest user session
export function createGuestUser(config: keyof typeof GUEST_CONFIGURATIONS = 'default'): User {
  if (!shouldEnableGuestAccess()) {
    throw new Error(AuthErrorCode.GUEST_DISABLED)
  }
  
  const guestConfig = GUEST_CONFIGURATIONS[config]
  
  return {
    id: guestConfig.id,
    email: guestConfig.email,
    name: guestConfig.name,
    image: undefined,
    tenantId: undefined,
    isGuest: true,
  }
}

// Validate guest session
export function validateGuestSession(user: User): boolean {
  if (!user.isGuest) {
    return false
  }
  
  // Check if guest access is still enabled
  if (!shouldEnableGuestAccess()) {
    return false
  }
  
  // Additional validation logic can be added here
  // e.g., check session age, IP restrictions, etc.
  
  return true
}

// Get guest session configuration
export function getGuestSessionConfig(configType: keyof typeof GUEST_CONFIGURATIONS = 'default') {
  const config = GUEST_CONFIGURATIONS[configType]
  
  return {
    maxAge: config.sessionDuration || DEFAULT_GUEST_CONFIG.sessionDuration!,
    updateAge: Math.floor((config.sessionDuration || DEFAULT_GUEST_CONFIG.sessionDuration!) / 4), // Update every 1/4 of session duration
  }
}

// Check if current environment allows guest access
export function getGuestAccessStatus() {
  const enabled = shouldEnableGuestAccess()
  const environment = process.env.NODE_ENV
  
  return {
    enabled,
    environment,
    reason: enabled 
      ? `Guest access is enabled in ${environment} environment`
      : `Guest access is disabled in ${environment} environment`,
  }
}

// Guest user utilities for development and testing
export const GuestAuthUtils = {
  createUser: createGuestUser,
  validateSession: validateGuestSession,
  isEnabled: shouldEnableGuestAccess,
  getConfig: getGuestSessionConfig,
  getStatus: getGuestAccessStatus,
  
  // Helper to create different types of guest users
  createDemoUser: () => createGuestUser('demo'),
  createTestUser: () => createGuestUser('testing'),
  createDefaultUser: () => createGuestUser('default'),
}

// Environment configuration helper
export function getEnvironmentBasedProviders() {
  const providers = []
  
  // Always include Azure AD provider
  providers.push('azure-ad')
  
  // Add guest provider based on environment
  if (shouldEnableGuestAccess()) {
    providers.push('guest')
  }
  
  return providers
}

// Development helper to log guest access status
export function logGuestAccessStatus() {
  if (process.env.NODE_ENV === 'development') {
    const status = getGuestAccessStatus()
    console.log(`[Auth] ${status.reason}`)
    
    if (status.enabled) {
      console.log('[Auth] Available guest configurations:', Object.keys(GUEST_CONFIGURATIONS))
    }
  }
}