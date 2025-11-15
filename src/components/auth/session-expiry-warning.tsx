"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/hooks/use-auth"
import { useAuthToast } from "@/hooks/use-auth-toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Clock, RefreshCw, X, AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"

export interface SessionExpiryWarningProps {
  className?: string
  warningThresholdMinutes?: number
  autoRefreshThresholdMinutes?: number
  autoHide?: boolean
  useToastNotifications?: boolean
  showSeconds?: boolean
}

export function SessionExpiryWarning({
  className,
  warningThresholdMinutes = 5,
  autoRefreshThresholdMinutes = 2,
  autoHide = true,
  useToastNotifications = false,
  showSeconds = true,
}: SessionExpiryWarningProps) {
  const { session, refreshSession, isAuthenticated, isGuest, getTimeUntilExpiry } = useAuth()
  const { showSessionExpiringWarning, showSessionRefreshed } = useAuthToast()
  const [showWarning, setShowWarning] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState<number>(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [hasShownToast, setHasShownToast] = useState(false)
  const [hasAutoRefreshed, setHasAutoRefreshed] = useState(false)

  // Handle session extension
  const handleExtendSession = useCallback(async () => {
    if (isRefreshing) return
    
    try {
      setIsRefreshing(true)
      await refreshSession()
      setShowWarning(false)
      setHasShownToast(false)
      setHasAutoRefreshed(false)
      
      if (useToastNotifications) {
        showSessionRefreshed()
      }
    } catch (error) {
      console.error('Failed to refresh session:', error)
      // Error will be handled by the auth context and shown via toast
    } finally {
      setIsRefreshing(false)
    }
  }, [refreshSession, isRefreshing, useToastNotifications, showSessionRefreshed])

  useEffect(() => {
    if (!isAuthenticated || isGuest) {
      setShowWarning(false)
      setHasShownToast(false)
      setHasAutoRefreshed(false)
      return
    }

    const checkSessionExpiry = () => {
      const timeLeft = getTimeUntilExpiry()
      
      if (timeLeft === null || timeLeft <= 0) {
        setShowWarning(false)
        // Session has expired, redirect to sign-in
        if (timeLeft !== null && timeLeft <= 0) {
          window.location.href = "/signin?error=SessionRequired"
        }
        return
      }

      const minutesLeft = timeLeft / (1000 * 60)
      setTimeRemaining(timeLeft)

      // Auto-refresh session if enabled and threshold reached
      if (minutesLeft <= autoRefreshThresholdMinutes && !hasAutoRefreshed && !isRefreshing) {
        setHasAutoRefreshed(true)
        handleExtendSession()
        return
      }

      // Show warning when threshold is reached
      if (minutesLeft <= warningThresholdMinutes && minutesLeft > 0) {
        if (useToastNotifications && !hasShownToast) {
          setHasShownToast(true)
          showSessionExpiringWarning(handleExtendSession)
        } else if (!useToastNotifications) {
          setShowWarning(true)
        }
      } else {
        setShowWarning(false)
        setHasShownToast(false)
      }
    }

    // Check immediately
    checkSessionExpiry()

    // Check every 30 seconds for more accurate timing
    const interval = setInterval(checkSessionExpiry, 30000)

    return () => clearInterval(interval)
  }, [
    isAuthenticated, 
    isGuest, 
    getTimeUntilExpiry, 
    warningThresholdMinutes, 
    autoRefreshThresholdMinutes,
    useToastNotifications,
    hasShownToast,
    hasAutoRefreshed,
    isRefreshing,
    handleExtendSession,
    showSessionExpiringWarning
  ])



  const handleDismiss = () => {
    setShowWarning(false)
  }

  // Don't render if using toast notifications or no warning to show
  if (useToastNotifications || !showWarning || !isAuthenticated) {
    return null
  }

  const formatTimeRemaining = (ms: number): string => {
    const totalMinutes = Math.floor(ms / (1000 * 60))
    const seconds = Math.floor((ms % (1000 * 60)) / 1000)
    
    if (showSeconds && totalMinutes < 5) {
      return `${totalMinutes}:${seconds.toString().padStart(2, '0')}`
    }
    
    if (totalMinutes <= 1) {
      return "less than 1 minute"
    }
    return `${totalMinutes} minute${totalMinutes > 1 ? "s" : ""}`
  }

  const minutesLeft = Math.floor(timeRemaining / (1000 * 60))
  const isUrgent = minutesLeft <= 2

  return (
    <Alert className={cn(
      "border-2",
      isUrgent 
        ? "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950" 
        : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950",
      className
    )}>
      {isUrgent ? (
        <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
      ) : (
        <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
      )}
      
      <AlertTitle className={
        isUrgent 
          ? "text-red-800 dark:text-red-200" 
          : "text-amber-800 dark:text-amber-200"
      }>
        {isUrgent ? "Session Expiring Very Soon!" : "Session Expiring Soon"}
      </AlertTitle>
      
      <AlertDescription className="flex items-center justify-between">
        <div className="flex-1">
          <p className={cn(
            "text-sm mt-1",
            isUrgent 
              ? "text-red-700 dark:text-red-300" 
              : "text-amber-700 dark:text-amber-300"
          )}>
            Your session will expire in <strong>{formatTimeRemaining(timeRemaining)}</strong>.
            {isGuest 
              ? " Please save your work and sign in again to continue."
              : " Click extend to refresh your session."
            }
          </p>
          {isUrgent && (
            <p className="text-xs mt-1 text-red-600 dark:text-red-400">
              Please extend your session now to avoid being signed out.
            </p>
          )}
        </div>
        
        <div className="flex items-center space-x-2 ml-4">
          {!isGuest && (
            <Button
              onClick={handleExtendSession}
              disabled={isRefreshing}
              size="sm"
              variant="outline"
              className={cn(
                isUrgent
                  ? "border-red-300 text-red-700 hover:bg-red-100 dark:border-red-700 dark:text-red-200 dark:hover:bg-red-900"
                  : "border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900",
                isRefreshing && "opacity-50 cursor-not-allowed"
              )}
            >
              {isRefreshing ? (
                <>
                  <RefreshCw className="mr-1 h-3 w-3 animate-spin" />
                  Extending...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-1 h-3 w-3" />
                  Extend Session
                </>
              )}
            </Button>
          )}
          
          {autoHide && (
            <Button
              onClick={handleDismiss}
              size="sm"
              variant="ghost"
              className={cn(
                "p-1",
                isUrgent
                  ? "text-red-600 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-900"
                  : "text-amber-600 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900"
              )}
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  )
}

// Convenience component that uses toast notifications
export function SessionExpiryToastMonitor(props: Omit<SessionExpiryWarningProps, 'useToastNotifications'>) {
  return <SessionExpiryWarning {...props} useToastNotifications={true} />
}