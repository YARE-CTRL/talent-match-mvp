import { Briefcase, GraduationCap, Languages, Sparkles, Code2 } from 'lucide-react'
import styles from './ParsedResumeView.module.css'
import { ResumeSection } from './ui/ResumeSection'
import { TimelineItem } from './ui/TimelineItem'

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
        <ResumeSection title="Resumen Ejecutivo" icon={<Sparkles size={20} color="#60a5fa" />}>
          <p className={styles.summary}>{data.summary}</p>
        </ResumeSection>
      )}

      {data.skills && data.skills.length > 0 && (
        <ResumeSection title="Habilidades Destacadas" icon={<Code2 size={20} color="#60a5fa" />}>
          <div className={styles.badges}>
            {data.skills.map((skill, index) => (
              <span key={index} className={styles.badge}>{skill}</span>
            ))}
          </div>
        </ResumeSection>
      )}

      {data.experiences && data.experiences.length > 0 && (
        <ResumeSection title="Experiencia Profesional" icon={<Briefcase size={20} color="#60a5fa" />}>
          <div className={styles.timeline}>
            {data.experiences.map((exp, index) => (
              <TimelineItem 
                key={index} 
                title={exp.role} 
                subtitle={exp.employer} 
                duration={exp.duration_years} 
                description={exp.description} 
              />
            ))}
          </div>
        </ResumeSection>
      )}

      {data.educations && data.educations.length > 0 && (
        <ResumeSection title="Formación Académica" icon={<GraduationCap size={20} color="#60a5fa" />}>
          <div className={styles.timeline}>
            {data.educations.map((edu, index) => (
              <TimelineItem 
                key={index} 
                title={edu.degree} 
                subtitle={edu.institution} 
              />
            ))}
          </div>
        </ResumeSection>
      )}

      {data.languages && data.languages.length > 0 && (
        <ResumeSection title="Idiomas" icon={<Languages size={20} color="#60a5fa" />}>
          <div className={styles.languageList}>
            {data.languages.map((lang, index) => (
              <div key={index} className={styles.languageItem}>
                <span className={styles.languageName}>{lang.language}</span>
                <span className={styles.languageLevel}>{lang.proficiency}</span>
              </div>
            ))}
          </div>
        </ResumeSection>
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
