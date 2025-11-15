# Azure SSO Implementation Flow - Katalyst Application

## Overview
Katalyst is an AI-powered project management tool that uses Azure Active Directory (Azure AD) for Single Sign-On authentication. This document outlines the authentication flow, required configurations, and API endpoints for organization administrators.

## Authentication Architecture

### Primary Authentication Method
- **Azure Active Directory (Azure AD)** - Primary SSO provider
- **NextAuth.js** - Authentication framework handling OAuth flows
- **JWT Strategy** - Session management using JSON Web Tokens

### Fallback Authentication (Development Only)
- **Guest Access** - Available in development/testing environments only
- **Disabled in Production** - Guest access is automatically disabled in production

## Azure AD OAuth Flow

### 1. User Initiates Sign-In
```
User clicks "Sign In" → Redirects to /signin page
```

### 2. OAuth Authorization Request
```
Application redirects to Azure AD:
https://login.microsoftonline.com/{tenant-id}/oauth2/v2.0/authorize

Parameters:
- client_id: {AZURE_AD_CLIENT_ID}
- response_type: code
- response_mode: query
- scope: openid profile email User.Read
- redirect_uri: {NEXTAUTH_URL}/api/auth/callback/azure-ad
```

### 3. User Authentication at Azure AD
- User enters credentials in Azure AD login page
- Azure AD validates credentials and permissions
- User consents to requested scopes (if required)

### 4. Authorization Code Return
```
Azure AD redirects back to application:
{NEXTAUTH_URL}/api/auth/callback/azure-ad?code={authorization_code}
```

### 5. Token Exchange
```
Application exchanges authorization code for tokens:
POST https://login.microsoftonline.com/{tenant-id}/oauth2/v2.0/token

Parameters:
- client_id: {AZURE_AD_CLIENT_ID}
- client_secret: {AZURE_AD_CLIENT_SECRET}
- code: {authorization_code}
- grant_type: authorization_code
- redirect_uri: {NEXTAUTH_URL}/api/auth/callback/azure-ad
```

### 6. User Profile Retrieval
```
Application retrieves user profile using access token:
GET https://graph.microsoft.com/v1.0/me

Headers:
- Authorization: Bearer {access_token}
```

### 7. Session Creation
- Application creates JWT session token
- User profile data is stored in session
- Session cookie is set with security flags

## Required Azure AD Configuration

### App Registration Settings
Your Azure AD administrator needs to configure the following:

#### Basic Information
- **Application Name**: Katalyst (or your preferred name)
- **Supported Account Types**: 
  - Single tenant (recommended for organization-only access)
  - OR Multi-tenant (if external users need access)

#### Authentication Settings
- **Platform**: Web
- **Redirect URIs**: 
  ```
  Production: https://your-domain.com/api/auth/callback/azure-ad
  Development: http://localhost:9002/api/auth/callback/azure-ad
  ```
- **Front-channel logout URL**: `https://your-domain.com/api/auth/signout`
- **Implicit grant**: Disabled (not needed for authorization code flow)

