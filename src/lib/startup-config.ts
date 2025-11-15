/**
 * Startup Configuration Check
 * 
 * This module handles configuration validation during application startup
 * and provides graceful handling of configuration issues.
 */

import { 
  validateApplicationConfig, 
  printConfigurationStatus, 
  requireValidConfiguration,
  getConfigurationSummary 
} from './config-validator'

/**
 * Initialize and validate configuration at startup
 */
export function initializeConfiguration(): {
  success: boolean
  canContinue: boolean
  message?: string
} {
  // Skip validation on client side
  if (typeof window !== 'undefined') {
    return {
      success: true,
      canContinue: true,
      message: 'Client-side initialization - configuration validation skipped'
    }
  }

  try {
    const validation = validateApplicationConfig()
    
    // In development, print status but allow continuation with warnings
    if (process.env.NODE_ENV === 'development') {
      if (process.env.KIRO_SHOW_CONFIG_STATUS !== 'false') {
        printConfigurationStatus()
      }
      
      if (!validation.isValid) {
        console.warn('⚠️  Authentication may not work properly due to configuration issues')
        return {
          success: false,
          canContinue: true,
          message: 'Configuration issues detected but continuing in development mode'
        }
      }
      
      return {
        success: true,
        canContinue: true,
        message: 'Configuration validated successfully'
      }
    }
    
    // In production, require valid configuration
    if (process.env.NODE_ENV === 'production') {
      requireValidConfiguration()
      
      console.log('✅ Authentication configuration validated for production')
      return {
        success: true,
        canContinue: true,
        message: 'Production configuration validated'
      }
    }
    
    // Test environment
    return {
      success: validation.isValid,
      canContinue: true,
      message: validation.isValid ? 'Test configuration valid' : 'Test configuration has issues'
    }
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown configuration error'
    
    console.error('❌ Configuration initialization failed:', errorMessage)
    
    return {
      success: false,
      canContinue: process.env.NODE_ENV !== 'production',
      message: errorMessage
    }
  }
}

/**
 * Get configuration health check information
 */
export function getConfigurationHealth() {
  // Return minimal info on client side
  if (typeof window !== 'undefined') {
    return {
      status: 'client-side' as const,
      environment: 'development',
      timestamp: new Date().toISOString(),
      validation: {
        isValid: true,
        errorCount: 0,
        warningCount: 0,
      },
      configuration: { clientSide: true },
      errors: [],
      warnings: ['Configuration health check skipped on client side'],
    }
  }

  const summary = getConfigurationSummary()
  const validation = validateApplicationConfig()
  
  return {
    status: validation.isValid ? 'healthy' : 'unhealthy',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    validation: {
      isValid: validation.isValid,
      errorCount: validation.errors.length,
      warningCount: validation.warnings.length,
    },
    configuration: summary,
    errors: validation.errors,
    warnings: validation.warnings,
  }
}

/**
 * Configuration middleware for API routes
 */
export function withConfigValidation<T extends (...args: any[]) => any>(
  handler: T,
  options: {
    requireValid?: boolean
    skipInDevelopment?: boolean
  } = {}
): T {
  return ((...args: Parameters<T>) => {
    const { requireValid = false, skipInDevelopment = true } = options
    
    // Skip validation in development if requested
    if (skipInDevelopment && process.env.NODE_ENV === 'development') {
      return handler(...args)
    }
    
    const validation = validateApplicationConfig()
    
    if (requireValid && !validation.isValid) {
      throw new Error(`Configuration validation failed: ${validation.errors.join(', ')}`)
    }
    
    return handler(...args)
  }) as T
}

/**
 * Environment-specific configuration warnings
 */
export function checkEnvironmentSpecificIssues(): string[] {
  const warnings: string[] = []
  const env = process.env.NODE_ENV
  
  if (env === 'production') {
    // Production-specific checks
    if (process.env.NEXTAUTH_SECRET?.includes('development')) {
      warnings.push('NEXTAUTH_SECRET appears to contain development values in production')
    }
    
    if (process.env.NEXTAUTH_URL?.includes('localhost')) {
      warnings.push('NEXTAUTH_URL points to localhost in production')
    }
    
    if (!process.env.NEXTAUTH_URL?.startsWith('https://')) {
      warnings.push('NEXTAUTH_URL should use HTTPS in production')
    }
  }
  
  if (env === 'development') {
    // Development-specific checks
    if (!process.env.AZURE_AD_CLIENT_ID && !process.env.KIRO_SKIP_AZURE_WARNING) {
      warnings.push('Azure AD not configured - only guest access will be available')
    }
  }
  
  return warnings
}

// Initialize configuration when module is loaded
let initializationResult: ReturnType<typeof initializeConfiguration> | null = null

export function getInitializationResult() {
  if (!initializationResult) {
    initializationResult = initializeConfiguration()
  }
  return initializationResult
}