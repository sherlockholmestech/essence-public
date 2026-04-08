import { serverSupabaseClient } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const formData = await readFormData(event)
  const file = formData.get('file') as File | null
  const title = formData.get('title') as string | null

  if (!file) throw createError({ statusCode: 400, message: 'No file provided' })

  const ext = file.name.split('.').pop()?.toLowerCase() || 'txt'
  if (!['pdf', 'txt', 'md'].includes(ext)) {
    throw createError({ statusCode: 400, message: 'Only PDF, TXT, and MD files are supported' })
  }

  const filePath = `${user.id}/${Date.now()}-${file.name}`
  const buffer = await file.arrayBuffer()

  const { error: uploadError } = await client.storage
    .from('notes')
    .upload(filePath, buffer, { contentType: file.type })

  if (uploadError) throw createError({ statusCode: 500, message: uploadError.message })

  const parsedText = await parseFileContent(buffer, ext)

  const { data: note, error } = await client
    .from('notes')
    .insert({
      user_id: user.id,
      title: title?.trim() || file.name,
      file_path: filePath,
      file_type: ext as 'pdf' | 'txt' | 'md',
      parsed_text: parsedText,
      status: 'ready' as const
    })
    .select()
    .single()

  if (error) throw createError({ statusCode: 500, message: error.message })

  return note
})
