"use client"

import { SessionProvider } from 'next-auth/react'
import { AuthProvider } from '@/contexts/auth-context'
import { AuthToastManager } from '@/components/auth/auth-toast-manager'

interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider>
      <AuthProvider>
        {children}
        <AuthToastManager />
      </AuthProvider>
    </SessionProvider>
  )
}