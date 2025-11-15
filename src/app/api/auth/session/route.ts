import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { AuthErrorCode } from "@/lib/auth-types"

// GET /api/auth/session - Validate current session
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json(
        { 
          error: AuthErrorCode.INVALID_SESSION,
          message: "No active session found" 
        },
        { status: 401 }
      )
    }
    
    // Validate session expiry
    const now = new Date()
    const sessionExpiry = new Date(session.expires)
    
    if (now >= sessionExpiry) {
      return NextResponse.json(
        { 
          error: AuthErrorCode.TOKEN_EXPIRED,
          message: "Session has expired" 
        },
        { status: 401 }
      )
    }
    
    // Return session data without sensitive information
    const safeSession = {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        image: session.user.image,
        isGuest: session.user.isGuest,
      },
      expires: session.expires,
    }
    
    return NextResponse.json({ session: safeSession })
    
  } catch (error) {
    console.error("Session validation error:", error)
    return NextResponse.json(
      { 
        error: AuthErrorCode.INVALID_SESSION,
        message: "Session validation failed" 
      },
      { status: 500 }
    )
  }
}

// POST /api/auth/session - Refresh session
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json(
        { 
          error: AuthErrorCode.INVALID_SESSION,
          message: "No active session to refresh" 
        },
        { status: 401 }
      )
    }
    
    // For guest sessions, we can't refresh tokens from Azure AD
    if (session.user.isGuest) {
      return NextResponse.json(
        { 
          message: "Guest sessions cannot be refreshed",
          session: {
            user: {
              id: session.user.id,
              email: session.user.email,
              name: session.user.name,
              image: session.user.image,
              isGuest: session.user.isGuest,
            },
            expires: session.expires,
          }
        }
      )
    }
    
    // For Azure AD sessions, the token refresh is handled automatically by NextAuth.js
    // This endpoint mainly serves to validate and return the current session state
    const refreshedSession = await getServerSession(authOptions)
    
    if (!refreshedSession) {
      return NextResponse.json(
        { 
          error: AuthErrorCode.TOKEN_EXPIRED,
          message: "Session refresh failed" 
        },
        { status: 401 }
      )
    }
    
    return NextResponse.json({ 
      message: "Session refreshed successfully",
      session: {
        user: {
          id: refreshedSession.user.id,
          email: refreshedSession.user.email,
          name: refreshedSession.user.name,
          image: refreshedSession.user.image,
          isGuest: refreshedSession.user.isGuest,
        },
        expires: refreshedSession.expires,
      }
    })
    
  } catch (error) {
    console.error("Session refresh error:", error)
    return NextResponse.json(
      { 
        error: AuthErrorCode.TOKEN_EXPIRED,
        message: "Session refresh failed" 
      },
      { status: 500 }
    )
  }
}