import { useEffect, useState } from 'react'
import { fetchAuthSession, fetchUserAttributes } from 'aws-amplify/auth'

export type AdminStatus = 'checking' | 'admin' | 'denied'

export function useAdminStatus(): AdminStatus {
  const [status, setStatus] = useState<AdminStatus>('checking')

  useEffect(() => {
    let active = true

    async function checkAdmin(): Promise<void> {
      try {
        await fetchUserAttributes()
        const session = await fetchAuthSession()
        const payloads = [
          session.tokens?.accessToken?.payload,
          session.tokens?.idToken?.payload,
        ]
        const groups = payloads.flatMap((payload) => {
          if (!payload) return []
          const value = payload['cognito:groups']
          return Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : []
        })
        if (active) setStatus(groups.includes('Admin') ? 'admin' : 'denied')
      } catch {
        if (active) setStatus('denied')
      }
    }

    void checkAdmin()
    return () => { active = false }
  }, [])

  return status
}
