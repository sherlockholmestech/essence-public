<script setup lang="ts">
const props = defineProps<{
  analyserNode: AnalyserNode | null
  active: boolean
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
let animId: number | null = null
const history: number[] = []

// Dot grid constants
const DOT_R = 1.5   // radius
const CELL = 5      // dot diameter + gap

function getAmplitude(): number {
  if (!props.analyserNode) return 0
  const buf = new Uint8Array(props.analyserNode.frequencyBinCount)
  props.analyserNode.getByteTimeDomainData(buf)
  let sum = 0
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128
    sum += v * v
  }
  // Scale so normal speech fills roughly half the grid
  return Math.min(Math.sqrt(sum / buf.length) * 4, 1)
}

let frameCount = 0

function draw() {
  animId = requestAnimationFrame(draw)
  const c = canvas.value
  if (!c) return
  const ctx = c.getContext('2d')!

  const W = c.width
  const H = c.height
  const cols = Math.floor(W / CELL)
  const rows = Math.floor(H / CELL)
  const midRow = (rows - 1) / 2

  // Sample every 2 frames (~30 Hz scroll speed)
  frameCount++
  if (frameCount % 2 === 0) {
    history.push(props.active ? getAmplitude() : 0)
    if (history.length > cols) history.shift()
  }

  // Background
  ctx.fillStyle = '#080808'
  ctx.fillRect(0, 0, W, H)

  for (let col = 0; col < cols; col++) {
    const histIdx = history.length - cols + col
    const amp = histIdx >= 0 ? history[histIdx] : 0
    const litRadius = amp * midRow  // fractional rows lit from center

    for (let row = 0; row < rows; row++) {
      const cx = col * CELL + DOT_R + 0.5
      const cy = row * CELL + DOT_R + 0.5
      const distFromCenter = Math.abs(row - midRow)
      const lit = distFromCenter <= litRadius

      ctx.beginPath()
      ctx.arc(cx, cy, DOT_R, 0, Math.PI * 2)

      if (lit && props.active) {
        // Brighter toward center
        const intensity = 1 - (distFromCenter / (midRow + 1)) * 0.55
        ctx.fillStyle = `rgba(239,68,68,${intensity.toFixed(2)})`
      } else {
        ctx.fillStyle = '#1c1c1c'
      }

      ctx.fill()
    }
  }
}

function resize() {
  const c = canvas.value
  if (!c) return
  const rect = c.parentElement!.getBoundingClientRect()
  c.width = rect.width
  c.height = rect.height
  // Reset history length to new col count so it stays aligned
  const newCols = Math.floor(rect.width / CELL)
  while (history.length > newCols) history.shift()
}

onMounted(() => {
  resize()
  draw()
  window.addEventListener('resize', resize)
})

onUnmounted(() => {
  if (animId) cancelAnimationFrame(animId)
  window.removeEventListener('resize', resize)
})
</script>

<template>
  <canvas ref="canvas" class="block w-full h-full" />
</template>
