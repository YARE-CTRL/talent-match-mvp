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

    // 3. Fetch Active Jobs
    const { data: jobs, error: jobsError } = await adminClient
      .from('jobs')
      .select(`
        id, 
        title, 
        description, 
        workplace_type, 
        application_url,
        employers ( display_name )
      `)
      .eq('status', 'active') as any;

    if (jobsError || !jobs || jobs.length === 0) {
      return NextResponse.json({ success: true, matches: [] })
    }

    // 4. Construct Prompt
    const prompt = `
      Eres un avanzado motor de inteligencia artificial de reclutamiento para la plataforma Talent Match.
      Tu tarea es evaluar el CV de un candidato contra una lista de vacantes activas y devolver un JSON estricto con los resultados.

      Perfil del candidato (JSON):
      ${JSON.stringify(parseData.structured_data)}

      Vacantes Disponibles (JSON):
      ${JSON.stringify(jobs.map((j: any) => ({
        id: j.id,
        title: j.title,
        employer: j.employers?.display_name,
        description: j.description,
        workplace_type: j.workplace_type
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

    // 5. Ask Gemini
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

    // 6. Save Match Run
    const { data: matchRun, error: matchRunError } = await adminClient
      .from('match_runs')
      .insert({
        resume_parse_id: resumeParseId,
        matching_version: 'gemini-3.6-flash',
        status: 'matched',
        completed_at: new Date().toISOString()
      })
      .select('id')
      .single()

    if (matchRunError) {
      console.error('Error saving match run:', matchRunError)
    }

    if (matchRun && aiMatches.length > 0) {
      // 7. Save Job Matches
      const jobMatchesToInsert = aiMatches.map((match: any) => ({
        match_run_id: matchRun.id,
        job_id: match.job_id,
        overall_score: match.overall_score,
        summary: match.summary
      }))
      
      const { error: matchesError } = await adminClient
        .from('job_matches')
        .insert(jobMatchesToInsert)
        
      if (matchesError) {
        console.error('Error saving job matches:', matchesError)
      }
    }

    // Merge API matches with actual job data so frontend can render them immediately
    const fullMatches = aiMatches.map((match: any) => {
      const jobData = jobs.find((j: any) => j.id === match.job_id)
      return {
        ...match,
        job: jobData
      }
    }).sort((a: any, b: any) => b.overall_score - a.overall_score)

    return NextResponse.json({ success: true, matches: fullMatches })
  } catch (error) {
    console.error('Match Error:', error)
    return NextResponse.json({ error: 'Error procesando los matches' }, { status: 500 })
  }
}
