import { ref, onMounted, onBeforeUnmount } from 'vue'
export function useRecorder(beforeRecord: () => void, limit = 10000) {
  const recording = ref(false),
    asking = ref(false),
    url = ref(''),
    extension = ref('webm'),
    issue = ref(''),
    player = ref<HTMLAudioElement>()
  let recorder: MediaRecorder | undefined,
    timeout: ReturnType<typeof setTimeout>,
    take = 0
  function release() {
    clearTimeout(timeout)
    recorder?.stream.getTracks().forEach((track) => track.stop())
    recorder = undefined
    recording.value = asking.value = false
  }
  function discard() {
    take++
    release()
    player.value?.pause()
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = issue.value = ''
  }
  function finish() {
    if (recorder?.state === 'recording') recorder.stop()
    release()
  }
  async function record() {
    if (recording.value) {
      finish()
      return
    }
    if (asking.value) return
    discard()
    beforeRecord()
    const id = take
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      issue.value = 'Ghi âm cần trình duyệt hỗ trợ micro và kết nối an toàn.'
      return
    }
    asking.value = true
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (id !== take) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const mic = new MediaRecorder(stream)
      recorder = mic
      const parts: Blob[] = []
      mic.ondataavailable = (e) => {
        if (e.data.size && take === id) parts.push(e.data)
      }
      mic.onstop = () => {
        if (take !== id) return
        release()
        if (parts.length) {
          extension.value = mic.mimeType.includes('mp4')
            ? 'm4a'
            : mic.mimeType.includes('ogg')
              ? 'ogg'
              : 'webm'
          url.value = URL.createObjectURL(new Blob(parts, { type: mic.mimeType }))
        } else issue.value = 'Bản ghi trống. Hãy thử lại.'
      }
      mic.onerror = () => {
        if (id === take) {
          discard()
          issue.value = 'Ghi âm bị gián đoạn. Hãy thử lại.'
        }
      }
      mic.start()
      asking.value = false
      recording.value = true
      timeout = setTimeout(finish, limit)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      if (id === take) {
        release()
        issue.value = 'Chưa dùng được micro. Hãy kiểm tra quyền ghi âm của trình duyệt.'
      }
    }
  }
  onMounted(() => window.addEventListener('pagehide', discard))
  onBeforeUnmount(() => {
    discard()
    window.removeEventListener('pagehide', discard)
  })
  return { recording, asking, url, extension, issue, player, discard, finish, record }
}
