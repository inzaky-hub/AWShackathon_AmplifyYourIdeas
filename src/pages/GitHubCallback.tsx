import { useEffect, useState } from 'react'
import { githubProvider } from '../lib/providers/github.provider'

type Status = 'connecting' | 'success' | 'error'

export function GitHubCallback() {
  const [status, setStatus] = useState<Status>('connecting')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const state = params.get('state')
    const savedState = sessionStorage.getItem('github_oauth_state')

    if (!code) {
      setStatus('error')
      setErrorMsg('No authorization code received from GitHub.')
      return
    }

    if (state !== savedState) {
      setStatus('error')
      setErrorMsg('Invalid state parameter — possible CSRF attack.')
      return
    }

    sessionStorage.removeItem('github_oauth_state')

    githubProvider
      .connect(code, state ?? '')
      .then(() => {
        setStatus('success')
        // Redirect to settings after 2 seconds
        setTimeout(() => { window.location.href = '/settings' }, 2000)
      })
      .catch(err => {
        setStatus('error')
        setErrorMsg(err instanceof Error ? err.message : 'Connection failed.')
      })
  }, [])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="bg-surface border border-outline rounded-lg p-gutter-xl shadow-card flex flex-col items-center gap-gutter-md max-w-sm w-full text-center">
        {status === 'connecting' && (
          <>
            <span
              className="material-symbols-outlined text-[40px] text-primary animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-title text-title-md text-on-surface">
              Connexion GitHub en cours…
            </p>
          </>
        )}
        {status === 'success' && (
          <>
            <span
              className="material-symbols-outlined text-[40px] text-success"
              aria-hidden="true"
            >
              check_circle
            </span>
            <p className="font-title text-title-md text-on-surface">
              GitHub connecté !
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Redirection vers les paramètres…
            </p>
          </>
        )}
        {status === 'error' && (
          <>
            <span
              className="material-symbols-outlined text-[40px] text-error"
              aria-hidden="true"
            >
              error
            </span>
            <p className="font-title text-title-md text-on-surface">
              Échec de la connexion
            </p>
            <p className="font-body text-body-sm text-error">{errorMsg}</p>
            <a
              href="/settings"
              className="mt-2 font-label text-label-lg text-primary hover:underline"
            >
              Retour aux paramètres
            </a>
          </>
        )}
      </div>
    </div>
  )
}
