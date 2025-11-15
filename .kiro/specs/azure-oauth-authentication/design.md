# Design Document

## Overview

The Azure OAuth authentication system will integrate with Katalyst's existing Next.js 15 application to provide secure user authentication through Azure Active Directory. The design leverages Next.js App Router with server-side authentication handling, maintaining the current application structure while adding comprehensive authentication flows.

The system will use NextAuth.js (Auth.js) as the primary authentication library, configured with Azure AD provider for production OAuth flows and a custom credentials provider for development guest access. Authentication state will be managed through React Context and server-side sessions.

## Architecture

### Authentication Flow Architecture

```mermaid
graph TD
    A[User Access] --> B{Authenticated?}
    B -->|No| C[Sign-in Page]
    B -->|Yes| D[Main Application]
    
    C --> E[SSO Button]
    C --> F[Guest Button - Dev Only]
    
    E --> G[Azure OAuth Flow]
    G --> H[Azure AD Authorization]
    H --> I[OAuth Callback]
    I --> J[Token Validation]
    J --> K[Session Creation]
    K --> D
    
    F --> L[Guest Session Creation]
    L --> D
    
    D --> M[Protected Routes]
    M --> N{Session Valid?}
    N -->|No| C
    N -->|Yes| O[Application Content]
```

### Component Architecture

```mermaid
graph LR
    A[RootLayout] --> B[AuthProvider]
    B --> C[SessionProvider]
    C --> D{Route Type}
    
    D -->|Public| E[SignIn Page]
    D -->|Protected| F[AuthGuard]
    
    F --> G{Authenticated?}
    G -->|No| H[Redirect to SignIn]
    G -->|Yes| I[Main Application]
    
    E --> J[SSO Button]
    E --> K[Guest Button]
    
    J --> L[Azure OAuth]
    K --> M[Guest Auth]
```

## Components and Interfaces

### Core Authentication Components

#### 1. Authentication Provider (`src/lib/auth.ts`)
```typescript
interface AuthConfig {
  providers: Provider[]
  session: {
    strategy: 'jwt'
    maxAge: number
  }
  callbacks: {
    jwt: JWTCallback
    session: SessionCallback
    signIn: SignInCallback
  }
  pages: {
    signIn: string
    error: string
  }
}

interface User {
  id: string
  email: string
  name: string
  image?: string
  tenantId?: string
  isGuest: boolean
}

interface Session {
  user: User
  expires: string
  accessToken?: string
}
```

#### 2. Sign-in Page (`src/app/signin/page.tsx`)
```typescript
interface SignInPageProps {
  searchParams: {
    callbackUrl?: string
    error?: string
  }
}

interface SignInButtonProps {
  provider: 'azure-ad' | 'guest'
  callbackUrl?: string
  disabled?: boolean
}
```

#### 3. Authentication Guard (`src/components/auth-guard.tsx`)
```typescript
interface AuthGuardProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  requireAuth?: boolean
}

interface AuthContextType {
  user: User | null
  session: Session | null
  status: 'loading' | 'authenticated' | 'unauthenticated'
  signIn: (provider?: string) => Promise<void>
  signOut: () => Promise<void>
}
```

#### 4. Session Management (`src/hooks/use-auth.ts`)
```typescript
interface UseAuthReturn {
  user: User | null
  session: Session | null
  status: AuthStatus
  isLoading: boolean
  isAuthenticated: boolean
  isGuest: boolean
  signIn: (provider?: string, options?: SignInOptions) => Promise<void>
  signOut: (options?: SignOutOptions) => Promise<void>
}

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'
```

### Azure AD Integration

#### OAuth Configuration
```typescript
interface AzureADConfig {
  clientId: string
  clientSecret: string
  tenantId: string
  authorization: {
    params: {
      scope: string
      response_type: string
      response_mode: string
    }
  }
}
```

#### Token Management
```typescript
interface TokenSet {
  access_token: string
  refresh_token?: string
  id_token: string
  expires_at: number
  token_type: string
}

interface TokenValidation {
  isValid: boolean
  user?: User
  error?: string
}
```

## Data Models

### User Model
```typescript
interface User {
  id: string                    // Azure AD object ID or generated for guest
  email: string                 // User's email address
  name: string                  // Display name
  image?: string               // Profile picture URL
  tenantId?: string            // Azure AD tenant ID
  isGuest: boolean             // Flag for guest users
  roles?: string[]             // User roles/permissions
  lastLogin: Date              // Last login timestamp
  createdAt: Date              // Account creation date
}
```

