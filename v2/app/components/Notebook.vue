<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  ArrowRight,
  Check,
  CircleCheck,
  ChevronRight,
  Menu,
  Moon,
  Sun,
  SlidersHorizontal,
  X,
  Volume2,
  Trophy,
  Undo2,
} from 'lucide-vue-next'
import Sticker from './Sticker.vue'
import StudyPage from '../learn/StudyPage.vue'
import { prefix } from '../learn/study'
import { nav, sections, extras, daily, exercises, dayKey, tracks } from '../../shared/catalog.mjs'
import logo from '../assets/logo.webp'

type Result = { correct: boolean; note: string }
type Mission = { title: string; detail: string; done: boolean; run: () => void }
type Host = {
  name: string
  top: () => void
  weekly: () => void
  days: string[]
  streak: string
  ranks: string[][]
  tasks: Mission[]
  open: (key: string) => void
  leave: () => void
}
const props = defineProps<{ host?: Host; grade: (id: string, answer: string) => Promise<Result> }>()
const page = ref('home')
const studyPages = [
  'phien-am',
  'tu-vung',
  'ngu-phap',
  'luyen-doc',
  'luyen-nghe',
  'luyen-noi',
  'luyen-viet',
  'giai-tri',
]
const edition = ref(0)
function route() {
  const value = window.location.hash.slice(2)
  showPage(studyPages.includes(value) ? value : 'home')
}
function showPage(id: string) {
  close()
  page.value = id
  if (props.host) props.host.top()
  else window.scrollTo(0, 0)
}
function goToPage(id: string) {
  if (!props.host && window.location.hash !== '#/' + id) {
    window.location.hash = '/' + id
  }
  showPage(id)
}
const dark = ref(false),
  modal = ref<HTMLDialogElement>(),
  panel = ref(''),
  today = ref(dayKey())
const completed = ref<string[]>([]),
  answer = ref(''),
  result = ref<Result>(),
  warning = ref(''),
  pending = ref(false)
const name = computed(() => (props.host ? props.host.name : 'Minh Anh'))
const weekday = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const date = computed(() => new Date(today.value + 'T00:00:00Z'))
const week = computed(() => {
  const monday = date.value.getTime() - ((date.value.getUTCDay() + 6) % 7) * 86400000
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday + i * 86400000)
    const key = d.toISOString().slice(0, 10)
    const marked = props.host
      ? props.host.days.includes(key)
      : key < today.value || (key === today.value && completed.value.length > 0)
    return { key, label: weekday[d.getUTCDay()], marked }
  })
})
const streak = computed(() =>
  props.host ? props.host.streak : week.value.filter((d) => d.marked).length,
)
const checked = computed(() => week.value.some((d) => d.key === today.value && d.marked))
const tasks = computed<Mission[]>(() =>
  props.host
    ? props.host.tasks
    : daily.map((id: string, i: number) => ({
        title: [
          'Phân biệt âm /iː/ và /ɪ/',
          'Ôn cụm từ tiếng Anh',
          'Thì hiện tại đơn',
          'Kiểm tra nhanh',
        ][i],
        detail: ['Phiên âm', 'Từ vựng', 'Ngữ pháp', 'Kiểm tra'][i],
        done: completed.value.includes(id),
        run: () => open(id, true),
      })),
)
const done = computed(() => tasks.value.filter((t) => t.done).length)
const ranks = computed(() =>
  props.host
    ? props.host.ranks
    : [
        ['Khánh Linh', '245'],
        ['Hoàng Nam', '210'],
        ['Minh Anh', String(160 + completed.value.length * 5)],
        ['Hà My', '145'],
        ['Tuấn Anh', '120'],
      ].sort((a, b) => Number(b[1]) - Number(a[1])),
)
const current = computed(
  () =>
    nav.find((s) => s.id === panel.value)?.title ||
    tracks.find(([id]) => id === panel.value)?.[1] ||
    'Tùy chỉnh',
)
const exercise = computed(() => exercises[panel.value])
let turn = 0,
  timeout: ReturnType<typeof setTimeout>
