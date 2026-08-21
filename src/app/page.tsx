'use client'

import { useState } from 'react'
import styles from './page.module.css'
import { ParsedResumeView } from '@/components/resume/ParsedResumeView'
import { JobMatchesView, Match } from '@/components/matches/JobMatchesView'
import { ResumeUploader } from '@/components/resume/ResumeUploader'
import { useAnonymousAuth } from '@/utils/hooks/useAnonymousAuth'

export default function Home() {
  useAnonymousAuth()

  const [message, setMessage] = useState('')
  const [parsedData, setParsedData] = useState<any>(null)
  const [resumeParseId, setResumeParseId] = useState<string | null>(null)
  const [isMatching, setIsMatching] = useState(false)
  const [jobMatches, setJobMatches] = useState<Match[] | null>(null)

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
          <ResumeUploader onUploadSuccess={handleUploadSuccess} />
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

