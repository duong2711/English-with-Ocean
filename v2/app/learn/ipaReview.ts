import { ref, onMounted, onBeforeUnmount, watch, type Ref } from 'vue'
import videos from '../../generated/ipa.json'

export type State = 'redo' | 'pending' | 'done'
type Review = { state: State; note: string }
type Preview = Window & { lddPreviewReview?: (symbol: string) => Promise<Review | null> }
export const media: Record<string, { symbol: string; url: string }> = videos
export const labels = { redo: 'Cần sửa', pending: 'Chờ chấm', done: 'Đã đạt' }

const examples: Record<string, Review> = {
  'i:': {
    state: 'redo',
    note: 'Em đọc “leave” hơi ngắn, nghe gần giống “live”. Hãy kéo dài /iː/ thêm một chút và giữ hai khóe môi mở ngang nhé.',
  },
  i: { state: 'pending', note: '' },
  'u:': { state: 'done', note: 'Em đã giữ được độ dài của âm /uː/ trong “pool”.' },
  eɪ: { state: 'pending', note: '' },
  θ: {
    state: 'redo',
    note: 'Đặt nhẹ đầu lưỡi giữa hai hàm răng rồi thổi hơi ra. Thử đọc chậm từ “think” nhé.',
  },
}

export function useReviews(demo: boolean, key: Ref<string>) {
  const states = ref<Record<string, State>>({})
  const note = ref('')
  const pending = ref(false)
  const failed = ref(false)
  // Keep requests local to this mounted lesson. A changed grade starts a fresh lookup.
  const requests = new Map<string, { until: number; result: Promise<Review | null> }>()
  let observer: MutationObserver | undefined
  const revision = ref(0)
  function sync(el: HTMLElement) {
    const name = el.dataset.symbol
    if (!name) return
    const list = el.classList
    const state = list.contains('needs-redo')
      ? 'redo'
      : list.contains('submitted')
        ? 'pending'
        : list.contains('graded-done') || list.contains('completed')
          ? 'done'
          : undefined
    if (state === states.value[name]) return
    if (state) states.value[name] = state
    else delete states.value[name]
    requests.delete(name)
    if (key.value === name) revision.value++
  }
  if (demo) {
    for (const [name, review] of Object.entries(examples)) states.value[name] = review.state
  } else {
    onMounted(() => {
      const chart = document.querySelector('.ipa-chart')
      chart?.querySelectorAll<HTMLElement>('.ipa-symbol[data-symbol]').forEach(sync)
      observer = new MutationObserver((records) => {
        for (const { target } of records)
          if (target instanceof HTMLElement && target.matches('.ipa-symbol')) sync(target)
      })
      if (chart)
        observer.observe(chart, { attributes: true, attributeFilter: ['class'], subtree: true })
    })
    onBeforeUnmount(() => observer?.disconnect())
  }
  watch(
    [key, revision],
    async ([symbol], _, invalidate) => {
      let active = true
      invalidate(() => {
        active = false
      })
      note.value = ''
      failed.value = pending.value = false
      if (!symbol) return
      if (demo) {
        note.value = examples[symbol]?.note || ''
        return
      }
      pending.value = true
      try {
        const read = (window as Preview).lddPreviewReview
        if (!read) throw Error('Missing preview adapter')
        let entry = requests.get(symbol)
        if (!entry || Date.now() >= entry.until) {
          entry = { until: Date.now() + 30000, result: read(symbol) }
          requests.set(symbol, entry)
        }
        const review = await entry.result
        if (!active) return
        if (review) states.value[symbol] = review.state
        else delete states.value[symbol]
        note.value = review?.note || ''
      } catch {
        if (active) {
          requests.delete(symbol)
          failed.value = true
        }
      } finally {
        if (active) pending.value = false
      }
    },
    { flush: 'sync' },
  )
  return { states, note, pending, failed }
}
