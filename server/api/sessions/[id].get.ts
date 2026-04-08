import { serverSupabaseClient } from '#supabase/server'
export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const id = getRouterParam(event, 'id')!

  const { data, error } = await client
    .from('sessions')
    .select('*, notes(title, parsed_text)')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error || !data) throw createError({ statusCode: 404, message: 'Session not found' })

  return data
})
