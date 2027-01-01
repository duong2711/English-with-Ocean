<script setup lang="ts">
import { ref, computed, shallowRef, onBeforeUnmount, onMounted, nextTick } from 'vue'
import {
  Play,
  Pause,
  Mic,
  Square,
  Download,
  RotateCcw,
  Trash2,
  ArrowRight,
  Clapperboard,
} from 'lucide-vue-next'
import { parseCues, findLine, dialogue, gap } from '../../shared/subtitles.mjs'
import { normalizeRecall } from '../../shared/recall.mjs'
import { useVoice, prefix } from './study'
import { useRecorder } from './recorder'
const props = defineProps<{ dub: boolean; host: boolean }>()
const emit = defineEmits<{ complete: [] }>()
const { play, stop, notice } = useVoice()
const src = ref(''),
  error = ref(''),
  video = ref<HTMLVideoElement>()
const raw = shallowRef<any[]>([]),
  list = ref<HTMLElement>()
const lines = computed(() =>
  (raw.value.length ? raw.value : dialogue)
    .map((cue: any) => ({ ...cue, blank: gap(cue.text, cue.word) }))
    .filter((c) => props.dub || c.blank),
)
const index = ref(0),
  entry = ref(''),
  hint = ref(false),
  wrong = ref(false),
  muted = ref(false),
  playing = ref(false)
const cue = computed(() => lines.value[index.value])
const persistent = !props.host && !props.dub
const { saved, remember } = sampleProgress()
function sampleProgress() {
  const saved = ref<number[]>([])
  if (persistent)
    try {
      const ids = JSON.parse(localStorage.getItem(prefix + 'film-progress') || '[]')
      if (Array.isArray(ids)) saved.value = dialogue.map((_, i) => i).filter((i) => ids.includes(i))
    } catch {}
  function remember() {
    if (persistent && !raw.value.length)
      try {
        localStorage.setItem(prefix + 'film-progress', JSON.stringify(saved.value))
      } catch {}
  }
  return { saved, remember }
}
function silence() {
  stop()
  video.value?.pause()
  playing.value = false
  cancelAnimationFrame(frame)
}
let frame = 0,
  request = 0,
  autoSeek: number | null = null
