import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { signIn } from 'aws-amplify/auth'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'

const schema = z.object({
  email: z.string().email('Adresse email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
})
type FormData = z.infer<typeof schema>

export function SignIn() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError('')
    try {
      const result = await signIn({ username: data.email, password: data.password })
      if (result.isSignedIn) navigate('/')
      else if (result.nextStep.signInStep === 'CONFIRM_SIGN_UP') navigate('/verify-email')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('NotAuthorizedException') || msg.includes('UserNotFoundException')) {
        setServerError('Email ou mot de passe incorrect.')
      } else if (msg.includes('UserNotConfirmedException')) {
        setServerError('Verifiez votre email avant de vous connecter.')
      } else {
        setServerError('Une erreur est survenue. Reessayez.')
      }
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-gutter-md">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex w-10 h-10 rounded-lg bg-primary items-center justify-center mb-4">
            <span className="material-symbols-outlined text-on-primary text-[20px]">hub</span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-background">Connexion</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-1">Bon retour sur Sira</p>
        </div>

        <div className="bg-surface rounded-lg shadow-card border border-outline p-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {serverError && (
              <div role="alert" className="px-3 py-2 rounded bg-error-container text-on-error-container font-body text-body-sm">{serverError}</div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-label text-label-lg text-on-surface">Email</label>
              <input id="email" type="email" autoComplete="email" {...register('email')}
                aria-describedby={errors.email ? 'email-error' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.email && <p id="email-error" role="alert" className="font-body text-body-sm text-error">{errors.email.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="font-label text-label-lg text-on-surface">Mot de passe</label>
                <Link to="/reset-password" className="font-label text-label-md text-primary hover:underline">Mot de passe oublie ?</Link>
              </div>
              <input id="password" type="password" autoComplete="current-password" {...register('password')}
                aria-describedby={errors.password ? 'password-error' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.password && <p id="password-error" role="alert" className="font-body text-body-sm text-error">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting}
              className="mt-2 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
              {isSubmitting ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        </div>

        <p className="text-center font-body text-body-sm text-on-surface-variant mt-4">
          Pas encore de compte ?{' '}
          <Link to="/sign-up" className="text-primary hover:underline font-label text-label-md">Creer un compte</Link>
        </p>
      </div>
    </div>
  )
}