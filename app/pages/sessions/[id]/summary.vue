<script setup lang="ts">
import type { Session, SessionSummary, StreamEvent } from '~/types'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const sessionId = route.params.id as string

const generating = ref(false)
const genError = ref('')

// No `await` — don't block client-side navigation while Supabase fetches
const { data: session, status } = useFetch<Session & { notes: { title: string } }>(`/api/sessions/${sessionId}`)

const summary = computed(() => session.value?.summary as SessionSummary | null)

async function generateSummary() {
  generating.value = true
  genError.value = ''

  try {
    const response = await fetch(`/api/sessions/${sessionId}/summary`, { method: 'POST' })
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
          if (evt.type === 'done' && evt.summary) {
            if (session.value) session.value = { ...session.value, summary: evt.summary }
          } else if (evt.type === 'error') {
            throw new Error(evt.message || 'Evaluation failed')
          }
        } catch (e) {
          if (e instanceof SyntaxError) continue
          throw e
        }
      }
    }
  } catch {
    genError.value = 'Failed to generate feedback. Please try again.'
  } finally {
    generating.value = false
  }
}

// Trigger generation once session data has loaded and no summary exists yet
watch(status, (s) => {
  if (s === 'success' && !summary.value) generateSummary()
}, { immediate: true })

const scoreColor = computed(() => {
  const s = summary.value?.score ?? 0
  if (s >= 80) return 'success'
  if (s >= 50) return 'warning'
  return 'error'
})

const scoreLabel = computed(() => {
  const s = summary.value?.score ?? 0
  if (s >= 90) return 'Excellent'
  if (s >= 80) return 'Strong'
  if (s >= 65) return 'Good'
  if (s >= 50) return 'Developing'
  return 'Needs work'
})
</script>

<template>
  <UContainer class="py-10 max-w-2xl space-y-8">
    <div>
      <UButton to="/dashboard" variant="ghost" color="neutral" icon="i-lucide-arrow-left" size="sm">
        Back to library
      </UButton>
    </div>

    <div class="space-y-1">
      <p class="text-xs font-semibold uppercase tracking-widest text-muted">
        Session complete
      </p>
      <h1 class="text-2xl font-bold tracking-tight">
        {{ session?.topic }}
      </h1>
      <p class="text-sm text-muted">
        {{ (session as any)?.notes?.title }}
      </p>
    </div>

    <!-- Generating state -->
    <div v-if="generating" class="text-center py-24 space-y-4">
      <div class="relative inline-flex items-center justify-center">
        <div class="absolute size-16 rounded-full border-4 border-primary-500/20" />
        <UIcon name="i-lucide-brain" class="size-7 text-primary-500 animate-pulse" />
      </div>
      <div class="space-y-1">
        <p class="font-semibold">Evaluating your session...</p>
        <p class="text-sm text-muted">Analysing what you explained well and where the gaps are.</p>
      </div>
    </div>

    <UAlert v-else-if="genError" color="error" :title="genError">
      <template #footer>
        <UButton size="sm" @click="generateSummary">
          Retry
        </UButton>
      </template>
    </UAlert>

    <div v-else-if="summary" class="space-y-5">
      <!-- Score hero -->
      <UCard>
        <div class="flex items-center gap-6 py-2">
          <div class="shrink-0 text-center">
            <p
              class="text-7xl font-black tabular-nums leading-none"
              :class="`text-${scoreColor}-500`"
            >
              {{ summary.score }}
            </p>
            <p class="text-xs font-semibold text-muted mt-1 uppercase tracking-wider">
              / 100
            </p>
          </div>
          <div class="flex-1 space-y-1 border-l pl-6">
            <UBadge :color="scoreColor" variant="subtle" class="text-xs font-semibold uppercase tracking-wide">
              {{ scoreLabel }}
            </UBadge>
            <p class="text-sm leading-relaxed">
              {{ summary.overallFeedback }}
            </p>
          </div>
        </div>
      </UCard>

      <!-- Strengths -->
      <UCard v-if="summary.strengths.length">
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <div class="size-6 rounded-md bg-success-500/10 flex items-center justify-center">
              <UIcon name="i-lucide-check" class="text-success-500 size-3.5" />
            </div>
            <h2 class="font-semibold text-sm">
              What you explained well
            </h2>
          </div>
          <ul class="space-y-2">
            <li v-for="(s, i) in summary.strengths" :key="i" class="flex items-start gap-2.5 text-sm">
              <span class="text-success-500 shrink-0 mt-0.5 text-xs font-bold">✓</span>
              <span>{{ s }}</span>
            </li>
          </ul>
        </div>
      </UCard>

      <!-- Gaps -->
      <UCard v-if="summary.gaps.length">
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <div class="size-6 rounded-md bg-warning-500/10 flex items-center justify-center">
              <UIcon name="i-lucide-triangle-alert" class="text-warning-500 size-3.5" />
            </div>
            <h2 class="font-semibold text-sm">
              Gaps in your explanation
            </h2>
          </div>
          <ul class="space-y-2">
            <li v-for="(g, i) in summary.gaps" :key="i" class="flex items-start gap-2.5 text-sm">
              <span class="text-warning-500 shrink-0 mt-0.5 text-xs">◆</span>
              <span>{{ g }}</span>
            </li>
          </ul>
        </div>
      </UCard>

      <!-- Suggestions -->
      <UCard v-if="summary.suggestions.length">
        <div class="space-y-3">
          <div class="flex items-center gap-2">
            <div class="size-6 rounded-md bg-primary-500/10 flex items-center justify-center">
              <UIcon name="i-lucide-arrow-up-right" class="text-primary-500 size-3.5" />
            </div>
            <h2 class="font-semibold text-sm">
              How to improve
            </h2>
          </div>
          <ul class="space-y-2">
            <li v-for="(s, i) in summary.suggestions" :key="i" class="flex items-start gap-2.5 text-sm">
              <span class="text-primary-500 shrink-0 mt-0.5 text-xs font-bold">→</span>
              <span>{{ s }}</span>
            </li>
          </ul>
        </div>
      </UCard>

      <div class="flex gap-3 pt-2">
        <UButton to="/dashboard" variant="subtle" color="neutral" class="flex-1">
          Back to library
        </UButton>
        <UButton :to="`/notes/${session?.note_id}`" class="flex-1" trailing-icon="i-lucide-refresh-cw">
          Teach again
        </UButton>
      </div>
    </div>
  </UContainer>
</template>
