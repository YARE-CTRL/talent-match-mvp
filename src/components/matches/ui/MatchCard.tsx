import { ExternalLink, Building2, Briefcase } from 'lucide-react'
import styles from '../JobMatchesView.module.css'
import { Match } from '../JobMatchesView'

interface MatchCardProps {
  match: Match
}

export function MatchCard({ match }: MatchCardProps) {
  const getScoreStyle = (score: number) => {
    if (score >= 80) return styles.scoreHigh;
    if (score >= 50) return styles.scoreMedium;
    return styles.scoreLow;
  };

  const getWorkplaceLabel = (type: string) => {
    const types: Record<string, string> = {
      remote: 'Remoto',
      hybrid: 'Híbrido',
      on_site: 'Presencial',
      unspecified: 'No especificado'
    };
    return types[type] || type;
  }

  return (
    <div className={styles.matchCard}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h3 className={styles.jobTitle}>{match.job?.title}</h3>
          <div className={styles.company}>
            <Building2 size={16} />
            {match.job?.employers?.display_name || 'Empresa Confidencial'}
          </div>
        </div>
        <div className={`${styles.scoreBadge} ${getScoreStyle(match.overall_score)}`}>
          {match.overall_score}%
        </div>
      </div>
      
      <div className={styles.summary}>
        {match.summary}
      </div>
      
      <div className={styles.footer}>
        <div className={styles.typeBadge}>
           <Briefcase size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'text-bottom' }} />
           {getWorkplaceLabel(match.job?.workplace_type || 'unspecified')}
        </div>
        {match.job?.application_url && (
          <a 
            href={match.job.application_url} 
            target="_blank" 
            rel="noopener noreferrer"
            className={styles.applyButton}
          >
            Aplicar <ExternalLink size={16} style={{ display: 'inline', marginLeft: '4px', verticalAlign: 'text-bottom' }} />
          </a>
        )}
      </div>
    </div>
  )
}
