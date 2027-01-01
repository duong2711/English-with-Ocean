<script setup lang="ts">
import Workshop from './Workshop.vue'
import SavedWords from './SavedWords.vue'
import Sticker from '../components/Sticker.vue'
import { onMounted, onBeforeUnmount, computed, nextTick, ref, shallowRef, watch } from 'vue'
import { ArrowLeft, ArrowRight, Bookmark, Check, RotateCw, Search, Volume2 } from 'lucide-vue-next'
import { useVoice, useMarks, fold, prefix } from './study'
type Word = { en: string; vi: string; ipa: string; ex: string; tr: string }
type Unit = { id: string; title: string; subtitle: string; words: Word[] }
const banks = import.meta.glob<Unit[]>(['../../generated/*.json', '!../../generated/ipa.json'], {
  import: 'default',
})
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
      /^(?:grade(?:[1-9]|1[0-2])|topics|[abc])$/.test(v.set) &&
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
      (!onlySaved.value || saved.value.includes(w.id)) &&
      fold(w.en + ' ' + w.vi).includes(term.value),
  ),
)
const word = computed(() => matches.value[index.value])
const count = computed(() => words.value.filter((w) => saved.value.includes(w.id)).length)
const practice = shallowRef<Word[]>([])
const detail = ref<HTMLElement>(),
  list = ref<HTMLElement>()
