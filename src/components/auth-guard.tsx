"use client"

import React from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'

// Authentication guard props interface
export interface AuthGuardProps {
  children: React.ReactNode
  allowGuest?: boolean
}

// Loading component for authentication checks
const AuthLoadingFallback = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="flex flex-col items-center space-y-4">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      <p className="text-sm text-gray-600">Loading...</p>
    </div>
  </div>
)

// Unauthorized access component
const UnauthorizedFallback = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Please Sign In</h1>
      <p className="text-gray-600">
        You need to sign in to access this application.
      </p>
      <Button
        onClick={() => window.location.href = '/signin'}
        className="px-4 py-2"
      >
        Sign In
      </Button>
    </div>
  </div>
)

/**
 * Simple Authentication Guard Component
 * 
 * A simplified version that doesn't cause redirect loops.
 * Just checks if user is authenticated and shows appropriate content.
 */
export function AuthGuard({
  children,
  allowGuest = false,
}: AuthGuardProps) {
  const { data: session, status } = useSession()

  console.log('AuthGuard - Status:', status, 'Session:', !!session, 'User:', !!session?.user, 'IsGuest:', session?.user?.isGuest)

  // Show loading state during authentication checks
  if (status === 'loading') {
    return <AuthLoadingFallback />
  }

  // Check if user is authenticated
  const isAuthenticated = status === 'authenticated' && !!session?.user
  const isGuest = session?.user?.isGuest ?? false

  // If not authenticated and guest access not allowed, show signin
  if (!isAuthenticated && !allowGuest) {
    return <UnauthorizedFallback />
  }

  // If guest user but guest access not allowed, show signin
  if (isGuest && !allowGuest) {
    return <UnauthorizedFallback />
  }

  // All checks passed, render children
  return <>{children}</>
}

// Higher-order component version of AuthGuard
export function withAuthGuard<P extends object>(
  Component: React.ComponentType<P>,
  guardProps?: Omit<AuthGuardProps, 'children'>
) {
  const WrappedComponent = (props: P) => (
    <AuthGuard {...guardProps}>
      <Component {...props} />
    </AuthGuard>
  )

  WrappedComponent.displayName = `withAuthGuard(${Component.displayName || Component.name})`
  
  return WrappedComponent
}

// Utility component for protecting specific sections within a page
export function ProtectedSection({
  children,
  requiredRoles = [],
  allowGuest = false,
  fallback,
}: {
  children: React.ReactNode
  requiredRoles?: string[]
  allowGuest?: boolean
  fallback?: React.ReactNode
}) {
  const { isAuthenticated, isGuest, canAccessResource } = useAuth()

  // Check authentication
  if (!isAuthenticated) {
    return fallback || null
  }

  // Check guest access
  if (isGuest && !allowGuest) {
    return fallback || null
  }

  // Check role-based access
  if (requiredRoles.length > 0 && !canAccessResource(requiredRoles)) {
    return fallback || null
  }

  return <>{children}</>
}

// Hook for conditional rendering based on authentication
export function useAuthGuard(
  requiredRoles: string[] = [],
  allowGuest: boolean = false
): {
  canAccess: boolean
  isLoading: boolean
  reason?: string
} {
  const { isAuthenticated, isGuest, canAccessResource, isLoading } = useAuth()

  if (isLoading) {
    return { canAccess: false, isLoading: true }
  }

  if (!isAuthenticated) {
    return { canAccess: false, isLoading: false, reason: 'not_authenticated' }
  }

  if (isGuest && !allowGuest) {
    return { canAccess: false, isLoading: false, reason: 'guest_not_allowed' }
  }

  if (requiredRoles.length > 0 && !canAccessResource(requiredRoles)) {
    return { canAccess: false, isLoading: false, reason: 'insufficient_permissions' }
  }

  return { canAccess: true, isLoading: false }
}

export default AuthGuard