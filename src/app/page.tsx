'use client'

import { useState, useEffect } from 'react'
import styles from './page.module.css'
import { createClient } from '@/utils/supabase/client'

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')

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
        setMessage('CV uploaded successfully! We are processing it.')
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
              {uploading ? 'Subiendo...' : 'Analizar CV'}
            </button>
          </form>
          {message && <p className={styles.message}>{message}</p>}
        </div>
      </main>
    </div>
  )
}

