<script setup lang="ts">
import { ref, computed, shallowRef, onBeforeUnmount, defineAsyncComponent } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Gamepad2,
  Clapperboard,
  BookOpen,
  Mic,
  Volume2,
} from 'lucide-vue-next'
import { useVoice } from './study'
import { storyParts, shuffle, failed } from '../../shared/workshop.mjs'
import WordGame from './WordGame.vue'
const MediaLab = defineAsyncComponent(() => import('./MediaLab.vue'))
const props = defineProps<{ host: boolean }>()
const emit = defineEmits<{ chapter: [v: boolean]; legacy: []; complete: [] }>()
const modes = [
  {
    name: 'Trò chơi',
    hint: 'Lật thẻ, nối từ và tìm từ trong ô chữ',
    icon: Gamepad2,
    color: 'mint',
  },
  {
    name: 'Phim ảnh',
    hint: 'Nghe từng câu và điền từ còn thiếu',
    icon: Clapperboard,
    color: 'peach',
  },
  {
    name: 'Truyện tranh',
    hint: '170 bài đọc từ sách lớp 1 đến lớp 12',
    icon: BookOpen,
    color: 'sky',
  },
  { name: 'Lồng tiếng', hint: 'Ghi âm và nghe lại lời thoại', icon: Mic, color: 'lilac' },
]
const mode = ref(-1),
  game = ref(-1),
  grade = ref('grade6'),
  unit = ref(0),
  scene = ref(0)
const errors = ref(0),
  ended = ref(false),
  loading = ref(false),
  problem = ref('')
const gameNames = ['Lật thẻ ghi nhớ', 'Trò nối từ', 'Puzzle']
const banks = import.meta.glob<any[]>(
  ['../../generated/grade*.json', '../../generated/topics.json'],
  { import: 'default' },
)
const books = shallowRef<any[]>([]),
  frames = shallowRef<any[]>([])
const current = computed(() => books.value[unit.value])
const picture = computed(() => String(frames.value[scene.value]?.image_url || '').trim())
const broken = ref(false)
const parts = computed(() => storyParts(frames.value[scene.value] || {}))
const { play, stop, notice } = useVoice()
let request = 0,
  timer: ReturnType<typeof setTimeout>
function finishChapter() {
  emit('complete')
  open(-1)
}
function open(n: number) {
  mode.value = n
  game.value = -1
  clearTimeout(timer)
  stop()
  ++request
  problem.value = ''
  emit('chapter', n === -1)
  if (n === 2 || n === 0) {
    grade.value = n === 2 ? 'grade6' : 'topics'
    load()
  }
}
async function load() {
  const version = ++request
  loading.value = true
  books.value = []
  unit.value = 0
  problem.value = ''
  stop()
  try {
    const data = await banks['../../generated/' + grade.value + '.json']()
    if (version !== request) return
    books.value = data
    await change()
  } catch {
    if (version === request) problem.value = 'Chưa mở được sách. Thử lại nhé.'
  } finally {
    if (version === request) loading.value = false
  }
}
async function change() {
  const token = ++request
  page(0)
  loading.value = false
  problem.value = ''
  if (mode.value !== 2) return
  frames.value = current.value.frames
  if (!props.host) return
  loading.value = true
  try {
    const live = await (window as any).lddPreviewWords.frames(
      Number(grade.value.slice(5)),
      current.value.id,
    )
    if (token === request && live.length) frames.value = live
  } catch {
    if (token === request) problem.value = 'Đang dùng lời truyện trong sách.'
  } finally {
    if (token === request) loading.value = false
  }
}
function page(n: number) {
  stop()
  scene.value = n
  broken.value = false
}
const tiles = ref<{ id: string; text: string }[]>([]),
  cards = shallowRef<any[]>([])
const flipped = ref<number[]>([]),
  matched = ref<string[]>([])
