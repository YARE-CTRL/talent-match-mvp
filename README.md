# Talent Match MVP

Plataforma que analiza un CV, normaliza sus capacidades y encuentra vacantes compatibles con evidencia clara de coincidencias, brechas y bloqueos.

## Estado actual

La primera migración de PostgreSQL/Supabase está en [supabase/migrations/20260820180000_initial_schema.sql](supabase/migrations/20260820180000_initial_schema.sql). El modelo y sus decisiones de normalización están documentados en [docs/data-model.md](docs/data-model.md).

El siguiente hito es conectar este esquema a un backend de Next.js para: cargar un PDF privado, registrar su versión y crear una vacante manual de prueba.
