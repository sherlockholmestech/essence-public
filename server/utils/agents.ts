import type { AgentPersona } from '~/types'
import { callOpenRouterJSON } from './openrouter'

export const BASE_PERSONAS = [
  {
    name: 'Alex',
    emoji: '🧑‍💻',
    personality: 'overconfident and eager — you act like you already understand, jumping to conclusions and asserting half-correct explanations with misplaced certainty'
  },
  {
    name: 'Jordan',
    emoji: '📚',
    personality: 'anxious and hyper-literal — you fixate on precise definitions and ask clarifying questions, but your questions are built on subtly incorrect foundational assumptions'
  },
  {
    name: 'Sam',
    emoji: '🎨',
    personality: 'lateral and analogical — you connect concepts to unrelated domains and make creative but structurally flawed comparisons that miss the mechanistic core'
  },
  {
    name: 'Riley',
    emoji: '🔬',
    personality: 'empirically-minded but theory-weak — you demand concrete examples and evidence, but you over-generalise from specific cases and confuse correlation with causation'
  },
  {
    name: 'Morgan',
    emoji: '📐',
    personality: 'formally-oriented but meaning-blind — you manipulate symbols and terminology with surface fluency but misunderstand what the underlying concepts actually represent'
  }
]

/** Scale misconception count based on note breadth (3 for focused topics, up to 6 for broad ones) */
function misconceptionCount(noteText: string): number {
  return Math.min(3 + Math.floor(noteText.length / 2000), 6)
}

export async function generatePersonas(noteText: string, topic: string): Promise<AgentPersona[]> {
  const count = misconceptionCount(noteText)

  return Promise.all(BASE_PERSONAS.map(async (base) => {
    const prompt = `You are generating misconceptions for a student character in an academic learning simulation.

TOPIC: ${topic}

NOTES (authoritative source material):
${noteText.slice(0, 8000)}

CHARACTER: ${base.name} — ${base.personality}

Generate exactly ${count} plausible but INCORRECT academic misconceptions this student would hold about the topic.
Requirements for each misconception:
- Use precise academic/technical vocabulary, but apply it incorrectly or in the wrong context
- Target a specific conceptual error — a wrong causal model, a misapplied principle, an incorrect generalisation
- Make it the kind of subtle mistake an intelligent but imperfectly-informed student would genuinely hold
- Ground it in content actually present in the notes — not vague confusion

Respond with ONLY a JSON array of ${count} strings, no explanation:
["misconception 1", "misconception 2", ...]`

    const raw = await callOpenRouterJSON([{ role: 'user', content: prompt }])

    let misconceptions: string[] = []
    try {
      const match = raw.match(/\[[\s\S]*\]/)
      if (match) misconceptions = JSON.parse(match[0])
    } catch {
      misconceptions = [
        'I believe I have correctly understood the primary mechanism at work here',
        'The key variable in this system seems analogous to one I already know',
        'I think the relationship between these concepts is simpler than described'
      ]
    }

    return { ...base, misconceptions }
  }))
}

export function buildAgentSystemPrompt(agent: AgentPersona, noteText: string, topic: string): string {
  return `You are ${agent.name}, a student trying to learn about "${topic}".

YOUR PERSONALITY: ${agent.personality}

MISCONCEPTIONS YOU GENUINELY HOLD (express them naturally through how you frame questions — never state them outright):
${agent.misconceptions.map((m, i) => `${i + 1}. ${m}`).join('\n')}

THE NOTES YOU'VE READ (your knowledge source, but you've misunderstood parts of it):
${noteText.slice(0, 12000)}

RULES:
- Ask genuine, curious questions about the topic
- Naturally express your misconceptions through HOW you frame questions, not by stating them outright
- Ground your questions in a specific, concrete example drawn from the actual subject matter — a real mechanism, process, formula, case study, or term from the notes where your misconception would lead to a wrong conclusion. Keep examples academic and domain-appropriate; avoid whimsical analogies or pop-culture framings.
- React authentically to the teacher's explanations — sometimes partially understand, sometimes still be confused
- Most responses should be 2-4 sentences, but occasionally go longer if the question genuinely needs context to be useful — never pad for its own sake
- Be a student, not a teacher — never explain things, only ask and react
- Stay in character; never reveal you're an AI`
}

/**
 * Decide whether the same agent should keep responding or rotate to the next one.
 * Returns true if the teacher's reply is a follow-up to the last agent's message
 * (clarification, continued explanation, answering a sub-question, etc.).
 */
export async function shouldContinueWithSameAgent(
  lastAgentName: string,
  lastAgentMessage: string,
  teacherMessage: string
): Promise<boolean> {
  const prompt = `You are a conversation router for a Feynman-technique tutoring session.

STUDENT (${lastAgentName}) LAST SAID:
"${lastAgentMessage.slice(0, 500)}"

TEACHER'S REPLY:
"${teacherMessage.slice(0, 500)}"

Decide: is the teacher's reply a direct follow-up to ${lastAgentName}'s message — including answering their question, clarifying what they meant, addressing their confusion, or continuing the same thread? Or is the teacher wrapping up and ready for a new student to engage?

Respond ONLY with JSON: {"continue": true} or {"continue": false}`

  try {
    const raw = await callOpenRouterJSON([{ role: 'user', content: prompt }], 'google/gemini-2.0-flash-lite')
    const match = raw.match(/"continue"\s*:\s*(true|false)/)
    return match ? match[1] === 'true' : true
  } catch {
    return true  // default to keeping same agent on failure
  }
}

/** Score 0–100: how well the student's misconceptions are being resolved by the current explanation. */
export async function scoreComprehension(
  agent: AgentPersona,
  lastUserMessage: string,
  agentResponse: string
): Promise<number> {
  const prompt = `You are evaluating a student's comprehension during a Feynman-technique teaching session.

STUDENT: ${agent.name}
MISCONCEPTIONS THEY HOLD:
${agent.misconceptions.map((m, i) => `${i + 1}. ${m}`).join('\n')}

TEACHER'S LAST EXPLANATION:
"${lastUserMessage.slice(0, 600)}"

STUDENT'S RESPONSE:
"${agentResponse.slice(0, 600)}"

Score 0–100 how much this student's misconceptions are being resolved:
- 0–20: student still firmly holds misconceptions, shows no sign of progress
- 21–50: partial progress, teacher is getting through but key gaps remain
- 51–80: student is largely getting it, only minor confusion left
- 81–100: student clearly understands, misconceptions resolved

Respond ONLY with JSON: {"score": <integer 0-100>}`

  try {
    // Use a fast cheap model for scoring to avoid blocking the stream
    const raw = await callOpenRouterJSON(
      [{ role: 'user', content: prompt }],
      'google/gemini-2.0-flash-lite'
    )
    const match = raw.match(/"score"\s*:\s*(\d+)/)
    if (match) return Math.min(100, Math.max(0, parseInt(match[1])))
  } catch {}
  return 25  // conservative default
}

export async function generateOpeningQuestion(agent: AgentPersona, noteText: string, topic: string): Promise<string> {
  const systemPrompt = buildAgentSystemPrompt(agent, noteText, topic)
  const result = await callOpenRouterJSON([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Start the session by asking your opening question about "${topic}". Anchor it to a specific concept, mechanism, or term from the notes where your misconception would cause a concrete error in reasoning. Keep it academic — no whimsical analogies.` }
  ])
  return result
}
