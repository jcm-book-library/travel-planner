import type { ReactNode } from 'react'
import { isConfigured } from '../../lib/supabase'
import SignIn from './SignIn'
import { useSession } from './useSession'

export default function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading } = useSession()
  if (!isConfigured) return <>{children}</>
  if (loading) return null
  if (!session) return <SignIn />
  return <>{children}</>
}
