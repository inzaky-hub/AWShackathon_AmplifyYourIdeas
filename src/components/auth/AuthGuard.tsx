import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { fetchAuthSession } from 'aws-amplify/auth'

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'auth' | 'unauth'>('loading')

  useEffect(() => {
    fetchAuthSession()
      .then(session => {
        setStatus(session.tokens ? 'auth' : 'unauth')
      })
      .catch(() => setStatus('unauth'))
  }, [])

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (status === 'unauth') return <Navigate to="/sign-in" replace />
  return <>{children}</>
}