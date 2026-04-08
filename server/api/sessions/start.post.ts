import { serverSupabaseClient } from '#supabase/server'
import type { AgentPersona } from '~/types'

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const { noteId, topic } = await readBody(event)
  if (!noteId || !topic?.trim()) {
    throw createError({ statusCode: 400, message: 'noteId and topic are required' })
  }

  const { data: rawNote, error: noteError } = await client
    .from('notes')
    .select('id, parsed_text, title')
    .eq('id', noteId)
    .eq('user_id', user.id)
    .single()

  const note = rawNote as { id: string; parsed_text: string | null; title: string } | null
  if (noteError || !note) throw createError({ statusCode: 404, message: 'Note not found' })
  if (!note.parsed_text) throw createError({ statusCode: 400, message: 'Note has not been processed yet' })

  const personas: AgentPersona[] = await generatePersonas(note.parsed_text, topic)

  const { data: session, error: sessionError } = await client
    .from('sessions')
    .insert({
      user_id: user.id,
      note_id: noteId,
      topic: topic.trim(),
      agent_personas: personas as unknown as import('~/types/database.types.ts').Json,
      status: 'active' as const
    })
    .select()
    .single()

  if (sessionError || !session) throw createError({ statusCode: 500, message: sessionError?.message ?? 'Failed to create session' })
  const sessionId = (session as unknown as { id: string }).id

  const firstPersona = personas[0]
  if (!firstPersona) throw createError({ statusCode: 500, message: 'No personas generated' })

  const openingContent = await generateOpeningQuestion(firstPersona, note.parsed_text, topic)

  const { data: firstMessage } = await client
    .from('messages')
    .insert({
      session_id: sessionId,
      role: 'agent' as const,
      agent_name: firstPersona.name,
      content: openingContent
    })
    .select()
    .single()

  return { session, firstMessage }
})
