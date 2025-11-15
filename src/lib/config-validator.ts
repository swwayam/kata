/**
 * Configuration Validation Utility
 * 
 * This module provides utilities for validating configuration at startup
 * and providing helpful error messages for configuration issues.
 */

import { validateConfig, ConfigurationError, getConfig } from './config'

/**
 * Validate configuration and provide detailed error reporting
 */
export function validateApplicationConfig(): {
  isValid: boolean
  errors: string[]
  warnings: string[]
  suggestions: string[]
} {
  const validation = validateConfig()
  const suggestions: string[] = []

  // Add helpful suggestions based on errors
  if (validation.errors.length > 0) {
    validation.errors.forEach(error => {
      if (error.includes('NEXTAUTH_URL')) {
        suggestions.push('Set NEXTAUTH_URL to your application\'s URL (e.g., https://your-app.com)')
      }
      if (error.includes('NEXTAUTH_SECRET')) {
        suggestions.push('Generate a secure NEXTAUTH_SECRET using: openssl rand -base64 32')
      }
      if (error.includes('AZURE_AD_CLIENT_ID')) {
        suggestions.push('Register your application in Azure AD and copy the Application (client) ID')
      }
      if (error.includes('AZURE_AD_CLIENT_SECRET')) {
        suggestions.push('Create a client secret in Azure AD app registration')
      }
      if (error.includes('AZURE_AD_TENANT_ID')) {
        suggestions.push('Copy the Directory (tenant) ID from Azure AD')
      }
    })
  }

  return {
    ...validation,
    suggestions
  }
}

/**
 * Print configuration status to console
 */
export function printConfigurationStatus(): void {
  const validation = validateApplicationConfig()
  
  console.log('\n=== Authentication Configuration Status ===')
  
  if (validation.isValid) {
    console.log('✅ Configuration is valid')
  } else {
    console.log('❌ Configuration validation failed')
    console.log('\nErrors:')
    validation.errors.forEach(error => console.log(`  - ${error}`))
    
    if (validation.suggestions.length > 0) {
      console.log('\nSuggestions:')
      validation.suggestions.forEach(suggestion => console.log(`  💡 ${suggestion}`))
    }
  }
  
  if (validation.warnings.length > 0) {
    console.log('\nWarnings:')
    validation.warnings.forEach(warning => console.log(`  ⚠️  ${warning}`))
  }
  
  console.log('==========================================\n')
}

/**
 * Validate configuration and throw if invalid (for production)
 */
export function requireValidConfiguration(): void {
  const validation = validateApplicationConfig()
  
  if (!validation.isValid) {
    const errorMessage = [
      'Authentication configuration is invalid:',
      ...validation.errors.map(error => `  - ${error}`),
      '',
      'Suggestions:',
      ...validation.suggestions.map(suggestion => `  💡 ${suggestion}`)
    ].join('\n')
    
    throw new ConfigurationError(
      'Invalid authentication configuration',
      validation.errors,
      validation.warnings
    )
  }
}

/**
 * Get configuration summary for debugging
 */
export function getConfigurationSummary() {
  try {
    const config = getConfig()
    const env = process.env.NODE_ENV || 'development'
    
    return {
      environment: env,
      nextauth: {
        url: config.nextauth.url,
        secretConfigured: !!config.nextauth.secret,
      },
      azureAd: {
        clientIdConfigured: !!config.azureAd.clientId,
        clientSecretConfigured: !!config.azureAd.clientSecret,
        tenantIdConfigured: !!config.azureAd.tenantId,
      },
      features: config.features,
      security: config.security,
      session: {
        maxAge: config.session.maxAge,
        updateAge: config.session.updateAge,
      }
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Unknown configuration error'
    }
  }
}

/**
 * Check if running in development mode with proper configuration
 */
export function isDevelopmentModeConfigured(): boolean {
  if (process.env.NODE_ENV !== 'development') {
    return false
  }
  
  try {
    const config = getConfig()
    return !!(config.nextauth.url && config.nextauth.secret)
  } catch {
    return false
  }
}

/**
 * Check if running in production mode with proper configuration
 */
export function isProductionModeConfigured(): boolean {
  if (process.env.NODE_ENV !== 'production') {
    return false
  }
  
  const validation = validateConfig()
  return validation.isValid
}