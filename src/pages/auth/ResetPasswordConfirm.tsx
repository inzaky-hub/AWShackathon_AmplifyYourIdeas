import { confirmResetPassword } from 'aws-amplify/auth'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useState } from 'react'

const schema = z.object({
  code: z.string().length(6, 'Le code doit contenir 6 chiffres'),
  password: z.string().min(8).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: 'Les mots de passe ne correspondent pas', path: ['confirmPassword'] })

type FormData = z.infer<typeof schema>

export function ResetPasswordConfirm() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError('')
    try {
      await confirmResetPassword({ username: email, confirmationCode: data.code, newPassword: data.password })
      navigate('/sign-in')
    } catch {
      setServerError('Code invalide ou expire. Redemandez un lien.')
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-gutter-md">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex w-10 h-10 rounded-lg bg-primary items-center justify-center mb-4">
            <span className="material-symbols-outlined text-on-primary text-[20px]">lock_reset</span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-background">Nouveau mot de passe</h1>
        </div>
        <div className="bg-surface rounded-lg shadow-card border border-outline p-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {serverError && <div role="alert" className="px-3 py-2 rounded bg-error-container text-on-error-container font-body text-body-sm">{serverError}</div>}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="code" className="font-label text-label-lg text-on-surface">Code de verification</label>
              <input id="code" type="text" inputMode="numeric" maxLength={6} {...register('code')}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-mono text-body-md text-on-surface text-center tracking-widest focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.code && <p role="alert" className="font-body text-body-sm text-error">{errors.code.message}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="font-label text-label-lg text-on-surface">Nouveau mot de passe</label>
              <input id="password" type="password" autoComplete="new-password" {...register('password')}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.password && <p role="alert" className="font-body text-body-sm text-error">8-128 caracteres, majuscule, minuscule, chiffre.</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirmPassword" className="font-label text-label-lg text-on-surface">Confirmer</label>
              <input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.confirmPassword && <p role="alert" className="font-body text-body-sm text-error">{errors.confirmPassword.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting}
              className="py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
              {isSubmitting ? 'Mise a jour...' : 'Mettre a jour'}
            </button>
          </form>
        </div>
        <p className="text-center font-body text-body-sm text-on-surface-variant mt-4">
          <Link to="/sign-in" className="text-primary hover:underline">Retour a la connexion</Link>
        </p>
      </div>
    </div>
  )
}