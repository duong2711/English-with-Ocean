<script setup lang="ts">
import { ref, computed, shallowRef, onBeforeUnmount } from 'vue'
import { ArrowRight, Check, ChevronRight, Search, Volume2, Lightbulb } from 'lucide-vue-next'
import { fold, useVoice, useMarks } from './study'
import { lessons } from '../../shared/grammar.mjs'
const props = defineProps<{
  persist: boolean
  grade: (id: string, answer: string) => Promise<{ correct: boolean; note: string }>
}>()
const emit = defineEmits<{ complete: [] }>()
const { saved, toggle } = useMarks('grammar', props.persist)
const { notice, play, stop } = useVoice()
const query = ref(''),
  group = ref('Tất cả'),
  selected = shallowRef(lessons[0]),
  detail = ref<HTMLElement>()
const choices = ['Tất cả', ...new Set(lessons.map((l) => l.group))]
const visible = computed(() =>
  lessons.filter(
    (l) =>
      (group.value === 'Tất cả' || group.value === l.group) &&
      fold(l.title + ' ' + l.pattern).includes(fold(query.value)),
  ),
)
const i = ref(0),
  answer = ref(''),
  pending = ref(false),
  message = ref(''),
  correct = ref(false),
  finished = ref(false)
const current = computed(() => selected.value.questions[i.value])
const corrected = ref(new Set<string>())
let ticket = 0
function clear() {
  ticket++
  message.value = answer.value = ''
  pending.value = correct.value = finished.value = false
}
function select(lesson: (typeof lessons)[0]) {
  stop()
  clear()
  selected.value = lesson
  i.value = 0
  corrected.value.clear()
  if (window.innerWidth <= 980) detail.value?.scrollIntoView({ block: 'start' })
}
function advance() {
  if (i.value < selected.value.questions.length - 1) {
    i.value++
    clear()
  } else {
    finished.value = true
    if (!saved.value.includes(selected.value.id)) toggle(selected.value.id)
    emit('complete')
  }
}
async function submit() {
  if (!answer.value || pending.value || correct.value) return
  const attempt = ++ticket
  pending.value = true
  try {
    const response = await props.grade(current.value.id, answer.value)
    if (attempt !== ticket) return
    correct.value = response.correct
    if (!response.correct) corrected.value.add(current.value.id)
    message.value = (response.correct ? 'Đúng rồi! ' : 'Thử lại nhé. ') + response.note
  } catch {
    if (ticket === attempt) message.value = 'Chưa chấm được câu này. Bạn thử lại nhé.'
  } finally {
    if (ticket === attempt) pending.value = false
  }
}
onBeforeUnmount(() => ticket++)
</script>
<template>
  <div class="lesson-columns grammar-grid">
    <section class="paper page-pad">
      <div class="lesson-title">
        <h2>Chủ điểm</h2>
        <span>{{ saved.length }} / {{ lessons.length }} bài</span>
      </div>
      <div class="finder">
        <Search :size="18" /><input
          type="search"
          placeholder="Tìm chủ điểm…"
          aria-label="Tìm chủ điểm"
          v-model="query"
        />
      </div>
      <div class="filters">
        <button
          v-for="label in choices"
          :key="label"
          :aria-pressed="group === label"
          @click="group = label"
        >
          {{ label }}
        </button>
      </div>
      <div class="word-list lessons">
        <button
          v-for="lesson in visible"
          :key="lesson.id"
          :aria-pressed="lesson.id === selected.id"
          @click="select(lesson)"
        >
          <span>{{ String(lessons.indexOf(lesson) + 1).padStart(2, '0') }}</span>
          <div>
            <strong>{{ lesson.title }}</strong
            ><small>{{ saved.includes(lesson.id) ? 'Đã hoàn thành' : lesson.group }}</small>
          </div>
          <Check v-if="saved.includes(lesson.id)" :size="18" /><ChevronRight v-else :size="17" />
        </button>
        <p v-if="!visible.length" role="status">Không tìm thấy chủ điểm phù hợp.</p>
      </div>
    </section>
    <section class="paper page-pad detail" ref="detail">
      <i class="tape" />
      <div class="lesson-title">
        <h2>{{ selected.title }}</h2>
        <Lightbulb :size="24" />
      </div>
      <p class="guide">{{ selected.rule }}</p>
      <div class="pattern">{{ selected.pattern }}</div>
      <div class="example">
        <div>
          <b>{{ selected.example }}</b>
          <p>{{ selected.translation }}</p>
        </div>
        <button class="circle-btn" aria-label="Nghe ví dụ" @click="play(selected.example)">
          <Volume2 :size="19" />
        </button>
      </div>
      <p role="status" v-if="notice">{{ notice }}</p>
      <div v-if="finished" class="summary" role="status">
        <h3>Đã hoàn thành 3 câu</h3>
        <p>Bạn trả lời đúng ngay lần đầu {{ 3 - corrected.size }} / 3 câu.</p>
        <button
          class="action"
          @click="select(lessons[(lessons.indexOf(selected) + 1) % lessons.length])"
        >
          Bài tiếp theo <ArrowRight :size="18" />
        </button>
        <button class="action outline" @click="select(selected)">Làm lại</button>
      </div>
      <form class="drill" v-else @submit.prevent="submit" :key="current.id">
        <div class="lesson-title">
          <h3>Luyện tập</h3>
          <span>Câu {{ i + 1 }} / 3</span>
        </div>
        <p class="prompt">{{ current.prompt }}</p>
        <div class="answers">
          <label v-for="choice in current.choices" :key="choice" :class="{ choice: answer === choice }">
            <input
              type="radio"
              name="choice"
              :value="choice"
              v-model="answer"
              @change="message = ''"
              :disabled="pending || correct"
            />{{ choice }}
          </label>
        </div>
        <p v-if="message" :class="{ correct }" class="feedback" role="status">{{ message }}</p>
        <button v-if="correct" type="button" class="action" @click="advance">
          {{ i === 2 ? 'Hoàn thành' : 'Câu tiếp theo' }}<ArrowRight :size="18" />
        </button>
        <button v-else type="submit" class="action" :disabled="!answer || pending">
          {{ pending ? 'Đang chấm…' : 'Kiểm tra' }}<Check :size="18" />
        </button>
      </form>
    </section>
  </div>
</template>
