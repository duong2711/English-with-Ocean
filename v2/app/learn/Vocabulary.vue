<script setup lang="ts">
import Recall from './Recall.vue'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { ArrowLeft, ArrowRight, Bookmark, Check, RotateCw, Search, Volume2 } from 'lucide-vue-next'
import { useVoice, useMarks, fold, prefix } from './study'
type Word = { en: string; vi: string; ipa: string; ex: string; tr: string }
type Unit = { id: string; title: string; subtitle: string; words: Word[] }
const banks = import.meta.glob<Unit[]>('../../generated/*.json', { import: 'default' })
const props = defineProps<{ persist: boolean }>()
const { saved, toggle } = useMarks('words', props.persist)
const { play, notice, stop } = useVoice()
const key = prefix + 'position'
let initial = { set: 'grade6', unit: 0, index: 0 }
if (props.persist)
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      v &&
      /^(?:grade(?:[1-9]|1[0-2])|topics)$/.test(v.set) &&
      Number.isInteger(v.unit) &&
      Number.isInteger(v.index)
    )
      initial = v
  } catch {}
const set = ref(initial.set),
  unit = ref(0),
  index = ref(0),
  query = ref(''),
  reverse = ref(false),
  error = ref(false),
  onlySaved = ref(false)
const units = shallowRef<Unit[]>([])
const active = computed(() => units.value[unit.value])
const words = computed(
  () =>
    active.value?.words.map((w, i) => ({
      ...w,
      i,
      id: [set.value, active.value.id, i, w.en].join('/'),
    })) ?? [],
)
const term = computed(() => fold(query.value))
const matches = computed(() =>
  words.value.filter(
    (w) =>
      (!onlySaved.value || saved.value.includes(w.id)) && fold(w.en + ' ' + w.vi).includes(term.value),
  ),
)
const word = computed(() => matches.value[index.value])
const count = computed(() => words.value.filter((w) => saved.value.includes(w.id)).length)
const practice = shallowRef<Word[]>([])
const detail = ref<HTMLElement>(),
  list = ref<HTMLElement>()