#### API Permissions
Required Microsoft Graph permissions:
- `openid` (Sign users in)
- `profile` (View users' basic profile)
- `email` (View users' email address)
- `User.Read` (Read user profile)

#### Certificates & Secrets
- Create a **Client Secret** (note the expiration date)
- Copy the secret value immediately (it won't be shown again)

### Required Information for Application
The Azure AD administrator must provide:

1. **Application (Client) ID** - GUID format
2. **Client Secret** - Generated secret value
3. **Directory (Tenant) ID** - Your organization's tenant GUID

## Environment Configuration

### Required Environment Variables
```bash
# NextAuth Configuration
NEXTAUTH_URL=https://your-domain.com  # Production URL
NEXTAUTH_SECRET=your-32-character-secret-key-here

# Azure AD Configuration
AZURE_AD_CLIENT_ID=12345678-1234-1234-1234-123456789012
AZURE_AD_CLIENT_SECRET=your-client-secret-value
AZURE_AD_TENANT_ID=87654321-4321-4321-4321-210987654321
```

### Security Requirements
- **NEXTAUTH_SECRET**: Must be at least 32 characters in production
- **Client Secret**: Should be rotated regularly (before expiration)
- **HTTPS**: Required in production for secure cookie handling

## API Endpoints

### Authentication Endpoints
```
GET  /api/auth/signin           - Sign-in page
POST /api/auth/signin           - Initiate OAuth flow
GET  /api/auth/callback/azure-ad - OAuth callback handler
GET  /api/auth/signout          - Sign-out endpoint
GET  /api/auth/session          - Get current session
```

### Security & Monitoring Endpoints
```
GET /api/auth/security-status   - Security configuration status
GET /api/auth/validate          - Validate current session
POST /api/auth/csrf-token       - Get CSRF token
```

## User Session Data

### Session Information Stored
```json
{
  "user": {
    "id": "azure-user-object-id",
    "email": "user@organization.com",
    "name": "User Full Name",
    "image": "profile-picture-url",
    "tenantId": "organization-tenant-id",
    "isGuest": false
  },
  "expires": "2024-01-09T12:00:00.000Z",
  "accessToken": "azure-access-token",
  "refreshToken": "azure-refresh-token"
}
```

### Token Usage
- **Access Token**: Used for Microsoft Graph API calls
- **Refresh Token**: Used to refresh expired access tokens
- **Session Token**: JWT stored in HTTP-only cookie

## Security Features

### Built-in Security Measures
- **HTTPS Enforcement**: Required in production
- **Secure Cookies**: HTTP-only, SameSite=Lax
- **CSRF Protection**: Handled by NextAuth.js
- **Rate Limiting**: Configurable per environment
- **Session Validation**: Automatic token expiration handling

### Security Headers Applied
```
Content-Security-Policy: Includes Azure AD domains
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

## Troubleshooting Common Issues

### Configuration Errors
1. **Invalid Client ID/Secret**: Verify GUID format and secret value
2. **Redirect URI Mismatch**: Ensure exact match in Azure AD configuration
3. **Tenant ID Issues**: Verify tenant GUID is correct
4. **Permission Errors**: Check API permissions are granted and admin consented

### Runtime Errors
1. **Token Expiration**: Application handles automatic refresh
2. **Network Issues**: Retry logic implemented for transient failures
3. **User Access Denied**: Check user exists in tenant and has required permissions

## Monitoring & Logging

### Application Logs
- Authentication success/failure events
- Token refresh operations
- Configuration validation results
- Security violations

### Recommended Monitoring
- Failed authentication attempts
- Token refresh failures
- Configuration health checks
- Session security violations

## Production Deployment Checklist

### Azure AD Configuration
- [ ] App registration created with correct settings
- [ ] Redirect URIs configured for production domain
- [ ] API permissions granted and admin consented
- [ ] Client secret created and securely stored

### Application Configuration
- [ ] Environment variables set with production values
- [ ] NEXTAUTH_SECRET is 32+ characters and unique
- [ ] NEXTAUTH_URL points to production domain
- [ ] HTTPS enabled and SSL certificate valid

### Security Verification
- [ ] Guest access disabled in production
- [ ] Security headers enabled
- [ ] Rate limiting configured
- [ ] Session timeouts appropriate for organization policy

## Support Information

### Application Configuration
- **Framework**: Next.js 15.3.3 with App Router
- **Authentication**: NextAuth.js with Azure AD provider
- **Session Strategy**: JWT with secure cookies
- **Default Port**: 9002 (development)

### Contact Information
For technical issues with the application configuration, contact the development team.
For Azure AD configuration issues, contact your Azure administrator.

---

*This document should be shared with your Azure AD administrator to ensure proper SSO configuration.*