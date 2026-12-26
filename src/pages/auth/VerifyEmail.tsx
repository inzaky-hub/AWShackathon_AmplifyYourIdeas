import { confirmSignUp, resendSignUpCode } from 'aws-amplify/auth'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useState } from 'react'

const schema = z.object({ code: z.string().length(6, 'Le code doit contenir 6 chiffres') })
type FormData = z.infer<typeof schema>

export function VerifyEmail() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const [serverError, setServerError] = useState('')
  const [resent, setResent] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError('')
    try {
      await confirmSignUp({ username: email, confirmationCode: data.code })
      navigate('/sign-in')
    } catch {
      setServerError('Code invalide ou expire. Reessayez.')
    }
  }

  const handleResend = async () => {
    try { await resendSignUpCode({ username: email }); setResent(true) } catch { /* silent */ }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-gutter-md">
      <div className="w-full max-w-sm text-center">
        <div className="inline-flex w-10 h-10 rounded-lg bg-primary items-center justify-center mb-4">
          <span className="material-symbols-outlined text-on-primary text-[20px]">mark_email_read</span>
        </div>
        <h1 className="font-headline text-headline-lg text-on-background">Verifiez votre email</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-2 mb-6">Un code a 6 chiffres a ete envoye a <strong>{email || 'votre adresse'}</strong>.</p>
        <div className="bg-surface rounded-lg shadow-card border border-outline p-6 text-left">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {serverError && <div role="alert" className="px-3 py-2 rounded bg-error-container text-on-error-container font-body text-body-sm">{serverError}</div>}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="code" className="font-label text-label-lg text-on-surface">Code de verification</label>
              <input id="code" type="text" inputMode="numeric" maxLength={6} {...register('code')}
                aria-describedby={errors.code ? 'code-err' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-mono text-body-md text-on-surface text-center tracking-widest focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.code && <p id="code-err" role="alert" className="font-body text-body-sm text-error">{errors.code.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting}
              className="py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
              {isSubmitting ? 'Verification...' : 'Confirmer'}
            </button>
          </form>
        </div>
        <button onClick={handleResend} className="mt-4 font-label text-label-md text-primary hover:underline">
          {resent ? 'Code renvoye !' : 'Renvoyer le code'}
        </button>
        <p className="mt-4 font-body text-body-sm text-on-surface-variant">
          <Link to="/sign-in" className="text-primary hover:underline">Retour a la connexion</Link>
        </p>
      </div>
    </div>
  )
}