<script setup lang="ts">
import type { Note } from '~/types'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const router = useRouter()

const topic = ref('')
const starting = ref(false)
const error = ref('')

const { data: note } = await useFetch<Note>(`/api/notes/${route.params.id}`)

async function startSession() {
  if (!topic.value.trim()) return
  error.value = ''
  starting.value = true
  try {
    const { session } = await $fetch<{ session: { id: string } }>('/api/sessions/start', {
      method: 'POST',
      body: { noteId: note.value!.id, topic: topic.value }
    })
    router.push(`/sessions/${session.id}`)
  } catch (err: any) {
    error.value = err.data?.message || 'Failed to start session'
    starting.value = false
  }
}
</script>

<template>
  <UContainer class="py-10 max-w-2xl space-y-8">
    <div>
      <UButton
        to="/dashboard"
        variant="ghost"
        color="neutral"
        icon="i-lucide-arrow-left"
        size="sm"
      >
        Back to library
      </UButton>
    </div>

    <div v-if="note" class="space-y-6">
      <div class="space-y-2">
        <div class="flex items-center gap-2">
          <UBadge variant="subtle" color="neutral" size="sm">
            {{ note.file_type.toUpperCase() }}
          </UBadge>
          <UBadge :color="note.status === 'ready' ? 'success' : 'warning'" variant="subtle" size="sm">
            {{ note.status }}
          </UBadge>
        </div>
        <h1 class="text-2xl font-bold tracking-tight mt-2">
          {{ note.title }}
        </h1>
        <p class="text-sm text-muted">
          Uploaded {{ new Date(note.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) }}
        </p>
      </div>

      <UCard v-if="note.status === 'ready'">
        <div class="space-y-4">
          <div class="space-y-1">
            <h2 class="font-semibold">
              Start a teaching session
            </h2>
            <p class="text-sm text-muted">
              Pick a specific concept from your notes. The more focused, the better the session.
            </p>
          </div>
          <UFormField label="What concept do you want to teach?">
            <UInput
              v-model="topic"
              placeholder="e.g. How does gradient descent work?"
              class="w-full"
              size="lg"
              @keydown.enter="startSession"
            />
          </UFormField>
          <UAlert v-if="error" color="error" :description="error" />
          <div class="flex items-center justify-between">
            <p class="text-xs text-muted">
              5 students · AI-generated misconceptions
            </p>
            <UButton
              :loading="starting"
              :disabled="!topic.trim()"
              icon="i-lucide-play"
              @click="startSession"
            >
              {{ starting ? 'Setting up students...' : 'Start session' }}
            </UButton>
          </div>
        </div>
      </UCard>

      <UAlert v-else color="warning" title="Note is being processed" description="Check back in a moment." />

      <!-- Note preview -->
      <UCard v-if="note.parsed_text">
        <div class="space-y-2">
          <p class="text-xs font-semibold text-muted uppercase tracking-wider">
            Note preview
          </p>
          <p class="text-sm text-muted whitespace-pre-wrap line-clamp-12">
            {{ note.parsed_text }}
          </p>
        </div>
      </UCard>
    </div>

    <div v-else class="text-center py-20 text-muted">
      Note not found.
    </div>
  </UContainer>
</template>
