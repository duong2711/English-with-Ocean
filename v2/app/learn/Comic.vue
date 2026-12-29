<script setup lang="ts">
import { computed, ref } from 'vue'
import { LockKeyhole, BookOpen } from 'lucide-vue-next'
import { storyParts } from '../../shared/workshop.mjs'
import { normalizeRecall as norm } from '../../shared/recall.mjs'
const props = defineProps<{ frames: any[] }>()
const emit = defineEmits<{ mistake: [n: number]; done: [] }>()
const panels = computed(() =>
  props.frames.map((frame) => {
    const parts = storyParts(frame)
    const url = String(frame.image_url || '').trim()
    return {
      parts,
      gaps: parts.filter((item) => item.gap !== undefined),
      image: /^https:\/\//i.test(url) ? url : '',
    }
  }),
)
const index = ref(0),
  answers = ref<string[]>([]),
  unlocked = ref(false),
  wrong = ref<number[]>([]),
  missing = ref<number[]>([])
const panel = computed(() => panels.value[index.value])
function check() {
  wrong.value = []
  panel.value.gaps.forEach((gap, i) => {
    if (norm(answers.value[i] || '') !== norm(gap.value)) wrong.value.push(i)
  })
  if (wrong.value.length) emit('mistake', wrong.value.length)
  else unlocked.value = true
}
function advance() {
  if (index.value === panels.value.length - 1) {
    emit('done')
    return
  }
  index.value++
  answers.value = []
  unlocked.value = false
  wrong.value = []
}
</script>
<template>
  <section class="paper page-pad comic">
    <div class="lesson-title">
      <h2>Câu chuyện</h2>
      <span>Khung {{ index + 1 }} / {{ panels.length }}</span>
    </div>
    <div v-if="!unlocked" class="locked">
      <LockKeyhole :size="27" />Điền đúng để mở khung truyện
    </div>
    <template v-else>
      <img
        v-if="panel.image && !missing.includes(index)"
        :src="panel.image"
        :alt="'Khung truyện ' + (index + 1)"
        @error="missing.push(index)"
      />
      <div v-else class="locked unlocked"><BookOpen />Đã mở khung {{ index + 1 }} · Bản chữ</div>
    </template>
    <form @submit.prevent="unlocked ? advance() : check()" :key="index">
      <div class="comic-script">
        <template v-for="(part, i) in panel.parts" :key="i"
          ><template v-if="part.gap === undefined">{{ part.value }}</template
          ><strong v-else-if="unlocked">{{ part.value }}</strong>
          <input
            v-else
            v-model="answers[part.gap]"
            :placeholder="part.meaning || '…'"
            :aria-label="'Ô ' + (part.gap + 1) + ' ' + part.meaning"
            :aria-invalid="wrong.includes(part.gap)"
            autocomplete="off"
            spellcheck="false"
        /></template>
      </div>
      <p v-if="wrong.length" role="status">
        Thử lại ô {{ wrong.map((i) => i + 1).join(', ') }} nhé.
      </p>
      <button
        class="action"
        :disabled="!unlocked && panel.gaps.some((_, i) => !norm(answers[i] || ''))"
      >
        {{
          !unlocked
            ? 'Mở khung truyện'
            : index === panels.length - 1
              ? 'Xem kết quả'
              : 'Khung tiếp theo'
        }}
      </button>
    </form>
  </section>
</template>
