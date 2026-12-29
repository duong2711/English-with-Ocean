<script setup lang="ts">
import { computed, ref, watch, nextTick, onBeforeUnmount } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  Volume2,
  Square,
  Download,
  RotateCcw,
  Headphones,
} from 'lucide-vue-next'
import Sticker from '../components/Sticker.vue'
import Reading from './Reading.vue'
import { lessons, countWords } from '../../shared/skills.mjs'
import { shuffle } from '../../shared/workshop.mjs'
import { useVoice, useMarks, prefix } from './study'
const props = defineProps<{
  page: string
  host: boolean
  grade: (id: string, answer: string) => Promise<{ correct: boolean; note: string }>
}>()
const emit = defineEmits<{ chapter: [visible: boolean]; complete: [] }>()
const { saved, toggle } = useMarks('skills', !props.host)
const { play, stop, notice } = useVoice()
const deck = (lessons as Record<string, any[]>)[props.page]
const index = ref(-1),
  step = ref(0),
  total = ref(0),
  finished = ref(false),
  revealed = ref(false)
const active = computed(() => deck[index.value])
const item = computed(() => active.value?.questions?.[step.value])
const choices = computed(() => shuffle(item.value?.choices || []))
const turn = computed(() => active.value?.turns?.[step.value])
const audio = computed(() => props.page === 'luyen-nghe')
const id = (n: number) => props.page + '-' + n
const answer = ref(''),
  warning = ref(''),
  working = ref(false),
  checked = ref(false),
  speed = ref(0.9)
const verdict = ref<{ correct: boolean; note: string }>()
const attempts = ref<{ prompt: string; answer: string; note: string; correct: boolean }[]>([])
const root = ref<HTMLElement>()
let ticket = 0
function scroll() {
  nextTick(() => {
    if ((root.value?.getBoundingClientRect().top || 0) < 0)
      root.value?.scrollIntoView({ block: 'start' })
  })
}
function listen(rate: number) {
  speed.value = rate
  play(active.value.body, rate)
}
function clear() {
  ticket++
  stop()
  answer.value = warning.value = ''
  working.value = false
  verdict.value = undefined
}
function select(n: number) {
  clear()
  index.value = n
  emit('chapter', n < 0)
  step.value = total.value = 0
  attempts.value = []
  finished.value = checked.value = revealed.value = false
  marks.value = []
  scroll()
}
onBeforeUnmount(() => {
  ticket++
})
function end(credit = true) {
  stop()
  finished.value = true
  if (credit) {
    if (!saved.value.includes(id(index.value))) toggle(id(index.value))
    emit('complete')
  }
  scroll()
}
async function check() {
  if (working.value || !answer.value.trim() || verdict.value) return
  const t = ++ticket
  working.value = true
  warning.value = ''
  try {
    const result = await props.grade(item.value.id, answer.value)
    if (t !== ticket) return
    verdict.value = result
    attempts.value.push({
      prompt: item.value.prompt,
      answer: answer.value,
      note: result.note,
      correct: result.correct,
    })
    if (result.correct) total.value++
  } catch {
    if (t === ticket) warning.value = 'Chưa kiểm tra được. Hãy thử lại, câu trả lời vẫn còn ở đây.'
  } finally {
    if (t === ticket) working.value = false
  }
}
function advance() {
  if (!verdict.value) return
  if (step.value + 1 === active.value.questions.length) return end()
  clear()
  step.value++
  scroll()
}
function spoken(score: number | null) {
  if (score !== null) total.value++
  if (step.value + 1 === active.value.turns.length)
    return end(total.value === active.value.turns.length)
  step.value++
  stop()
  scroll()
}
const drafts = ref<Record<string, string>>({})
const stored = ref(true)
if (!props.host)
  try {
    drafts.value = JSON.parse(localStorage.getItem(prefix + 'drafts') || '{}') || {}
  } catch {
    stored.value = false
  }