const cacheKey = () => 'ldd-v2-demo-' + today.value
function refreshDay() {
  clearTimeout(timeout)
  const previous = today.value
  today.value = dayKey()
  if (!props.host) {
    completed.value = []
    try {
      if (previous !== today.value) localStorage.removeItem('ldd-v2-demo-' + previous)
      const data = JSON.parse(localStorage.getItem(cacheKey()) || '[]')
      if (Array.isArray(data))
        completed.value = [...new Set(data.filter((id) => Object.hasOwn(exercises, id)))]
    } catch {}
  }
  timeout = setTimeout(
    refreshDay,
    Math.max(100, date.value.getTime() + 17 * 3600000 - Date.now() + 50),
  )
}
onMounted(() => {
  try {
    dark.value = localStorage.getItem('ldd-v2-dark') === '1'
  } catch {}
  if (!props.host) {
    if (window.location.hash.startsWith('#/')) route()
    window.addEventListener('hashchange', route)
  }
  refreshDay()
  window.addEventListener('pageshow', refreshDay)
})
onBeforeUnmount(() => {
  clearTimeout(timeout)
  window.removeEventListener('hashchange', route)
  window.removeEventListener('pageshow', refreshDay)
  reset()
})
function selectTheme(night: boolean) {
  if (dark.value !== night) toggle()
  close()
}
function clearDemo() {
  completed.value = []
  close()
  try {
    for (const id of [
      'words',
      'position',
      'grammar',
      'ipa',
      'tested',
      'results',
      'scores',
      'reports',
      'skills',
      'drafts',
      'media',
      'film-progress',
    ])
      localStorage.removeItem(prefix + id)
    edition.value++
    localStorage.removeItem(cacheKey())
  } catch {}
}
function toggle() {
  dark.value = !dark.value
  try {
    localStorage.setItem('ldd-v2-dark', dark.value ? '1' : '0')
  } catch {}
}
function reset() {
  if (panel.value === 'luyen-nghe' && typeof window !== 'undefined')
    window.speechSynthesis?.cancel()
  turn++
  pending.value = false
  answer.value = ''
  result.value = undefined
  warning.value = ''
}
function close() {
  modal.value?.close()
  reset()
  panel.value = ''
}
function complete(id: string) {
  if (props.host || completed.value.includes(id)) return
  completed.value.push(id)
  try {
    localStorage.setItem(cacheKey(), JSON.stringify(completed.value))
  } catch {}
}
async function open(id: string, quick = false) {
  if (id === 'home' || (!quick && studyPages.includes(id))) {
    goToPage(id)
    return
  }
  if (props.host && !['settings', 'lo-trinh', 'menu'].includes(id)) {
    close()
    props.host.open(id)
    return
  }
  reset()
  panel.value = id
  await nextTick()
  if (!panel.value) return
  if (!modal.value?.open) modal.value?.showModal()
  modal.value?.scrollTo(0, 0)
  modal.value?.querySelector('h2')?.focus()
}
function play() {
  const unavailable = () => {
    warning.value = 'Thiết bị không phát được giọng đọc. Câu nghe là “' + exercise.value?.[2] + '”'
  }
  if (!window.speechSynthesis) {
    unavailable()
    return
  }
  window.speechSynthesis.cancel()
  const text = new SpeechSynthesisUtterance(exercise.value[2])
  text.lang = 'en-US'
  text.rate = 0.85
  const active = turn
  text.onerror = () => {
    if (active === turn) unavailable()
  }
  window.speechSynthesis.speak(text)
}
async function submit() {
  if (
    !answer.value.trim().replace(/\.$/, '').trim() ||
    pending.value ||
    !props.grade ||
    result.value
  )
    return
  const active = turn,
    id = panel.value
  pending.value = true
  try {
    const data = await props.grade(id, answer.value)
    if (active !== turn) return
    if (!data) throw Error()
    result.value = data
    if (data.correct) complete(id)
  } catch {
    if (active === turn) warning.value = 'Chưa chấm được bài. Bạn thử lại nhé.'
  } finally {
    if (active === turn) pending.value = false
  }
}
</script>
<template>
  <div class="notebook" :class="{ dark }">
    <aside class="rail paper">
      <div class="holes"><i v-for="n in 4" :key="n" /></div>
      <button class="brand" aria-label="LDD English – Trang chủ" @click="open('home')">
        <img :src="logo" alt="" /> <span>ENGLISH</span>
      </button>
      <nav aria-label="Các mục học tập">
        <button
          v-for="item in nav"
          :key="item.id"
          :class="[item.color, { selected: item.id === page, cut: item === extras[0] }]"
          @click="open(item.id)"
        >
          <span class="tile"><Sticker :kind="item.art" /></span>{{ item.title }}
        </button>
      </nav>
      <div class="account">
        <button class="user" @click="open('settings')">
          <Sticker kind="cat" /><span
            >{{ name }}<small>{{ host ? 'Học viên' : 'Bản xem thử' }}</small></span
          ><SlidersHorizontal :size="17" />
        </button>
        <button class="theme" @click="toggle">
          <Sun v-if="dark" :size="17" /><Moon v-else :size="17" />{{
            dark ? 'Giao diện sáng' : 'Giao diện tối'
          }}
        </button>
        <button v-if="host" class="theme" @click="host.leave"><Undo2 :size="16" />Về bản cũ</button>
      </div>
    </aside>
    <StudyPage
      v-if="page !== 'home'"
      :page="page"
      :key="page + edition"
      :host="!!host"
      :grade="grade"
      @home="open('home')"
      @quiz="open(page, true)"
      @legacy="host?.open(page)"
      @test="host?.weekly()"
      @complete="complete(page)"
    />
    <main v-else>
      <section class="welcome paper">
        <div class="swatch"></div>
        <Sticker kind="cat" />
        <h1>Chào {{ name }}<span>, học tiếp nhé</span>.</h1>
        <div class="calendar">
          <div class="date">
            <strong>Tháng {{ date.getUTCMonth() + 1 }}</strong
            ><b>{{ date.getUTCDate() }}</b
            >{{
              ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][
                date.getUTCDay()
              ]
            }}
          </div>
          <div class="strip">
            <div class="count">
              <svg viewBox="0 0 32 40" width="31" aria-hidden="true">
                <path
                  fill="#d64420"
                  d="M15 1C19 10 31 15 29 27A14 14 0 1 1 2 22L8 10l4 7Q16 10 15 1"
                />
                <path fill="#ffd56a" d="M15 19Q31 36 16 38T15 19" /></svg
              ><b>{{ streak || '–' }}</b> ngày
            </div>
            <div class="week">
              <span
                v-for="day in week"
                :key="day.key"
                :class="{ today: day.key === today }"
                :aria-label="day.key + (day.marked ? ' đã học' : '')"
                ><small>{{ day.label }}</small
                ><b :class="{ marked: day.marked }"><Check v-if="day.marked" :size="15" /></b
              ></span>
            </div>
            <div class="attend">
              <CircleCheck v-if="checked" :size="18" />{{
                checked ? 'Đã điểm danh' : 'Học để điểm danh'
              }}
            </div>
          </div>
        </div>
      </section>
      <div class="question">
        <h2>Hôm nay học gì?</h2>
        <span>Mỗi ngày một chút, đều đặn là được.</span>
      </div>
      <div class="topics">
        <button
          v-for="item in [
            ...sections,
            { ...extras[2], badge: 'Đánh giá', desc: 'Thử sức với\nbài kiểm tra.', color: 'lilac' },
          ]"
          :key="item.id"
          class="subject"
          :class="[item.color, { compactOnly: item.id === 'kiem-tra' }]"
          @click="open(item.id)"
        >
          <i class="tape" /><span class="badge">{{
            !host && completed.includes(item.id) ? 'Đã học' : item.badge
          }}</span>
          <strong>{{ item.title }}</strong><span class="description">{{ item.desc }}</span>
          <Sticker :kind="item.art" />
        </button>
      </div>
      <section class="plan paper sky">
        <i class="tape" />
        <div class="heading">
          <Sticker kind="map" />
          <h2>Nhiệm vụ hôm nay</h2>
          <b v-if="tasks.length">{{ done }} / {{ tasks.length }}</b>
        </div>
        <div class="track" v-if="tasks.length">
          <i :style="{ width: (100 * done) / tasks.length + '%' }" />
        </div>
        <div class="missions">
          <button
            v-for="(task, i) in tasks"
            :key="i"
            @click="task.run"
            :disabled="task.done"
            :class="{ finished: task.done }"
          >
            <span class="number"
              ><Check v-if="task.done" :size="19" /><template v-else>{{ i + 1 }}</template></span
            >
            <span
              ><strong>{{ task.title }}</strong
              ><small>{{ task.detail }}</small></span
            ><ChevronRight v-if="!task.done" :size="18" />
          </button>
        </div>
        <p v-if="!tasks.length">Bạn có thể chọn một mục phía trên để luyện thêm.</p>
        <p v-else-if="done === tasks.length" role="status">
          Bạn đã hoàn thành các nhiệm vụ hôm nay!
        </p>
      </section>
      <div class="lower">
        <section class="board paper peach">
          <i class="tape" />
          <div class="heading">
            <Trophy color="#aa6915" fill="#ffd16c" />
            <h2>Bảng xếp hạng</h2>
            <small v-if="!host">Dữ liệu mẫu</small>
          </div>
          <div v-for="([student, score], index) in ranks" :key="index" class="rank">
            <b>{{ index + 1 }}</b>{{ student }}<strong>{{ score }}</strong>
          </div>
          <p v-if="!ranks.length">Chưa có xếp hạng.</p>
        </section>
        <section class="shortcuts paper">
          <h2>Tiện ích</h2>
          <button v-for="item in extras.slice(2)" :key="item.id" @click="open(item.id)">
            <Sticker :kind="item.art" />{{ item.title }}<ChevronRight :size="16" />
          </button>
        </section>
      </div>
    </main>
    <nav class="dock" aria-label="Lối tắt">
      <button
        v-for="item in nav.slice(0, 4)"
        :key="item.id"
        :class="{ selected: item.id === page }"
        @click="open(item.id)"
      >
        <Sticker :kind="item.art" />{{ item.title }}
      </button>
      <button @click="open('menu')"><Menu />Menu</button>
    </nav>
    <dialog ref="modal" aria-labelledby="modal-title" @cancel.prevent="close" @click.self="close">
      <div class="popup">
        <div class="heading">
          <h2 tabindex="-1" id="modal-title">{{ panel === 'menu' ? 'Danh mục' : current }}</h2>
          <button class="close" aria-label="Đóng" @click="close"><X /></button>
        </div>
        <div class="list" v-if="panel === 'menu'">
          <button v-for="item in nav.slice(1)" :key="item.id" @click="open(item.id)">
            <Sticker :kind="item.art" />{{ item.title }}<ChevronRight /></button
          ><button @click="open('settings')"><SlidersHorizontal /> Tùy chỉnh</button>
        </div>
        <div class="list" v-else-if="panel === 'lo-trinh'">
          <button v-for="[id, label] in tracks" :key="id" @click="open(id)">
            {{ label }}<ChevronRight />
          </button>
        </div>
        <template v-else-if="panel === 'settings'">
          <p v-if="!host">
            Đây là bản dùng thử. Bài luyện và bảng xếp hạng dùng dữ liệu mẫu. Nhiệm vụ làm mới mỗi
            ngày. Thẻ đã lưu và dấu luyện tập được giữ trên trình duyệt này.
          </p>
          <div class="list">
            <button @click="toggle">
              {{ dark ? 'Dùng giao diện sáng' : 'Dùng giao diện tối' }}
            </button>
            <button v-if="host" @click="host.leave">Về bản cũ</button>
            <button v-else @click="clearDemo">Xóa tiến độ và thẻ đã lưu</button>
          </div>
        </template>
        <form v-else-if="exercise" @submit.prevent="submit">
          <p class="practice">Bài luyện mẫu</p>
          <h3>{{ exercise[0] }}</h3>
          <button type="button" v-if="exercise[2]" class="play" @click="play">
            <Volume2 />Nghe câu
          </button>
          <label v-for="option in exercise[1]" :key="option" :class="{ choice: answer === option }"
            ><input
              type="radio"
              name="answer"
              :disabled="pending || !!result"
              :value="option"
              v-model="answer"
            />{{ option }}</label
          >
          <input
            v-if="!exercise[1].length"
            type="text"
            placeholder="Nhập câu trả lời"
            aria-label="Câu trả lời"
            maxlength="160"
            v-model="answer"
            :disabled="pending || !!result"
          />
          <p v-if="warning" role="alert">{{ warning }}</p>
          <button
            v-if="!result"
            class="primary"
            :disabled="pending || !answer.trim().replace(/\.$/, '').trim()"
          >
            {{ pending ? 'Đang chấm…' : 'Kiểm tra' }}<ArrowRight :size="18" />
          </button>
          <div v-else role="status">
            <p>
              <strong>{{ result.correct ? 'Chính xác!' : 'Chưa đúng.' }}</strong> {{ result.note }}
            </p>
            <button type="button" class="primary" @click="result.correct ? close() : reset()">
              {{ result.correct ? 'Hoàn thành' : 'Thử lại' }}
            </button>
          </div>
        </form>
        <template v-else-if="panel === 'lich-hoc'"
          ><p>Lịch luyện tập mẫu trong ngày</p>
          <div class="list">
            <button v-for="task in tasks" :key="task.title" @click="task.run">
              {{ task.title }}<CircleCheck v-if="task.done" /><ChevronRight v-else />
            </button></div
        ></template>
        <template v-else-if="panel === 'cua-hang'"
          ><p>Chọn màu sổ tay để dùng thử miễn phí.</p>
          <div class="list">
            <button @click="selectTheme(false)">Giấy kem</button
            ><button @click="selectTheme(true)">Mực đêm</button>
          </div></template
        >
        <p v-else>
          Chọn một thẻ để luyện tập. Trả lời đúng để đánh dấu hoàn thành. Điểm và nhiệm vụ trong bản
          xem thử không ảnh hưởng đến tài khoản LDD.
        </p>
      </div>
    </dialog>
  </div>
</template>
