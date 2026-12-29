<script setup lang="ts">
import { ref, computed, shallowRef, nextTick, onBeforeUnmount } from 'vue'
import {
  ArrowLeft,
  Keyboard,
  Link2,
  Grid3X3,
  BookOpen,
  ArrowRight,
  RotateCcw,
} from 'lucide-vue-next'
import { cloze, failed, mistakeLimit, passedReading } from '../../shared/workshop.mjs'
import { normalizeRecall } from '../../shared/recall.mjs'
import Reading from './Reading.vue'
import WordGame from './WordGame.vue'
import Comic from './Comic.vue'
import { prefix } from './study'
const props = defineProps<{ cards: any[]; unit: any; bank: string; host: boolean }>()
const emit = defineEmits<{ close: [] }>()
const modes = [
  ['Luyện gõ', 'Điền từ và đọc cả câu', Keyboard],
  ['Trò nối từ', 'Ghép từ với nghĩa', Link2],
  ['Puzzle', 'Tìm từ trong ô chữ', Grid3X3],
  ['Câu chuyện', 'Điền từ để mở khung truyện', BookOpen],
] as const
const available = computed(() => (props.bank.startsWith('grade') ? modes : modes.slice(0, 3)))
const mode = ref(-1),
  errors = ref(0),
  finished = ref(false),
  round = ref(0),
  index = ref(0),
  entry = ref(''),
  reading = ref(false),
  feedback = ref('')
const passed = new Set<string>(),
  skipped = ref(new Set<string>())
const exercise = computed(() => cloze(props.cards[index.value]))
const input = ref<HTMLInputElement>(),
  top = ref<HTMLElement>()
