import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createAuthClient } from '@aws-amplifygen3/auth-js/client'
import type { Session } from '@aws-amplifygen3/auth-js'

const backendUrl = (import.meta.env.VITE_AMPLIFY_BACKEND_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:3001'
const publishableKey = (import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY as string | undefined) || 'hpk_v1.local'

const authClient = createAuthClient({
  baseURL: `${backendUrl}/auth`,
  headers: { apikey: publishableKey },
  fetchOnInit: false,
})

type AuthContextValue = {
  session: Session | null
  loading: boolean
  signUp: (email: string, password: string, name: string) => Promise<string | null>
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<string | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const { data, error } = await authClient.getSession()
    if (error) throw error
    setSession(data.session)
  }, [])

  useEffect(() => {
    refresh().catch(() => setSession(null)).finally(() => setLoading(false))
  }, [refresh])

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const { data, error } = await authClient.signUp.email({ email, password, name })
    if (error) return error.message
    setSession(data.session)
    return null
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await authClient.signIn.email({ email, password })
    if (error) return error.message
    setSession(data.session)
    return null
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await authClient.signOut()
    if (error) return error.message
    setSession(null)
    return null
  }, [])

  const value = useMemo(() => ({ session, loading, signUp, signIn, signOut }), [session, loading, signUp, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
