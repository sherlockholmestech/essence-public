<script setup lang="ts">
import type { AgentPersona, Message, Session, StreamEvent } from '~/types'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const router = useRouter()

const sessionId = route.params.id as string

const session = ref<Session | null>(null)
const messages = ref<(Message & { streaming?: boolean })[]>([])
const input = ref('')
const isStreaming = ref(false)
const endingSession = ref(false)

// Per-agent comprehension score (0–100), updated from stream done events
const comprehension = ref<Record<string, number>>({})

const { isRecording, isTranscribing, isSupported: voiceSupported, error: voiceError, analyserNode, toggle: toggleVoice } = useVoiceInput((text) => {
  input.value = (input.value ? input.value + ' ' : '') + text
  nextTick(sendMessage)
})
const error = ref('')
const chatBottom = ref<HTMLElement | null>(null)

// Load session + messages
const { data: sessionData } = await useFetch<Session & { notes: any }>(`/api/sessions/${sessionId}`, {
  key: `session-${sessionId}`
})

// Fallback: fetch session manually since we don't have that route yet — use start data stored in navigateTo state
// Actually just load messages
const { data: messagesData } = await useFetch<Message[]>(`/api/sessions/${sessionId}/messages`)

if (sessionData.value) session.value = sessionData.value
if (messagesData.value) messages.value = messagesData.value

function scrollToBottom() {
  nextTick(() => {
    chatBottom.value?.scrollIntoView({ behavior: 'smooth' })
  })
}

watch(messages, scrollToBottom, { deep: true })

async function sendMessage() {
  const content = input.value.trim()
  if (!content || isStreaming.value) return
  input.value = ''
  isStreaming.value = true
  error.value = ''

  // Optimistic user message
  messages.value.push({
    id: crypto.randomUUID(),
    session_id: sessionId,
    role: 'user',
    agent_name: null,
    content,
    created_at: new Date().toISOString()
  })

  // Placeholder agent message
  const agentMsg = reactive<Message & { streaming: boolean }>({
    id: crypto.randomUUID(),
    session_id: sessionId,
    role: 'agent',
    agent_name: '...',
    content: '',
    created_at: new Date().toISOString(),
    streaming: true
  })
  messages.value.push(agentMsg)
  scrollToBottom()

  try {
    const response = await fetch('/api/sessions/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, message: content })
    })

    if (!response.ok || !response.body) throw new Error('Stream failed')

    const reader = response.body.getReader()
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
        try {
          const evt = JSON.parse(raw) as StreamEvent
          if (evt.type === 'meta') {
            agentMsg.agent_name = `${evt.agentEmoji} ${evt.agentName}`
          } else if (evt.type === 'token') {
            agentMsg.content += evt.content
            scrollToBottom()
          } else if (evt.type === 'done') {
            agentMsg.streaming = false
            if (evt.agentName && evt.comprehension !== undefined) {
              comprehension.value[evt.agentName] = evt.comprehension
            }
          } else if (evt.type === 'error') {
            error.value = evt.message || 'Something went wrong'
          }
        } catch {}
      }
    }
  } catch (err: any) {
    error.value = 'Failed to get response. Please try again.'
    messages.value.pop()
  } finally {
    isStreaming.value = false
    agentMsg.streaming = false
  }
}

function endSession() {
  endingSession.value = true
  router.push(`/sessions/${sessionId}/summary`).catch(() => {
    endingSession.value = false
  })
}

// Distinct accent colors per agent slot (hex so Tailwind JIT isn't needed)
const AGENT_ACCENTS = ['#f59e0b', '#818cf8', '#34d399', '#f472b6', '#38bdf8']

function getPersonaForAgent(name: string) {
  const personas = session.value?.agent_personas as AgentPersona[] | undefined
  return personas?.find(p => name?.includes(p.name))
}

function getAccentForAgent(name: string) {
  const personas = session.value?.agent_personas as AgentPersona[] | undefined
  const idx = personas?.findIndex(p => name?.includes(p.name)) ?? -1
  return idx >= 0 ? AGENT_ACCENTS[idx % AGENT_ACCENTS.length] : '#6b7280'
}

onMounted(scrollToBottom)
</script>

