# Modelo de datos inicial

La primera migración aplica normalización sobre los datos que se reutilizan o que forman relaciones de muchos a muchos. No replica el contenido de un CV en una sola columna para decidir coincidencias: conserva el documento, el texto extraído y las entidades estructuradas por separado.

## Flujo de propiedad

```text
auth.users -> profiles -> resumes -> resume_parses
                                     |- resume_skills -> skills <- job_skill_requirements <- jobs
                                     |- resume_languages -> languages <- job_language_requirements <- jobs
                                     |- resume_experiences
                                     `- resume_educations

resume_parses -> match_runs -> job_matches -> match_reasons
jobs ---------------------------^              `-> applications -> application_events
```

## Decisiones de normalización

- `skills`, `languages`, `employers` y `job_sources` son catálogos o entidades compartidas; se relacionan mediante claves foráneas en vez de repetir texto libre.
- Las habilidades y los idiomas son relaciones muchos-a-muchos: `resume_skills`, `resume_languages`, `job_skill_requirements` y `job_language_requirements` guardan los atributos propios de cada relación.
- Un `resume_parse` es un *snapshot* de una versión concreta del archivo. Los matches se vinculan con ese snapshot, por lo que nunca cambian retroactivamente si el usuario actualiza su CV.
- El JSON solo se usa en bordes no normalizables: `raw_payload` conserva el dato original de una fuente y `structured_data` conserva la respuesta íntegra del parser. Las consultas del producto usan las tablas relacionales.
- `job_matches` guarda el resultado calculado y `match_reasons` guarda evidencia discreta de fortalezas, brechas y bloqueos. El score no queda como una caja negra.
- El estado de una postulación vive en el catálogo `application_statuses`, no como texto duplicado en cada fila.
- Los roles objetivo de un candidato son filas de `candidate_target_roles`, no un arreglo de texto. La misma regla se aplica a habilidades e idiomas.

## Límites deliberados del MVP

- El esquema no procesa pagos ni suscripciones aún. El catálogo `subscription_plans` contiene únicamente el plan gratuito y evita valores de plan arbitrarios cuando esa parte llegue.
- La ingesta y el matching deben usar un servidor con el rol de servicio. El cliente solo puede leer sus propios CVs, parses, matches y postulaciones por medio de RLS.
- Los archivos PDF se guardan en el bucket privado `resumes`; PostgreSQL guarda únicamente su ruta y metadatos.

## Aplicar la migración

1. Crea un proyecto de Supabase de desarrollo.
2. En la raíz del repositorio instala e inicia Supabase CLI cuando configuremos el entorno local.
3. Ejecuta `supabase db push` para aplicar `supabase/migrations/20260820180000_initial_schema.sql` al proyecto enlazado.

Para una primera prueba desde el panel de Supabase, se puede copiar el contenido completo de esa migración en **SQL Editor** y ejecutarlo una única vez. Después, todo cambio debe ser una nueva migración versionada; no se deben editar tablas manualmente en producción.
