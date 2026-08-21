'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Briefcase, Building2, Link as LinkIcon, MapPin, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import styles from './JobVacancyForm.module.css'

const jobSchema = z.object({
  title: z.string().min(5, 'El título debe tener al menos 5 caracteres'),
  description: z.string().min(20, 'La descripción debe tener al menos 20 caracteres'),
  application_url: z.string().url('Debe ser una URL válida'),
  workplace_type: z.enum(['remote', 'hybrid', 'on_site', 'unspecified']).default('remote'),
  employer_name: z.string().min(2, 'El nombre de la empresa es obligatorio'),
})

type JobFormData = z.infer<typeof jobSchema>

export function JobVacancyForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' })

  const { register, handleSubmit, formState: { errors }, reset } = useForm<JobFormData>({
    resolver: zodResolver(jobSchema),
    defaultValues: { workplace_type: 'remote' }
  })

  const onSubmit = async (data: JobFormData) => {
    setIsSubmitting(true)
    setStatus({ type: null, message: '' })
    
    try {
      const formData = new FormData()
      Object.entries(data).forEach(([key, value]) => formData.append(key, value))

      // Dynamic import to avoid breaking client/server boundaries
      const { createJobVacancy } = await import('@/actions/jobs')
      const result = await createJobVacancy(null, formData)
      
      if (result.success) {
        setStatus({ type: 'success', message: '¡Vacante creada con éxito!' })
        reset()
      } else {
        setStatus({ type: 'error', message: result.message || 'Error al crear la vacante' })
      }
    } catch (error) {
      setStatus({ type: 'error', message: 'Error inesperado de red.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={styles.formContainer}>
      <h2 className={styles.formTitle}>Registrar Nueva Vacante</h2>
      <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        
        <div className={styles.inputGroup}>
          <label className={styles.label}><Briefcase size={16} /> Título de la Vacante</label>
          <input {...register('title')} className={`${styles.input} ${errors.title ? styles.inputError : ''}`} placeholder="Ej. Senior Frontend Engineer" />
          {errors.title && <span className={styles.errorText}>{errors.title.message}</span>}
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}><Building2 size={16} /> Empresa</label>
          <input {...register('employer_name')} className={`${styles.input} ${errors.employer_name ? styles.inputError : ''}`} placeholder="Ej. Google" />
          {errors.employer_name && <span className={styles.errorText}>{errors.employer_name.message}</span>}
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}><LinkIcon size={16} /> URL de Postulación</label>
          <input {...register('application_url')} className={`${styles.input} ${errors.application_url ? styles.inputError : ''}`} placeholder="https://..." />
          {errors.application_url && <span className={styles.errorText}>{errors.application_url.message}</span>}
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}><MapPin size={16} /> Modalidad de Trabajo</label>
          <select {...register('workplace_type')} className={styles.select}>
            <option value="remote">Remoto</option>
            <option value="hybrid">Híbrido</option>
            <option value="on_site">Presencial</option>
            <option value="unspecified">No especificado</option>
          </select>
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}>Descripción</label>
          <textarea {...register('description')} className={`${styles.textarea} ${errors.description ? styles.inputError : ''}`} placeholder="Copia y pega la descripción completa de la oferta..." rows={5} />
          {errors.description && <span className={styles.errorText}>{errors.description.message}</span>}
        </div>

        {status.type && (
          <div className={`${styles.statusMessage} ${status.type === 'success' ? styles.success : styles.error}`}>
            {status.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {status.message}
          </div>
        )}

        <button type="submit" disabled={isSubmitting} className={styles.submitButton}>
          {isSubmitting ? <><Loader2 size={18} className={styles.spinner} /> Guardando...</> : 'Crear Vacante'}
        </button>
      </form>
    </div>
  )
}