<template>
  <!-- Render child routes (e.g. /summary) when nested navigation is active -->
  <NuxtPage v-if="route.matched.length > 1" />
  <div v-else class="flex flex-col h-[calc(100vh-64px)]">
    <!-- Header -->
    <div class="border-b border-neutral-800/60 bg-neutral-950 px-4 py-2.5 shrink-0 flex items-center gap-3">
      <!-- Topic -->
      <div class="min-w-0 shrink-0 max-w-[180px]">
        <p class="text-[9px] font-mono tracking-[0.2em] text-neutral-600 uppercase leading-none mb-0.5">Session</p>
        <h1 class="font-semibold text-sm truncate text-neutral-100 leading-tight">{{ session?.topic || '...' }}</h1>
      </div>

      <!-- Divider -->
      <div class="w-px h-8 bg-neutral-800 shrink-0" />

      <!-- Agent comprehension meters -->
      <div v-if="session" class="flex items-center gap-2 overflow-x-auto flex-1 min-w-0">
        <div
          v-for="(persona, idx) in session.agent_personas"
          :key="persona.name"
          class="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-neutral-800 bg-neutral-900/50 shrink-0"
          :title="`${persona.name}: ${comprehension[persona.name] ?? 0}%`"
        >
          <span class="text-sm leading-none select-none">{{ persona.emoji }}</span>
          <div class="flex flex-col gap-[3px]">
            <span class="text-[9px] font-mono tracking-wide text-neutral-500 leading-none">{{ persona.name }}</span>
            <div class="flex gap-[3px]">
              <span
                v-for="dot in 8"
                :key="dot"
                class="w-[5px] h-[4px] rounded-[1px] transition-colors duration-700"
                :style="{
                  backgroundColor: (comprehension[persona.name] ?? 0) >= dot * 12.5
                    ? AGENT_ACCENTS[idx % AGENT_ACCENTS.length]
                    : '#262626'
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- End session button -->
      <button
        :disabled="endingSession"
        class="shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 active:bg-red-700 text-white text-xs font-semibold tracking-wide transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        @click="endSession"
      >
        <UIcon :name="endingSession ? 'i-lucide-loader' : 'i-lucide-flag-off'" :class="endingSession ? 'animate-spin' : ''" class="size-3.5" />
        End
      </button>
    </div>

    <!-- Messages -->
    <div class="flex-1 overflow-y-auto px-6 py-8 space-y-5 dot-grid">
      <!-- Empty state -->
      <div v-if="messages.length === 0" class="flex flex-col items-center justify-center h-full gap-3 text-center select-none">
        <p class="text-3xl">🎓</p>
        <p class="text-sm text-neutral-400 font-medium">Your students are listening.</p>
        <p class="text-xs text-neutral-600 font-mono tracking-wider uppercase">Start explaining below</p>
      </div>

      <SessionChatBubble
        v-for="msg in messages"
        :key="msg.id"
        :message="msg"
        :persona="msg.role === 'agent' ? getPersonaForAgent(msg.agent_name || '') : undefined"
        :accent-color="msg.role === 'agent' ? getAccentForAgent(msg.agent_name || '') : undefined"
      />

      <div v-if="error" class="flex justify-center">
        <p class="text-xs font-mono text-red-500 border border-red-900/50 bg-red-950/30 rounded px-3 py-1.5">
          {{ error }}
        </p>
      </div>

      <div ref="chatBottom" />
    </div>

    <!-- Input -->
    <div class="border-t bg-default px-4 py-3 shrink-0">
      <div class="flex gap-3 max-w-3xl mx-auto items-end">

        <!-- Input box -->
        <div
          class="flex-1 relative rounded-lg overflow-hidden border transition-colors duration-200"
          :class="isRecording
            ? 'border-red-500/60 bg-black'
            : 'border-default bg-elevated'"
        >
          <!-- Dot-matrix waveform (recording state) -->
          <div v-if="isRecording" class="h-[72px] w-full relative">
            <SessionVoiceWaveform :analyser-node="analyserNode" :active="isRecording" />
            <!-- REC badge -->
            <span class="absolute top-1.5 right-2 text-[10px] font-mono tracking-widest text-red-500/80 select-none">
              ● REC
            </span>
          </div>

          <!-- Transcribing placeholder -->
          <div
            v-else-if="isTranscribing"
            class="h-[72px] w-full flex items-center justify-center gap-2 bg-elevated"
          >
            <!-- Dot pulse trio -->
            <span
              v-for="n in 3"
              :key="n"
              class="inline-block w-1.5 h-1.5 rounded-full bg-muted animate-pulse"
              :style="`animation-delay:${(n - 1) * 0.2}s`"
            />
          </div>

          <!-- Normal textarea -->
          <UTextarea
            v-else
            v-model="input"
            placeholder="Explain it to your students..."
            :rows="2"
            autoresize
            variant="none"
            class="w-full px-3 py-2.5 text-sm bg-transparent resize-none focus:outline-none"
            :disabled="isStreaming"
            @keydown.enter.exact.prevent="sendMessage"
          />
        </div>

        <!-- Action buttons (vertical stack) -->
        <div class="flex flex-col gap-2 shrink-0">
          <!-- Mic / Stop -->
          <button
            v-if="voiceSupported"
            :disabled="isStreaming"
            class="w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 focus:outline-none disabled:opacity-40"
            :class="isRecording
              ? 'bg-red-500 hover:bg-red-400 text-white'
              : isTranscribing
                ? 'bg-elevated text-muted cursor-not-allowed'
                : 'bg-elevated hover:bg-muted text-default'"
            @click="toggleVoice"
          >
            <UIcon
              :name="isTranscribing ? 'i-lucide-loader' : isRecording ? 'i-lucide-square' : 'i-lucide-mic'"
              :class="isTranscribing ? 'animate-spin' : ''"
              class="size-4"
            />
          </button>

          <!-- Send -->
          <button
            :disabled="!input.trim() || isStreaming || isRecording || isTranscribing"
            class="w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 focus:outline-none bg-muted hover:bg-elevated text-default disabled:opacity-30 disabled:cursor-not-allowed"
            @click="sendMessage"
          >
            <UIcon
              :name="isStreaming ? 'i-lucide-loader' : 'i-lucide-send'"
              :class="isStreaming ? 'animate-spin' : ''"
              class="size-4"
            />
          </button>
        </div>
      </div>

      <!-- Status line -->
      <p class="text-[11px] font-mono text-center mt-2 tracking-wide"
        :class="voiceError ? 'text-red-500' : 'text-muted'"
      >
        <template v-if="voiceError">{{ voiceError }}</template>
        <template v-else-if="isRecording">TAP STOP WHEN DONE</template>
        <template v-else-if="isTranscribing">PROCESSING AUDIO</template>
        <template v-else>ENTER TO SEND{{ voiceSupported ? '  ·  MIC TO SPEAK' : '' }}</template>
      </p>
    </div>
  </div>
</template>
