"use client"

import { useState, useEffect } from "react"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Loader2, UserCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import { isGuestAccessEnabled } from "@/lib/auth"
import { useAuthToast } from "@/hooks/use-auth-toast"
import { authErrorHandler } from "@/lib/auth-error-handler"

export interface GuestSignInButtonProps {
  callbackUrl?: string
  disabled?: boolean
  className?: string
  size?: "default" | "sm" | "lg"
  variant?: "default" | "outline" | "secondary"
  children?: React.ReactNode
  showLabel?: boolean
}

export function GuestSignInButton({
  callbackUrl = "/",
  disabled = false,
  className,
  size = "default",
  variant = "outline",
  children,
  showLabel = true,
}: GuestSignInButtonProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const { showRetryableError, showNetworkError, showSignInSuccess } = useAuthToast()

  useEffect(() => {
    // Check if guest access is enabled
    setIsVisible(isGuestAccessEnabled())
  }, [])

  const handleSignIn = async () => {
    try {
      setIsLoading(true)
      
      console.log('=== Guest Sign-In Started ===')
      console.log('CallbackUrl:', callbackUrl)
      
      // Use NextAuth signIn with guest credentials
      console.log('Calling signIn with guest credentials and redirect: false')
      const result = await signIn("guest", {
        guest: "true",
        callbackUrl,
        redirect: false,
      })
      
      console.log('SignIn result:', result)
      
      if (result?.ok) {
        console.log('Guest signin successful!')
        showSignInSuccess()
        
        // Wait for session to be established, then redirect
        setTimeout(() => {
          console.log('Redirecting to:', result.url || callbackUrl)
          window.location.href = result.url || callbackUrl
        }, 200)
      } else {
        console.error('Guest signin failed:', result?.error)
        throw new Error(result?.error || 'Guest signin failed')
      }
      
      // This code should not execute if redirect works
      console.log('WARNING: signIn returned without redirect')
      
    } catch (error) {
      console.error('=== Guest Sign-In Error ===', error)
      
      // Handle network and other errors
      if (error instanceof Error && (error.name === 'NetworkError' || error.message.includes('fetch'))) {
        showNetworkError(handleSignIn)
      } else {
        const enhancedError = authErrorHandler.handleError(error, {
          provider: 'guest',
          url: window.location.href,
          additionalData: { source: 'guest_signin_button_catch' },
        })
        showRetryableError(enhancedError, enhancedError.isRecoverable ? handleSignIn : undefined)
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Don't render if guest access is not enabled
  if (!isVisible) {
    return null
  }

  return (
    <div className="space-y-2">
      <Button
        onClick={handleSignIn}
        disabled={disabled || isLoading}
        size={size}
        variant={variant}
        className={cn(
          "transition-all duration-200 ease-in-out",
          variant === "outline" && "border-slate-300 hover:bg-slate-50",
          className
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          <>
            <UserCheck className="mr-2 h-4 w-4" />
            {children || "Continue as Guest"}
          </>
        )}
      </Button>
      
      {showLabel && (
        <p className="text-xs text-slate-500 text-center">
          Guest access provides temporary session for development and testing
        </p>
      )}
    </div>
  )
}