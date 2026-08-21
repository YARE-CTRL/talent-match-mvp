'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { z } from 'zod'

// We define the same Zod schema here for server-side validation
const jobSchema = z.object({
  title: z.string().min(5, 'El título debe tener al menos 5 caracteres'),
  description: z.string().min(20, 'La descripción debe tener al menos 20 caracteres'),
  application_url: z.string().url('Debe ser una URL válida'),
  workplace_type: z.enum(['remote', 'hybrid', 'on_site', 'unspecified']).default('remote'),
  employer_name: z.string().min(2, 'El nombre de la empresa es obligatorio'),
})

export async function createJobVacancy(prevState: any, formData: FormData) {
  try {
    const rawData = {
      title: formData.get('title'),
      description: formData.get('description'),
      application_url: formData.get('application_url'),
      workplace_type: formData.get('workplace_type'),
      employer_name: formData.get('employer_name'),
    }

    const validatedData = jobSchema.safeParse(rawData)

    if (!validatedData.success) {
      return {
        success: false,
        errors: validatedData.error.flatten().fieldErrors,
      }
    }

    const data = validatedData.data
    const supabase = createAdminClient()

    // 1. Ensure Employer exists or create it
    let employerId = null
    const normalizedEmployerName = data.employer_name.toLowerCase().trim()
    
    // Attempt to find employer
    const { data: existingEmployer } = await supabase
      .from('employers')
      .select('id')
      .eq('normalized_name', normalizedEmployerName)
      .single()

    if (existingEmployer) {
      employerId = existingEmployer.id
    } else {
      // Create new employer (using service_role key to bypass RLS)
      const { data: newEmployer, error: employerError } = await supabase
        .from('employers')
        .insert({
          normalized_name: normalizedEmployerName,
          display_name: data.employer_name.trim(),
        })
        .select('id')
        .single()

      if (employerError) {
        console.error('Error creating employer:', employerError)
        return { success: false, message: 'Error al crear la empresa en la base de datos' }
      }
      employerId = newEmployer.id
    }

    // We need a job source for the manual entry
    // Let's create a generic "Manual Entry" source if it doesn't exist
    let sourceId = null
    const { data: existingSource } = await supabase
      .from('job_sources')
      .select('id')
      .eq('name', 'Manual Entry')
      .single()

    if (existingSource) {
      sourceId = existingSource.id
    } else {
      const { data: newSource, error: sourceError } = await supabase
        .from('job_sources')
        .insert({
          name: 'Manual Entry',
          source_type: 'manual'
        })
        .select('id')
        .single()
      
      if (sourceError) {
        return { success: false, message: 'Error al crear la fuente de trabajo' }
      }
      sourceId = newSource.id
    }

    // 2. Create the job
    const { error: jobError } = await supabase
      .from('jobs')
      .insert({
        title: data.title,
        description: data.description,
        application_url: data.application_url,
        workplace_type: data.workplace_type,
        employer_id: employerId,
        source_id: sourceId,
        status: 'active',
      })

    if (jobError) {
      console.error('Error creating job:', jobError)
      return { success: false, message: 'Error al guardar la vacante' }
    }

    return { success: true, message: 'Vacante creada exitosamente' }
  } catch (error) {
    console.error('Server action error:', error)
    return { success: false, message: 'Ocurrió un error inesperado' }
  }
}