const draft = computed({
  get: () => drafts.value[id(index.value)] || '',
  set: (v: string) => {
    drafts.value[id(index.value)] = v
    if (!props.host)
      try {
        localStorage.setItem(prefix + 'drafts', JSON.stringify(drafts.value))
        stored.value = true
      } catch {
        stored.value = false
      }
  },
})
const marks = ref<string[]>([])
watch(draft, () => {
  checked.value = false
  marks.value = []
})
const length = computed(() => countWords(draft.value))
</script>
<template>
  <div class="skills vocabulary" ref="root">
    <div v-if="!active" class="skill-cards">
      <button
        v-for="(lesson, n) in deck"
        :key="lesson.title"
        :class="['paper', 'page-pad', ['sky', 'mint', 'peach'][n]]"
        @click="select(n)"
      >
        <div class="stage-head">
          <span>Giai đoạn {{ n + 1 }}</span
          ><CircleCheck v-if="saved.includes(id(n))" :size="21" aria-label="Đã hoàn thành" />
        </div>
        <Sticker :kind="lesson.art" /><strong>{{ lesson.title }}</strong>
        <small>{{ lesson.hint }}</small>
        <div class="stage-link">
          {{ saved.includes(id(n)) ? 'Luyện lại' : 'Bắt đầu' }}<ArrowRight :size="17" />
        </div>
      </button>
    </div>
    <template v-else>
      <div class="lesson-title work-heading">
        <button class="back" @click="select(-1)"><ArrowLeft :size="17" />Các giai đoạn</button>
        <span>Giai đoạn {{ index + 1 }} / 3</span>
      </div>
      <section v-if="finished" class="paper page-pad skills-finish">
        <h2>
          {{
            active.turns
              ? 'Đã đọc đạt ' + total + ' / ' + active.turns.length + ' câu'
              : active.questions
                ? 'Đúng ' + total + ' / ' + active.questions.length + ' câu'
                : 'Đã tự rà soát bài viết'
          }}
        </h2>
        <p v-if="active.turns && total < active.turns.length" class="guide">
          Các câu bỏ qua chưa được tính là đã đọc đạt.
        </p>
        <div v-for="(a, i) in attempts" :key="i" class="review-answer">
          <strong>{{ i + 1 }}. {{ a.prompt }}</strong>
          <p>{{ a.correct ? 'Đúng' : 'Cần xem lại' }} · {{ a.answer }}</p>
          <small>{{ a.note }}</small>
        </div>
        <p v-if="active.prompt" class="guide">
          {{ length }} từ · Bạn đã kiểm tra đủ các tiêu chí. Đây là phần tự đánh giá.
        </p>
        <div class="row-actions">
          <button class="action outline" @click="select(index)">
            <RotateCcw :size="16" />{{ active.prompt ? 'Sửa bài' : 'Làm lại' }}
          </button>
          <button class="action" @click="select(index < 2 ? index + 1 : -1)">
            {{ index < 2 ? 'Giai đoạn tiếp theo' : 'Về danh sách' }}<ArrowRight :size="17" />
          </button>
        </div>
      </section>
      <div v-else class="lesson-columns">
        <section class="paper page-pad source-card">
          <h2>{{ active.title }}</h2>
          <template v-if="audio">
            <div class="listen-strip">
              <Headphones :size="29" /><i
                v-for="n in 27"
                :key="n"
                :style="{ height: 12 + ((n * 19) % 38) + 'px' }"
              />
            </div>
            <div class="row-actions">
              <button class="action" @click="play(active.body, speed)">
                <Volume2 :size="17" />Nghe bài
              </button>
              <button class="action outline" @click="stop"><Square :size="15" />Dừng</button>
            </div>
            <div class="filters">
              <button
                v-for="r in [0.7, 0.9, 1, 1.2]"
                :key="r"
                :aria-pressed="speed === r"
                @click="listen(r)"
              >
                {{ r }}×
              </button>
            </div>
            <button class="back" :aria-expanded="revealed" @click="revealed = !revealed">
              {{ revealed ? 'Ẩn' : 'Xem' }} lời bài nghe
            </button>
            <p class="passage" v-if="revealed || notice" lang="en">{{ active.body }}</p>
          </template>
          <template v-else-if="active.turns">
            <p class="guide">Lượt {{ step + 1 }} / {{ active.turns.length }}</p>
            <p class="passage">{{ turn[0] }}</p>
            <button v-if="index < 2" class="action outline" @click="play(turn[0])">
              <Volume2 :size="17" />Nghe câu hỏi
            </button>
            <p class="guide">{{ turn[2] }}</p>
            <small>Nói theo câu mẫu bên cạnh. Bạn có thể bỏ qua để nghe câu tiếp theo.</small>
          </template>
          <template v-else>
            <p class="passage">{{ active.body || active.prompt }}</p>
            <button v-if="page === 'luyen-doc'" class="action outline" @click="play(active.body)">
              <Volume2 :size="17" />Nghe đoạn văn
            </button>
            <details v-if="active.sample">
              <summary>{{ index === 1 ? 'Tham khảo email mẫu' : 'Gợi ý dàn ý' }}</summary>
              <p class="guide">{{ active.sample }}</p>
            </details>
          </template>
          <p v-if="notice" role="status">{{ notice }}</p>
        </section>
        <section class="paper page-pad detail">
          <i class="tape" />
          <form v-if="item" :key="step" @submit.prevent="check" class="skill-task">
            <div class="lesson-title">
              <h2>Câu {{ step + 1 }}</h2>
              <span>{{ step + 1 }} / {{ active.questions.length }}</span>
            </div>
            <p class="guide">{{ item.prompt }}</p>
            <div v-if="choices.length" class="answers">
              <label v-for="choice in choices" :key="choice" :class="{ choice: answer === choice }"
                ><input
                  type="radio"
                  :value="choice"
                  v-model="answer"
                  :disabled="!!verdict || working"
                />{{ choice }}</label
              >
            </div>
            <input
              v-else
              class="gap-answer"
              v-model="answer"
              :disabled="!!verdict || working"
              aria-label="Câu trả lời"
              maxlength="160"
              autocomplete="off"
              placeholder="Nhập tiếng Anh…"
            />
            <p v-if="verdict" role="status" class="feedback" :class="{ correct: verdict.correct }">
              {{ verdict.correct ? 'Chính xác!' : 'Xem lại nhé.' }} {{ verdict.note }}
            </p>
            <p v-if="warning" role="alert">{{ warning }}</p>
            <button v-if="!verdict" class="action" :disabled="!answer.trim() || working">
              {{ working ? 'Đang kiểm tra…' : 'Kiểm tra' }}<Check :size="16" />
            </button>
            <button v-else class="action" type="button" @click="advance">
              {{ step + 1 === active.questions.length ? 'Xem kết quả' : 'Câu sau'
              }}<ArrowRight :size="17" />
            </button>
          </form>
          <Reading
            v-else-if="turn"
            :key="step"
            :host="host"
            :text="turn[1]"
            @next="spoken"
            @start="stop"
          />
          <template v-else>
            <div class="lesson-title">
              <h2>Bài viết</h2>
              <span>{{ length }} / {{ active.min }} từ</span>
            </div>
            <textarea
              v-model="draft"
              aria-label="Bài viết tiếng Anh"
              class="essay"
              placeholder="Write here…"
              lang="en"
              maxlength="12000"
            ></textarea>
            <small>{{
              host || !stored
                ? 'Bản nháp chỉ giữ trong phiên này.'
                : 'Tự lưu nháp trên trình duyệt này.'
            }}</small>
            <div class="row-actions">
              <button class="action" :disabled="length < 1" @click="checked = true">Rà soát</button>
              <a
                v-if="length"
                download="LDD-writing.txt"
                :href="'data:text/plain;charset=utf-8,' + encodeURIComponent(draft)"
                ><Download :size="16" />Tải bài</a
              >
            </div>
            <div v-if="checked" class="self-review">
              <p v-if="length < active.min">
                Cần thêm {{ active.min - length }} từ để đạt độ dài tối thiểu.
              </p>
              <p v-else-if="index === 1 && length > 90">
                Email dài hơn gợi ý. Bạn có thể rút gọn trước khi gửi.
              </p>
              <label v-for="line in active.checks" :key="line"
                ><input type="checkbox" v-model="marks" :value="line" />{{ line }}</label
              >
              <button
                class="action"
                :disabled="length < active.min || marks.length !== active.checks.length"
                @click="end()"
              >
                Hoàn thành tự đánh giá
              </button>
            </div>
          </template>
        </section>
      </div>
    </template>
  </div>
</template>
