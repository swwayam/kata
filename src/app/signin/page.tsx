"use client"

import { useState, useEffect, Suspense } from "react"
import { getSession } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"
import { SSOSignInButton, GuestSignInButton } from "@/components/auth"

import { isGuestAccessEnabled } from "@/lib/auth"
import { useAuthToast } from "@/hooks/use-auth-toast"
import { authErrorHandler, AUTH_ERROR_MESSAGES, OAUTH_ERROR_MESSAGES } from "@/lib/auth-error-handler"

interface SignInPageProps {
  searchParams?: {
    callbackUrl?: string
    error?: string
  }
}

const ERROR_MESSAGES = {
  OAuthSignin: "Error occurred during sign-in. Please try again.",
  OAuthCallback: "Error occurred during authentication callback.",
  OAuthCreateAccount: "Could not create account. Please contact support.",
  EmailCreateAccount: "Could not create account with that email address.",
  Callback: "Error occurred during callback. Please try again.",
  OAuthAccountNotLinked: "Account not linked. Please sign in with the same provider.",
  EmailSignin: "Check your email for the sign-in link.",
  CredentialsSignin: "Invalid credentials. Please check and try again.",
  SessionRequired: "Please sign in to access this page.",
  AccessDenied: "Access was denied. Please contact your administrator if this continues.",
  Configuration: "Authentication is not properly configured. Please contact support.",
  default: "An unexpected error occurred. Please try again.",
}

function SignInContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [guestEnabled, setGuestEnabled] = useState(false)
  const { showAuthError, showNetworkError } = useAuthToast()
  
  const callbackUrl = searchParams?.get("callbackUrl") || "/"
  const error = searchParams?.get("error")
  const errorDescription = searchParams?.get("error_description")

  useEffect(() => {
    // Check if guest access is enabled
    setGuestEnabled(isGuestAccessEnabled())
    
    // Handle authentication errors from URL parameters
    if (error) {
      const enhancedError = authErrorHandler.handleError({
        error,
        error_description: errorDescription,
      }, {
        url: window.location.href,
        additionalData: { source: 'signin_page_url_params' },
      })
      
      // Show appropriate toast notification
      if (error === 'NetworkError' || error.includes('network')) {
        showNetworkError()
      } else {
        showAuthError(enhancedError)
      }
    }
  }, [error, errorDescription, showAuthError, showNetworkError])

  const getErrorMessage = (errorCode?: string | null): string => {
    if (!errorCode) return ""
    return ERROR_MESSAGES[errorCode as keyof typeof ERROR_MESSAGES] || ERROR_MESSAGES.default
  }

  const errorMessage = getErrorMessage(error)

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold font-headline tracking-tight text-slate-900">
            Welcome to Katalyst
          </h1>
          <p className="text-slate-600">
            Sign in to access your AI-powered project management tools
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* Sign-in Card */}
        <Card className="shadow-lg border-0">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl font-semibold text-center">
              Choose your sign-in method
            </CardTitle>
            <CardDescription className="text-center text-slate-600">
              Select how you'd like to access Katalyst
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* SSO Sign-in Button */}
            <SSOSignInButton
              callbackUrl={callbackUrl}
              className="w-full h-12 text-base font-medium shadow-sm hover:shadow-md"
              size="lg"
            />

            {/* Guest Sign-in Button (Development Only) */}
            {guestEnabled && (
              <>
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-slate-500">
                      Development Only
                    </span>
                  </div>
                </div>

                <GuestSignInButton
                  callbackUrl={callbackUrl}
                  className="w-full h-12 text-base font-medium shadow-sm hover:shadow-md"
                  size="lg"
                />
              </>
            )}
          </CardContent>
        </Card>



        {/* Footer */}
        <div className="text-center text-sm text-slate-500">
          <p>
            By signing in, you agree to our terms of service and privacy policy
          </p>
        </div>
      </div>
    </div>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    }>
      <SignInContent />
    </Suspense>
  )
}