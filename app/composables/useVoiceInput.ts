export function useVoiceInput(onTranscript: (text: string) => void) {
  const isRecording = ref(false)
  const isTranscribing = ref(false)
  const isSupported = ref(false)
  const error = ref('')
  const analyserNode = ref<AnalyserNode | null>(null)

  let mediaRecorder: MediaRecorder | null = null
  let chunks: Blob[] = []
  let audioCtx: AudioContext | null = null

  onMounted(() => {
    isSupported.value = !!navigator.mediaDevices?.getUserMedia
  })

  async function start() {
    error.value = ''
    chunks = []

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      error.value = 'Microphone access denied'
      return
    }

    // Web Audio analyser for live waveform data
    audioCtx = new AudioContext()
    const source = audioCtx.createMediaStreamSource(stream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.6
    source.connect(analyser)
    analyserNode.value = analyser

    // Pick the best supported mime type
    const mimeType = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
      .find(t => MediaRecorder.isTypeSupported(t)) || ''

    mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    mediaRecorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }

    mediaRecorder.onstop = async () => {
      analyserNode.value = null
      audioCtx?.close()
      audioCtx = null
      stream.getTracks().forEach(t => t.stop())
      const blob = new Blob(chunks, { type: mediaRecorder?.mimeType || 'audio/webm' })
      await transcribe(blob)
    }

    mediaRecorder.start()
    isRecording.value = true
  }

  function stop() {
    mediaRecorder?.stop()
    isRecording.value = false
    isTranscribing.value = true
  }

  async function transcribe(blob: Blob) {
    try {
      const form = new FormData()
      form.append('audio', blob, 'recording.webm')
      const { transcript } = await $fetch<{ transcript: string }>('/api/transcribe', {
        method: 'POST',
        body: form
      })
      if (transcript) onTranscript(transcript)
    } catch (err: any) {
      error.value = err?.data?.message || err?.message || 'Transcription failed'
    } finally {
      isTranscribing.value = false
    }
  }

  async function toggle() {
    if (isRecording.value) {
      stop()
    } else {
      await start()
    }
  }

  onUnmounted(() => {
    if (isRecording.value) mediaRecorder?.stop()
  })

  return { isRecording, isTranscribing, isSupported, error, analyserNode, toggle }
}
