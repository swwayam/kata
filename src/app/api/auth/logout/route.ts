import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { AuthErrorCode } from "@/lib/auth-types"

// POST /api/auth/logout - Clean up session and logout
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json(
        { 
          message: "No active session to logout" 
        },
        { status: 200 }
      )
    }
    
    // Log the logout event
    console.log(`User logging out: ${session.user.email} (${session.user.isGuest ? 'guest' : 'azure-ad'})`)
    
    // For Azure AD sessions, we might want to revoke tokens
    // This is handled by NextAuth.js signOut() on the client side
    
    // Return success response
    return NextResponse.json({ 
      message: "Logout successful",
      redirectUrl: "/signin"
    })
    
  } catch (error) {
    console.error("Logout error:", error)
    return NextResponse.json(
      { 
        error: AuthErrorCode.INVALID_SESSION,
        message: "Logout failed" 
      },
      { status: 500 }
    )
  }
}

// GET /api/auth/logout - Handle logout redirects
export async function GET(req: NextRequest) {
  // Redirect to sign-in page
  const url = new URL('/signin', req.url)
  url.searchParams.set('message', 'You have been logged out')
  
  return NextResponse.redirect(url.toString())
}