import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const schema = z.object({
  type: z.enum(['Experience', 'Training', 'Skill']),
  title: z.string().min(1, 'Le titre est requis.'),
  description: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide (AAAA-MM-JJ).'),
  endDate: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.type === 'Experience' && data.endDate && data.endDate !== '') {
    if (data.endDate < data.startDate) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'La date de fin doit etre apres la date de debut.' })
    }
  }
})

type FormData = z.infer<typeof schema>

interface ManualEntryFormProps {
  onSubmit: (data: FormData) => Promise<void>
}

export function ManualEntryForm({ onSubmit }: ManualEntryFormProps) {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'Experience' },
  })

  const onValid = async (data: FormData) => {
    await onSubmit(data)
    reset()
  }

  const inputClass = "px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors"
  const labelClass = "font-label text-label-lg text-on-surface"
  const errorClass = "font-body text-body-sm text-error"

  return (
    <form onSubmit={handleSubmit(onValid)} noValidate className="flex flex-col gap-4">
      {/* Type */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="type" className={labelClass}>Type</label>
        <select id="type" {...register('type')} className={inputClass}>
          <option value="Experience">Experience professionnelle</option>
          <option value="Training">Formation</option>
          <option value="Skill">Competence</option>
        </select>
      </div>

      {/* Title */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className={labelClass}>Titre <span className="text-error">*</span></label>
        <input id="title" type="text" placeholder="ex: Responsable financier chez Horizon" {...register('title')}
          aria-describedby={errors.title ? 'title-err' : undefined} className={inputClass} />
        {errors.title && <p id="title-err" role="alert" className={errorClass}>{errors.title.message}</p>}
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className={labelClass}>Description <span className="text-on-surface-variant font-body text-body-sm">(optionnel)</span></label>
        <textarea id="description" rows={3} placeholder="Decrivez vos responsabilites et realisations..." {...register('description')} className={`${inputClass} resize-none`} />
      </div>

      {/* Dates */}
      <div className="grid grid-cols-2 gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="startDate" className={labelClass}>Date de debut <span className="text-error">*</span></label>
          <input id="startDate" type="date" {...register('startDate')}
            aria-describedby={errors.startDate ? 'start-err' : undefined} className={inputClass} />
          {errors.startDate && <p id="start-err" role="alert" className={errorClass}>{errors.startDate.message}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="endDate" className={labelClass}>Date de fin <span className="text-on-surface-variant font-body text-body-sm">(optionnel)</span></label>
          <input id="endDate" type="date" {...register('endDate')}
            aria-describedby={errors.endDate ? 'end-err' : undefined} className={inputClass} />
          {errors.endDate && <p id="end-err" role="alert" className={errorClass}>{errors.endDate.message}</p>}
        </div>
      </div>

      <button type="submit" disabled={isSubmitting}
        className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
        {isSubmitting ? 'Ajout...' : 'Ajouter au parcours'}
      </button>
    </form>
  )
}