function startPractice() {
  stop()
  practice.value = matches.value.slice()
  nextTick(() => detail.value?.scrollIntoView({ block: 'start' }))
}
function pick(i: number) {
  index.value = i
  reverse.value = false
  if (window.innerWidth <= 980) detail.value?.scrollIntoView({ block: 'start' })
}
let ticket = 0
async function load(restore = false) {
  practice.value = []
  const current = ++ticket
  stop()
  units.value = []
  error.value = false
  try {
    const data = await banks['../../generated/' + set.value + '.json']()
    if (ticket !== current) return
    units.value = data
    selectUnit(restore && data[initial.unit] ? initial.unit : 0)
    if (restore && matches.value[initial.index]) index.value = initial.index
  } catch {
    if (ticket === current) error.value = true
  }
}
function selectUnit(i: number) {
  practice.value = []
  unit.value = i
  index.value = 0
  onlySaved.value = reverse.value = false
  query.value = ''
}
function move(d: number) {
  index.value = (index.value + d + matches.value.length) % matches.value.length
  reverse.value = false
}
function mark(id: string) {
  toggle(id)
  index.value = Math.max(0, Math.min(index.value, matches.value.length - 1))
}
watch(
  [query, onlySaved],
  () => {
    index.value = 0
    reverse.value = false
    stop()
  },
  { flush: 'sync' },
)
watch(
  () => word.value?.id,
  () => {
    reverse.value = false
    stop()
    nextTick(() => {
      const box = list.value
      const current = box?.querySelector<HTMLElement>('[aria-pressed=true]')
      if (!box || !current) return
      const frame = box.getBoundingClientRect(),
        active = current.getBoundingClientRect()
      if (active.top < frame.top || active.bottom > frame.bottom)
        box.scrollTop += active.top - frame.top - (frame.height - active.height) / 2
    })
    if (props.persist && word.value && !term.value && !onlySaved.value) {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({ set: set.value, unit: unit.value, index: word.value.i }),
        )
      } catch {}
    }
  },
)
load(true)
</script>
<template>
  <section class="vocabulary">
    <div class="selectors paper">
      <select v-model="set" aria-label="Chọn bộ từ" @change="load()">
        <option value="topics">20 chủ đề</option>
        <option v-for="i in 12" :key="i" :value="'grade' + i">Lớp {{ i }}</option>
      </select>
      <select
        v-if="units.length"
        aria-label="Chọn bài học"
        :value="unit"
        @change="selectUnit(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="(u, i) in units" :key="u.id" :value="i">
          {{ set === 'topics' ? 'Chủ đề' : 'Unit' }} {{ i + 1 }} · {{ u.subtitle || u.title }}
        </option>
      </select>
    </div>
    <p v-if="error" role="alert">
      Chưa tải được danh sách từ.<button class="action" @click="load()">Thử lại</button>
    </p>
    <p v-else-if="!active" role="status">Đang mở bộ từ…</p>
    <div v-else-if="practice.length" ref="detail" class="session">
      <Recall :cards="practice" @close="practice = []" />
    </div>
    <div v-else class="lesson-columns">
      <section ref="detail" class="paper page-pad detail">
        <i class="tape" />
        <div class="lesson-title">
          <h2>{{ active.title }}</h2>
          <span v-if="word">{{ index + 1 }} / {{ matches.length }}</span>
        </div>
        <template v-if="word">
          <div class="memo">
            <button class="flip" @click="reverse = !reverse" :aria-pressed="reverse">
              <strong>{{ reverse ? word.vi : word.en }}</strong>
              <span>{{ reverse ? word.tr : word.ipa }}</span>
              <em v-if="!reverse">{{ word.ex }}</em>
              <small><RotateCw :size="15" />{{ reverse ? 'Xem tiếng Anh' : 'Lật thẻ xem nghĩa' }}</small>
            </button>
            <div class="flash-tools">
              <button class="circle-btn" aria-label="Nghe từ" @click="play(word.en)"><Volume2 /></button>
              <button
                class="circle-btn"
                :aria-pressed="saved.includes(word.id)"
                :aria-label="saved.includes(word.id) ? 'Bỏ lưu từ' : 'Lưu từ'"
                @click="mark(word.id)"
              >
                <Bookmark :fill="saved.includes(word.id) ? 'currentColor' : 'none'" />
              </button>
            </div>
          </div>
          <div class="flash-nav">
            <button
              class="action outline"
              aria-label="Thẻ trước"
              :disabled="matches.length < 2"
              @click="move(-1)"
            >
              <ArrowLeft :size="19" />
            </button>
            <button class="action outline" @click="play(word.ex)">
              <Volume2 :size="18" />Nghe ví dụ
            </button>
            <button class="action" aria-label="Thẻ sau" :disabled="matches.length < 2" @click="move(1)">
              <ArrowRight :size="19" />
            </button>
          </div>
          <button class="action outline recall-start" @click="startPractice">
            Luyện gõ {{ matches.length }} thẻ
          </button>
          <p role="status" v-if="notice">{{ notice }}</p>
        </template>
        <div v-else class="no-results">
          Không có thẻ phù hợp.<button class="action" @click="selectUnit(unit)">
            Xem tất cả từ trong bài
          </button>
        </div>
      </section>
      <section class="paper page-pad bank">
        <div class="lesson-title">
          <h2>Từ trong bài</h2>
          <span>{{ words.length }} từ</span>
        </div>
        <div class="finder">
          <Search :size="18" /><input
            type="search"
            v-model="query"
            aria-label="Tìm từ trong bài"
            placeholder="Tìm từ hoặc nghĩa…"
          />
        </div>
        <div class="filters">
          <button :aria-pressed="!onlySaved" @click="onlySaved = false">Tất cả</button
          ><button :aria-pressed="onlySaved" @click="onlySaved = true">
            <Bookmark :size="15" />Đã lưu ({{ count }})
          </button>
        </div>
        <div ref="list" class="word-list">
          <button v-for="(w, i) in matches" :key="w.id" :aria-pressed="i === index" @click="pick(i)">
            <span>{{ w.i + 1 }}</span>
            <div>
              <strong>{{ w.en }}</strong
              ><small>{{ w.vi }}</small>
            </div>
            <Check v-if="i === index" :size="16" />
          </button>
          <p v-if="!matches.length" role="status">
            {{ onlySaved && !count ? 'Bạn chưa lưu từ nào trong bài này.' : 'Không tìm thấy từ.' }}
          </p>
        </div>
      </section>
    </div>
  </section>
</template>
