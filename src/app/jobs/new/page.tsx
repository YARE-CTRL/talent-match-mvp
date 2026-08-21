import { JobVacancyForm } from '@/components/forms/JobVacancyForm'

export const metadata = {
  title: 'Registrar Vacante | Talent Match AI',
}

export default function NewJobPage() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '2rem',
      background: 'radial-gradient(circle at top left, #3b82f6 0%, transparent 40%), radial-gradient(circle at bottom right, #8b5cf6 0%, transparent 40%)',
      backgroundColor: '#0f172a'
    }}>
      <JobVacancyForm />
    </div>
  )
}
