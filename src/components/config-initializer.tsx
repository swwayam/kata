"use client"

import { useEffect, useState } from 'react'

interface ConfigInitializerProps {
  children: React.ReactNode
}

/**
 * Simplified Configuration Initializer Component
 * 
 * This component handles basic initialization without blocking the app.
 */
export function ConfigInitializer({ children }: ConfigInitializerProps) {
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    // Simple initialization - just set to true after a brief moment
    const timer = setTimeout(() => {
      setInitialized(true)
    }, 100)

    return () => clearTimeout(timer)
  }, [])

  // Show loading state during initialization
  if (!initialized) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Configuration is ready
  return <>{children}</>
}