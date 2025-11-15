/**
 * Environment Configuration and Validation
 * 
 * This module provides centralized configuration management with:
 * - Environment-specific settings
 * - Configuration validation
 * - Error reporting for missing or invalid configuration
 * - Type-safe configuration access
 */

export interface AuthConfig {
  nextauth: {
    url: string
    secret: string
  }
  azureAd: {
    clientId: string
    clientSecret: string
    tenantId: string
  }
  session: {
    maxAge: number
    updateAge: number
    guestMaxAge: number
  }
  security: {
    csrfProtection: boolean
    secureHeaders: boolean
    rateLimiting: boolean
  }
  features: {
    guestAccess: boolean
    debug: boolean
  }
}

export interface ConfigValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
}

/**
 * Environment-specific configuration
 */
const environments = {
  development: {
    session: {
      maxAge: 24 * 60 * 60, // 24 hours
      updateAge: 60 * 60, // 1 hour
      guestMaxAge: 8 * 60 * 60, // 8 hours for guest sessions
    },
    security: {
      csrfProtection: false, // Disabled - NextAuth handles its own CSRF
      secureHeaders: false, // Relaxed for development
      rateLimiting: false, // Disabled for development
    },
    features: {
      guestAccess: true,
      debug: true,
    },
  },
  production: {
    session: {
      maxAge: 8 * 60 * 60, // 8 hours (shorter for security)
      updateAge: 30 * 60, // 30 minutes
      guestMaxAge: 0, // No guest access in production
    },
    security: {
      csrfProtection: false, // Disabled - NextAuth handles its own CSRF
      secureHeaders: true,
      rateLimiting: true,
    },
    features: {
      guestAccess: false,
      debug: false,
    },
  },
  test: {
    session: {
      maxAge: 60 * 60, // 1 hour
      updateAge: 10 * 60, // 10 minutes
      guestMaxAge: 30 * 60, // 30 minutes
    },
    security: {
      csrfProtection: false, // Disabled - NextAuth handles its own CSRF
      secureHeaders: false,
      rateLimiting: false,
    },
    features: {
      guestAccess: true,
      debug: true,
    },
  },
}

/**
 * Get current environment
 */
function getCurrentEnvironment(): keyof typeof environments {
  const env = process.env.NODE_ENV as keyof typeof environments
  return env in environments ? env : 'development'
}

/**
 * Validate required environment variables
 */
