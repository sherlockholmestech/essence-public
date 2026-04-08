<script setup lang="ts">
import type { Note } from '~/types'

const emit = defineEmits<{ uploaded: [note: Note] }>()

const isDragging = ref(false)
const uploading = ref(false)
const error = ref('')
const title = ref('')
const selectedFile = ref<File | null>(null)

function onDrop(e: DragEvent) {
  isDragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file) selectFile(file)
}

function onFileInput(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) selectFile(file)
}

function selectFile(file: File) {
  const allowed = ['application/pdf', 'text/plain', 'text/markdown']
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (!allowed.includes(file.type) && !['pdf', 'txt', 'md'].includes(ext || '')) {
    error.value = 'Only PDF, TXT, and MD files are supported.'
    return
  }
  error.value = ''
  selectedFile.value = file
  if (!title.value) title.value = file.name.replace(/\.[^.]+$/, '')
}

async function upload() {
  if (!selectedFile.value) return
  error.value = ''
  uploading.value = true

  try {
    const form = new FormData()
    form.append('file', selectedFile.value)
    form.append('title', title.value || selectedFile.value.name)

    const note = await $fetch<Note>('/api/notes/upload', { method: 'POST', body: form })
    emit('uploaded', note)
  } catch (err: any) {
    error.value = err.data?.message || 'Upload failed. Please try again.'
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <!-- Drop zone -->
    <div
      class="border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer"
      :class="isDragging ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'"
      @dragover.prevent="isDragging = true"
      @dragleave="isDragging = false"
      @drop.prevent="onDrop"
      @click="($refs.fileInput as HTMLInputElement)?.click()"
    >
      <input
        ref="fileInput"
        type="file"
        accept=".pdf,.txt,.md"
        class="hidden"
        @change="onFileInput"
      >
      <UIcon name="i-lucide-upload-cloud" class="mx-auto size-10 text-muted mb-3" />
      <p class="text-sm font-medium">
        {{ selectedFile ? selectedFile.name : 'Drop your file here or click to browse' }}
      </p>
      <p class="text-xs text-muted mt-1">
        PDF, TXT, or MD — max 10MB
      </p>
    </div>

    <!-- Title -->
    <UFormField v-if="selectedFile" label="Note title">
      <UInput v-model="title" placeholder="Give your note a name" class="w-full" />
    </UFormField>

    <UAlert v-if="error" color="error" :description="error" />

    <UButton
      v-if="selectedFile"
      :loading="uploading"
      icon="i-lucide-upload"
      class="w-full"
      block
      @click="upload"
    >
      {{ uploading ? 'Uploading & parsing...' : 'Upload note' }}
    </UButton>
  </div>
</template>