const { record, discard, recording, asking, url, extension, player, issue } = useRecorder(
  silence,
  30000,
)
function setLine(n: number) {
  if (n < 0 || n >= lines.value.length) return
  if (index.value !== n) discard()
  index.value = n
  entry.value = ''
  hint.value = wrong.value = false
  nextTick(() => {
    const container = list.value
    const row = container?.querySelector<HTMLElement>('[aria-current=true]')
    if (!container || !row) return
    const y = row.getBoundingClientRect().top - container.getBoundingClientRect().top
    if (y < 0 || y + row.offsetHeight > container.clientHeight)
      container.scrollTop += y - (container.clientHeight - row.offsetHeight) / 2
  })
}
function show(n: number) {
  silence()
  setLine(n)
  replay()
}
function submit() {
  if (!cue.value || !entry.value.trim() || saved.value.includes(index.value)) return
  wrong.value = normalizeRecall(entry.value) !== normalizeRecall(cue.value.blank.answer)
  if (wrong.value) return
  saved.value.push(index.value)
  remember()
  hint.value = false
  if (lines.value.length === saved.value.length) emit('complete')
}
function watchEnd() {
  const el = video.value
  if (!el || el.paused) return
  if (raw.value.length && cue.value && el.currentTime >= cue.value.end) {
    silence()
    return
  }
  frame = requestAnimationFrame(watchEnd)
}
function start() {
  cancelAnimationFrame(frame)
  playing.value = true
  watchEnd()
}
function onSeek() {
  const el = video.value
  if (!el || !raw.value.length || !lines.value.length) return
  const at = el.currentTime
  if (autoSeek !== null && Math.abs(autoSeek - at) < 0.15) {
    autoSeek = null
    return
  }
  autoSeek = null
  const n = findLine(lines.value, at)
  if (n !== index.value) setLine(n)
}
async function replay(resume = false) {
  if (!cue.value || recording.value || asking.value) return
  player.value?.pause()
  stop()
  const el = video.value
  if (!el || !raw.value.length) {
    el?.pause()
    play(cue.value.text)
    return
  }
  if (el.readyState < 1) return
  if (cue.value.start >= el.duration) {
    error.value = 'Mốc phụ đề này nằm ngoài video. Hãy kiểm tra tệp đã chọn.'
    return
  }
  error.value = ''
  if (!resume || el.currentTime < cue.value.start || el.currentTime >= cue.value.end) {
    autoSeek = cue.value.start
    el.currentTime = cue.value.start
  }
  try {
    await el.play()
  } catch (e) {
    if ((e as Error).name !== 'AbortError')
      error.value = 'Không phát được đoạn này. Hãy thử một tệp video khác.'
  }
}
function toggle() {
  if (playing.value) silence()
  else void replay(true)
}
function space(e: KeyboardEvent) {
  const target = e.composedPath()[0] as HTMLElement
  if (
    !video.value ||
    !raw.value.length ||
    e.code !== 'Space' ||
    e.repeat ||
    target?.closest('button,input,textarea,a,video,summary,select,[contenteditable]') ||
    e.defaultPrevented ||
    document.querySelector('dialog[open]')
  )
    return
  e.preventDefault()
  toggle()
}
function pickVideo(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  silence()
  discard()
  if (src.value) URL.revokeObjectURL(src.value)
  src.value = URL.createObjectURL(file)
  error.value = ''
  autoSeek = null
}
async function importSubs(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const seq = ++request
  error.value = ''
  if (file.size > 3000000) {
    error.value = 'Tệp phụ đề vượt 3 MB.'
    return
  }
  try {
    const cues = parseCues(await file.text())
    if (seq !== request) return
    if (!cues.some((c) => props.dub || gap(c.text))) {
      error.value = 'Chưa tìm thấy câu phù hợp. Hãy chọn phụ đề Anh định dạng SRT hoặc VTT.'
      return
    }
    silence()
    discard()
    autoSeek = null
    raw.value = cues
    saved.value = []
    setLine(0)
  } catch {
    error.value = 'Không đọc được tệp phụ đề.'
  }
}
function reset() {
  request++
  silence()
  discard()
  if (src.value) URL.revokeObjectURL(src.value)
  autoSeek = null
  src.value = error.value = ''
  raw.value = []
  saved.value = sampleProgress().saved.value
  setLine(0)
}
function onAudio() {
  silence()
  emit('complete')
}
onMounted(() => window.addEventListener('keydown', space))
onBeforeUnmount(() => {
  request++
  window.removeEventListener('keydown', space)
  silence()
  if (src.value) URL.revokeObjectURL(src.value)
})
</script>
<template>
  <div class="media-lab">
    <section class="paper page-pad media-inputs">
      <h2>{{ dub ? 'Lồng tiếng' : 'Phim ảnh' }}</h2>
      <p class="guide">
        Thử hội thoại mẫu hoặc mở video và phụ đề tiếng Anh trên máy. LDD không tải tệp lên máy chủ.
        Kết quả với phụ đề riêng chỉ giữ trong lần mở này.
      </p>
      <div class="row-actions">
        <label
          >Video<input
            type="file"
            accept="video/*"
            aria-label="Video trên máy"
            @change="pickVideo"
            @click="($event.target as HTMLInputElement).value = ''"
        /></label>
        <label
          >Phụ đề<input
            type="file"
            accept=".srt,.vtt"
            aria-label="Phụ đề tiếng Anh"
            @change="importSubs"
            @click="($event.target as HTMLInputElement).value = ''"
        /></label>
        <button v-if="src || raw.length" class="back" @click="reset">Về mẫu</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </section>
    <div class="lesson-columns">
      <section class="paper page-pad">
        <video
          v-if="src"
          ref="video"
          :src="src"
          controls
          playsinline
          preload="metadata"
          :muted="muted"
          @play="start"
          @pause="playing = false"
          @seeked="onSeek"
          @error="error = 'Trình duyệt không mở được video này.'"
        />
        <div v-else class="dialogue-art">
          <Clapperboard :size="48" /><strong>{{
            raw.length ? 'Luyện theo phụ đề' : 'Where’s my ticket?'
          }}</strong
          ><small>{{
            raw.length ? 'Mở video để đồng bộ hình ảnh.' : 'Hội thoại mẫu · Giọng đọc thiết bị'
          }}</small>
        </div>
        <p v-if="src && !raw.length" role="status">
          Chọn thêm phụ đề để luyện từng câu theo video. Bên dưới là hội thoại mẫu.
        </p>
        <div class="row-actions">
          <button class="action" :disabled="recording || asking" @click="toggle">
            <Pause v-if="playing" :size="16" /><Play v-else :size="16" />{{
              playing ? 'Tạm dừng' : 'Nghe câu'
            }}
          </button>
          <button class="action outline" :disabled="recording || asking" @click="replay()">
            <RotateCcw :size="15" />Phát lại
          </button>
          <button v-if="src && dub" class="back" @click="muted = !muted">
            {{ muted ? 'Bật tiếng gốc' : 'Tắt tiếng gốc' }}
          </button>
        </div>
        <p v-if="notice" role="status">{{ notice }}</p>
        <template v-if="dub">
          <p class="passage">{{ cue.text }}</p>
          <p class="guide">{{ cue.vi || 'Đọc theo lời thoại của nhân vật.' }}</p>
          <div class="row-actions">
            <button class="action" :disabled="asking" @click="record">
              <Square v-if="recording" :size="17" /><Mic v-else :size="17" />{{
                recording ? 'Dừng ghi' : asking ? 'Đang mở micro…' : 'Ghi lời thoại'
              }}
            </button>
            <template v-if="url">
              <a :href="url" :download="'LDD-' + (index + 1) + '.' + extension"
                ><Download :size="16" />Tải bản thu</a
              >
              <button class="back" @click="discard"><Trash2 :size="16" />Xóa</button>
            </template>
          </div>
          <audio v-if="url" controls ref="player" :src="url" @play="onAudio" />
          <p v-if="issue" role="alert">{{ issue }}</p>
          <small>Bản thu tối đa 30 giây, sẽ xóa khi đổi câu. Hãy tải về nếu muốn giữ lại.</small>
        </template>
        <form v-else class="skill-task" @submit.prevent="submit">
          <div class="sentence">
            {{ cue.blank.before
            }}<strong v-if="saved.includes(index)">{{ cue.blank.answer }}</strong
            ><input
              v-else
              v-model="entry"
              aria-label="Từ trong lời thoại"
              autocomplete="off"
              spellcheck="false"
              placeholder="…"
              @input="wrong = false"
            />{{ cue.blank.after }}
          </div>
          <p v-if="cue.vi">{{ cue.vi }}</p>
          <p v-if="saved.includes(index)" class="feedback correct" role="status">
            Chính xác · +5 điểm luyện tập
          </p>
          <template v-else>
            <div class="row-actions">
              <button class="action" :disabled="!entry.trim()">Kiểm tra</button>
              <button type="button" class="action outline" @click="hint = true">Gợi ý</button>
            </div>
            <p v-if="wrong" role="status">Chưa đúng, hãy nghe lại nhé.</p>
            <p v-if="hint">Gợi ý · {{ cue.blank.answer }}</p>
          </template>
        </form>
        <button v-if="index + 1 < lines.length" class="back" @click="show(index + 1)">
          Câu sau<ArrowRight :size="16" />
        </button>
        <button v-else class="back" @click="show(0)">Về câu đầu</button>
      </section>
      <section class="paper page-pad detail">
        <i class="tape" />
        <div class="lesson-title">
          <h2>Lời thoại</h2>
          <span>{{ index + 1 }} / {{ lines.length }}</span>
        </div>
        <p class="guide" v-if="!dub">
          Đã đúng {{ saved.length }} câu · {{ saved.length * 5 }} điểm thử
        </p>
        <div class="line-list" ref="list">
          <button v-for="(line, n) in lines" :key="n" :aria-current="index === n" @click="show(n)">
            <b>{{ n + 1 }}</b>
            <span>{{
              dub || saved.includes(n) ? line.text : line.blank.before + '____' + line.blank.after
            }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
