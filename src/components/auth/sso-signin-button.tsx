"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Loader2, Building2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuthToast } from "@/hooks/use-auth-toast"
import { authErrorHandler } from "@/lib/auth-error-handler"

export interface SSOSignInButtonProps {
  callbackUrl?: string
  disabled?: boolean
  className?: string
  size?: "default" | "sm" | "lg"
  variant?: "default" | "outline" | "secondary"
  children?: React.ReactNode
}

export function SSOSignInButton({
  callbackUrl = "/",
  disabled = false,
  className,
  size = "default",
  variant = "default",
  children,
}: SSOSignInButtonProps) {
  const [isLoading, setIsLoading] = useState(false)
  const { showRetryableError, showNetworkError } = useAuthToast()

  const handleSignIn = async () => {
    try {
      setIsLoading(true)
      
      const result = await signIn("azure-ad", {
        callbackUrl,
        redirect: false,
      })
      
      if (result?.error) {
        // Handle authentication errors with enhanced error handling
        const enhancedError = authErrorHandler.handleError(result, {
          provider: 'azure-ad',
          url: window.location.href,
          additionalData: { callbackUrl, source: 'sso_signin_button' },
        })
        
        // Show appropriate toast notification
        if (enhancedError.isRecoverable) {
          showRetryableError(enhancedError, handleSignIn)
        } else {
          showRetryableError(enhancedError)
        }
      }
    } catch (error) {
      // Handle network and other errors
      if (error instanceof Error && (error.name === 'NetworkError' || error.message.includes('fetch'))) {
        showNetworkError(handleSignIn)
      } else {
        const enhancedError = authErrorHandler.handleError(error, {
          provider: 'azure-ad',
          url: window.location.href,
          additionalData: { source: 'sso_signin_button_catch' },
        })
        showRetryableError(enhancedError, enhancedError.isRecoverable ? handleSignIn : undefined)
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button
      onClick={handleSignIn}
      disabled={disabled || isLoading}
      size={size}
      variant={variant}
      className={cn(
        "transition-all duration-200 ease-in-out",
        variant === "default" && "bg-blue-600 hover:bg-blue-700 text-white",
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
          <Building2 className="mr-2 h-4 w-4" />
          {children || "Sign in with SSO"}
        </>
      )}
    </Button>
  )
}