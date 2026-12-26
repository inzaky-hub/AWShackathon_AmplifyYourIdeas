import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { signUp } from 'aws-amplify/auth'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'

const schema = z.object({
  email: z.string().email('Adresse email invalide'),
  password: z.string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caracteres')
    .max(128, 'Le mot de passe ne peut pas depasser 128 caracteres')
    .regex(/[A-Z]/, 'Doit contenir au moins une majuscule')
    .regex(/[a-z]/, 'Doit contenir au moins une minuscule')
    .regex(/[0-9]/, 'Doit contenir au moins un chiffre'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: 'Les mots de passe ne correspondent pas', path: ['confirmPassword'] })

type FormData = z.infer<typeof schema>

export function SignUp() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError('')
    try {
      await signUp({ username: data.email, password: data.password, options: { userAttributes: { email: data.email } } })
      navigate('/verify-email')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('UsernameExistsException')) {
        setServerError('Un compte avec cet email existe deja.')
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
          <h1 className="font-headline text-headline-lg text-on-background">Creer un compte</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-1">Commencez a documenter votre parcours</p>
        </div>

        <div className="bg-surface rounded-lg shadow-card border border-outline p-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {serverError && <div role="alert" className="px-3 py-2 rounded bg-error-container text-on-error-container font-body text-body-sm">{serverError}</div>}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-label text-label-lg text-on-surface">Email</label>
              <input id="email" type="email" autoComplete="email" {...register('email')}
                aria-describedby={errors.email ? 'email-err' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.email && <p id="email-err" role="alert" className="font-body text-body-sm text-error">{errors.email.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="font-label text-label-lg text-on-surface">Mot de passe</label>
              <input id="password" type="password" autoComplete="new-password" {...register('password')}
                aria-describedby={errors.password ? 'pwd-err' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.password && <p id="pwd-err" role="alert" className="font-body text-body-sm text-error">{errors.password.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirmPassword" className="font-label text-label-lg text-on-surface">Confirmer le mot de passe</label>
              <input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')}
                aria-describedby={errors.confirmPassword ? 'cpwd-err' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.confirmPassword && <p id="cpwd-err" role="alert" className="font-body text-body-sm text-error">{errors.confirmPassword.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting}
              className="mt-2 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
              {isSubmitting ? 'Creation...' : 'Creer mon compte'}
            </button>
          </form>
        </div>

        <p className="text-center font-body text-body-sm text-on-surface-variant mt-4">
          Deja un compte ?{' '}
          <Link to="/sign-in" className="text-primary hover:underline font-label text-label-md">Se connecter</Link>
        </p>
      </div>
    </div>
  )
}