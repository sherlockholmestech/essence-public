<script setup lang="ts">
import type { Message, AgentPersona } from '~/types'

const props = defineProps<{
  message: Message & { streaming?: boolean }
  persona?: AgentPersona
  accentColor?: string  // hex color for the agent's left accent bar
}>()

const isUser = computed(() => props.message.role === 'user')

// Display name: prefer persona name, fall back to raw agent_name minus the emoji prefix
const displayName = computed(() => {
  if (props.persona?.name) return props.persona.name
  const raw = props.message.agent_name || ''
  // Strip leading emoji + space if present
  return raw.replace(/^\p{Emoji}\s*/u, '')
})
</script>

<template>
  <div :class="['flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row']">

    <!-- Agent avatar — pushed down to align with bubble (below the name label) -->
    <div
      v-if="!isUser"
      class="shrink-0 self-start mt-[22px] w-8 h-8 rounded-md flex items-center justify-center text-base bg-neutral-900 border border-neutral-800 select-none"
    >
      {{ persona?.emoji || '?' }}
    </div>

    <!-- Content column -->
    <div :class="['max-w-[78%] flex flex-col gap-1', isUser ? 'items-end' : 'items-start']">

      <!-- Agent name -->
      <p v-if="!isUser" class="text-[10px] font-mono tracking-widest text-neutral-500 uppercase px-1">
        {{ displayName }}
      </p>

      <!-- Bubble -->
      <div
        :class="[
          'relative text-sm leading-relaxed',
          isUser
            ? 'bg-neutral-800 border border-neutral-700/60 text-neutral-100 rounded-2xl rounded-tr-sm px-4 py-2.5'
            : 'bg-[#0c0c0c] border border-neutral-800/80 text-neutral-300 rounded-2xl rounded-tl-sm pl-5 pr-4 py-3'
        ]"
      >
        <!-- Colored left accent bar (agent only) -->
        <span
          v-if="!isUser && accentColor"
          class="absolute left-0 top-3 bottom-3 w-[2px] rounded-full"
          :style="{ backgroundColor: accentColor }"
        />

        <span class="whitespace-pre-wrap break-words">{{ message.content }}</span>

        <!-- Blinking block cursor while streaming -->
        <span
          v-if="message.streaming"
          class="inline-block w-[6px] h-[14px] bg-neutral-500 ml-1 align-middle cursor-blink"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes blink {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0; }
}
.cursor-blink {
  animation: blink 1s step-end infinite;
}
</style>
