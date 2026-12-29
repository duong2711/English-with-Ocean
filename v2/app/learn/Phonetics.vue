<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  Volume2,
  Mic,
  Square,
  Check,
  Trash2,
  ArrowLeft,
  ExternalLink,
  MessageSquareText,
  AudioLines,
  CircleAlert,
  Clock3,
  CircleCheck,
} from 'lucide-vue-next'
import { useReviews, labels, media } from './ipaReview'
import { sounds, groups } from './sounds.mjs'
import { useMarks, useVoice } from './study'
const emit = defineEmits<{ chapter: [value: boolean] }>()
const props = defineProps<{ persist: boolean }>()
const { saved, toggle } = useMarks('ipa', props.persist)
const { notice, play, stop } = useVoice()
type Sound = (typeof sounds)[number]
const current = ref<Sound | null>(null)
const category = ref(0)
const grid = ref<HTMLElement>()
const panel = ref<HTMLElement>()
const frame = ref<HTMLIFrameElement>()
const group = computed(() => sounds.filter((sound) => sound.group === category.value))
const video = computed(() => media[current.value?.ipa || ''])
const key = computed(() => video.value?.symbol || '')
const { states, pending, note, failed } = useReviews(props.persist, key)
const status = (sound: Sound) => states.value[media[sound.ipa].symbol]
const icons = { redo: CircleAlert, pending: Clock3, done: CircleCheck }
async function choose(sound: Sound) {
  emit('chapter', false)
  current.value = sound
  await nextTick()
  panel.value?.querySelector('button')?.focus({ preventScroll: true })
  if ((panel.value?.getBoundingClientRect().top ?? 0) < 0 || window.innerWidth <= 980)
    panel.value?.scrollIntoView({ block: 'start' })
}
async function back() {
  const ipa = current.value?.ipa
  discard()
  stop()
  emit('chapter', true)
  current.value = null
  await nextTick()
  const cell = grid.value?.querySelector<HTMLButtonElement>('[data-ipa="' + ipa + '"]')
  cell?.focus({ preventScroll: true })
  cell?.scrollIntoView({ block: 'nearest' })
}
function pauseVideo() {
  frame.value?.contentWindow?.postMessage(
    JSON.stringify({ method: 'pause' }),
    'https://player.vimeo.com',
  )
}
function replay() {
  stop()
  pauseVideo()
}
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
  replay()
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
onMounted(() => window.addEventListener('pagehide', discard))
onBeforeUnmount(() => {
  discard()
  window.removeEventListener('pagehide', discard)
})
function listen(word: string) {
  pauseVideo()
  player.value?.pause()
  play(word === 'a' ? 'a book' : word === 'live' ? 'I live here' : word)
}
</script>
<template>
  <div class="lesson-columns ipa-layout">
    <section v-if="!current" class="paper page-pad ipa-chart-panel">
      <div class="lesson-title">
        <h2>Bảng âm IPA</h2>
        <span>{{ saved.length }} / 44 âm</span>
      </div>
      <div class="filters">
        <button
          v-for="(label, index) in groups"
          :key="label"
          :aria-pressed="index === category"
          @click="category = index"
        >
          {{ label }}
        </button>
      </div>
      <div class="sound-grid" ref="grid">
        <button
          v-for="sound in group"
          :key="sound.ipa"
          :data-state="status(sound)"
          :data-ipa="sound.ipa"
          :aria-label="
            [
              '/' + sound.ipa + '/',
              sound.word,
              labels[status(sound)!],
              saved.includes(sound.ipa) ? 'Đã luyện' : '',
            ]
              .filter(Boolean)
              .join(', ')
          "
          @click="choose(sound)"
        >
          <component
            v-if="status(sound)"
            :is="icons[status(sound)!]"
            class="grade-icon"
            :size="15"
            aria-hidden="true"
          />
          <Check
            v-if="saved.includes(sound.ipa)"
            class="local-check"
            :size="14"
            aria-label="Đã luyện"
          />
          <strong>/{{ sound.ipa }}/</strong>{{ sound.word }}
        </button>
      </div>
    </section>
    <section v-else class="paper page-pad ipa-video" ref="panel">
      <div class="video-nav">
        <button class="back chart-back" aria-label="Quay lại bảng âm IPA" @click="back">
          <ArrowLeft :size="18" />Bảng âm IPA
        </button>
        <strong class="mobile-symbol">/{{ current.ipa }}/</strong>
        <a :href="video.url" target="_blank" rel="noopener noreferrer" title="Mở video ở tab mới"
          >Mở video <ExternalLink :size="15"
        /></a>
      </div>
      <div class="video-window">
        <iframe
          ref="frame"
          :src="video.url + '&amp;dnt=1&amp;autoplay=0'"
          :title="'Video minh họa phát âm /' + current.ipa + '/'"
          allow="fullscreen; picture-in-picture"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div class="ipa-review" aria-live="polite">
        <div class="review-heading">
          <h3><MessageSquareText :size="19" />Nhận xét của giảng viên</h3>
          <span v-if="status(current)" class="grade-label" :data-state="status(current)">
            <component :is="icons[status(current)!]" :size="15" />{{ labels[status(current)!] }}
          </span>
        </div>
        <p v-if="pending">Đang tải nhận xét…</p>
        <p v-else-if="failed">Chưa tải được nhận xét. Hãy mở mục Phiên âm gốc để kiểm tra.</p>
        <p v-else-if="note">{{ note }}</p>
        <p v-else-if="status(current) === 'pending'">Bản ghi đang chờ giảng viên chấm.</p>
        <p v-else>Chưa có nhận xét cho âm /{{ current.ipa }}/.</p>
        <small v-if="persist">Dữ liệu mẫu</small>
      </div>
    </section>
    <section v-if="!current" class="paper page-pad detail ipa-hint">
      <i class="tape" />
      <div class="hint-top">
        <div class="hint-icon"><AudioLines :size="40" stroke-width="1.8" /></div>
        <h2>
          Bấm vào 1 ô <span>{{ category === 2 ? 'phụ âm' : 'nguyên âm' }}</span> để luyện tập nhé!
        </h2>
      </div>
      <div class="ipa-legend">
        <span v-for="(label, state) in labels" :key="state" :data-state="state" class="grade-label">
          <component :is="icons[state]" :size="16" />{{ label }}
        </span>
      </div>
      <small v-if="persist">Trạng thái và nhận xét trong bản thử là dữ liệu mẫu.</small>
    </section>
    <section v-else class="paper page-pad detail">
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
          <audio ref="player" controls :src="url" @play="replay" /><button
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
        <Check :size="18" />{{
          saved.includes(current.ipa) ? 'Đã luyện âm này' : 'Đánh dấu đã luyện'
        }}
      </button>
    </section>
  </div>
</template>
