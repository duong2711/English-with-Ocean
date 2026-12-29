import { grade } from '../server/grade.mjs'
// Opt-in preview only. The existing application owns authentication and navigation.
import { createApp, shallowReactive } from 'vue'
import { allowed } from '../shared/catalog.mjs'
import Notebook from '../app/components/Notebook.vue'
import sheet from '../app/assets/paper.css?inline'

const body = document.body
const box = document.createElement('div')
box.id = 'ldd-notebook-preview'
box.style.cssText =
  'position:fixed;inset:0;z-index:1000000;overflow:auto;overscroll-behavior:contain'
box.setAttribute('role', 'region')
box.setAttribute('aria-label', 'Trang chủ LDD V2')
const shadow = box.attachShadow({ mode: 'open' })
const style = document.createElement('style')
style.textContent = ':host{all:initial}' + sheet
const fonts = document.createElement('style')
fonts.textContent = (sheet.match(/@font-face\s*\{[^}]*\}/g) || []).join('')
document.head.append(fonts)
const root = document.createElement('div')
shadow.append(style, root)
const query = (selector: string) => document.querySelector<HTMLElement>(selector)
const text = (el: Element | null, selector: string) =>
  el?.querySelector(selector)?.textContent?.trim() || ''
let app: ReturnType<typeof createApp> | undefined
let home: HTMLElement | null = null
let dismissed = false
let previousOverflow = ''
let behind: HTMLElement[] = []
box.addEventListener('keydown', (event) => event.stopPropagation())
box.addEventListener('keyup', (event) => event.stopPropagation())
function hide() {
  if (!app) return
  app.unmount()
  app = undefined
  box.remove()
  behind.forEach((el) => {
    el.inert = false
  })
  behind = []
  body.style.overflow = previousOverflow
}
function leave() {
  dismissed = true
  hide()
  query('#account-trigger')?.focus()
}
function go(el: HTMLElement | null) {
  if (!el?.isConnected) {
    leave()
    return
  }
  hide()
  el.click()
  if (home?.matches('.active')) dismissed = true
}
const host = shallowReactive({
  top: () => box.scrollTo(0, 0),
  weekly() {
    go(query('.main-tab-btn[data-main-target="tab-kiem-tra"]'))
    query('#vocab-test-folder')?.click()
  },
  name: '',
  days: [] as string[],
  streak: '',
  ranks: [] as string[][],
  tasks: [] as { title: string; detail: string; done: boolean; run: () => void }[],
  open(id: string) {
    if (allowed.has(id)) go(query('.main-tab-btn[data-main-target="tab-' + id + '"]'))
  },
  leave,
})
function sync() {
  if (
    !home?.isConnected ||
    !home.matches('.active') ||
    !body.matches('.ldd-authenticated:not(.ldd-booting,.ldd-auth-pending,.ldd-login-transitioning)')
  ) {
    hide()
    return
  }
  if (dismissed) return
  host.name = text(body, '#account-display-name') || 'bạn'
  host.streak = text(home, '.ldd-study-streak-number')
  host.days = Array.from(
    home.querySelectorAll('.ldd-study-days .has-activity'),
    (el) => el.getAttribute('aria-label')?.slice(0, 10) || '',
  )
  host.ranks = Array.from(home.querySelectorAll('.ldd-home-rank-row'), (el) => [
    text(el, '.ldd-home-rank-name'),
    text(el, '.ldd-home-rank-score'),
  ]).slice(0, 5)
  host.tasks = Array.from(home.querySelectorAll<HTMLElement>('.ldd-daily-mission'), (el) => ({
    title: text(el, 'strong'),
    detail: text(el, 'small'),
    done: el.classList.contains('is-done'),
    run: () => go(el),
  }))
  const priority = home.querySelector<HTMLElement>('.ldd-study-next-copy button')
  if (priority)
    host.tasks.unshift({
      title: text(priority.parentElement, 'h3'),
      detail: text(priority.parentElement, 'p'),
      done: false,
      run: () => go(priority),
    })
  if (!app) {
    previousOverflow = body.style.overflow
    body.style.overflow = 'hidden'
    behind = ['#site-header', '#inside', '#site-footer']
      .map(query)
      .filter((el): el is HTMLElement => !!el && !el.inert)
    behind.forEach((el) => {
      el.inert = true
    })
    body.append(box)
    app = createApp(Notebook, {
      host,
      grade: async (id: string, answer: string) => grade(id, answer),
    })
    app.mount(root)
  }
}
// Ignore countdown ticks, decorative changes, and unrelated DOM writes.
const data = new MutationObserver((records) => {
  for (const record of records) {
    const el = record.target instanceof Element ? record.target : record.target.parentElement
    if (
      el?.closest('#ldd-today-tasks, #ldd-home-leaderboard, #account-display-name') ||
      Array.from(record.addedNodes).some(
        (node) =>
          node instanceof Element &&
          (node.matches('#ldd-today-tasks, #ldd-home-leaderboard') ||
            node.querySelector('#ldd-today-tasks, #ldd-home-leaderboard')),
      )
    ) {
      sync()
      break
    }
  }
})
const tabs = new MutationObserver(() => {
  if (!home?.classList.contains('active')) dismissed = false
  sync()
})
function connect() {
  const next = query('#tab-trang-chu')
  if (home === next) return
  data.disconnect()
  tabs.disconnect()
  home = next
  if (home) {
    tabs.observe(home, { attributes: true, attributeFilter: ['class'] })
    data.observe(home, { subtree: true, childList: true, characterData: true })
    const account = query('#account-display-name')
    if (account) data.observe(account, { subtree: true, childList: true, characterData: true })
  }
  sync()
}
const auth = new MutationObserver(() => {
  if (!home?.isConnected) connect()
})
auth.observe(query('#inside') || body, { childList: true, subtree: true })
new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['class'] })
connect()
