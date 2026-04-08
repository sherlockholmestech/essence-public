<script setup lang="ts">
import type { Note, Session } from '~/types'

const props = defineProps<{
  note: Note
  sessions: Session[]
}>()
const emit = defineEmits<{ deleted: [id: string] }>()

const FILE_ICONS: Record<string, string> = {
  pdf: 'i-lucide-file-text',
  txt: 'i-lucide-file',
  md:  'i-lucide-file-code'
}

const deleting = ref(false)

async function deleteNote(e: Event) {
  e.preventDefault()
  e.stopPropagation()
  if (!confirm(`Delete "${props.note.title}"? This will also delete all sessions for this note.`)) return
  deleting.value = true
  try {
    await $fetch(`/api/notes/${props.note.id}`, { method: 'DELETE' })
    emit('deleted', props.note.id)
  } catch {
    deleting.value = false
  }
}

function sessionLink(s: Session) {
  return s.status === 'completed' ? `/sessions/${s.id}/summary` : `/sessions/${s.id}`
}

// Show at most 3 sessions; sorted newest first (already sorted from API)
const visibleSessions = computed(() => props.sessions.slice(0, 3))
</script>

<template>
  <div class="rounded-xl border border-neutral-800 bg-neutral-900/50 overflow-hidden flex flex-col">

    <!-- Note header -->
    <div class="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
      <div class="flex items-start gap-3 min-w-0">
        <!-- File type icon -->
        <div class="shrink-0 w-9 h-9 rounded-lg bg-neutral-800 border border-neutral-700/60 flex items-center justify-center mt-0.5">
          <UIcon :name="FILE_ICONS[note.file_type] || 'i-lucide-file'" class="size-4 text-neutral-400" />
        </div>
        <div class="min-w-0">
          <p class="font-semibold text-sm text-neutral-100 leading-snug truncate">{{ note.title }}</p>
          <p class="text-[10px] font-mono text-neutral-600 mt-0.5 uppercase tracking-wider">
            {{ note.file_type }}
            <span v-if="note.status !== 'ready'" class="text-amber-500/80"> · processing</span>
          </p>
        </div>
      </div>
      <button
        :disabled="deleting"
        class="shrink-0 p-1.5 rounded-md text-neutral-600 hover:text-red-400 hover:bg-red-950/40 transition-colors disabled:opacity-40"
        @click="deleteNote"
      >
        <UIcon :name="deleting ? 'i-lucide-loader' : 'i-lucide-trash-2'" :class="deleting ? 'animate-spin' : ''" class="size-3.5" />
      </button>
    </div>

    <!-- Sessions list -->
    <div class="border-t border-neutral-800 flex-1">
      <!-- Empty -->
      <div v-if="sessions.length === 0" class="px-4 py-3 flex items-center gap-2 text-neutral-600">
        <UIcon name="i-lucide-graduation-cap" class="size-3.5 shrink-0" />
        <span class="text-xs">No sessions yet</span>
      </div>

      <!-- Session rows -->
      <NuxtLink
        v-for="s in visibleSessions"
        :key="s.id"
        :to="sessionLink(s)"
        class="flex items-center gap-3 px-4 py-2.5 hover:bg-neutral-800/60 transition-colors border-b border-neutral-800/60 last:border-b-0 group"
      >
        <!-- Status dot -->
        <span
          class="shrink-0 w-1.5 h-1.5 rounded-full"
          :class="s.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'"
        />
        <!-- Topic -->
        <span class="flex-1 text-xs text-neutral-300 truncate">{{ s.topic }}</span>
        <!-- Score or status -->
        <span
          v-if="s.status === 'completed' && (s as any).summary?.score != null"
          class="text-[10px] font-mono shrink-0"
          :class="(s as any).summary.score >= 70 ? 'text-emerald-400' : (s as any).summary.score >= 40 ? 'text-amber-400' : 'text-red-400'"
        >
          {{ (s as any).summary.score }}%
        </span>
        <span v-else-if="s.status === 'active'" class="text-[10px] font-mono text-amber-400/70 shrink-0">live</span>
        <!-- Arrow -->
        <UIcon name="i-lucide-arrow-right" class="size-3 text-neutral-700 group-hover:text-neutral-400 transition-colors shrink-0" />
      </NuxtLink>

      <!-- Overflow hint -->
      <div v-if="sessions.length > 3" class="px-4 py-1.5 text-[10px] font-mono text-neutral-600">
        +{{ sessions.length - 3 }} more
      </div>
    </div>

    <!-- Footer CTA -->
    <div class="border-t border-neutral-800 px-4 py-2.5">
      <NuxtLink
        :to="note.status === 'ready' ? `/notes/${note.id}` : '#'"
        class="flex items-center gap-1.5 text-xs font-medium transition-colors"
        :class="note.status === 'ready' ? 'text-neutral-400 hover:text-neutral-100' : 'text-neutral-700 pointer-events-none'"
      >
        <UIcon name="i-lucide-play" class="size-3" />
        New session
      </NuxtLink>
    </div>

  </div>
</template>
