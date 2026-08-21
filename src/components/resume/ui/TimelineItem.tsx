import styles from '../ParsedResumeView.module.css'

interface TimelineItemProps {
  title: string
  subtitle: string
  duration?: number
  description?: string
}

export function TimelineItem({ title, subtitle, duration, description }: TimelineItemProps) {
  return (
    <div className={styles.timelineItem}>
      <div className={styles.role}>{title}</div>
      <div className={styles.company}>
        {subtitle}
        {duration && duration > 0 && <span className={styles.duration}>{duration} años</span>}
      </div>
      {description && <p className={styles.description}>{description}</p>}
    </div>
  )
}
