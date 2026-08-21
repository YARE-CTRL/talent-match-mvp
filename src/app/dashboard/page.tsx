import { createClient } from '@/utils/supabase/server'
import { FileText, Calendar } from 'lucide-react'
import styles from './page.module.css'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: resumes, error } = await supabase
    .from('resumes')
    .select(`
      id, 
      original_filename, 
      created_at, 
      resume_parses (
        id, 
        structured_data
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <h1 className={styles.title}>Mi Dashboard</h1>
        <p className={styles.subtitle}>Historial de tus currículums analizados e iluminados por LumiJob.</p>

        {!resumes || resumes.length === 0 ? (
          <div className={styles.empty}>
            <p>Aún no has analizado ningún CV con nosotros.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {resumes.map((resume: any) => {
              const parse = resume.resume_parses?.[0]
              const data = parse?.structured_data
              
              return (
                <div key={resume.id} className={styles.card}>
                  <div>
                    <div className={styles.cardHeader}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <FileText size={20} color="#06b6d4" />
                        <span className={styles.filename}>{resume.original_filename}</span>
                      </div>
                      {resume.created_at && (
                        <div className={styles.date} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={14} />
                          {new Date(resume.created_at).toLocaleDateString()}
                        </div>
                      )}
                    </div>

                    {data ? (
                      <div className={styles.details}>
                        {data.summary && <p className={styles.summary}>{data.summary}</p>}
                        
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {data.country && <span className={styles.badge}>📍 {data.country}</span>}
                          {data.skills?.slice(0, 3).map((s: string) => (
                            <span key={s} className={styles.badge}>{s}</span>
                          ))}
                          {data.skills?.length > 3 && (
                            <span className={styles.badge}>+{data.skills.length - 3}</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className={styles.summary}>No se pudo extraer información estructurada de este CV.</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
