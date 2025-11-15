/**
 * Security Status API Route
 * 
 * Provides security configuration and status information
 */

import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getConfigurationHealth } from '@/lib/startup-config'
import { getSecurityConfig } from '@/lib/config'

export async function GET(request: NextRequest) {
  try {
    // Check if user is authenticated and has admin role
    const token = await getToken({ 
      req: request,
      secret: process.env.NEXTAUTH_SECRET 
    })
    
    if (!token) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }
    
    // Only allow admin users to view security status
    const userRoles = (token.roles as string[]) || []
    if (!userRoles.includes('admin') && process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'Admin access required' },
        { status: 403 }
      )
    }
    
    const configHealth = getConfigurationHealth()
    const securityConfig = getSecurityConfig()
    
    const securityStatus = {
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      configuration: {
        csrfProtection: securityConfig.csrfProtection,
        secureHeaders: securityConfig.secureHeaders,
        rateLimiting: securityConfig.rateLimiting,
      },
      health: {
        status: configHealth.status,
        errorCount: configHealth.validation.errorCount,
        warningCount: configHealth.validation.warningCount,
      },
      security: {
        httpsEnabled: request.url.startsWith('https://'),
        secureHeaders: {
          xFrameOptions: 'DENY',
          xContentTypeOptions: 'nosniff',
          xXssProtection: '1; mode=block',
          referrerPolicy: 'origin-when-cross-origin',
        },
      },
    }
    
    // In development, include more detailed information
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({
        ...securityStatus,
        detailed: {
          configurationHealth: configHealth,
          warnings: configHealth.warnings,
          errors: configHealth.errors,
        }
      })
    }
    
    return NextResponse.json(securityStatus)
  } catch (error) {
    console.error('Security status error:', error)
    
    return NextResponse.json(
      { error: 'Failed to retrieve security status' },
      { status: 500 }
    )
  }
}