const key = prefix + 'results'
const results = ref<Record<string, number>>({})
if (!props.host)
  try {
    results.value = JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {}
const scope = props.bank + '/' + props.unit.id + '/'
function focus() {
  nextTick(() => input.value?.focus({ preventScroll: true }))
}
function start(n: number) {
  errors.value = index.value = 0
  mode.value = n
  round.value++
  feedback.value = entry.value = ''
  reading.value = finished.value = false
  passed.clear()
  skipped.value.clear()
  nextTick(() => {
    if ((top.value?.getBoundingClientRect().top ?? 0) < 0)
      top.value?.scrollIntoView({ block: 'start' })
  })
  if (n === 0) focus()
  if (n === 3) loadStory()
}
function end() {
  finished.value = true
  results.value[scope + mode.value] = errors.value
  if (!props.host)
    try {
      localStorage.setItem(key, JSON.stringify(results.value))
    } catch {}
}
function mistake(count = 1) {
  errors.value += count
  if (failed(errors.value)) end()
}
function advance(score?: number | null) {
  const text = exercise.value.text
  if (passedReading(score)) {
    passed.add(text)
    skipped.value.delete(text)
  }
  if (score === null) skipped.value.add(text)
  reading.value = false
  feedback.value = entry.value = ''
  if (index.value + 1 === props.cards.length) end()
  else {
    index.value++
    focus()
  }
}
function check() {
  if (!normalizeRecall(entry.value) || reading.value) return
  const current = exercise.value
  if (normalizeRecall(entry.value) !== normalizeRecall(current.answer)) {
    mistake()
    feedback.value =
      'Đáp án là “' + current.answer + '”. Bắt đầu lại từ câu 1. Những câu đã đọc đạt được giữ lại.'
    entry.value = ''
    index.value = 0
    focus()
  } else if (passed.has(current.text)) advance()
  else {
    reading.value = true
    feedback.value = ''
  }
}
const frames = shallowRef<any[]>([]),
  loading = ref(false),
  fallback = ref(false)
let ticket = 0
let liveStory: any[] | undefined
onBeforeUnmount(() => {
  ticket++
})
async function loadStory() {
  const id = ++ticket
  frames.value = props.unit.frames
  loading.value = fallback.value = false
  if (!props.host) return
  if (liveStory) {
    frames.value = liveStory
    return
  }
  loading.value = true
  try {
    const rows = await (window as any).lddPreviewWords.frames(
      Number(props.bank.slice(5)),
      props.unit.id,
    )
    if (id === ticket && rows.length) frames.value = liveStory = rows
  } catch {
    if (id === ticket) fallback.value = true
  } finally {
    if (id === ticket) loading.value = false
  }
}
</script>
<template>
  <div class="workshop" ref="top">
    <div class="lesson-title work-heading">
      <button class="back" @click="mode === -1 ? emit('close') : start(-1)">
        <ArrowLeft :size="17" />{{ mode === -1 ? 'Về bộ từ' : 'Các phần luyện tập' }}
      </button>
      <span v-if="mode >= 0" class="error-meter" :class="{ warning: errors >= 5 }"
        >Sai {{ errors }} / {{ mistakeLimit }} lần</span
      >
    </div>
    <section v-if="mode === -1" class="paper page-pad">
      <h2>Luyện tập</h2>
      <p class="guide">
        {{ unit.title }} · Mỗi phần được sai tối đa 5 lần. Lần sai thứ 6 là không đạt. Đọc chưa đạt
        không tính lỗi.
      </p>
      <div class="mode-grid">
        <button v-for="([name, hint, Icon], n) in available" :key="name" @click="start(n)">
          <component :is="Icon" :size="27" />
          <div>
            <strong>{{ name }}</strong
            ><small>{{ hint }}</small>
            <small v-if="results[scope + n] !== undefined"
              >{{ failed(results[scope + n]) ? 'Chưa đạt' : 'Đạt' }} ·
              {{ results[scope + n] }} lỗi</small
            >
          </div>
          <ArrowRight :size="17" />
        </button>
      </div>
    </section>
    <section v-else-if="finished" class="paper page-pad round-end">
      <h2>{{ failed(errors) ? 'Không đạt' : 'Đạt' }}</h2>
      <p class="guide">
        {{ modes[mode][0] }} · Sai {{ errors }} lần{{
          skipped.size ? ' · Bỏ qua đọc ' + skipped.size + ' câu' : ''
        }}
      </p>
      <div class="row-actions">
        <button class="action" @click="start(mode)"><RotateCcw :size="16" />Làm lại</button>
        <button class="action outline" @click="start(-1)">Chọn phần khác</button>
      </div>
    </section>
    <section v-else-if="mode === 0" class="paper page-pad typing">
      <div class="lesson-title">
        <h2>Luyện gõ</h2>
        <span>Câu {{ index + 1 }} / {{ cards.length }}</span>
      </div>
      <p class="guide">{{ cards[index].tr }}</p>
      <Reading v-if="reading" :text="exercise.text" :host="host" @next="advance" />
      <form v-else @submit.prevent="check">
        <div class="sentence" lang="en">
          {{ exercise.before
          }}<input
            v-model="entry"
            ref="input"
            aria-label="Từ còn thiếu"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            placeholder="…"
          />{{ exercise.after }}
        </div>
        <p role="status" v-if="feedback" class="feedback">{{ feedback }}</p>
        <p v-if="passed.has(exercise.text)" role="status">Đã đọc đạt câu này.</p>
        <button class="action" :disabled="!normalizeRecall(entry)">Kiểm tra</button>
      </form>
    </section>
    <WordGame
      v-else-if="mode === 1 || mode === 2"
      :key="round"
      :cards="cards"
      :search="mode === 2"
      @mistake="mistake"
      @done="end"
    />
    <template v-else>
      <p v-if="loading" role="status">Đang mở truyện…</p>
      <template v-else>
        <p v-if="fallback" role="status">
          Chưa tải được bản trực tuyến. Đang dùng nội dung trong sách.
        </p>
        <Comic :key="round" :frames="frames" @mistake="mistake" @done="end" /> </template
    ></template>
  </div>
</template>