function startPractice() {
  stop()
  practice.value = words.value.slice()
  top()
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
    if (word.value && !term.value && !onlySaved.value)
      initial = { set: set.value, unit: unit.value, index: word.value.i }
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
const emit = defineEmits<{
  busy: [value: boolean]
  chapter: [value: boolean]
  badge: [value: number]
  test: []
  legacy: []
}>()
watch(practice, (items) => emit('busy', !!items.length))
const options = [
  ['grade', 'Sách giáo khoa', 'Lớp 1 đến lớp 12', 'sky', 'book'],
  ['topics', '20 chủ đề', 'Cuộc sống hằng ngày', 'mint', 'cards'],
  ['a', 'A1-A2', 'Cơ bản', 'sand', 'house'],
  ['b', 'B1-B2', 'Trung cấp', 'peach', 'audio'],
  ['c', 'C1-C2', 'Nâng cao', 'rose', 'map'],
]
const section = ref(''),
  inSaved = ref(false),
  accountTest = ref(0),
  fetching = ref(false),
  warn = ref('')
let shelfTicket = 0
const shelf = ref<any[]>([])
const lastTest = ref('')
if (props.persist)
  try {
    lastTest.value = localStorage.getItem(prefix + 'tested') || ''
  } catch {}
const signature = computed(() => JSON.stringify(saved.value))
const due = computed(() =>
  props.persist
    ? Number(saved.value.length > 0 && signature.value !== lastTest.value)
    : accountTest.value,
)
watch(due, (n) => emit('badge', n), { immediate: true })
function tested() {
  lastTest.value = signature.value
  if (props.persist)
    try {
      localStorage.setItem(prefix + 'tested', lastTest.value)
    } catch {}
}
let observer: MutationObserver | undefined
onMounted(() => {
  if (props.persist) return
  const badge = document.getElementById('vocab-test-folder-badge')
  if (!badge) return
  function sync() {
    accountTest.value =
      badge!.style.display === 'none' || badge!.hidden
        ? 0
        : parseInt(badge!.textContent || '0', 10) || 0
  }
  sync()
  observer = new MutationObserver(sync)
  observer.observe(badge, { attributes: true, childList: true, subtree: true, characterData: true })
})
onBeforeUnmount(() => {
  observer?.disconnect()
  ticket++
  shelfTicket++
})
function top() {
  nextTick(() => {
    const el = parent.value
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  })
}
const parent = ref<HTMLElement>()
function enter(id: string) {
  section.value = id
  emit('chapter', false)
  const restore = id === 'grade' ? initial.set.startsWith('grade') : id === initial.set
  set.value = restore ? initial.set : id === 'grade' ? 'grade6' : id
  load(restore)
  top()
}
function leave() {
  stop()
  if (inSaved.value) {
    shelfTicket++
    inSaved.value = false
  } else {
    ticket++
    section.value = ''
    practice.value = []
  }
  emit('chapter', !section.value)
  top()
}
async function showSaved() {
  if (inSaved.value) {
    leave()
    return
  }
  stop()
  const id = ++shelfTicket
  inSaved.value = true
  emit('chapter', false)
  warn.value = ''
  fetching.value = true
  top()
  try {
    const local = await Promise.all(
      [...new Set(saved.value.map((id) => id.split('/')[0]))]
        .filter((k) => /^(grade([1-9]|1[0-2])|topics|[abc])$/.test(k))
        .map(async (k) => {
          const data = await banks['../../generated/' + k + '.json']()
          return data
            .flatMap((u) =>
              u.words.map((w, i) => ({ ...w, id: [k, u.id, i, w.en].join('/'), source: u.title })),
            )
            .filter((w) => saved.value.includes(w.id))
        }),
    )
    if (id !== shelfTicket) return
    shelf.value = local.flat().sort((a, b) => saved.value.indexOf(b.id) - saved.value.indexOf(a.id))
    if (!props.persist) {
      const rows = await (window as any).lddPreviewWords.list()
      if (id === shelfTicket) shelf.value.push(...rows)
    }
  } catch {
    if (id === shelfTicket) warn.value = 'Chưa tải đủ kho từ. Hãy mở lại để thử lại.'
  } finally {
    if (id === shelfTicket) fetching.value = false
  }
}
function remove(id: string) {
  if (!confirm('Bỏ từ này khỏi danh sách đã lưu?')) return
  mark(id)
  shelf.value = shelf.value.filter((w) => w.id !== id)
}
defineExpose({ showSaved })
</script>
<template>
  <section ref="parent" class="vocabulary">
    <template v-if="inSaved">
      <button class="back folder-back" @click="leave"><ArrowLeft :size="16" />Quay lại</button>
      <p v-if="fetching" role="status">Đang tải kho từ…</p>
      <template v-else>
        <p v-if="warn" role="alert">{{ warn }}</p>
        <SavedWords
          :cards="shelf"
          :pending="accountTest"
          :host="!persist"
          @remove="remove"
          @tested="tested"
          @test="emit('test')"
          @legacy="emit('legacy')"
        />
      </template>
    </template>
    <template v-else-if="!section">
      <div class="folder-options">
        <button
          v-for="[id, title, hint, color, art] in options"
          :key="id"
          :class="color"
          @click="enter(id)"
        >
          <Sticker :kind="art" /><strong>{{ title }}</strong
          ><small>{{ hint }}</small
          ><ArrowRight :size="17" />
        </button>
      </div>
      <button v-if="!persist" class="back" @click="emit('legacy')">
        Mở Từ vựng gốc <ArrowRight :size="16" />
      </button>
    </template>
    <Workshop
      v-else-if="practice.length"
      :bank="set"
      :cards="practice"
      :unit="active"
      :host="!persist"
      @close="practice = []"
    />
    <template v-else>
      <button class="back folder-back" @click="leave">
        <ArrowLeft :size="16" />Các mục từ vựng
      </button>
      <div class="selectors paper">
        <select v-if="section === 'grade'" v-model="set" aria-label="Chọn bộ từ" @change="load()">
          <option v-for="i in 12" :key="i" :value="'grade' + i">Lớp {{ i }}</option>
        </select>
        <strong v-else>{{ options.find((o) => o[0] === section)?.[1] }}</strong>
        <select
          v-if="units.length"
          aria-label="Chọn bài học"
          :value="unit"
          @change="selectUnit(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="(u, i) in units" :key="u.id" :value="i">
            {{ set === 'topics' ? 'Chủ đề' : section === 'grade' ? 'Unit' : 'Bài' }} {{ i + 1 }} ·
            {{ u.subtitle || u.title }}
          </option>
        </select>
      </div>
      <p v-if="error" role="alert">
        Chưa tải được danh sách từ.<button class="action" @click="load()">Thử lại</button>
      </p>
      <p v-else-if="!active" role="status">Đang mở bộ từ…</p>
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
                <small
                  ><RotateCw :size="15" />{{
                    reverse ? 'Xem tiếng Anh' : 'Lật thẻ xem nghĩa'
                  }}</small
                >
              </button>
              <div class="flash-tools">
                <button class="circle-btn" aria-label="Nghe từ" @click="play(word.en)">
                  <Volume2 />
                </button>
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
              <button
                class="action"
                aria-label="Thẻ sau"
                :disabled="matches.length < 2"
                @click="move(1)"
              >
                <ArrowRight :size="19" />
              </button>
            </div>
            <button class="action outline recall-start" @click="startPractice">Luyện tập</button>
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
            <button
              v-for="(w, i) in matches"
              :key="w.id"
              :aria-pressed="i === index"
              @click="pick(i)"
            >
              <span>{{ w.i + 1 }}</span>
              <div>
                <strong>{{ w.en }}</strong><small>{{ w.vi }}</small>
              </div>
              <Check v-if="i === index" :size="16" />
            </button>
            <p v-if="!matches.length" role="status">
              {{
                onlySaved && !count ? 'Bạn chưa lưu từ nào trong bài này.' : 'Không tìm thấy từ.'
              }}
            </p>
          </div>
        </section>
      </div>
    </template>
  </section>
</template>
