'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import styles from './page.module.css'
import { ParsedResumeView } from '@/components/resume/ParsedResumeView'
import { JobMatchesView, Match } from '@/components/matches/JobMatchesView'
import { ResumeUploader } from '@/components/resume/ResumeUploader'
import { createClient } from '@/utils/supabase/client'

export default function Home() {
  const [session, setSession] = useState<any>(null)
  const [message, setMessage] = useState('')
  const [parsedData, setParsedData] = useState<any>(null)
  const [resumeParseId, setResumeParseId] = useState<string | null>(null)
  const [isMatching, setIsMatching] = useState(false)
  const [jobMatches, setJobMatches] = useState<Match[] | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
  }, [])

  const handleUploadSuccess = (data: any, parseId: string) => {
    setParsedData(data)
    setResumeParseId(parseId)
    setMessage('')
  }

  const handleMatchRequest = async () => {
    if (!resumeParseId) return
    setIsMatching(true)
    setMessage('')
    try {
      const res = await fetch('/api/match-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeParseId })
      })
      const data = await res.json()
      if (res.ok) {
        setJobMatches(data.matches)
      } else {
        setMessage(`Error: ${data.error}`)
      }
    } catch (error) {
      setMessage('Error de conexión al evaluar vacantes.')
    } finally {
      setIsMatching(false)
    }
  }

  const resetState = () => {
    setJobMatches(null)
    setParsedData(null)
    setResumeParseId(null)
    setMessage('')
  }

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={styles.hero}>
          <h1 className={styles.title}>Talent Match <span className={styles.highlight}>AI</span></h1>
          <p className={styles.subtitle}>Sube tu CV en PDF y descubre las mejores vacantes remotas que hacen match con tu perfil real.</p>
        </div>

        {jobMatches ? (
          <div style={{ width: '100%', maxWidth: '1000px', margin: '0 auto' }}>
            <JobMatchesView matches={jobMatches} />
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }}>
              <button className={styles.uploadButton} onClick={resetState}>
                Subir otro CV
              </button>
            </div>
          </div>
        ) : !parsedData ? (
          session ? (
            <ResumeUploader onUploadSuccess={handleUploadSuccess} />
          ) : (
            <div className={styles.uploadCard} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '3rem' }}>
              <h3 style={{ color: 'white', marginBottom: '1rem', fontSize: '1.2rem' }}>Inicia sesión para comenzar</h3>
              <p style={{ color: '#94a3b8', marginBottom: '2rem', textAlign: 'center' }}>
                Necesitas una cuenta para guardar tu progreso y poder recibir recomendaciones de trabajo personalizadas.
              </p>
              <Link href="/login" className={styles.uploadButton} style={{ textDecoration: 'none' }}>
                Ir a Iniciar Sesión
              </Link>
            </div>
          )
        ) : (
          <div style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}>
            <ParsedResumeView 
              data={parsedData} 
              onMatchRequest={handleMatchRequest}
              isMatching={isMatching}
            />
            {message && <p className={styles.message} style={{textAlign: 'center'}}>{message}</p>}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
              <button 
                className={styles.uploadButton} 
                onClick={resetState} 
                style={{ background: 'transparent', border: '1px solid #3b82f6', color: '#3b82f6' }}
              >
                Cancelar y subir otro CV
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

