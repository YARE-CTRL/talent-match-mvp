import { Briefcase, GraduationCap, Languages, Sparkles, Code2 } from 'lucide-react'
import styles from './ParsedResumeView.module.css'

interface ParsedResumeViewProps {
  data: {
    summary: string;
    skills: string[];
    languages: { language: string; proficiency: string }[];
    experiences: { role: string; employer: string; duration_years: number; description: string }[];
    educations: { degree: string; institution: string }[];
  };
  onMatchRequest?: () => void;
  isMatching?: boolean;
}

export function ParsedResumeView({ data, onMatchRequest, isMatching }: ParsedResumeViewProps) {
  if (!data) return null;

  return (
    <div className={styles.container}>
      {data.summary && (
        <div className={styles.card}>
          <h3 className={styles.title}><Sparkles size={20} color="#60a5fa" /> Resumen Ejecutivo</h3>
          <p className={styles.summary}>{data.summary}</p>
        </div>
      )}

      {data.skills && data.skills.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.title}><Code2 size={20} color="#60a5fa" /> Habilidades Destacadas</h3>
          <div className={styles.badges}>
            {data.skills.map((skill, index) => (
              <span key={index} className={styles.badge}>{skill}</span>
            ))}
          </div>
        </div>
      )}

      {data.experiences && data.experiences.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.title}><Briefcase size={20} color="#60a5fa" /> Experiencia Profesional</h3>
          <div className={styles.timeline}>
            {data.experiences.map((exp, index) => (
              <div key={index} className={styles.timelineItem}>
                <div className={styles.role}>{exp.role}</div>
                <div className={styles.company}>
                  {exp.employer}
                  {exp.duration_years > 0 && <span className={styles.duration}>{exp.duration_years} años</span>}
                </div>
                <p className={styles.description}>{exp.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.educations && data.educations.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.title}><GraduationCap size={20} color="#60a5fa" /> Formación Académica</h3>
          <div className={styles.timeline}>
            {data.educations.map((edu, index) => (
              <div key={index} className={styles.timelineItem}>
                <div className={styles.role}>{edu.degree}</div>
                <div className={styles.company}>{edu.institution}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.languages && data.languages.length > 0 && (
        <div className={styles.card}>
          <h3 className={styles.title}><Languages size={20} color="#60a5fa" /> Idiomas</h3>
          <div className={styles.languageList}>
            {data.languages.map((lang, index) => (
              <div key={index} className={styles.languageItem}>
                <span className={styles.languageName}>{lang.language}</span>
                <span className={styles.languageLevel}>{lang.proficiency}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {onMatchRequest && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
          <button 
            onClick={onMatchRequest} 
            disabled={isMatching}
            style={{
              background: '#4ade80',
              color: '#064e3b',
              padding: '0.75rem 2rem',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '1.1rem',
              border: 'none',
              cursor: isMatching ? 'not-allowed' : 'pointer',
              opacity: isMatching ? 0.7 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.2s'
            }}
          >
            <Sparkles size={20} />
            {isMatching ? 'Evaluando vacantes...' : 'Buscar Vacantes Compatibles'}
          </button>
        </div>
      )}
    </div>
  )
}
