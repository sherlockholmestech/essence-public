export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const apiKey = config.openrouterApiKey
  if (!apiKey) throw createError({ statusCode: 500, message: 'OPENROUTER_API_KEY not configured' })

  const formData = await readFormData(event)
  const audio = formData.get('audio') as File | null
  if (!audio) throw createError({ statusCode: 400, message: 'No audio provided' })

  const buffer = await audio.arrayBuffer()
  const base64 = Buffer.from(buffer).toString('base64')

  // Map browser mime types to OpenRouter-accepted format strings
  const mime = audio.type || 'audio/webm'
  const format = mime.includes('ogg') ? 'ogg'
    : mime.includes('wav') ? 'wav'
      : mime.includes('mp4') || mime.includes('m4a') ? 'mp4'
        : mime.includes('flac') ? 'flac'
          : mime.includes('mp3') || mime.includes('mpeg') ? 'mp3'
            : 'wav' // Gemini handles raw audio well as wav fallback

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'Essence - Feynman Learning'
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Transcribe this audio exactly as spoken. Return only the transcribed words, nothing else.'
            },
            {
              type: 'input_audio',
              input_audio: { data: base64, format }
            }
          ]
        }
      ]
    })
  })

  if (!response.ok) {
    const err = await response.text()
    throw createError({ statusCode: 502, message: `Transcription failed: ${err}` })
  }

  const data = await response.json() as {
    choices: { message: { content: string | null; audio?: { transcript?: string } } }[]
  }

  const msg = data.choices[0]?.message
  const transcript = (msg?.content || msg?.audio?.transcript || '').trim()

  return { transcript }
})
