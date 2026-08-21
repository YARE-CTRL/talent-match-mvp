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

    // 4. Fetch Active Jobs from JSearch (Google Jobs)
    if (!process.env.RAPIDAPI_KEY) {
      return NextResponse.json({ error: 'Falta configurar RAPIDAPI_KEY en .env.local' }, { status: 500 })
    }

    const jsearchUrl = new URL('https://jsearch.p.rapidapi.com/search');
    jsearchUrl.searchParams.append('query', searchQuery);
    jsearchUrl.searchParams.append('page', '1');
    jsearchUrl.searchParams.append('num_pages', '1');

    const jsearchResponse = await fetch(jsearchUrl.toString(), {
      method: 'GET',
      headers: {
        'x-rapidapi-key': process.env.RAPIDAPI_KEY,
        'x-rapidapi-host': 'jsearch.p.rapidapi.com'
      }
    });

    if (!jsearchResponse.ok) {
      console.error('JSearch API Error:', await jsearchResponse.text());
      return NextResponse.json({ error: 'Error al buscar vacantes externas' }, { status: 502 })
    }

    const jsearchData = await jsearchResponse.json();
    const externalJobs = jsearchData.data || [];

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
        id: j.job_id,
        title: j.job_title,
        employer: j.employer_name,
        description: j.job_description,
        workplace_type: j.job_is_remote ? 'remote' : 'on_site'
      })))}

      INSTRUCCIONES:
      1. Evalúa qué tan bien encaja el perfil del candidato en CADA UNA de las vacantes.
      2. Para cada vacante, calcula un puntaje de compatibilidad "overall_score" entre 0 y 100 (usa números decimales si quieres).
      3. Escribe un "summary" de máximo 2 oraciones justificando clara y directamente al candidato por qué hace buen match o qué habilidades le faltan. Redáctalo en Español.
      4. Devuelve ÚNICAMENTE un arreglo JSON válido con este formato exacto:
      [
        {
          "job_id": "el-id-de-la-vacante",
          "overall_score": 85.5,
          "summary": "Tu perfil hace un gran match porque dominas React y Node.js, habilidades clave para esta empresa."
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
        matching_version: 'gemini-3.6-flash+jsearch',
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
      const jobData = topJobs.find((j: any) => j.job_id === match.job_id)
      return {
        ...match,
        job: {
          id: jobData?.job_id,
          title: jobData?.job_title,
          description: jobData?.job_description?.substring(0, 200) + '...',
          workplace_type: jobData?.job_is_remote ? 'remote' : 'on_site',
          application_url: jobData?.job_apply_link,
          employers: { display_name: jobData?.employer_name }
        }
      }
    }).sort((a: any, b: any) => b.overall_score - a.overall_score)

    return NextResponse.json({ success: true, matches: fullMatches })
  } catch (error) {
    console.error('Match Error:', error)
    return NextResponse.json({ error: 'Error procesando los matches externos' }, { status: 500 })
  }
}
