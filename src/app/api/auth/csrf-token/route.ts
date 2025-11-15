/**
 * CSRF Token API Route
 * 
 * Provides CSRF tokens for client-side requests
 */

import { NextRequest, NextResponse } from 'next/server'
import { CSRFProtection } from '@/lib/security'
import { getSecurityConfig } from '@/lib/config'

export async function GET(request: NextRequest) {
  try {
    const securityConfig = getSecurityConfig()
    
    if (!securityConfig.csrfProtection) {
      return NextResponse.json({ 
        token: null, 
        message: 'CSRF protection is disabled' 
      })
    }
    
    const token = CSRFProtection.generateToken()
    
    const response = NextResponse.json({ 
      token,
      message: 'CSRF token generated successfully' 
    })
    
    // Set CSRF token as cookie
    response.cookies.set('csrf-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24, // 24 hours
    })
    
    return response
  } catch (error) {
    console.error('CSRF token generation error:', error)
    
    return NextResponse.json(
      { error: 'Failed to generate CSRF token' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const securityConfig = getSecurityConfig()
    
    if (!securityConfig.csrfProtection) {
      return NextResponse.json({ 
        valid: true, 
        message: 'CSRF protection is disabled' 
      })
    }
    
    const isValid = CSRFProtection.validateToken(request)
    
    return NextResponse.json({
      valid: isValid,
      message: isValid ? 'CSRF token is valid' : 'CSRF token is invalid'
    })
  } catch (error) {
    console.error('CSRF token validation error:', error)
    
    return NextResponse.json(
      { error: 'Failed to validate CSRF token' },
      { status: 500 }
    )
  }
}