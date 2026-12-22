/**
 * 手机紧凑态：把各场景右侧的数据/说明栏（.scene-side）折叠成一颗小药丸，
 * 免得它霸占画布宽度、把场景挤成一条缝。桌面与平板完全不生效。
 *
 * 只做「折叠 + 展开」两件事，不改场景本身的结构与样式，
 * 场景卸载时自动清理残留的按钮。
 */

const isCompact = () => typeof window !== 'undefined'
  && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  && (window.innerWidth <= 700 || window.innerHeight <= 560)

const isForced = () => document.documentElement.classList.contains('force-landscape')

let observer = null
let timer = 0

function ensureHost() {
  let host = document.querySelector('.mp-chips')
  if (host) return host
  host = document.createElement('div')
  host.className = 'mp-chips'
  document.body.appendChild(host)
  return host
}

function togglePanel(panel, btn) {
  const hidden = panel.dataset.mpCollapsed === '1'
  if (hidden) {
    panel.dataset.mpCollapsed = '0'
    panel.style.removeProperty('display')
    btn.textContent = '✕ 收起'
  } else {
    panel.dataset.mpCollapsed = '1'
    panel.style.setProperty('display', 'none', 'important')
    btn.textContent = panel.classList.contains('mp-params') ? '⚙ 参数' : '📊 数据'
  }
}

function scan() {
  window.__mzScanCount = (window.__mzScanCount || 0) + 1
  if (!isCompact() || !isForced()) return
  const host = ensureHost()
  if (!host) return
  // 力学 Tab1 的右侧知识栏（data-mp-keep="1"）在旋转舞台下走紧凑并排布局，
  // 不能再折成药丸：折了以后手机上就只剩画布，看不到右侧的步骤/注意事项/结论。
  const panels = [...document.querySelectorAll('.scene-side:not([data-mp-keep="1"]), .mp-params')]
  const floats = findFloatingCards()

  // 清理已经不在页面上的按钮（以及已经标记为保留显示的按钮）
  ;[...host.children].forEach((btn) => {
    if (!btn.dataset.mpFor) return
    const panel = document.querySelector(`[data-mp-id="${btn.dataset.mpFor}"]`)
    if (!panel || panel.dataset.mpKeep === '1') {
      if (panel && panel.dataset.mpCollapsed === '1') {
        panel.dataset.mpCollapsed = '0'
        panel.style.removeProperty('display')
      }
      btn.remove()
    }
  })

  panels.forEach((panel, i) => {
    if (panel.parentElement && panel.parentElement.closest('.scene-side')) return
    if (!panel.dataset.mpId) panel.dataset.mpId = `s${Date.now()}_${i}`
    const id = panel.dataset.mpId
    if (panel.dataset.mpReady === '1') return
    panel.dataset.mpReady = '1'
    // 默认折叠，给画布让出宽度
    panel.dataset.mpCollapsed = '1'
    panel.style.setProperty('display', 'none', 'important')

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'mp-chip'
    btn.dataset.mpFor = id
    btn.textContent = panel.classList.contains('mp-params') ? '⚙ 参数' : '📊 数据'
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      togglePanel(panel, btn)
    })
    host.appendChild(btn)
  })

  floats.forEach((el) => {
    if (el.dataset.mpReady === '1') return
    el.dataset.mpReady = '1'
    el.dataset.mpId = `f${Date.now()}_${Math.round(Math.random() * 1e4)}`
    el.dataset.mpCollapsed = '1'
    el.style.setProperty('display', 'none', 'important')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'mp-chip'
    btn.dataset.mpFor = el.dataset.mpId
    btn.textContent = '📋 记录'
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const collapsed = el.dataset.mpCollapsed === '1'
      if (collapsed) {
        el.dataset.mpCollapsed = '0'
        el.style.removeProperty('display')
        btn.textContent = '✕ 收起'
      } else {
        el.dataset.mpCollapsed = '1'
        el.style.setProperty('display', 'none', 'important')
        btn.textContent = '📋 记录'
      }
    })
    host.appendChild(btn)
  })
}

/** 场景里浮在画布上的「数据/记录」卡片：手机上默认收起，点药丸再看 */
const FLOAT_KEYWORDS = /实验数据|数据记录|记录表|实验记录|数据表/
const seenOnce = new WeakSet()

function findFloatingCards() {
  const canvas = document.querySelector('canvas')
  const cr = canvas ? canvas.getBoundingClientRect() : null
  if (!cr) return []
  const canvasArea = Math.max(1, cr.width * cr.height)
  const out = []
  document.querySelectorAll('#root div').forEach((el) => {
    if (el.dataset.mpReady === '1') return
    if (el.contains(canvas)) return
    if (el.children.length > 24) return
    const st = getComputedStyle(el)
    if (st.position !== 'absolute' && st.position !== 'fixed') return
    const txt = (el.textContent || '').slice(0, 60)
    if (!FLOAT_KEYWORDS.test(txt)) return
    const r = el.getBoundingClientRect()
    if (r.width < 120 || r.height < 60) return
    const ix = Math.max(0, Math.min(cr.right, r.right) - Math.max(cr.left, r.left))
    const iy = Math.max(0, Math.min(cr.bottom, r.bottom) - Math.max(cr.top, r.top))
    if ((ix * iy) / canvasArea < 0.15) return
    // 二次确认：连扫两次都还在，才认定是常驻面板（避免误伤弹窗）
    if (!seenOnce.has(el)) { seenOnce.add(el); return }
    out.push(el)
  })
  return out
}

// 场景动画会高频触发 DOM 变更，必须用节流而不是防抖，否则 scan 永远被推迟
function schedule() {
  if (timer) return
  timer = setTimeout(() => { timer = 0; scan() }, 300)
}

export function installMobilePanels() {
  if (typeof window === 'undefined') return
  if (window.__mzPanels) return
  const attach = () => {
    const root = document.getElementById('root')
    if (!root) return false
    observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, subtree: true })
    window.addEventListener('resize', schedule)
    // 场景切换后 React 可能整棵替换，定时补扫一遍最稳
    setInterval(schedule, 1200)
    schedule()
    window.__mzPanels = true
    return true
  }
  if (attach()) return
  let n = 0
  const t = setInterval(() => { if (attach() || ++n > 100) clearInterval(t) }, 100)
}







