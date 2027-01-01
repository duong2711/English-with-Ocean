import { onBeforeUnmount, ref } from 'vue'
export const prefix = 'ldd-v2-study:'
export function useMarks(scope: string, persist: boolean) {
  const key = prefix + scope
  const saved = ref<string[]>([])
  if (persist && typeof window !== 'undefined') {
    try {
      const entries = JSON.parse(localStorage.getItem(key) || '[]')
      if (Array.isArray(entries)) saved.value = entries.filter((v) => typeof v === 'string')
    } catch {}
  }
  function toggle(id: string) {
    const i = saved.value.indexOf(id)
    if (i < 0) saved.value.push(id)
    else saved.value.splice(i, 1)
    if (persist)
      try {
        localStorage.setItem(key, JSON.stringify(saved.value))
      } catch {}
  }
  return { saved, toggle }
}
export function fold(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim()
}
export function useVoice() {
  const notice = ref('')
  let seq = 0,
    speaking = false
  function stop() {
    seq++
    if (speaking) window.speechSynthesis?.cancel()
    speaking = false
    notice.value = ''
  }
  function play(text: string, rate = 0.85) {
    stop()
    const token = seq
    const fail = () => {
      if (seq === token) {
        speaking = false
        notice.value =
          'Chưa có giọng đọc tiếng Anh. Bạn có thể cài giọng đọc trên thiết bị rồi thử lại.'
      }
    }
    try {
      const voice = new SpeechSynthesisUtterance(text)
      voice.lang = 'en-GB'
      voice.rate = rate
      voice.onerror = fail
      voice.onend = () => {
        if (seq === token) speaking = false
      }
      speaking = true
      window.speechSynthesis.speak(voice)
    } catch {
      fail()
    }
  }
  onBeforeUnmount(stop)
  return { notice, play, stop }
}
