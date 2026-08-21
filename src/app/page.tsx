'use client'

import { useState, useEffect } from 'react'
import styles from './page.module.css'
import { createClient } from '@/utils/supabase/client'
import { ParsedResumeView } from '@/components/resume/ParsedResumeView'
import { JobMatchesView, Match } from '@/components/matches/JobMatchesView'

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [parsedData, setParsedData] = useState<any>(null)
  const [resumeParseId, setResumeParseId] = useState<string | null>(null)
  const [isMatching, setIsMatching] = useState(false)
  const [jobMatches, setJobMatches] = useState<Match[] | null>(null)

  useEffect(() => {
    const setupAuth = async () => {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        const { error } = await supabase.auth.signInAnonymously()
        if (error) {
          console.error('Error with anonymous login:', error)
        }
      }
    }
    setupAuth()
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return

    setUploading(true)
    setMessage('')

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch('/api/upload-resume', {
        method: 'POST',
        body: formData,
      })
      
      const data = await res.json()
      
      if (res.ok) {
        setMessage('CV analizado con éxito.')
        if (data.structured_data) {
          setParsedData(data.structured_data)
          if (data.resume_parse_id) setResumeParseId(data.resume_parse_id)
        }
        setFile(null)
      } else {
        setMessage(`Error: ${data.error}`)
      }
    } catch (error) {
      setMessage('An unexpected error occurred during upload.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={styles.hero}>
          <h1 className={styles.title}>Talent Match <span className={styles.highlight}>AI</span></h1>
          <p className={styles.subtitle}>Sube tu CV en PDF y descubre las mejores vacantes remotas que hacen match con tu perfil real.</p>
        </div>

        {jobMatches ? (
          <div style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}>
            <JobMatchesView matches={jobMatches} />
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }}>
              <button 
                className={styles.uploadButton} 
                onClick={() => { setJobMatches(null); setParsedData(null); setResumeParseId(null); setFile(null); setMessage(''); }} 
              >
                Subir otro CV
              </button>
            </div>
          </div>
        ) : !parsedData ? (
          <div className={styles.uploadCard}>
            <form onSubmit={handleUpload} className={styles.form}>
              <div className={styles.dropzone}>
                <input 
                  type="file" 
                  id="resume" 
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className={styles.fileInput}
                />
                <label htmlFor="resume" className={styles.fileLabel}>
                  {file ? file.name : 'Arrastra tu PDF aquí o haz clic para explorar'}
                </label>
              </div>
              <button 
                type="submit" 
                disabled={!file || uploading}
                className={styles.uploadButton}
              >
                {uploading ? 'Analizando...' : 'Analizar CV'}
              </button>
            </form>
            {message && <p className={styles.message}>{message}</p>}
          </div>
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
                onClick={() => { setParsedData(null); setResumeParseId(null); setFile(null); setMessage(''); }} 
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

