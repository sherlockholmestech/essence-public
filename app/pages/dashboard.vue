<script setup lang="ts">
import type { Note, Session } from '~/types'

definePageMeta({ middleware: 'auth' })

const notes = ref<Note[]>([])
const sessions = ref<Session[]>([])
const uploadOpen = ref(false)
const loading = ref(true)

async function fetchData() {
  loading.value = true
  const [notesData, sessionsData] = await Promise.all([
    $fetch<Note[]>('/api/notes'),
    $fetch<Session[]>('/api/sessions')
  ])
  notes.value = notesData
  sessions.value = sessionsData
  loading.value = false
}

function sessionsForNote(noteId: string) {
  return sessions.value.filter(s => (s as any).note_id === noteId)
}

const totalSessions = computed(() => sessions.value.length)
const completedSessions = computed(() => sessions.value.filter(s => s.status === 'completed').length)
const avgScore = computed(() => {
  const scored = sessions.value.filter(s => (s as any).summary?.score != null)
  if (!scored.length) return null
  return Math.round(scored.reduce((sum, s) => sum + (s as any).summary.score, 0) / scored.length)
})

function onNoteUploaded(note: Note) {
  notes.value.unshift(note)
  uploadOpen.value = false
}

function onNoteDeleted(id: string) {
  notes.value = notes.value.filter(n => n.id !== id)
  sessions.value = sessions.value.filter(s => (s as any).note_id !== id)
}

onMounted(fetchData)
</script>

<template>
  <div>
    <UContainer class="py-10 max-w-5xl space-y-8">

      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-[10px] font-mono tracking-[0.2em] text-neutral-600 uppercase mb-1">Essence</p>
          <h1 class="text-2xl font-bold text-neutral-100 tracking-tight">Library</h1>
        </div>
        <button
          class="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-sm font-medium transition-colors"
          @click="uploadOpen = true"
        >
          <UIcon name="i-lucide-upload" class="size-4" />
          Upload note
        </button>
      </div>

      <!-- Stats bar -->
      <div v-if="!loading && (notes.length > 0 || sessions.length > 0)" class="flex items-center gap-6 py-3 px-4 rounded-lg border border-neutral-800 bg-neutral-900/50">
        <div class="flex items-center gap-2">
          <span class="text-xs font-mono text-neutral-400 uppercase tracking-wider">Notes</span>
          <span class="text-sm font-semibold text-neutral-100">{{ notes.length }}</span>
        </div>
        <div class="w-px h-4 bg-neutral-700" />
        <div class="flex items-center gap-2">
          <span class="text-xs font-mono text-neutral-400 uppercase tracking-wider">Sessions</span>
          <span class="text-sm font-semibold text-neutral-100">{{ totalSessions }}</span>
        </div>
        <div class="w-px h-4 bg-neutral-700" />
        <div class="flex items-center gap-2">
          <span class="text-xs font-mono text-neutral-400 uppercase tracking-wider">Completed</span>
          <span class="text-sm font-semibold text-neutral-100">{{ completedSessions }}</span>
        </div>
        <template v-if="avgScore !== null">
          <div class="w-px h-4 bg-neutral-700" />
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono text-neutral-400 uppercase tracking-wider">Avg score</span>
            <span
              class="text-sm font-semibold"
              :class="avgScore >= 70 ? 'text-emerald-400' : avgScore >= 40 ? 'text-amber-400' : 'text-red-400'"
            >{{ avgScore }}%</span>
          </div>
        </template>
      </div>

      <!-- Loading skeletons -->
      <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="i in 3" :key="i" class="rounded-xl border border-neutral-800 bg-neutral-900/50 h-48 animate-pulse" />
      </div>

      <!-- Empty state -->
      <div v-else-if="notes.length === 0" class="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <div class="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center">
          <UIcon name="i-lucide-library" class="size-5 text-neutral-600" />
        </div>
        <div>
          <p class="text-sm font-semibold text-neutral-300">Nothing here yet</p>
          <p class="text-sm text-neutral-600 mt-1">Upload a note to start your first teaching session.</p>
        </div>
        <button
          class="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-sm font-medium transition-colors mt-1"
          @click="uploadOpen = true"
        >
          <UIcon name="i-lucide-upload" class="size-4" />
          Upload your first note
        </button>
      </div>

      <!-- Notes grid -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <NotesNoteCard
          v-for="note in notes"
          :key="note.id"
          :note="note"
          :sessions="sessionsForNote(note.id)"
          @deleted="onNoteDeleted"
        />
      </div>

    </UContainer>

    <!-- Upload modal -->
    <UModal v-model:open="uploadOpen" title="Upload a note">
      <template #body>
        <NotesNoteUploader @uploaded="onNoteUploaded" />
      </template>
    </UModal>
  </div>
</template>
