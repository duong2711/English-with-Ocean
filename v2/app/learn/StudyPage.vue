<script setup lang="ts">
import { ref, computed, defineAsyncComponent } from 'vue'
import { ArrowLeft, ArrowUpRight, Bookmark, ClipboardCheck } from 'lucide-vue-next'
import Sticker from '../components/Sticker.vue'
import { nav } from '../../shared/catalog.mjs'
const Phonetics = defineAsyncComponent(() => import('./Phonetics.vue'))
const Vocabulary = defineAsyncComponent(() => import('./Vocabulary.vue'))
const Skills = defineAsyncComponent(() => import('./Skills.vue'))
const Entertainment = defineAsyncComponent(() => import('./Entertainment.vue'))
const Grammar = defineAsyncComponent(() => import('./Grammar.vue'))
const props = defineProps<{
  page: string
  host: boolean
  grade: (id: string, answer: string) => Promise<{ correct: boolean; note: string }>
}>()
const chapter = ref(true),
  busy = ref(false),
  badge = ref(0),
  vocab = ref<{ showSaved: () => void }>()
defineEmits<{ test: []; home: []; quiz: []; legacy: []; complete: [] }>()
const section = computed(() => nav.find((s) => s.id === props.page)!)
const intro: Record<string, string> = {
  'luyen-nghe': 'Nghe một lượt để nắm ý, nghe lại để tìm chi tiết.',
  'luyen-doc': 'Đọc đoạn văn, tìm bằng chứng và kiểm tra đáp án.',
  'luyen-noi': 'Nghe mẫu, tập phản xạ và thử sức với shadowing.',
  'luyen-viet': 'Từ một câu ngắn đến email và bài luận.',
  'giai-tri': 'Chọn một trò chơi, bộ truyện hoặc đoạn phim để luyện tiếng Anh.',
  'phien-am': 'Chọn một âm, nghe từ mẫu rồi tự đọc lại.',
  'tu-vung': 'Chọn bộ từ, lật thẻ và lưu những từ cần ôn.',
  'ngu-phap': 'Đọc ví dụ rồi thử dùng cấu trúc trong ba câu ngắn.',
}
</script>
<template>
  <main class="study" :class="section.color">
    <div class="page-heading">
      <button class="back" @click="$emit('home')"><ArrowLeft :size="17" />Trang chủ</button>
      <button
        class="quick saved-link"
        v-show="!busy"
        v-if="page === 'tu-vung'"
        @click="vocab?.showSaved()"
      >
        <Bookmark :size="16" />Từ vựng đã lưu<span v-if="badge" class="test-badge">{{
          badge
        }}</span>
      </button>
      <button class="quick" v-else-if="host" @click="$emit('legacy')">
        Mở {{ section.title }} gốc <ArrowUpRight :size="17" />
      </button>
      <button class="quick" v-else @click="$emit('quiz')">
        <ClipboardCheck :size="17" />Kiểm tra nhanh
      </button>
    </div>
    <header v-if="chapter" class="chapter">
      <i class="tape" />
      <Sticker :kind="section.art" />
      <div>
        <h1>{{ section.title }}</h1>
        <p>{{ intro[page] }}</p>
      </div>
    </header>
    <Suspense>
      <Phonetics @chapter="chapter = $event" v-if="page === 'phien-am'" :persist="!host" />
      <Vocabulary
        ref="vocab"
        @busy="busy = $event"
        @chapter="chapter = $event"
        @test="$emit('test')"
        @legacy="$emit('legacy')"
        @badge="badge = $event"
        v-else-if="page === 'tu-vung'"
        :persist="!host"
      />
      <Entertainment
        v-else-if="page === 'giai-tri'"
        :host="host"
        @chapter="chapter = $event"
        @complete="$emit('complete')"
        @legacy="$emit('legacy')"
      />
      <Skills
        v-else-if="page.startsWith('luyen-')"
        :page="page"
        :grade="grade"
        :host="host"
        @chapter="chapter = $event"
        @complete="$emit('complete')"
      />
      <Grammar v-else :persist="!host" :grade="grade" @complete="$emit('complete')" />
      <template #fallback><p role="status">Đang mở bài…</p></template>
    </Suspense>
    <p class="footnote">
      {{
        host
          ? 'Luyện thử tại đây. Mở mục gốc để làm bài được giao và lưu vào tài khoản.'
          : 'Bản xem thử lưu tiến độ trên trình duyệt này.'
      }}
    </p>
  </main>
</template>
