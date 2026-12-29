<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import { Check, ArrowRight, Volume2, Lightbulb } from 'lucide-vue-next'
import { useVoice } from './study'
import { normalizeRecall } from '../../shared/recall.mjs'
const props = defineProps<{ cards: { en: string; vi: string }[] }>()
const emit = defineEmits<{ close: []; tested: [] }>()
const { notice, play, stop } = useVoice()
const index = ref(0),
  input = ref(''),
  hint = ref(false),
  feedback = ref(''),
  ok = ref(false),
  assisted = ref(false),
  correct = ref(0)
const box = ref<HTMLInputElement>()
const card = computed(() => props.cards[index.value])
function check() {
  if (!normalizeRecall(input.value) || ok.value) return
  ok.value = normalizeRecall(input.value) === normalizeRecall(card.value.en)
  if (!ok.value) {
    assisted.value = true
    feedback.value = 'Chưa khớp với thẻ. Hãy thử lại hoặc xem gợi ý.'
  } else {
    if (!assisted.value) correct.value++
    feedback.value = 'Đúng rồi! ' + card.value.en
  }
}
function advance() {
  if (!ok.value) return
  stop()
  index.value++
  if (index.value === props.cards.length) emit('tested')
  hint.value = ok.value = assisted.value = false
  feedback.value = input.value = ''
  nextTick(() => box.value?.focus())
}
function reveal() {
  assisted.value = hint.value = true
  box.value?.focus()
}
function listen() {
  if (!ok.value) assisted.value = true
  play(card.value.en)
}
</script>
<template>
  <div class="recall page-pad paper detail">
    <i class="tape" />
    <div class="lesson-title">
      <h2>Kiểm tra nhanh</h2>
      <span v-if="card">Thẻ {{ index + 1 }} / {{ cards.length }}</span>
    </div>
    <form v-if="card" @submit.prevent="check" :key="index">
      <div class="pattern">{{ card.vi }}</div>
      <p class="guide">Nhập từ hoặc cụm từ tiếng Anh trên thẻ.</p>
      <input
        aria-label="Câu trả lời tiếng Anh"
        type="text"
        v-model="input"
        ref="box"
        autocomplete="off"
        spellcheck="false"
        :disabled="ok"
        placeholder="Nhập tiếng Anh…"
        @input="feedback = ''"
      />
      <div class="filters">
        <button type="button" @click="listen"><Volume2 :size="17" />Nghe từ</button>
        <button type="button" v-if="!ok" @click="reveal"><Lightbulb :size="17" />Gợi ý</button>
      </div>
      <p v-if="notice" role="status">{{ notice }}</p>
      <p v-if="hint && !ok" class="guide">
        Từ trên thẻ là <strong>{{ card.en }}</strong>. Hãy gõ lại để ghi nhớ.
      </p>
      <p v-if="feedback" role="status" class="feedback" :class="{ correct: ok }">{{ feedback }}</p>
      <button v-if="ok" type="button" class="action" @click="advance">
        {{ index === cards.length - 1 ? 'Xem kết quả' : 'Thẻ tiếp theo' }}<ArrowRight :size="17" />
      </button>
      <button v-else type="submit" class="action" :disabled="!normalizeRecall(input)">
        Kiểm tra <Check :size="17" />
      </button>
    </form>
    <div v-else class="summary" role="status">
      <h3>Hoàn thành {{ cards.length }} thẻ</h3>
      <p>
        {{ correct }} / {{ cards.length }} thẻ đúng ngay lần đầu mà không cần nghe hoặc xem gợi ý.
      </p>
    </div>
    <button class="action outline" @click="$emit('close')">
      {{ card ? 'Thoát bài luyện' : 'Về kho từ' }}
    </button>
  </div>
</template>
