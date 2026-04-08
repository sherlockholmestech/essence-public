import { serverSupabaseClient } from '#supabase/server'
import { createEventStream } from 'h3'

export default defineEventHandler(async (event) => {
  const client = await serverSupabaseClient(event)
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const id = getRouterParam(event, 'id')!

  // Parallelize the two independent DB queries
  const [{ data: rawSession }, { data: messages }] = await Promise.all([
    client.from('sessions').select('*, notes(title, parsed_text)').eq('id', id).eq('user_id', user.id).single(),
    client.from('messages').select('role, agent_name, content').eq('session_id', id).order('created_at', { ascending: true })
  ])

  if (!rawSession) throw createError({ statusCode: 404, message: 'Session not found' })
  const session = rawSession as unknown as {
    id: string
    topic: string
    notes: { title: string; parsed_text: string | null }
  }

  const transcript = (messages || [])
    .map(m => m.role === 'user' ? `TEACHER: ${m.content}` : `${m.agent_name?.toUpperCase()}: ${m.content}`)
    .join('\n\n')

  const prompt = `You are an expert evaluator assessing how well a person explained a topic using the Feynman technique.

TOPIC: ${session.topic}
SOURCE NOTES:
${(session.notes?.parsed_text || '').slice(0, 6000)}

TEACHING TRANSCRIPT:
${transcript}

Evaluate the teacher's explanations. Respond with ONLY a JSON object in this exact format:
{
  "score": <number 0-100>,
  "strengths": ["<what they explained well>", ...],
  "gaps": ["<concepts they missed or explained poorly>", ...],
  "suggestions": ["<actionable improvement>", ...],
  "overallFeedback": "<2-3 sentence summary of their teaching performance>"
}`

  const eventStream = createEventStream(event)
  let fullContent = ''

  ;(async () => {
    try {
      const response = await callOpenRouter([{ role: 'user', content: prompt }], true)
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

      let summary
      try {
        const match = fullContent.match(/\{[\s\S]*\}/)
        if (match) summary = JSON.parse(match[0])
      } catch {}

      if (!summary) {
        summary = {
          score: 0,
          strengths: [],
          gaps: ['Could not evaluate session'],
          suggestions: ['Try again with a longer teaching session'],
          overallFeedback: 'Session evaluation failed. Please try again.'
        }
      }

      await client.from('sessions').update({ status: 'completed' as const, summary }).eq('id', id)

      await eventStream.push(JSON.stringify({ type: 'done', summary }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      await eventStream.push(JSON.stringify({ type: 'error', message: msg }))
    } finally {
      await eventStream.close()
    }
  })()

  return eventStream.send()
})
