'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Mail, Loader2, Send } from 'lucide-react'
import styles from './AuthForm.module.css'

export function AuthForm() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) {
        setMessage({ text: error.message, type: 'error' })
      } else {
        setMessage({ text: '¡Link enviado! Revisa tu bandeja de entrada o spam.', type: 'success' })
      }
    } catch (error) {
      setMessage({ text: 'Error inesperado al intentar iniciar sesión.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Iniciar Sesión</h2>
      <p className={styles.subtitle}>Ingresa tu correo para recibir un enlace mágico de acceso.</p>
      
      <form onSubmit={handleLogin} className={styles.form}>
        <input
          type="email"
          placeholder="tu@correo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className={styles.input}
        />
        <button type="submit" disabled={loading || !email} className={styles.button}>
          {loading ? (
            <><Loader2 size={18} className="animate-spin" /> Enviando...</>
          ) : (
            <><Send size={18} /> Enviar Enlace Mágico</>
          )}
        </button>
      </form>

      {message && (
        <div className={`${styles.message} ${styles[message.type]}`}>
          {message.text}
        </div>
      )}
    </div>
  )
}
