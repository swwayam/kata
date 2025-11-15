"use client"

import { useEffect } from 'react'
import { useAuthToast } from '@/hooks/use-auth-toast'
import { SessionExpiryToastMonitor } from './session-expiry-warning'

/**
 * Authentication Toast Manager Component
 * 
 * This component automatically handles authentication-related toast notifications
 * and session monitoring. It should be included once in the application root.
 */
export function AuthToastManager() {
  // The useAuthToast hook automatically handles most authentication events
  useAuthToast()

  return (
    <>
      {/* Session expiry monitoring with toast notifications */}
      <SessionExpiryToastMonitor 
        warningThresholdMinutes={5}
        autoRefreshThresholdMinutes={2}
      />
    </>
  )
}