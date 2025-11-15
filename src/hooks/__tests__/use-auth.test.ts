import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAuth, useAuthCheck, useUser, useSession, useAuthActions } from '../use-auth'
import { useAuthContext } from '@/contexts/auth-context'
import { AuthStatus, AppUser, AuthError, AuthErrorCode } from '@/lib/auth-types'

// Mock the auth context
vi.mock('@/contexts/auth-context', () => ({
  useAuthContext: vi.fn(),
}))

const mockUseAuthContext = vi.mocked(useAuthContext)

// Shared mock data
const mockUser: AppUser = {
  id: '1',
  email: 'test@example.com',
  name: 'Test User',
  isGuest: false,
  roles: ['user', 'admin'],
  lastLogin: new Date(),
  createdAt: new Date(),
}

const mockSession = {
  user: mockUser,
  expires: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
}

describe('useAuth', () => {

  const mockContextValue = {
    user: mockUser,
    session: mockSession,
    status: 'authenticated' as AuthStatus,
    isLoading: false,
    isAuthenticated: true,
    isGuest: false,
    error: null,
    signIn: vi.fn(),
    signOut: vi.fn(),
    clearError: vi.fn(),
    refreshSession: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseAuthContext.mockReturnValue(mockContextValue)
  })

  it('should return authentication state from context', () => {
    const { result } = renderHook(() => useAuth())

    expect(result.current.user).toBe(mockUser)
    expect(result.current.session).toBe(mockSession)
    expect(result.current.status).toBe('authenticated')
    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.isGuest).toBe(false)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBe(null)
  })

  it('should provide authentication actions', () => {
    const { result } = renderHook(() => useAuth())

    expect(typeof result.current.signIn).toBe('function')
    expect(typeof result.current.signOut).toBe('function')
    expect(typeof result.current.clearError).toBe('function')
    expect(typeof result.current.refreshSession).toBe('function')
  })

  it('should provide helper functions', () => {
    const { result } = renderHook(() => useAuth())

    expect(typeof result.current.hasRole).toBe('function')
    expect(typeof result.current.hasAnyRole).toBe('function')
    expect(typeof result.current.hasAllRoles).toBe('function')
    expect(typeof result.current.isSessionExpired).toBe('function')
    expect(typeof result.current.getTimeUntilExpiry).toBe('function')
    expect(typeof result.current.canAccessResource).toBe('function')
  })

  describe('role checking functions', () => {
    it('should check if user has a specific role', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.hasRole('admin')).toBe(true)
      expect(result.current.hasRole('user')).toBe(true)
      expect(result.current.hasRole('superuser')).toBe(false)
    })

    it('should check if user has any of the specified roles', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.hasAnyRole(['admin', 'superuser'])).toBe(true)
      expect(result.current.hasAnyRole(['superuser', 'moderator'])).toBe(false)
      expect(result.current.hasAnyRole([])).toBe(false)
    })

    it('should check if user has all of the specified roles', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.hasAllRoles(['admin', 'user'])).toBe(true)
      expect(result.current.hasAllRoles(['admin', 'superuser'])).toBe(false)
      expect(result.current.hasAllRoles([])).toBe(false)
    })

    it('should return false for role checks when user has no roles', () => {
      const userWithoutRoles = { ...mockUser, roles: undefined }
      mockUseAuthContext.mockReturnValue({
        ...mockContextValue,
        user: userWithoutRoles,
      })

      const { result } = renderHook(() => useAuth())

      expect(result.current.hasRole('admin')).toBe(false)
      expect(result.current.hasAnyRole(['admin'])).toBe(false)
      expect(result.current.hasAllRoles(['admin'])).toBe(false)
    })
  })

  describe('session expiry functions', () => {
    it('should check if session is expired', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.isSessionExpired()).toBe(false)
    })

    it('should return true for expired session', () => {
      const expiredSession = {
        ...mockSession,
        expires: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      }
      mockUseAuthContext.mockReturnValue({
        ...mockContextValue,
        session: expiredSession,
      })

      const { result } = renderHook(() => useAuth())

      expect(result.current.isSessionExpired()).toBe(true)
    })

    it('should get time until expiry', () => {
      const { result } = renderHook(() => useAuth())

      const timeUntilExpiry = result.current.getTimeUntilExpiry()
      expect(timeUntilExpiry).toBeGreaterThan(0)
      expect(timeUntilExpiry).toBeLessThanOrEqual(3600000) // Should be less than or equal to 1 hour
    })

    it('should return 0 for expired session time until expiry', () => {
      const expiredSession = {
        ...mockSession,
        expires: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      }
      mockUseAuthContext.mockReturnValue({
        ...mockContextValue,
        session: expiredSession,
      })

      const { result } = renderHook(() => useAuth())

      expect(result.current.getTimeUntilExpiry()).toBe(0)
    })
  })

  describe('resource access function', () => {
    it('should allow access when no roles are required', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.canAccessResource()).toBe(true)
      expect(result.current.canAccessResource([])).toBe(true)
    })

    it('should allow access when user has required roles', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.canAccessResource(['admin'])).toBe(true)
      expect(result.current.canAccessResource(['user', 'admin'])).toBe(true)
    })

    it('should deny access when user does not have required roles', () => {
      const { result } = renderHook(() => useAuth())

      expect(result.current.canAccessResource(['superuser'])).toBe(false)
    })

    it('should deny access for unauthenticated users', () => {
      mockUseAuthContext.mockReturnValue({
        ...mockContextValue,
        isAuthenticated: false,
        user: null,
      })

      const { result } = renderHook(() => useAuth())

      expect(result.current.canAccessResource(['admin'])).toBe(false)
    })

    it('should handle guest users appropriately', () => {
      const guestUser = { ...mockUser, isGuest: true }
      mockUseAuthContext.mockReturnValue({
        ...mockContextValue,
        user: guestUser,
        isGuest: true,
      })

      const { result } = renderHook(() => useAuth())

      expect(result.current.canAccessResource()).toBe(true) // No roles required
      expect(result.current.canAccessResource([])).toBe(true) // Empty roles
      expect(result.current.canAccessResource(['admin'])).toBe(false) // Specific roles required
    })
  })

  describe('authentication actions', () => {
    it('should call signIn with correct parameters', async () => {
      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.signIn('azure-ad', { callbackUrl: '/dashboard' })
      })

      expect(mockContextValue.signIn).toHaveBeenCalledWith('azure-ad', {
        callbackUrl: '/dashboard',
      })
    })

    it('should call signOut with correct parameters', async () => {
      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.signOut({ callbackUrl: '/signin' })
      })

      expect(mockContextValue.signOut).toHaveBeenCalledWith({
        callbackUrl: '/signin',
      })
    })
  })
})

