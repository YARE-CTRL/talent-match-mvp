import { createClient } from '@/utils/supabase/server'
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

    // 3. Insert record into resumes table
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

    // 4. Extract Text from PDF
    let rawText = ''
    try {
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)
      const { text } = await extractText(uint8Array)
      rawText = Array.isArray(text) ? text.join('\n') : text
    } catch (parseErr) {
      console.error('PDF Parse Error:', parseErr)
      // We can still proceed, but we'll mark the parse as failed
      await saveParseRecord(supabase, resumeData.id, 'pdf-parse-1.0', '', {}, 'Failed to extract text from PDF')
      return NextResponse.json({ success: true, data: resumeData, ai_status: 'failed_pdf_extraction' })
    }

    // 5. Ask Gemini to structure the data
    let structuredData = {}
    let parseError = null
    
    try {
      const prompt = `
        You are an expert HR recruiter AI. 
        I am going to provide you with the raw text extracted from a candidate's resume.
        I need you to extract the key information and structure it perfectly as JSON.
        
        The JSON must follow this exact structure, do not add markdown or backticks, just output pure valid JSON:
        {
          "summary": "A 2-sentence summary of the candidate's profile",
          "skills": ["skill1", "skill2", "skill3"],
          "languages": [{"language": "English", "proficiency": "Fluent"}],
          "experiences": [{"role": "Job Title", "employer": "Company Name", "duration_years": 2.5}],
          "educations": [{"degree": "Degree Name", "institution": "University Name"}]
        }

        Resume Text:
        """
        ${rawText.substring(0, 30000)} // Limit text to avoid token limits
        """
      `

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1 // Low temperature for factual extraction
        }
      })
      
      const responseText = response.text || '{}'
      structuredData = JSON.parse(responseText)

    } catch (aiErr: any) {
      console.error('Gemini API Error:', aiErr)
      parseError = aiErr.message || 'Failed to analyze with Gemini'
    }

    // 6. Save the structured data into resume_parses
    await saveParseRecord(
      supabase, 
      resumeData.id, 
      'gemini-2.5-flash', 
      rawText, 
      structuredData, 
      parseError
    )

    return NextResponse.json({ 
      success: true, 
      data: resumeData, 
      ai_processed: !parseError,
      structured_data: structuredData
    })
  } catch (err) {
    console.error('Unexpected error:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

// Helper to save to resume_parses
async function saveParseRecord(supabase: any, resumeId: string, version: string, text: string, data: any, error: string | null) {
  const { error: insertError } = await supabase
    .from('resume_parses')
    .insert({
      resume_id: resumeId,
      parser_version: version,
      raw_text: text,
      structured_data: data,
      parse_error: error,
      parsed_at: error ? null : new Date().toISOString()
    })
  
  if (insertError) {
    console.error('Failed to save to resume_parses:', insertError)
  }
}