function start(n: number) {
  clearTimeout(timer)
  game.value = n
  errors.value = 0
  ended.value = false
  matched.value = []
  flipped.value = []
  if (n < 0) return
  cards.value = shuffle(current.value.words)
    .slice(0, n === 0 ? 6 : 10)
    .map((w: any, i: number) => ({ ...w, id: String(i + 1) }))
  tiles.value = shuffle(
    cards.value.flatMap((w) => [w.en, w.vi].map((text) => ({ id: w.id, text }))),
  )
}
function finish() {
  ended.value = true
  if (!failed(errors.value)) emit('complete')
}
function mistake(n: number) {
  errors.value += n
  if (failed(errors.value)) finish()
}
function turn(i: number) {
  if (
    flipped.value.length > 1 ||
    flipped.value.includes(i) ||
    matched.value.includes(tiles.value[i].id)
  )
    return
  flipped.value.push(i)
  if (flipped.value.length < 2) return
  const a = tiles.value[flipped.value[0]],
    b = tiles.value[i]
  timer = setTimeout(() => {
    flipped.value = []
    if (a.id === b.id) {
      matched.value.push(a.id)
      if (matched.value.length === cards.value.length) finish()
    } else mistake(1)
  }, 650)
}
onBeforeUnmount(() => {
  request++
  clearTimeout(timer)
})
</script>
<template>
  <div class="vocabulary skills entertainment">
    <div v-if="mode < 0" class="media-doors">
      <button
        v-for="(item, n) in modes"
        :key="item.name"
        :class="[item.color, 'paper', 'page-pad']"
        @click="open(n)"
      >
        <component :is="item.icon" :size="35" />
        <div>
          <strong>{{ item.name }}</strong
          ><small>{{ item.hint }}</small>
        </div>
        <ArrowRight :size="18" />
      </button>
    </div>
    <template v-else>
      <div class="lesson-title work-heading">
        <button class="back" @click="game >= 0 ? start(-1) : open(-1)">
          <ArrowLeft :size="17" />{{ game >= 0 ? 'Danh sách trò chơi' : 'Giải trí' }}
        </button>
        <span v-if="game >= 0">Sai {{ errors }} / 5 lần</span>
      </div>
      <MediaLab
        v-if="mode === 1 || mode === 3"
        :dub="mode === 3"
        :host="host"
        @complete="emit('complete')"
      />
      <template v-else>
        <div class="paper selectors" v-if="game < 0">
          <select v-model="grade" @change="load()" aria-label="Chọn sách">
            <option v-if="mode === 0" value="topics">20 chủ đề</option>
            <option v-for="n in 12" :key="n" :value="'grade' + n">Lớp {{ n }}</option>
          </select>
          <select v-if="books.length" v-model="unit" @change="change()" aria-label="Chọn chương">
            <option v-for="(book, i) in books" :key="book.id" :value="i">
              {{ i + 1 }} · {{ book.subtitle || book.title }}
            </option>
          </select>
        </div>
        <p v-if="problem" role="status">{{ problem }}</p>
        <p v-if="loading" role="status">Đang mở bài…</p>
        <button v-else-if="!current" class="action" @click="load">Thử lại</button>
        <section v-else-if="mode === 2" class="paper page-pad reader">
          <div class="lesson-title">
            <h2>{{ current.title }}</h2>
            <span>Khung {{ scene + 1 }} / {{ frames.length }}</span>
          </div>
          <img
            v-if="/^https:\/\//i.test(picture) && !broken"
            :src="picture"
            :alt="'Khung ' + (scene + 1)"
            @error="broken = true"
          />
          <small v-else>Bản chữ · {{ current.subtitle }}</small>
          <p class="passage">
            <template v-for="(part, i) in parts" :key="i"
              ><mark v-if="part.gap != null">{{ part.value }}</mark
              ><template v-else>{{ part.value }}</template></template
            >
          </p>
          <div class="targets">
            <template v-for="(part, i) in parts" :key="i"
              ><span v-if="part.meaning">{{ part.value }} · {{ part.meaning }}</span></template
            >
          </div>
          <div class="row-actions">
            <button class="action outline" :disabled="scene === 0" @click="page(scene - 1)">
              <ArrowLeft :size="16" />Trước
            </button>
            <button class="action outline" @click="play(parts.map((p) => p.value).join(''))">
              <Volume2 :size="16" />Nghe
            </button>
            <button v-if="scene + 1 < frames.length" class="action" @click="page(scene + 1)">
              Khung sau<ArrowRight :size="16" />
            </button>
            <button v-else class="action" @click="finishChapter">Đọc xong</button>
          </div>
          <p role="status" v-if="notice">{{ notice }}</p>
        </section>
        <section v-else-if="game < 0" class="paper page-pad">
          <h2>Trò chơi</h2>
          <p class="guide">Dùng từ trong bài đang chọn. Bạn có thể sai tối đa 5 lần mỗi lượt.</p>
          <div class="mode-grid">
            <button v-for="(name, n) in gameNames" :key="name" @click="start(n)">
              <Gamepad2 /><strong>{{ name }}</strong
              ><ArrowRight :size="16" />
            </button>
          </div>
        </section>
        <section v-else-if="ended" class="paper page-pad">
          <h2>{{ failed(errors) ? 'Không đạt' : 'Đạt' }}</h2>
          <p class="guide">{{ gameNames[game] }} · Sai {{ errors }} lần</p>
          <button class="action" @click="start(game)">Chơi lại</button>
        </section>
        <section v-else-if="game === 0" class="paper page-pad">
          <div class="lesson-title">
            <h2>Lật thẻ ghi nhớ</h2>
            <span>{{ matched.length }} / {{ cards.length }} cặp</span>
          </div>
          <p class="guide">Lật hai thẻ để tìm một từ và nghĩa tương ứng.</p>
          <div class="memory">
            <button
              v-for="(tile, i) in tiles"
              :key="i"
              :aria-pressed="flipped.includes(i)"
              :disabled="matched.includes(tile.id)"
              @click="turn(i)"
            >
              {{ matched.includes(tile.id) || flipped.includes(i) ? tile.text : i + 1 }}
            </button>
          </div>
        </section>
        <WordGame v-else :cards="cards" :search="game === 2" @mistake="mistake" @done="finish" />
      </template>
    </template>
  </div>
</template>
