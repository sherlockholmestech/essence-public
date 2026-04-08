import { serverSupabaseClient } from '#supabase/server'
import { createEventStream } from 'h3'
import type { AgentPersona } from '~/types'
import { shouldContinueWithSameAgent } from '../../utils/agents'

interface SessionRow {
  id: string
  user_id: string
  note_id: string
  topic: string
  status: 'active' | 'completed'
  agent_personas: AgentPersona[]
  notes: { parsed_text: string | null }
}

interface MessageRow {
  role: string
  agent_name: string | null
  content: string
}

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const { sessionId, message } = await readBody(event)
  if (!sessionId || !message?.trim()) {
    throw createError({ statusCode: 400, message: 'sessionId and message are required' })
  }

  const { data: rawSession, error: sessionError } = await client
    .from('sessions')
    .select('*, notes(parsed_text)')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .single()

  if (sessionError || !rawSession) throw createError({ statusCode: 404, message: 'Session not found' })
  const session = rawSession as unknown as SessionRow
  if (session.status === 'completed') throw createError({ statusCode: 400, message: 'Session is completed' })

  await client.from('messages').insert({
    session_id: sessionId,
    role: 'user' as const,
    content: message.trim()
  })

  const { data: allMessages } = await client
    .from('messages')
    .select('role, agent_name, content')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  const personas = session.agent_personas
  const messages = (allMessages as MessageRow[] || [])

  const lastAgentMsg = [...messages].reverse().find(m => m.role === 'agent')
  const lastAgentPersona = lastAgentMsg
    ? personas.find(p => lastAgentMsg.agent_name?.includes(p.name))
    : undefined

  const agentMessageCount = messages.filter(m => m.role === 'agent').length

  // Use LLM to decide: is the teacher following up with the same student,
  // or are they done and ready for a new student to engage?
  const continueWithSame = lastAgentPersona
    ? await shouldContinueWithSameAgent(lastAgentPersona.name, lastAgentMsg!.content, message.trim())
    : false

  const nextAgent: AgentPersona | undefined = continueWithSame && lastAgentPersona
    ? lastAgentPersona
    : personas[agentMessageCount % personas.length]

  if (!nextAgent) throw createError({ statusCode: 500, message: 'No agents configured' })

  const noteText = session.notes?.parsed_text || ''
  const systemPrompt = buildAgentSystemPrompt(nextAgent, noteText, session.topic)

  const chatMessages = [
    { role: 'system' as const, content: systemPrompt },
    ...messages.map(m => ({
      role: m.role === 'user' ? 'user' as const : 'assistant' as const,
      content: m.content
    }))
  ]

  const eventStream = createEventStream(event)
  let fullContent = ''

  ;(async () => {
    try {
      await eventStream.push(JSON.stringify({
        type: 'meta',
        agentName: nextAgent.name,
        agentEmoji: nextAgent.emoji
      }))

      const response = await callOpenRouter(chatMessages, true)
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n')
        buffer = parts.pop() || ''

        for (const part of parts) {
          if (!part.startsWith('data: ')) continue
          const raw = part.slice(6).trim()
          if (raw === '[DONE]') continue
          try {
            const parsed = JSON.parse(raw)
            const token = parsed.choices?.[0]?.delta?.content
            if (token) {
              fullContent += token
              await eventStream.push(JSON.stringify({ type: 'token', content: token }))
            }
          } catch {}
        }
      }

      const lastUserMessage = message.trim()
      const [, comprehension] = await Promise.all([
        client.from('messages').insert({
          session_id: sessionId,
          role: 'agent' as const,
          agent_name: nextAgent.name,
          content: fullContent
        }),
        scoreComprehension(nextAgent, lastUserMessage, fullContent)
      ])

      await eventStream.push(JSON.stringify({ type: 'done', agentName: nextAgent.name, comprehension }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      await eventStream.push(JSON.stringify({ type: 'error', message: msg }))
    } finally {
      await eventStream.close()
    }
  })()

  return eventStream.send()
})
