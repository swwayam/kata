import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { AuthErrorCode } from "@/lib/auth-types"

// POST /api/auth/validate - Validate token and return user info
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json(
        { 
          valid: false,
          error: AuthErrorCode.INVALID_SESSION,
          message: "No valid session found" 
        },
        { status: 401 }
      )
    }
    
    // Check session expiry
    const now = new Date()
    const sessionExpiry = new Date(session.expires)
    
    if (now >= sessionExpiry) {
      return NextResponse.json(
        { 
          valid: false,
          error: AuthErrorCode.TOKEN_EXPIRED,
          message: "Session has expired" 
        },
        { status: 401 }
      )
    }
    
    // Additional validation for Azure AD sessions
    if (!session.user.isGuest) {
      // Validate that we have required Azure AD fields
      if (!session.user.id || !session.user.email) {
        return NextResponse.json(
          { 
            valid: false,
            error: AuthErrorCode.INVALID_SESSION,
            message: "Invalid session data" 
          },
          { status: 401 }
        )
      }
    }
    
    // Return validation result with user info
    return NextResponse.json({
      valid: true,
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        image: session.user.image,
        isGuest: session.user.isGuest,
        tenantId: session.user.tenantId,
      },
      expires: session.expires,
      sessionType: session.user.isGuest ? 'guest' : 'azure-ad'
    })
    
  } catch (error) {
    console.error("Token validation error:", error)
    return NextResponse.json(
      { 
        valid: false,
        error: AuthErrorCode.INVALID_SESSION,
        message: "Token validation failed" 
      },
      { status: 500 }
    )
  }
}

// GET /api/auth/validate - Simple validation check
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    const isValid = !!(session && new Date() < new Date(session.expires))
    
    return NextResponse.json({
      valid: isValid,
      authenticated: !!session,
      expired: session ? new Date() >= new Date(session.expires) : false
    })
    
  } catch (error) {
    console.error("Validation check error:", error)
    return NextResponse.json({
      valid: false,
      authenticated: false,
      expired: true,
      error: "Validation failed"
    })
  }
}