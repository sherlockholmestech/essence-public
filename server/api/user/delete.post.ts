import { serverSupabaseClient, serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  // Delete all notes (FK cascade removes sessions + messages)
  const { data: notes } = await client
    .from('notes')
    .select('file_path')
    .eq('user_id', user.id)

  if (notes?.length) {
    const filePaths = (notes as { file_path: string }[]).map(n => n.file_path).filter(Boolean)
    if (filePaths.length) await client.storage.from('notes').remove(filePaths)
    await client.from('notes').delete().eq('user_id', user.id)
  }

  // Delete the auth user (requires service role)
  const admin = serverSupabaseServiceRole(event)
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) throw createError({ statusCode: 500, message: error.message })

  return { success: true }
})
