export interface Note {
  id: string
  user_id: string
  title: string
  file_path: string
  file_type: 'pdf' | 'txt' | 'md'
  parsed_text: string | null
  status: 'pending' | 'processing' | 'ready' | 'error'
  created_at: string
}

export interface AgentPersona {
  name: string
  emoji: string
  personality: string
  misconceptions: string[]
}

export interface Session {
  id: string
  user_id: string
  note_id: string
  topic: string
  status: 'active' | 'completed'
  agent_personas: AgentPersona[]
  summary: SessionSummary | null
  created_at: string
  notes?: Note
}

export interface Message {
  id: string
  session_id: string
  role: 'user' | 'agent'
  agent_name: string | null
  content: string
  created_at: string
}

export interface SessionSummary {
  score: number
  strengths: string[]
  gaps: string[]
  suggestions: string[]
  overallFeedback: string
}

export interface StreamEvent {
  type: 'meta' | 'token' | 'done' | 'error'
  agentName?: string
  agentEmoji?: string
  content?: string
  message?: string
  summary?: SessionSummary
  comprehension?: number
}
