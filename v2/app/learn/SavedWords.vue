<script setup lang="ts">
import { ref, computed } from 'vue'
import { Mic, Trash2, Volume2, ClipboardCheck, Search } from 'lucide-vue-next'
import { useVoice, fold, prefix } from './study'
import { shuffle } from '../../shared/workshop.mjs'
import Recall from './Recall.vue'
import Reading from './Reading.vue'
const props = defineProps<{ cards: any[]; pending: number; host: boolean }>()
defineEmits<{ remove: [id: string]; tested: []; legacy: []; test: [] }>()
const quiz = ref<any[]>([]),
  q = ref(''),
  open = ref(''),
  speak = ref(''),
  scores = ref<Record<string, number>>({})
const { play, stop, notice } = useVoice()
const reports = ref<string[]>([])
if (!props.host)
  try {
    reports.value = JSON.parse(localStorage.getItem(prefix + 'reports') || '[]')
  } catch {}
if (!props.host)
  try {
    scores.value = JSON.parse(localStorage.getItem(prefix + 'scores') || '{}') || {}
  } catch {}
function save(id: string, n: number) {
  scores.value[id] = n
  if (!props.host)
    try {
      localStorage.setItem(prefix + 'scores', JSON.stringify(scores.value))
    } catch {}
}
function practice(id: string) {
  stop()
  speak.value = speak.value === id ? "" : id
}
function start() {
  stop()
  speak.value = ''
  quiz.value = shuffle(props.cards).slice(0, 20)
}
const list = computed(() =>
  props.cards.filter((w) => fold(w.en + ' ' + w.vi).includes(fold(q.value))),
)
</script>
<template>
  <Recall v-if="quiz.length" :cards="quiz" @close="quiz = []" @tested="$emit('tested')" />
  <section v-else class="shelf">
    <div class="paper page-pad">
      <div class="lesson-title">
        <h2>Từ vựng đã lưu</h2>
        <span>{{ cards.length }} từ</span>
      </div>
      <div v-if="pending" class="pending-test">
        Bạn có bài kiểm tra từ vựng mới.<button class="action" @click="$emit('test')">
          Làm bài kiểm tra
        </button>
      </div>
      <div class="row-actions">
        <div class="finder">
          <Search :size="16" /><input
            type="search"
            v-model="q"
            aria-label="Tìm từ đã lưu"
            placeholder="Tìm từ đã lưu…"
          />
        </div>
        <button class="action" :disabled="!cards.length" @click="start">
          <ClipboardCheck :size="17" />Kiểm tra nhanh
        </button>
      </div>
      <p role="status" v-if="notice">{{ notice }}</p>
      <p v-if="!cards.length" class="guide">Bấm biểu tượng đánh dấu trên thẻ để lưu từ vào đây.</p>
      <p v-else-if="!list.length" role="status">Không có từ phù hợp.</p>
      <button v-if="host" class="back" @click="$emit('legacy')">
        Quản lý từ trong tài khoản LDD →
      </button>
    </div>
    <details v-if="reports.length" class="paper page-pad reports">
      <summary>Báo cáo luyện đọc trên máy ({{ reports.length }})</summary>
      <p v-for="(r, i) in reports" :key="i">{{ r }}</p>
      <a
        download="LDD-bao-cao.txt"
        :href="'data:text/plain;charset=utf-8,' + encodeURIComponent(reports.join('\n\n'))"
        >Tải tất cả báo cáo</a
      >
    </details>
    <div class="saved-grid">
      <article class="paper page-pad" v-for="w in list" :key="w.id">
        <div class="row-actions">
          <h3>{{ w.en }}</h3>
          <span>{{ w.ipa }}</span
          ><small v-if="w.type">{{ w.type }}</small
          ><small v-if="w.learned">✓ Đã học</small>
          <button class="icon-only" aria-label="Nghe từ" @click="play(w.en)">
            <Volume2 :size="17" />
          </button>
          <button
            v-if="!w.id.startsWith('account/')"
            class="icon-only"
            :aria-label="'Xóa ' + w.en"
            @click="$emit('remove', w.id)"
          >
            <Trash2 :size="16" />
          </button>
        </div>
        <p class="meaning">{{ w.vi }}</p>
        <div class="row-actions">
          <button
            class="pron-tag"
            @click="practice(w.id)"
          >
            <Mic :size="15" />{{
              (scores[w.id] ?? w.score) != null ? (scores[w.id] ?? w.score) + '%' : 'Chưa đọc'
            }}
            · Luyện đọc
          </button>
          <button
            class="back"
            :aria-expanded="open === w.id"
            @click="open = open === w.id ? '' : w.id"
          >
            {{ open === w.id ? 'Thu gọn ▴' : 'Chi tiết ▾' }}
          </button>
        </div>
        <div class="notes" v-if="open === w.id">
          <p v-if="w.usage">{{ w.usage }}</p>
          <strong>{{ w.ex }}</strong>
          <p>{{ w.tr }}</p>
          <small v-if="w.source">{{ w.source }}</small>
        </div>
        <Reading
          v-if="speak === w.id"
          :text="w.en"
          :host="host"
          :word="true"
          @score="save(w.id, $event)"
          @next="speak = ''"
        />
      </article>
    </div>
  </section>
</template>
