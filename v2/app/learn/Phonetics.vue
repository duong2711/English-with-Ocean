<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { Volume2, Mic, Square, Check, Trash2 } from 'lucide-vue-next'
import { sounds, groups } from './sounds.mjs'
import { useMarks, useVoice } from './study'
const props = defineProps<{ persist: boolean }>()
const { saved, toggle } = useMarks('ipa', props.persist)
const { notice, play, stop } = useVoice()
const current = ref(sounds[0])
const detail = ref<HTMLElement>()
function choose(sound: (typeof sounds)[0]) {
  current.value = sound
  if (window.innerWidth <= 980) nextTick(() => detail.value?.scrollIntoView({ block: 'start' }))
}
const group = computed(() => sounds.filter((s) => s.group === current.value.group))
const recording = ref(false),
  asking = ref(false),
  url = ref(''),
  issue = ref(''),
  player = ref<HTMLAudioElement>()
let recorder: MediaRecorder | undefined,
  timeout: ReturnType<typeof setTimeout>,
  take = 0
function release() {
  clearTimeout(timeout)
  recorder?.stream.getTracks().forEach((track) => track.stop())
  recorder = undefined
  recording.value = asking.value = false
}
function discard() {
  take++
  release()
  player.value?.pause()
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = issue.value = ''
}
function finish() {
  if (recorder?.state === 'recording') recorder.stop()
  release()
}
async function record() {
  if (recording.value) {
    finish()
    return
  }
  if (asking.value) return
  discard()
  stop()
  const id = take
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    issue.value = 'Ghi âm cần trình duyệt hỗ trợ micro và kết nối an toàn.'
    return
  }
  asking.value = true
  let stream: MediaStream | undefined
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (id !== take) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    const mic = new MediaRecorder(stream)
    recorder = mic
    const parts: Blob[] = []
    mic.ondataavailable = (e) => {
      if (e.data.size && take === id) parts.push(e.data)
    }
    mic.onstop = () => {
      if (take !== id) return
      release()
      if (parts.length) url.value = URL.createObjectURL(new Blob(parts, { type: mic.mimeType }))
      else issue.value = 'Bản ghi trống. Hãy thử lại.'
    }
    mic.onerror = () => {
      if (id === take) {
        discard()
        issue.value = 'Ghi âm bị gián đoạn. Hãy thử lại.'
      }
    }
    mic.start()
    asking.value = false
    recording.value = true
    timeout = setTimeout(finish, 10000)
  } catch {
    stream?.getTracks().forEach((t) => t.stop())
    if (id === take) {
      release()
      issue.value = 'Chưa dùng được micro. Hãy kiểm tra quyền ghi âm của trình duyệt.'
    }
  }
}
watch(current, () => {
  discard()
  stop()
})
onMounted(() => window.addEventListener('pagehide', discard))
onBeforeUnmount(() => {
  discard()
  window.removeEventListener('pagehide', discard)
})
function listen(word: string) {
  player.value?.pause()
  play(word === 'a' ? 'a book' : word === 'live' ? 'I live here' : word)
}
</script>
<template>
  <div class="lesson-columns ipa-layout">
    <section class="paper page-pad">
      <div class="lesson-title">
        <h2>Bảng âm IPA</h2>
        <span>{{ saved.length }} / 44 âm</span>
      </div>
      <div class="filters">
        <button
          v-for="(label, index) in groups"
          :key="label"
          :aria-pressed="index === current.group"
          @click="current = sounds.find((s) => s.group === index)!"
        >
          {{ label }}
        </button>
      </div>
      <div class="sound-grid">
        <button
          v-for="sound in group"
          :key="sound.ipa"
          :aria-pressed="sound.ipa === current.ipa"
          @click="choose(sound)"
        >
          <Check v-if="saved.includes(sound.ipa)" :size="14" aria-label="Đã luyện" />
          <strong>/{{ sound.ipa }}/</strong>{{ sound.word }}
        </button>
      </div>
    </section>
    <section class="paper page-pad detail" ref="detail">
      <i class="tape" />
      <div class="sound-lead">
        <div>
          <small>{{ groups[current.group] }}</small>
          <h2>/{{ current.ipa }}/</h2>
        </div>
        <button
          class="circle-btn"
          :disabled="recording || asking"
          @click="listen(current.word)"
          aria-label="Nghe từ mẫu"
        >
          <Volume2 />
        </button>
      </div>
      <p class="guide">{{ current.guide }}</p>
      <div class="listen-pair">
        <button
          v-for="word in [current.word, current.other]"
          :key="word"
          :disabled="recording || asking"
          @click="listen(word)"
        >
          <Volume2 :size="17" />{{ word }}
        </button>
      </div>
      <p v-if="notice" role="status">{{ notice }}</p>
      <div class="recorder">
        <h3>Nghe lại giọng của bạn</h3>
        <p>
          Đọc hai từ mẫu trong tối đa 10 giây. Bản ghi chỉ ở trên máy và sẽ xóa khi đổi âm hoặc rời
          trang.
        </p>
        <button class="action" :class="{ recording }" :disabled="asking" @click="record">
          <Square v-if="recording" :size="17" /><Mic v-else :size="17" />{{
            recording ? 'Dừng ghi' : asking ? 'Đang chờ micro…' : url ? 'Ghi lại' : 'Ghi âm'
          }}
        </button>
        <div class="replay" v-if="url">
          <audio ref="player" controls :src="url" @play="stop" /><button
            aria-label="Xóa bản ghi"
            @click="discard"
          >
            <Trash2 :size="18" />
          </button>
        </div>
        <p v-if="issue" role="alert">{{ issue }}</p>
      </div>
      <button
        class="action outline"
        :aria-pressed="saved.includes(current.ipa)"
        @click="toggle(current.ipa)"
      >
        <Check :size="18" />{{ saved.includes(current.ipa) ? 'Đã luyện âm này' : 'Đánh dấu đã luyện' }}
      </button>
    </section>
  </div>
</template>
