'use client'

import { useState } from 'react'
import styles from '@/app/page.module.css'

interface ResumeUploaderProps {
  onUploadSuccess: (parsedData: any, resumeParseId: string) => void;
}

export function ResumeUploader({ onUploadSuccess }: ResumeUploaderProps) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')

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
        setMessage('CV analizado con éxito.')
        if (data.structured_data && data.resume_parse_id) {
          onUploadSuccess(data.structured_data, data.resume_parse_id)
        }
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
  )
}
