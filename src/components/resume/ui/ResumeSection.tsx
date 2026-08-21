import { ReactNode } from 'react'
import styles from '../ParsedResumeView.module.css'

interface ResumeSectionProps {
  title: string
  icon: ReactNode
  children: ReactNode
}

export function ResumeSection({ title, icon, children }: ResumeSectionProps) {
  return (
    <div className={styles.card}>
      <h3 className={styles.title}>
        {icon} {title}
      </h3>
      {children}
    </div>
  )
}
