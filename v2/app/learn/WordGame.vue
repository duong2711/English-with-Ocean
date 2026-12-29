<script setup lang="ts">
import { computed, ref } from 'vue'
import { letters, puzzle, pathFor, shuffle } from '../../shared/workshop.mjs'
const props = defineProps<{ cards: any[]; search: boolean }>()
const emit = defineEmits<{ mistake: [count: number]; done: [] }>()
const rounds = shuffle(props.cards)
const page = ref(0)
const group = computed(() => rounds.slice(page.value * 5, page.value * 5 + 5))
const right = computed(() => shuffle(group.value))
const selected = ref(''),
  pairs = ref<Record<string, string>>({}),
  locked = ref<string[]>([])
const message = ref('')
const number = (id: string) => group.value.findIndex((w) => w.id === id) + 1
function connect(id: string) {
  if (!selected.value) return
  const old = owner(id)
  if (old) delete pairs.value[old]
  pairs.value[selected.value] = id
  selected.value = ''
  message.value = ''
}
function owner(id: string) {
  return Object.keys(pairs.value).find((k) => pairs.value[k] === id)
}
function gradePairs() {
  const wrong = []
  for (const item of group.value) {
    if (locked.value.includes(item.id)) continue
    const match = right.value.find((w) => w.id === pairs.value[item.id])
    if (match && (item.vi === match.vi || item.en === match.en)) locked.value.push(item.id)
    else {
      wrong.push(number(item.id))
      delete pairs.value[item.id]
    }
  }
  selected.value = ''
  if (wrong.length) {
    message.value = 'Nối lại cặp số ' + wrong.join(', ') + '. Các cặp đúng được giữ lại.'
    emit('mistake', wrong.length)
  } else next()
}
function next() {
  if ((page.value + 1) * 5 >= rounds.length) {
    emit('done')
    return
  }
  page.value++
  message.value = 'Đúng rồi! Tiếp tục với nhóm mới.'
  locked.value = []
  pairs.value = {}
  found.value = []
  traces.value = []
  clear()
}
const board = computed(() => puzzle(group.value.map((w) => w.en)))
const start = ref<number | null>(null),
  path = ref<number[]>([]),
  found = ref<string[]>([]),
  traces = ref<number[]>([])
const pick = computed(() => path.value.map((p) => board.value.grid[p]).join(''))
function clear() {
  start.value = null
  path.value = []
}
function tap(i: number) {
  message.value = ''
  if (start.value === null) {
    start.value = i
    path.value = [i]
    return
  }
  const line = pathFor(start.value, i, board.value.n)
  if (!line.length) {
    message.value = 'Chọn theo hàng ngang, dọc hoặc chéo.'
    return
  }
  path.value = line
  start.value = null
}
let pointer = -1
function down(e: PointerEvent, i: number) {
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  pointer = i
}
function drag(e: PointerEvent, i: number) {
  if (pointer < 0 || e.buttons !== 1 || pointer === i) return
  start.value = pointer
  const line = pathFor(pointer, i, board.value.n)
  if (line.length) path.value = line
}
function up(i: number) {
  if (pointer !== -1 && pointer !== i) {
    start.value = pointer
    tap(i)
  }
  pointer = -1
}
function commit() {
  const match = board.value.items.find(
    (v: string) => v === pick.value || v === Array.from(pick.value).reverse().join(''),
  )
  if (!match) {
    message.value = 'Chưa đúng. Chọn lại chữ đầu và chữ cuối nhé.'
    emit('mistake', 1)
  } else if (found.value.includes(match)) {
    message.value = 'Bạn đã tìm được từ này rồi.'
  } else {
    found.value.push(match)
    traces.value.push(...path.value)
    message.value = 'Đúng rồi! ' + match
    if (found.value.length === board.value.items.length) next()
  }
  clear()
}
</script>
<template>
  <section class="paper page-pad word-game">
    <div class="lesson-title">
      <h2>{{ search ? 'Puzzle' : 'Trò nối từ' }}</h2>
      <span>Nhóm {{ page + 1 }} / {{ Math.ceil(cards.length / 5) }}</span>
    </div>
    <template v-if="!search">
      <p class="guide">Chọn từ bên trái rồi chọn nghĩa bên phải. Có thể nối lại trước khi chốt.</p>
      <div class="pair-grid">
        <div>
          <button
            v-for="(item, i) in group"
            :key="item.id"
            :disabled="locked.includes(item.id)"
            :aria-pressed="selected === item.id"
            @click="selected = item.id"
          >
            <b>{{ i + 1 }}</b
            >{{ item.en }}<span v-if="locked.includes(item.id)">✓</span
            ><span v-else-if="pairs[item.id]">↔</span>
          </button>
        </div>
        <div>
          <button
            v-for="item in right"
            :key="item.id"
            :disabled="!selected || locked.includes(owner(item.id) || '')"
            :class="{ linked: owner(item.id) }"
            @click="connect(item.id)"
          >
            <b>{{ number(owner(item.id) || '') || '·' }}</b
            >{{ item.vi }}
          </button>
        </div>
      </div>
      <button
        class="action"
        :disabled="Object.keys(pairs).length !== group.length"
        @click="gradePairs"
      >
        Chốt
      </button>
    </template>
    <template v-else>
      <p class="guide">
        Chạm chữ đầu rồi chữ cuối hoặc kéo chuột để nối. Bấm Chốt để kiểm tra từng từ.
      </p>
      <div class="targets">
        <span
          v-for="item in group"
          :key="item.id"
          :class="{ found: found.includes(letters(item.en)) }"
          >{{ item.en }}</span
        >
      </div>
      <div class="puzzle-scroll">
        <div class="letter-grid" :style="{ '--n': board.n }" @pointerleave="pointer = -1">
          <button
            v-for="(letter, i) in board.grid"
            :key="i"
            :class="{ traced: traces.includes(i) }"
            :aria-pressed="path.includes(i)"
            @pointerdown="down($event, i)"
            @pointerenter="drag($event, i)"
            @pointerup="up(i)"
            @click="tap(i)"
          >
            {{ letter }}
          </button>
        </div>
      </div>
      <div class="row-actions">
        <strong class="selection">{{ pick || 'Chọn chữ' }}</strong>
        <button class="action outline" @click="clear" :disabled="!path.length">Bỏ chọn</button>
        <button class="action" :disabled="!path.length" @click="commit">Chốt</button>
      </div>
    </template>
    <p role="status">{{ message }}</p>
  </section>
</template>
