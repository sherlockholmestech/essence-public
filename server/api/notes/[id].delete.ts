import { serverSupabaseClient } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const id = getRouterParam(event, 'id')!

  const { data: note } = await client
    .from('notes')
    .select('file_path')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!note) throw createError({ statusCode: 404, message: 'Note not found' })

  // Delete file from storage
  const filePath = (note as unknown as { file_path: string }).file_path
  await client.storage.from('notes').remove([filePath])

  // Delete record (cascades to sessions + messages via FK)
  const { error } = await client
    .from('notes')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) throw createError({ statusCode: 500, message: error.message })

  return { success: true }
})
