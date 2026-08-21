import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { extractText } from 'unpdf'

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Only PDF files are allowed' }, { status: 400 })
    }

    const supabase = await createClient()

    // 1. Verify User Authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized. Please log in first.' }, { status: 401 })
    }

    const userId = user.id
    const fileName = `${Date.now()}_${file.name}`
    const storagePath = `${userId}/${fileName}`

    // 2. Upload to Supabase Storage
    const { data: storageData, error: storageError } = await supabase
      .storage
      .from('resumes')
      .upload(storagePath, file, {
        contentType: 'application/pdf',
      })

    if (storageError) {
      console.error('Storage Error:', storageError)
      return NextResponse.json({ error: 'Failed to upload to storage' }, { status: 500 })
    }

    // 3. Unset any existing primary resumes for this user
    await supabase
      .from('resumes')
      .update({ is_primary: false })
      .eq('user_id', userId)
      .eq('is_primary', true)

    // 4. Insert record into resumes table
    const { data: resumeData, error: dbError } = await supabase
      .from('resumes')
      .insert({
        user_id: userId,
        storage_path: storagePath,
        original_filename: file.name,
        mime_type: file.type,
        byte_size: file.size,
        is_primary: true
      })
      .select()
      .single()

    if (dbError) {
      console.error('DB Error:', dbError)
      return NextResponse.json({ error: 'Failed to save resume record' }, { status: 500 })
    }

    // --- MILESTONE 3: AI PROCESSING ---

    // 5. Extract Text from PDF
    let rawText = ''
    try {
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)
      const { text } = await extractText(uint8Array)
      rawText = Array.isArray(text) ? text.join('\n') : text
    } catch (parseErr) {
      console.error('PDF Parse Error:', parseErr)
      // We can still proceed, but we'll mark the parse as failed
      await saveParseRecord(resumeData.id, 'pdf-parse-1.0', '', {}, 'Failed to extract text from PDF')
      return NextResponse.json({ success: true, data: resumeData, ai_status: 'failed_pdf_extraction' })
    }

    // 6. Ask Gemini to structure the data
    let structuredData = {}
    let parseError = null
    
    try {
      const prompt = `
        Eres un analista experto de Recursos Humanos y un sistema de inteligencia artificial especializado en la extracción profunda de datos de currículums (CVs) para Talent Match.

        Tu objetivo es analizar el texto crudo del CV de un candidato y convertirlo en un objeto JSON perfectamente estructurado, limpio y listo para ser almacenado en una base de datos relacional. 
        Sigue ESTRICTAMENTE estas reglas para asegurar precisión y optimizar el procesamiento:

        1. IDIOMA Y TONO: Redacta el resumen y las descripciones en Español profesional. Mantén los términos técnicos en su idioma original (ej. "Machine Learning", "Frontend").
        2. NORMALIZACIÓN DE HABILIDADES: Extrae exhaustivamente todas las habilidades técnicas (lenguajes, frameworks, herramientas) y habilidades blandas clave. Unifica nombres (ej. usa "React" en lugar de "React.js", usa "Node.js" en lugar de "Node"). No inventes habilidades.
        3. CÁLCULO DE EXPERIENCIA: Para cada rol, estima rigurosamente la duración en años usando números decimales (ej. 1.5 para un año y medio). Si dice "Presente" o "Actual", calcula hasta la fecha de hoy.
        4. NIVELES DE IDIOMAS: Si se mencionan idiomas, normaliza su nivel a: "Básico", "Intermedio", "Avanzado", "Fluido" o "Nativo". Si se usa el marco europeo (B1, C2), úsalo. Si no se especifica, usa "No especificado".
        5. RESTRICCIÓN DE SALIDA: Tu respuesta DEBE ser ÚNICA y EXCLUSIVAMENTE un JSON válido. NO uses bloques de código Markdown. NO agregues saludos, notas, ni texto adicional. Solo el objeto JSON crudo.

        Estructura EXACTA y OBLIGATORIA del JSON esperado:
        {
          "summary": "Resumen ejecutivo de alto impacto (máximo 3 oraciones) destacando el nivel de seniority, especialidad principal y mayor logro o enfoque del candidato.",
          "country": "País de residencia u origen deducido de su información de contacto o educación (ej. 'Colombia', 'España'). Si no se especifica, pon 'No especificado'.",
          "continent": "Continente correspondiente a su país (ej. 'South America', 'Europe'). Si no se especifica, pon 'No especificado'.",
          "skills": ["Habilidad1", "Habilidad2", "Habilidad3"],
          "languages": [
            { "language": "Nombre del Idioma", "proficiency": "Nivel" }
          ],
          "experiences": [
            {
              "role": "Título del Puesto",
              "employer": "Nombre de la Empresa",
              "duration_years": 2.5,
              "description": "Resumen de 1-2 oraciones de sus responsabilidades o logros clave."
            }
          ],
          "educations": [
            {
              "degree": "Título Obtenido (ej. Ingeniería en Sistemas)",
              "institution": "Nombre de la Universidad o Institución"
            }
          ]
        }

        Texto en crudo extraído del CV:
        """
        ${rawText.substring(0, 30000)}
        """
      `

      let responseText = '{}'
      let retries = 3;
      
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
          responseText = response.text || '{}'
          break; // Success, exit retry loop
        } catch (apiErr: any) {
          if (apiErr.status === 503 && retries > 1) {
            console.warn('Gemini 503 error, retrying in 2 seconds...')
            await new Promise(res => setTimeout(res, 2000))
            retries--;
          } else {
            throw apiErr; // Other error or out of retries
          }
        }
      }
      
      structuredData = JSON.parse(responseText)

    } catch (aiErr: any) {
      console.error('Gemini API Error:', aiErr)
      parseError = aiErr.message || 'Failed to analyze with Gemini'
    }

    // 6. Save the structured data into resume_parses
    const parseId = await saveParseRecord(
      resumeData.id, 
      'gemini-3.6-flash', 
      rawText, 
      structuredData, 
      parseError
    )

    return NextResponse.json({ 
      success: true, 
      data: resumeData, 
      ai_processed: !parseError,
      structured_data: structuredData,
      resume_parse_id: parseId
    })
  } catch (err) {
    console.error('Unexpected error:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

// Helper to save to resume_parses
async function saveParseRecord(resumeId: string, version: string, text: string, data: any, error: string | null) {
  const adminClient = createAdminClient()
  const { data: inserted, error: insertError } = await adminClient
    .from('resume_parses')
    .insert({
      resume_id: resumeId,
      parser_version: version,
      raw_text: text,
      structured_data: data,
      parse_error: error,
      parsed_at: error ? null : new Date().toISOString()
    })
    .select('id')
    .single()
  
  if (insertError) {
    console.error('Failed to save to resume_parses:', insertError)
    return null
  }
  return inserted?.id
}
