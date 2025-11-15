import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Mock NextAuth and getServerSession
const mockGetServerSession = vi.fn()

vi.mock('next-auth', () => ({
  default: vi.fn(),
  getServerSession: mockGetServerSession,
}))

// Mock the auth options
vi.mock('@/lib/auth', () => ({
  authOptions: {
    providers: [],
    session: { strategy: 'jwt' },
    callbacks: {},
  },
}))

describe('Authentication API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('/api/auth/validate', () => {
    it('should return invalid when no session exists', async () => {
      // Mock no session
      mockGetServerSession.mockResolvedValue(null)

      // Import the route handler
      const { GET } = await import('../validate/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.valid).toBe(false)
      expect(data.authenticated).toBe(false)
    })

    it('should return valid when session exists and not expired', async () => {
      // Mock valid session
      const mockSession = {
        user: {
          id: '123',
          email: 'test@example.com',
          name: 'Test User',
          isGuest: false,
        },
        expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour from now
      }
      
      mockGetServerSession.mockResolvedValue(mockSession)

      const { GET } = await import('../validate/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.valid).toBe(true)
      expect(data.authenticated).toBe(true)
      expect(data.expired).toBe(false)
    })
  })

  describe('/api/auth/session', () => {
    it('should return 401 when no session exists', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const { GET } = await import('../session/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/session')
      const response = await GET(request)

      expect(response.status).toBe(401)
    })

    it('should return session data when valid session exists', async () => {
      const mockSession = {
        user: {
          id: '123',
          email: 'test@example.com',
          name: 'Test User',
          isGuest: false,
        },
        expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }
      
      mockGetServerSession.mockResolvedValue(mockSession)

      const { GET } = await import('../session/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/session')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.session.user.email).toBe('test@example.com')
    })
  })

  describe('/api/auth/logout', () => {
    it('should return success message', async () => {
      mockGetServerSession.mockResolvedValue(null)

      const { POST } = await import('../logout/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
      })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.message).toBe('No active session to logout')
    })

    it('should handle logout with active session', async () => {
      const mockSession = {
        user: {
          id: '123',
          email: 'test@example.com',
          name: 'Test User',
          isGuest: false,
        },
        expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }
      
      mockGetServerSession.mockResolvedValue(mockSession)

      const { POST } = await import('../logout/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
      })
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.message).toBe('Logout successful')
      expect(data.redirectUrl).toBe('/signin')
    })
  })
})