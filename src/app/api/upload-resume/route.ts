import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'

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

    // Assuming we have an authenticated user. If not, this might fail RLS,
    // but for the MVP demonstration we will use a test folder or rely on auth setup later.
    // Let's check auth:
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    // For MVP testing, if there's no user, we might mock a user ID or just let it fail RLS.
    // According to the migration, RLS requires bucket_id = 'resumes' and foldername[1] = auth.uid()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized. Please log in first.' }, { status: 401 })
    }

    const userId = user.id
    const fileName = `${Date.now()}_${file.name}`
    const storagePath = `${userId}/${fileName}`

    // Upload to Supabase Storage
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

    // Insert record into resumes table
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

    return NextResponse.json({ success: true, data: resumeData })
  } catch (err) {
    console.error('Unexpected error:', err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