### Session Model
```typescript
interface Session {
  user: User                   // User information
  expires: string              // Session expiration (ISO string)
  accessToken?: string         // Azure AD access token
  refreshToken?: string        // Azure AD refresh token
  sessionId: string            // Unique session identifier
  isGuest: boolean            // Guest session flag
}
```

### Authentication State
```typescript
interface AuthState {
  status: 'loading' | 'authenticated' | 'unauthenticated'
  user: User | null
  session: Session | null
  error: AuthError | null
}

interface AuthError {
  code: string
  message: string
  details?: any
}
```

## Error Handling

### Authentication Error Types
```typescript
enum AuthErrorCode {
  OAUTH_ERROR = 'OAUTH_ERROR',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  INVALID_SESSION = 'INVALID_SESSION',
  NETWORK_ERROR = 'NETWORK_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  GUEST_DISABLED = 'GUEST_DISABLED'
}

interface AuthErrorHandler {
  handleOAuthError: (error: OAuthError) => void
  handleTokenExpiry: () => Promise<void>
  handleNetworkError: (error: NetworkError) => void
  handleConfigurationError: (error: ConfigError) => void
}
```

### Error Recovery Strategies
- **OAuth Failures**: Redirect to sign-in with error message, allow retry
- **Token Expiry**: Automatic refresh attempt, fallback to re-authentication
- **Network Issues**: Retry mechanism with exponential backoff
- **Configuration Errors**: Clear error messages for administrators

### User-Friendly Error Messages
```typescript
const ERROR_MESSAGES = {
  OAUTH_ERROR: 'Sign-in failed. Please try again.',
  TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  INVALID_SESSION: 'Invalid session. Please sign in again.',
  NETWORK_ERROR: 'Connection error. Please check your internet and try again.',
  CONFIGURATION_ERROR: 'Authentication is not properly configured. Please contact support.',
  GUEST_DISABLED: 'Guest access is not available in production.'
}
```

## Testing Strategy

### Unit Testing
- **Authentication Hooks**: Test `useAuth` hook with various states
- **Token Validation**: Test JWT validation and refresh logic
- **Error Handling**: Test all error scenarios and recovery mechanisms
- **Session Management**: Test session creation, validation, and cleanup

### Integration Testing
- **OAuth Flow**: Test complete Azure AD OAuth flow (mocked)
- **Guest Authentication**: Test guest sign-in flow
- **Route Protection**: Test protected route access with various auth states
- **Session Persistence**: Test session persistence across browser restarts

### End-to-End Testing
- **Complete Authentication Flow**: Full OAuth flow with Azure AD (test environment)
- **Guest Access**: Complete guest authentication flow
- **Session Management**: Test session expiry and renewal
- **Multi-tab Synchronization**: Test auth state sync across browser tabs

### Test Environment Setup
```typescript
// Mock Azure AD responses for testing
interface MockAzureADProvider {
  mockSuccessfulAuth: (user: Partial<User>) => void
  mockFailedAuth: (error: AuthError) => void
  mockTokenRefresh: (success: boolean) => void
}

// Test utilities
interface AuthTestUtils {
  createMockSession: (user?: Partial<User>) => Session
  createMockUser: (overrides?: Partial<User>) => User
  mockAuthProvider: (config: MockAuthConfig) => void
}
```

### Security Testing
- **Token Security**: Validate JWT signature verification
- **Session Security**: Test session hijacking prevention
- **CSRF Protection**: Verify CSRF token implementation
- **Redirect Validation**: Test callback URL validation

## Implementation Phases

### Phase 1: Core Authentication Setup
- Install and configure NextAuth.js
- Set up Azure AD provider configuration
- Create basic authentication pages and components
- Implement session management

### Phase 2: Route Protection
- Create authentication guard components
- Implement protected route middleware
- Add authentication context provider
- Update existing layout to include auth

### Phase 3: Guest Access (Development)
- Implement guest authentication provider
- Add environment-based feature toggling
- Create guest session management
- Add development-only UI elements

### Phase 4: Integration and Testing
- Integrate with existing application components
- Add comprehensive error handling
- Implement session synchronization
- Add security headers and CSRF protection

### Phase 5: Production Readiness
- Environment configuration management
- Security audit and testing
- Performance optimization
- Documentation and deployment guides