function validateEnvironmentVariables(): ConfigValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const env = getCurrentEnvironment()

  // Always required variables
  const requiredVars = [
    'NEXTAUTH_URL',
    'NEXTAUTH_SECRET',
  ]

  // Production-specific requirements
  if (env === 'production') {
    requiredVars.push(
      'AZURE_AD_CLIENT_ID',
      'AZURE_AD_CLIENT_SECRET',
      'AZURE_AD_TENANT_ID'
    )
  }

  // Check for missing variables
  for (const varName of requiredVars) {
    const value = process.env[varName]
    if (!value) {
      errors.push(`Missing required environment variable: ${varName}`)
    } else if (value.includes('your-') || value.includes('change-in-production')) {
      if (env === 'production') {
        errors.push(`Environment variable ${varName} uses placeholder value in production`)
      } else {
        warnings.push(`Environment variable ${varName} appears to use placeholder value`)
      }
    }
  }

  // Validate NEXTAUTH_URL format
  if (process.env.NEXTAUTH_URL) {
    try {
      new URL(process.env.NEXTAUTH_URL)
    } catch {
      errors.push('NEXTAUTH_URL must be a valid URL')
    }
  }

  // Validate NEXTAUTH_SECRET strength
  if (process.env.NEXTAUTH_SECRET) {
    const secret = process.env.NEXTAUTH_SECRET
    if (secret.length < 32) {
      if (env === 'production') {
        errors.push('NEXTAUTH_SECRET must be at least 32 characters in production')
      } else {
        warnings.push('NEXTAUTH_SECRET should be at least 32 characters')
      }
    }
    if (secret === 'development-secret-change-in-production' && env === 'production') {
      errors.push('NEXTAUTH_SECRET must be changed from default value in production')
    }
  }

  // Validate Azure AD configuration format (only if not using placeholder values)
  const hasPlaceholderAzureConfig = process.env.AZURE_AD_CLIENT_ID?.includes('0000') || 
                                   process.env.AZURE_AD_CLIENT_SECRET?.includes('placeholder')

  if (!hasPlaceholderAzureConfig) {
    if (process.env.AZURE_AD_TENANT_ID && !isValidGuid(process.env.AZURE_AD_TENANT_ID)) {
      errors.push('AZURE_AD_TENANT_ID must be a valid GUID')
    }

    if (process.env.AZURE_AD_CLIENT_ID && !isValidGuid(process.env.AZURE_AD_CLIENT_ID)) {
      errors.push('AZURE_AD_CLIENT_ID must be a valid GUID')
    }
  } else if (env === 'development') {
    warnings.push('Using placeholder Azure AD configuration - SSO will not work, but guest access is available')
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate GUID format
 */
function isValidGuid(value: string): boolean {
  const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  return guidRegex.test(value)
}

/**
 * Build configuration object
 */
function buildConfig(): AuthConfig {
  const env = getCurrentEnvironment()
  const envConfig = environments[env]

  return {
    nextauth: {
      url: process.env.NEXTAUTH_URL || 'http://localhost:9002',
      secret: process.env.NEXTAUTH_SECRET || 'development-secret',
    },
    azureAd: {
      clientId: process.env.AZURE_AD_CLIENT_ID || '',
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET || '',
      tenantId: process.env.AZURE_AD_TENANT_ID || '',
    },
    session: envConfig.session,
    security: envConfig.security,
    features: envConfig.features,
  }
}

/**
 * Get validated configuration
 */
export function getConfig(): AuthConfig {
  // Skip strict validation during build time, client-side, or when using placeholder values
  const hasPlaceholderValues = process.env.AZURE_AD_CLIENT_ID?.includes('your-azure') || 
                              process.env.AZURE_AD_CLIENT_ID?.includes('0000') ||
                              process.env.NEXTAUTH_SECRET?.includes('development-secret')
  const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build'
  const isClientSide = typeof window !== 'undefined'
  
  if (!isBuildTime && !isClientSide) {
    const validation = validateEnvironmentVariables()
    
    if (!validation.isValid) {
      const errorMessage = `Configuration validation failed:\n${validation.errors.join('\n')}`
      console.error('Configuration Error:', errorMessage)
      
      if (getCurrentEnvironment() === 'production' && !hasPlaceholderValues) {
        throw new Error(errorMessage)
      }
    }

    if (validation.warnings.length > 0) {
      console.warn('Configuration Warnings:', validation.warnings.join('\n'))
    }
  }

  return buildConfig()
}

/**
 * Validate configuration without throwing
 */
export function validateConfig(): ConfigValidationResult {
  return validateEnvironmentVariables()
}

/**
 * Get environment-specific settings
 */
export function getEnvironmentConfig() {
  const env = getCurrentEnvironment()
  return {
    environment: env,
    ...environments[env],
  }
}

/**
 * Check if feature is enabled
 */
export function isFeatureEnabled(feature: keyof AuthConfig['features']): boolean {
  const config = getConfig()
  return config.features[feature]
}

/**
 * Get security configuration
 */
export function getSecurityConfig() {
  const config = getConfig()
  return config.security
}

/**
 * Get session configuration
 */
export function getSessionConfig(isGuest: boolean = false) {
  const config = getConfig()
  
  if (isGuest && config.features.guestAccess) {
    return {
      maxAge: config.session.guestMaxAge,
      updateAge: config.session.updateAge,
    }
  }
  
  return {
    maxAge: config.session.maxAge,
    updateAge: config.session.updateAge,
  }
}

/**
 * Configuration error class
 */
export class ConfigurationError extends Error {
  constructor(
    message: string,
    public readonly errors: string[],
    public readonly warnings: string[] = []
  ) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

/**
 * Throw configuration error if validation fails
 */
export function requireValidConfig(): AuthConfig {
  const validation = validateEnvironmentVariables()
  
  if (!validation.isValid) {
    throw new ConfigurationError(
      'Configuration validation failed',
      validation.errors,
      validation.warnings
    )
  }
  
  return buildConfig()
}