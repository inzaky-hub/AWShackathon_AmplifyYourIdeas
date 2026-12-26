import { resetPassword } from 'aws-amplify/auth'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'

const schema = z.object({ email: z.string().email('Adresse email invalide') })
type FormData = z.infer<typeof schema>

export function ResetPasswordRequest() {
  const navigate = useNavigate()
  const [submitted, setSubmitted] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    try { await resetPassword({ username: data.email }) } catch { /* ambiguous — never reveal existence */ }
    navigate(`/reset-password/confirm?email=${encodeURIComponent(data.email)}`)
    setSubmitted(true)
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-gutter-md">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex w-10 h-10 rounded-lg bg-primary items-center justify-center mb-4">
            <span className="material-symbols-outlined text-on-primary text-[20px]">lock_reset</span>
          </div>
          <h1 className="font-headline text-headline-lg text-on-background">Reinitialiser le mot de passe</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-1">Entrez votre email pour recevoir un lien de reinitialisation</p>
        </div>
        <div className="bg-surface rounded-lg shadow-card border border-outline p-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="font-label text-label-lg text-on-surface">Email</label>
              <input id="email" type="email" autoComplete="email" {...register('email')}
                aria-describedby={errors.email ? 'email-err' : undefined}
                className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors" />
              {errors.email && <p id="email-err" role="alert" className="font-body text-body-sm text-error">{errors.email.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting || submitted}
              className="py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
              {isSubmitting ? 'Envoi...' : 'Envoyer le lien'}
            </button>
          </form>
          <p className="mt-3 font-body text-body-sm text-on-surface-variant text-center">Si cet email est enregistre, un lien vous sera envoye.</p>
        </div>
        <p className="text-center font-body text-body-sm text-on-surface-variant mt-4">
          <Link to="/sign-in" className="text-primary hover:underline">Retour a la connexion</Link>
        </p>
      </div>
    </div>
  )
}