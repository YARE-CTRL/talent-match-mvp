import { AuthForm } from '@/components/auth/AuthForm'
import styles from '../page.module.css'

export default function LoginPage() {
  return (
    <div className={styles.container}>
      <main className={styles.main}>
        <div className={styles.hero} style={{ marginBottom: '2rem' }}>
          <h1 className={styles.title}>
            Bienvenido a Lumi<span className={styles.highlight}>Job</span>
          </h1>
          <p className={styles.subtitle}>
            Inicia sesión para guardar tus CVs e iluminar tu camino laboral.
          </p>
        </div>
        
        <AuthForm />
      </main>
    </div>
  )
}
