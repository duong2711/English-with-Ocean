<script setup lang="ts">
import { ref, onBeforeUnmount, computed } from 'vue'
import { Mic, Volume2, Flag, SkipForward, Square, Download } from 'lucide-vue-next'
import { useVoice, prefix } from './study'
import { similarity, passedReading } from '../../shared/workshop.mjs'
const props = defineProps<{ text: string; host: boolean; word?: boolean }>()
const emit = defineEmits<{ start: []; next: [score: number | null]; score: [value: number] }>()
const { play, stop, notice } = useVoice()
const busy = ref(false),
  recording = ref(false),
  message = ref(''),
  result = ref<number | null>(null),
  heard = ref(''),
  report = ref(false)
let generation = 0,
  recognition: any,
  mic: MediaRecorder | undefined,
  timer: ReturnType<typeof setTimeout>,
  request: AbortController | undefined
function cancel() {
  generation++
  clearTimeout(timer)
  recognition?.abort()
  recognition = null
  request?.abort()
  if (mic?.state === 'recording') mic.stop()
  mic?.stream.getTracks().forEach((t) => t.stop())
  mic = undefined
  recording.value = busy.value = false
  stop()
}
onBeforeUnmount(cancel)
function scored(value: number, transcript: string) {
  cancel()
  result.value = value
  emit('score', value)
  heard.value = transcript
  message.value = passedReading(value) ? 'Đạt yêu cầu!' : 'Hãy đọc lại. Lượt này không tính lỗi.'
}
function fail() {
  cancel()
  message.value = 'Chưa chấm được. Kiểm tra micro và kết nối, thử lại hoặc bỏ qua.'
}
async function read() {
  emit('start')
  cancel()
  const id = generation
  busy.value = true
  message.value = 'Đang mở micro…'
  heard.value = ''
  result.value = null
  timer = setTimeout(() => {
    if (id === generation) fail()
  }, 35000)
  try {
    if (!props.host) {
      const engine = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (!engine) return fail()
      recognition = new engine()
      recognition.lang = 'en-US'
      recognition.onstart = () => {
        if (id === generation) message.value = 'Đang nghe…'
      }
      recognition.onresult = (e: any) => {
        if (id !== generation) return
        const transcript = e.results[0][0].transcript
        if (!transcript.trim()) return fail()
        scored(similarity(props.text, transcript), transcript)
      }
      recognition.onerror = recognition.onend = () => {
        if (id === generation) fail()
      }
      recognition.start()
      return
    }
    const api = (window as any).lddPreviewWords
    if (!api?.score) return fail()
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (id !== generation) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(stream)
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop())
      throw e
    }
    mic = recorder
    const parts: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    recorder.onerror = () => {
      if (id === generation) fail()
    }
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      if (id !== generation) return
      clearTimeout(timer)
      recording.value = false
      message.value = 'Đang chấm câu…'
      request = new AbortController()
      timer = setTimeout(() => {
        if (id === generation) fail()
      }, 32000)
      try {
        const data = await api.score(
          props.text,
          new Blob(parts, { type: recorder.mimeType }),
          request.signal,
          props.word,
        )
        if (id === generation) scored(data.score, data.transcript)
      } catch {
        if (id === generation) fail()
      }
    }
    recorder.start()
    recording.value = true
    message.value = 'Đang ghi âm… Bấm Dừng khi đọc xong.'
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop()
    }, 20000)
  } catch {
    if (id === generation) fail()
  }
}
const detail = ref('')
const reportText = computed(() =>
  [
    'LDD English • Báo cáo luyện đọc',
    props.text,
    heard.value,
    result.value === null ? message.value : result.value + '%',
    detail.value,
  ].join('\n'),
)
function reportAndSkip() {
  try {
    const name = prefix + 'reports'
    const reports = JSON.parse(localStorage.getItem(name) || '[]')
    localStorage.setItem(name, JSON.stringify([reportText.value, ...reports].slice(0, 30)))
    next(null)
  } catch {
    message.value = 'Không lưu được trên máy. Hãy tải báo cáo hoặc bỏ qua.'
  }
}
function next(value: number | null) {
  cancel()
  emit('next', value)
}
</script>
<template>
  <div class="read-step">
    <h3>{{ word ? 'Đọc từ' : 'Đọc cả câu' }} · trên 40%</h3>
    <p class="sentence" lang="en">{{ text }}</p>
    <small>{{
      host
        ? 'Bản ghi được gửi đến dịch vụ phát âm của LDD.'
        : 'Bản thử tính độ khớp lời đọc qua nhận dạng giọng nói của trình duyệt.'
    }}</small>
    <div class="row-actions">
      <button class="action outline" :disabled="busy" @click="play(text)">
        <Volume2 :size="17" />Nghe mẫu
      </button>
      <button v-if="recording" class="action" @click="mic?.stop()">
        <Square :size="16" />Dừng
      </button>
      <button v-else-if="!passedReading(result)" class="action" :disabled="busy" @click="read">
        <Mic :size="17" />{{ result === null ? 'Bắt đầu đọc' : 'Đọc lại' }}
      </button>
      <button v-else class="action" @click="next(result)">Tiếp tục</button>
    </div>
    <p role="status">{{ result !== null ? result + '% · ' : '' }}{{ message || notice }}</p>
    <p v-if="heard">Nghe được “{{ heard }}”</p>
    <div class="row-actions" v-if="!passedReading(result)">
      <button class="back" @click="next(null)"><SkipForward :size="16" />Bỏ qua</button>
      <button class="back" @click="report = !report"><Flag :size="16" />Báo cáo</button>
    </div>
    <div v-if="report" class="report-note">
      <textarea
        v-model="detail"
        aria-label="Mô tả lỗi"
        placeholder="Điểm chưa đúng hoặc lỗi micro…"
      ></textarea>
      <a
        download="LDD-bao-cao.txt"
        :href="'data:text/plain;charset=utf-8,' + encodeURIComponent(reportText)"
        ><Download :size="16" />Tải báo cáo để gửi giảng viên</a
      >
      <small>Báo cáo chỉ gồm văn bản, không kèm bản ghi.</small>
      <button v-if="!host" class="action outline" @click="reportAndSkip">
        Lưu báo cáo trên máy và bỏ qua
      </button>
    </div>
  </div>
</template>
