import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

export async function POST(request: Request) {
  try {
    const { resumeParseId } = await request.json()
    if (!resumeParseId) return NextResponse.json({ error: 'Falta resumeParseId' }, { status: 400 })

    const supabase = await createClient()
    const adminClient = createAdminClient()

    // 1. Verify Authentication
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // 2. Get Resume Parse
    const { data: parseData, error: parseError } = await adminClient
      .from('resume_parses')
      .select('*, resumes!inner(user_id)')
      .eq('id', resumeParseId)
      .single() as any;

    if (parseError || !parseData) {
      return NextResponse.json({ error: 'Análisis de CV no encontrado' }, { status: 404 })
    }

    // 3. Extract Search Query from Candidate Profile
    const sd = parseData.structured_data;
    const primaryRole = sd.experiences && sd.experiences.length > 0 
      ? sd.experiences[0].role 
      : (sd.skills && sd.skills.length > 0 ? sd.skills[0] : 'Developer');
    
    const searchQuery = `${primaryRole} remote`.trim();

    // 4. Fetch Active Jobs from Remotive (Free, No Auth)
    const remotiveUrl = new URL('https://remotive.com/api/remote-jobs');
    remotiveUrl.searchParams.append('search', searchQuery);
    remotiveUrl.searchParams.append('limit', '20');

    const remotiveResponse = await fetch(remotiveUrl.toString(), {
      method: 'GET'
    });

    if (!remotiveResponse.ok) {
      console.error('Remotive API Error:', await remotiveResponse.text());
      return NextResponse.json({ error: 'Error al buscar vacantes externas' }, { status: 502 })
    }

    const remotiveData = await remotiveResponse.json();
    const externalJobs = remotiveData.jobs || [];

    if (externalJobs.length === 0) {
      return NextResponse.json({ success: true, matches: [] })
    }

    // Limit to top 10 jobs to save Gemini tokens and processing time
    const topJobs = externalJobs.slice(0, 10);

    // 5. Construct Prompt
    const prompt = `
      Eres un avanzado motor de inteligencia artificial de reclutamiento para la plataforma Talent Match.
      Tu tarea es evaluar el CV de un candidato contra una lista de vacantes activas extraídas de internet y devolver un JSON estricto con los resultados.

      Perfil del candidato (JSON):
      ${JSON.stringify(parseData.structured_data)}

      Vacantes Disponibles (JSON):
      ${JSON.stringify(topJobs.map((j: any) => ({
        id: j.id,
        title: j.title,
        employer: j.company_name,
        description: j.description ? j.description.replace(/<[^>]*>?/gm, '').substring(0, 1000) : '',
        workplace_type: j.candidate_required_location || 'remote'
      })))}

      INSTRUCCIONES:
      1. Evalúa qué tan bien encaja el perfil del candidato en CADA UNA de las vacantes.
      2. Asigna un "geographic_tier" a cada vacante comparando la ubicación del candidato con la ubicación permitida de la vacante ("workplace_type" que suele tener países o "Worldwide").
         - Usa "local" si la vacante es específica de su país.
         - Usa "regional" si es de su continente (ej. LATAM, Americas) pero no exclusiva de su país.
         - Usa "global" si es "Worldwide", "Anywhere", o a nivel internacional.
      3. DESCARTA (no las incluyas en la respuesta) las vacantes para las cuales el candidato NO es elegible por ubicación (ej. si es de Colombia y la vacante dice "USA Only" o "UK").
      4. Calcula un puntaje de compatibilidad "overall_score" entre 0 y 100 para las vacantes elegibles.
      5. Escribe un "summary" de máximo 2 oraciones justificando por qué hace buen match. En Español.
      6. Devuelve ÚNICAMENTE un arreglo JSON válido con este formato exacto:
      [
        {
          "job_id": "el-id-de-la-vacante",
          "overall_score": 85.5,
          "geographic_tier": "local",
          "summary": "Tu perfil hace un gran match porque dominas React y la vacante admite candidatos de tu región."
        }
      ]
      NO uses bloques de código Markdown (\`\`\`json). NO agregues saludos ni texto adicional. Solo el arreglo JSON crudo.
    `

    // 6. Ask Gemini
    let responseText = '[]'
    let retries = 3
    
    while (retries > 0) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.6-flash',
          contents: prompt,
          config: { 
            responseMimeType: 'application/json', 
            temperature: 0.1 
          }
        })
        responseText = response.text || '[]'
        break
      } catch (err: any) {
        if (err.status === 503 && retries > 1) {
          console.warn('Gemini 503 error, retrying in 2 seconds...')
          await new Promise(r => setTimeout(r, 2000))
          retries--
        } else {
          throw err
        }
      }
    }

    const aiMatches = JSON.parse(responseText)

    // 7. Save Match Run (We only save the run, not the individual jobs since they are external and ephemeral)
    const { data: matchRun, error: matchRunError } = await adminClient
      .from('match_runs')
      .insert({
        resume_parse_id: resumeParseId,
        matching_version: 'gemini-3.6-flash+remotive',
        status: 'matched',
        completed_at: new Date().toISOString()
      })
      .select('id')
      .single()

    if (matchRunError) {
      console.error('Error saving match run:', matchRunError)
    }

    // Merge API matches with actual external job data so frontend can render them immediately
    const fullMatches = aiMatches.map((match: any) => {
      const jobData = topJobs.find((j: any) => j.id == match.job_id) // loose equality in case id is numeric vs string
      return {
        ...match,
        job: {
          id: jobData?.id,
          title: jobData?.title,
          description: jobData?.description?.replace(/<[^>]*>?/gm, '').substring(0, 200) + '...',
          workplace_type: 'remote', // Remotive is all remote
          application_url: jobData?.url,
          employers: { display_name: jobData?.company_name }
        }
      }
    }).sort((a: any, b: any) => b.overall_score - a.overall_score)

    return NextResponse.json({ success: true, matches: fullMatches })
  } catch (error) {
    console.error('Match Error:', error)
    return NextResponse.json({ error: 'Error procesando los matches externos' }, { status: 500 })
  }
}
