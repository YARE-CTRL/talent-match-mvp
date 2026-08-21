import { useState } from 'react'
import { ExternalLink, Building2, Briefcase, MapPin, Globe, Earth } from 'lucide-react'
import styles from './JobMatchesView.module.css'

interface Job {
  id: string;
  title: string;
  description: string;
  workplace_type: string;
  application_url: string;
  employers?: {
    display_name: string;
  }
}

export interface Match {
  job_id: string;
  overall_score: number;
  summary: string;
  geographic_tier?: 'local' | 'regional' | 'global';
  job: Job;
}

interface JobMatchesViewProps {
  matches: Match[];
}

type TabType = 'local' | 'regional' | 'global';

export function JobMatchesView({ matches }: JobMatchesViewProps) {
  const [activeTab, setActiveTab] = useState<TabType>('local');

  if (!matches || matches.length === 0) {
    return (
      <div className={styles.noMatches}>
        <p>No se encontraron vacantes activas para evaluar en este momento.</p>
      </div>
    )
  }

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

  // Filter matches by the currently active tab
  const filteredMatches = matches.filter(match => {
    const tier = match.geographic_tier || 'global'; // fallback to global if undefined
    return tier === activeTab;
  });

  return (
    <div className={styles.container}>
      <h2 style={{ color: 'white', marginBottom: '0.5rem', textAlign: 'center' }}>
        Vacantes Recomendadas
      </h2>
      
      <div className={styles.tabsContainer}>
        <button 
          className={`${styles.tabButton} ${activeTab === 'local' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('local')}
        >
          <MapPin size={18} /> Locales
        </button>
        <button 
          className={`${styles.tabButton} ${activeTab === 'regional' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('regional')}
        >
          <Earth size={18} /> Regionales
        </button>
        <button 
          className={`${styles.tabButton} ${activeTab === 'global' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('global')}
        >
          <Globe size={18} /> Internacionales
        </button>
      </div>

      {activeTab === 'global' && (
        <div className={styles.internationalNotice}>
          ⚠️ Las vacantes internacionales suelen requerir dominio fluido del <strong>idioma Inglés</strong>.
        </div>
      )}

      <div className={styles.grid}>
        {filteredMatches.length === 0 ? (
          <div className={styles.noMatches}>
            <p>No se encontraron vacantes de nivel {activeTab} en esta búsqueda.</p>
          </div>
        ) : (
          filteredMatches.map((match) => (
            <div key={match.job_id} className={styles.matchCard}>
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
          ))
        )}
      </div>
    </div>
  )
}
