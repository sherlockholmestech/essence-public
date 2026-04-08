export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      notes: {
        Row: {
          id: string
          user_id: string
          title: string
          file_path: string
          file_type: 'pdf' | 'txt' | 'md'
          parsed_text: string | null
          status: 'pending' | 'processing' | 'ready' | 'error'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          file_path: string
          file_type: 'pdf' | 'txt' | 'md'
          parsed_text?: string | null
          status?: 'pending' | 'processing' | 'ready' | 'error'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          file_path?: string
          file_type?: 'pdf' | 'txt' | 'md'
          parsed_text?: string | null
          status?: 'pending' | 'processing' | 'ready' | 'error'
          created_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          id: string
          user_id: string
          note_id: string
          topic: string
          status: 'active' | 'completed'
          agent_personas: Json
          summary: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          note_id: string
          topic: string
          status?: 'active' | 'completed'
          agent_personas?: Json
          summary?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          note_id?: string
          topic?: string
          status?: 'active' | 'completed'
          agent_personas?: Json
          summary?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sessions_note_id_fkey'
            columns: ['note_id']
            referencedRelation: 'notes'
            referencedColumns: ['id']
          }
        ]
      }
      messages: {
        Row: {
          id: string
          session_id: string
          role: 'user' | 'agent'
          agent_name: string | null
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          role: 'user' | 'agent'
          agent_name?: string | null
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          session_id?: string
          role?: 'user' | 'agent'
          agent_name?: string | null
          content?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'messages_session_id_fkey'
            columns: ['session_id']
            referencedRelation: 'sessions'
            referencedColumns: ['id']
          }
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