describe('useAuthCheck', () => {
  beforeEach(() => {
    mockUseAuthContext.mockReturnValue({
      user: mockUser,
      session: mockSession,
      status: 'authenticated' as AuthStatus,
      isLoading: false,
      isAuthenticated: true,
      isGuest: false,
      error: null,
      signIn: vi.fn(),
      signOut: vi.fn(),
      clearError: vi.fn(),
      refreshSession: vi.fn(),
    })
  })

  it('should return true when user has access', () => {
    const { result } = renderHook(() => useAuthCheck(['admin']))

    expect(result.current).toBe(true)
  })

  it('should return false when user does not have access', () => {
    const { result } = renderHook(() => useAuthCheck(['superuser']))

    expect(result.current).toBe(false)
  })
})

describe('useUser', () => {
  beforeEach(() => {
    mockUseAuthContext.mockReturnValue({
      user: mockUser,
      session: mockSession,
      status: 'authenticated' as AuthStatus,
      isLoading: false,
      isAuthenticated: true,
      isGuest: false,
      error: null,
      signIn: vi.fn(),
      signOut: vi.fn(),
      clearError: vi.fn(),
      refreshSession: vi.fn(),
    })
  })

  it('should return user information', () => {
    const { result } = renderHook(() => useUser())

    expect(result.current.user).toBe(mockUser)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.isAuthenticated).toBe(true)
  })
})

describe('useSession', () => {
  beforeEach(() => {
    mockUseAuthContext.mockReturnValue({
      user: mockUser,
      session: mockSession,
      status: 'authenticated' as AuthStatus,
      isLoading: false,
      isAuthenticated: true,
      isGuest: false,
      error: null,
      signIn: vi.fn(),
      signOut: vi.fn(),
      clearError: vi.fn(),
      refreshSession: vi.fn(),
    })
  })

  it('should return session information', () => {
    const { result } = renderHook(() => useSession())

    expect(result.current.session).toBe(mockSession)
    expect(result.current.isExpired).toBe(false)
    expect(result.current.timeUntilExpiry).toBeGreaterThan(0)
  })
})

describe('useAuthActions', () => {
  const mockActions = {
    signIn: vi.fn(),
    signOut: vi.fn(),
    clearError: vi.fn(),
    refreshSession: vi.fn(),
  }

  beforeEach(() => {
    mockUseAuthContext.mockReturnValue({
      user: mockUser,
      session: mockSession,
      status: 'authenticated' as AuthStatus,
      isLoading: false,
      isAuthenticated: true,
      isGuest: false,
      error: null,
      ...mockActions,
    })
  })

  it('should return authentication actions', () => {
    const { result } = renderHook(() => useAuthActions())

    expect(typeof result.current.signIn).toBe('function')
    expect(typeof result.current.signOut).toBe('function')
    expect(typeof result.current.clearError).toBe('function')
    expect(typeof result.current.refreshSession).toBe('function')
  })
})