"use client"

import { useState } from "react"
import { signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Loader2, LogOut } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuthToast } from "@/hooks/use-auth-toast"
import { authErrorHandler } from "@/lib/auth-error-handler"

export interface SignOutButtonProps {
  className?: string
  variant?: "default" | "outline" | "ghost" | "destructive"
  size?: "default" | "sm" | "lg" | "icon"
  children?: React.ReactNode
  showConfirmDialog?: boolean
  callbackUrl?: string
}

export function SignOutButton({
  className,
  variant = "ghost",
  size = "default",
  children,
  showConfirmDialog = true,
  callbackUrl = "/signin",
}: SignOutButtonProps) {
  const [isLoading, setIsLoading] = useState(false)
  const { showSignOutSuccess, showRetryableError, showNetworkError } = useAuthToast()

  const handleSignOut = async () => {
    try {
      setIsLoading(true)
      
      // Show success toast before redirect
      showSignOutSuccess()
      
      await signOut({
        callbackUrl,
        redirect: true,
      })
    } catch (error) {
      // Handle sign-out errors
      if (error instanceof Error && (error.name === 'NetworkError' || error.message.includes('fetch'))) {
        showNetworkError(handleSignOut)
      } else {
        const enhancedError = authErrorHandler.handleError(error, {
          url: window.location.href,
          additionalData: { action: 'signout', callbackUrl, source: 'signout_button' },
        })
        showRetryableError(enhancedError, enhancedError.isRecoverable ? handleSignOut : undefined)
      }
    } finally {
      setIsLoading(false)
    }
  }

  const SignOutButtonContent = () => (
    <Button
      variant={variant}
      size={size}
      disabled={isLoading}
      className={cn("transition-colors", className)}
      onClick={showConfirmDialog ? undefined : handleSignOut}
    >
      {isLoading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Signing out...
        </>
      ) : (
        <>
          <LogOut className="mr-2 h-4 w-4" />
          {children || "Sign out"}
        </>
      )}
    </Button>
  )

  if (!showConfirmDialog) {
    return <SignOutButtonContent />
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <SignOutButtonContent />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out of Katalyst?</AlertDialogTitle>
          <AlertDialogDescription>
            You will be redirected to the sign-in page and will need to authenticate again to access your account.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSignOut}
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing out...
              </>
            ) : (
              "Sign out"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}