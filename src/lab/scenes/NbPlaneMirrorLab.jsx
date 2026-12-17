import { useRef } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  CM, PM_CONCLUSION, snapU, isCoincident, recordRow, nextDockU,
} from './planeMirrorModel'
import {
  FONT, BS, drawTag, drawOutlinedText, drawDeskBackdrop,
  useNbCanvas, usePortrait, PartThumb,
} from './nbOpticsKit'

/**
 * NbPlaneMirrorLab — 平面镜成像特点 · Tab2「自己动手」
 * 左边实验场景（720×480 设计坐标，1 cm = 12 px）+ 右边器材台。
 *
 * 实物 1:1：薄玻璃板 10×13 cm、等大蜡烛 A/B 高 9.5 cm 直径 2.2 cm、光屏 10×13 cm、白纸 45×30 cm。
 * 流程：build（按顺序装 5 件：白纸→玻璃板→蜡烛 A→蜡烛 B→光屏）
 *      → measure（拖动 A 改变物距、拖 B 与像完全重合，记录 3 组 u 与 v）
 *      → verify（拖光屏到像的位置，光屏上承接不到像）
 *      → done（给出平面镜成像特点）。
 */

const AMBER = '#EF6C00'
const GREEN = '#2E7D32'

const DESK_Y = 96
const PAPER_FRONT = 160
const BASE_Y = 124
const GLASS_HALF = 7 /* 玻璃板在侧视里画 14 px 宽（薄玻璃 + 反光） */
const GLASS_TOP = BASE_Y - 13 * CM /* -32 */
const CANDLE_H = 9.5 * CM /* 114 */
const CANDLE_HW = 1.1 * CM /* 13.2 */
const SCREEN_W = 10 * CM /* 120 */
const SCREEN_H = 13 * CM /* 156 */
const SCREEN_PARK = 190 /* 光屏左边缘的停靠位置（屏面占 [x, x+120]） */
const SCREEN_MIN = 24
const SCREEN_MAX = 190
const B_MIN_CM = 0.8
const B_MAX_CM = 10
const B_START_CM = 3.5

const PART_ORDER = ['paper', 'glass', 'candleA', 'candleB', 'screen']
const PARTS = [
  { key: 'paper', name: '白纸', tip: '铺在桌面上，画有镜面位置线 MN 和 cm 刻度' },
  { key: 'glass', name: '薄玻璃板', tip: '10×13 cm 薄玻璃板，竖直立在白纸 MN 线上（代替平面镜）' },
  { key: 'candleA', name: '蜡烛 A', tip: '点燃的蜡烛（高 9.5 cm），放在玻璃板前' },
  { key: 'candleB', name: '蜡烛 B', tip: '与 A 完全相同的未点燃蜡烛，用来与 A 的像重合' },
  { key: 'screen', name: '光屏', tip: '10×13 cm 白色光屏，用来检验像的虚实' },
]
const PART_NAME = Object.fromEntries(PARTS.map(p => [p.key, p.name]))
const INIT_MSG = '先把器材按顺序装到左边实验桌上（白纸 → 薄玻璃板 → 蜡烛 A → 蜡烛 B → 光屏）。'

const PHASE_TITLE = {
  build: '① 按顺序装配器材',
  measure: '② 移动 B 与像重合，记录 u 与 v',
  verify: '③ 用光屏检验像的虚实',
  done: '✓ 平面镜成像特点',
}

const clampNum = (v, a, b) => Math.max(a, Math.min(b, v))
const snapB = cm => Math.round(cm * 10) / 10

function instCount(s) {
  return PART_ORDER.reduce((n, k) => n + (s.installed[k] ? 1 : 0), 0)
}

/* ================= 场景绘制 ================= */

function drawPaper(ctx) {
  ctx.save()
  /* 白纸（略带透视，45×30 cm） */
  ctx.beginPath()
  ctx.moveTo(-290, DESK_Y); ctx.lineTo(290, DESK_Y); ctx.lineTo(322, PAPER_FRONT); ctx.lineTo(-322, PAPER_FRONT)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, DESK_Y, 0, PAPER_FRONT)
  g.addColorStop(0, '#FBFAF6'); g.addColorStop(1, '#F2EFE7')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = 'rgba(166,156,136,0.65)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 白纸下沿薄影 */
  ctx.fillStyle = 'rgba(60,80,96,0.12)'
  ctx.fillRect(-322, PAPER_FRONT, 644, 2.4)
  /* 镜面位置线 MN */
  ctx.strokeStyle = 'rgba(70,80,92,0.72)'; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.moveTo(0, DESK_Y + 2); ctx.lineTo(0, PAPER_FRONT); ctx.stroke()
  ctx.fillStyle = '#5B6B7A'
  ctx.font = `800 9px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('M', 0, PAPER_FRONT - 4)
  /* 纸上 cm 刻度（沿前沿，每 1 cm 一小格，5 cm 加长并标数） */
  ctx.strokeStyle = 'rgba(90,104,118,0.75)'; ctx.lineWidth = 1.2
  for (let cm = -22; cm <= 22; cm++) {
    const x = cm * CM
    const big = cm % 5 === 0
    ctx.beginPath(); ctx.moveTo(x, PAPER_FRONT); ctx.lineTo(x, PAPER_FRONT + (big ? 6 : 3)); ctx.stroke()
    if (big && cm !== 0) {
      ctx.fillStyle = '#6B7B8A'
      ctx.font = `700 8px ${FONT}`
      ctx.fillText(String(Math.abs(cm)), x, PAPER_FRONT + 13)
    }
  }
  /* 原点处小字 0 */
  ctx.fillStyle = '#6B7B8A'; ctx.font = `700 8px ${FONT}`
  ctx.fillText('0', 0, PAPER_FRONT + 13)
  ctx.restore()
}

function flame(ctx, x, y, clock = 0, alpha = 1) {
  if (alpha <= 0.02) return
  ctx.save()
  ctx.globalAlpha *= alpha
  const dx = Math.sin(clock * 6.2 + x * 0.11) * 1.1
  const gl = ctx.createRadialGradient(x, y - 11, 0, x, y - 11, 40)
  gl.addColorStop(0, 'rgba(255,178,66,0.36)')
  gl.addColorStop(1, 'rgba(255,178,66,0)')
  ctx.fillStyle = gl
  ctx.beginPath(); ctx.arc(x, y - 11, 40, 0, Math.PI * 2); ctx.fill()
  const shape = s => {
    ctx.beginPath()
    ctx.moveTo(x, y + 2)
    ctx.bezierCurveTo(x + 9.5 * s, y - 4 * s, x + 8.4 * s, y - 19 * s, x + dx, y - 29 * s)
    ctx.bezierCurveTo(x - 8.4 * s, y - 19 * s, x - 9.5 * s, y - 4 * s, x, y + 2)
    ctx.closePath()
  }
  shape(1)
  const fg = ctx.createRadialGradient(x, y - 7, 1, x, y - 12, 26)
  fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.34, '#FFD54F'); fg.addColorStop(0.7, '#FF9800'); fg.addColorStop(1, '#FF6F3C')
  ctx.fillStyle = fg; ctx.fill()
  shape(0.5)
  ctx.fillStyle = 'rgba(255,252,230,0.92)'; ctx.fill()
  ctx.restore()
}

/** 写实蜡烛：x 为中心，蜡身高 9.5 cm、直径 2.2 cm；lit 点燃；ghost 为虚像（半透明虚线轮廓） */
function drawCandle(ctx, x, { lit = false, alpha = 1, ghost = false, clock = 0, scale = 1 } = {}) {
  if (alpha <= 0.02) return
  const hw = CANDLE_HW
  const h = CANDLE_H
  const by = BASE_Y
  const top = by - h
  ctx.save()
  ctx.globalAlpha *= alpha
  if (scale !== 1) {
    ctx.translate(x, by)
    ctx.scale(scale, scale)
    ctx.translate(-x, -by)
  }
  if (!ghost) {
    /* 接触阴影 */
    ctx.fillStyle = 'rgba(40,60,80,0.13)'
    ctx.beginPath(); ctx.ellipse(x, by + 4, 21, 5.2, 0, 0, Math.PI * 2); ctx.fill()
    /* 金属烛台底盘 */
    const bg = ctx.createLinearGradient(0, by - 2, 0, by + 9)
    bg.addColorStop(0, '#C7D0D6'); bg.addColorStop(0.45, '#7C8892'); bg.addColorStop(1, '#3C454D')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.roundRect(x - 19, by - 2, 38, 8, 4); ctx.fill()
    ctx.strokeStyle = 'rgba(28,36,44,0.85)'; ctx.lineWidth = 1.1; ctx.stroke()
    ctx.fillStyle = '#E9EEF1'
    ctx.beginPath(); ctx.ellipse(x, by - 1, 14, 3, 0, 0, Math.PI * 2); ctx.fill()
  }
  /* 蜡身（圆柱渐变） */
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0)
  g.addColorStop(0, '#DCC79F'); g.addColorStop(0.28, '#FFF7E4'); g.addColorStop(0.62, '#F6E8CB'); g.addColorStop(1, '#C9B186')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, top, hw * 2, h - 2, 4.5); ctx.fill()
  ctx.strokeStyle = 'rgba(146,122,84,0.62)'; ctx.lineWidth = 1.2; ctx.stroke()
  /* 圆柱高光条 */
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.beginPath(); ctx.roundRect(x - hw + 5.5, top + 8, 4.2, h - 24, 2.1); ctx.fill()
  /* 顶部（熔化的蜡面） */
  ctx.fillStyle = '#FFFBF0'
  ctx.beginPath(); ctx.ellipse(x, top + 1, hw, 4.2, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(150,126,88,0.65)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath(); ctx.ellipse(x, top + 2.2, hw - 4, 3, 0, 0, Math.PI * 2); ctx.fill()
  /* 蜡泪（两道流痕） */
  ctx.strokeStyle = 'rgba(255,250,235,0.92)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x - 6, top + 6); ctx.lineTo(x - 6, top + 20); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + 5, top + 5); ctx.lineTo(x + 5, top + 14); ctx.stroke()
  /* 烛芯 */
  ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top - 7); ctx.stroke()
  if (lit) flame(ctx, x, top - 6, clock)
  if (ghost) {
    ctx.setLineDash([5, 3.6])
    ctx.strokeStyle = 'rgba(84,116,138,0.9)'
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.roundRect(x - hw - 3.5, top - 36, hw * 2 + 7, h + 40, 7); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

/** 薄玻璃板（侧视：透明玻璃条 + 反光斜条 + 黑色支架底座） */
function drawGlass(ctx) {
  ctx.save()
  const bot = BASE_Y - 10
  const gh = bot - GLASS_TOP
  /* 支架底座 */
  const bg = ctx.createLinearGradient(0, BASE_Y - 12, 0, BASE_Y + 4)
  bg.addColorStop(0, '#5D666E'); bg.addColorStop(0.42, '#2C3238'); bg.addColorStop(1, '#13171B')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(-27, BASE_Y - 12, 54, 15, 3.5); ctx.fill()
  ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.fillStyle = '#8C979F'
  ctx.beginPath(); ctx.arc(-19, BASE_Y - 4.5, 1.9, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(19, BASE_Y - 4.5, 1.9, 0, Math.PI * 2); ctx.fill()
  /* 玻璃板 */
  const gg = ctx.createLinearGradient(0, GLASS_TOP, 0, bot)
  gg.addColorStop(0, 'rgba(212,236,247,0.86)')
  gg.addColorStop(0.45, 'rgba(238,249,253,0.50)')
  gg.addColorStop(1, 'rgba(196,226,240,0.78)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.roundRect(-GLASS_HALF, GLASS_TOP, GLASS_HALF * 2, gh, 2.5); ctx.fill()
  ctx.strokeStyle = 'rgba(80,124,148,0.95)'; ctx.lineWidth = 1.4; ctx.stroke()
  /* 反光斜条 */
  ctx.save()
  ctx.beginPath(); ctx.roundRect(-GLASS_HALF, GLASS_TOP, GLASS_HALF * 2, gh, 2.5); ctx.clip()
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2.8
  ctx.beginPath(); ctx.moveTo(-6, GLASS_TOP + 26); ctx.lineTo(6, GLASS_TOP + 56); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-6, GLASS_TOP + 82); ctx.lineTo(6, GLASS_TOP + 108); ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(-GLASS_HALF + 1, GLASS_TOP + 1.6); ctx.lineTo(GLASS_HALF - 1, GLASS_TOP + 1.6); ctx.stroke()
  ctx.restore()
}

/** 光屏（10×13 cm 白色屏板 + 支脚 + 顶手柄），不透明；x 为屏面左边缘（屏面占 [x, x+120]，像就在屏面上） */
function drawScreen(ctx, x, alpha = 1) {
  if (alpha <= 0.02) return
  const hw = SCREEN_W / 2
  const top = BASE_Y - SCREEN_H
  const cx = x + SCREEN_W / 2
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = 'rgba(40,60,80,0.13)'
  ctx.beginPath(); ctx.ellipse(cx, BASE_Y + 6, hw + 4, 5, 0, 0, Math.PI * 2); ctx.fill()
  /* 支脚 */
  ctx.fillStyle = '#2A3037'
  ctx.beginPath(); ctx.roundRect(x + 9, BASE_Y - 2, 18, 8.5, 2); ctx.fill()
  ctx.beginPath(); ctx.roundRect(x + SCREEN_W - 27, BASE_Y - 2, 18, 8.5, 2); ctx.fill()
  /* 屏板 */
  const g = ctx.createLinearGradient(0, top, 0, BASE_Y)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.55, '#F6F9FB'); g.addColorStop(1, '#E3EAF0')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x, top, SCREEN_W, SCREEN_H - 3, 4.5); ctx.fill()
  ctx.strokeStyle = '#98A6B1'; ctx.lineWidth = 1.7; ctx.stroke()
  ctx.strokeStyle = 'rgba(150,164,176,0.5)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(x + 6, top + 6, SCREEN_W - 12, SCREEN_H - 15, 2); ctx.stroke()
  /* 提手孔 */
  ctx.fillStyle = '#DCE4EA'
  ctx.beginPath(); ctx.roundRect(cx - 13, top + 10, 26, 5.5, 2.7); ctx.fill()
  ctx.strokeStyle = 'rgba(130,146,158,0.7)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.fillStyle = '#8C9BA6'
  ctx.font = `800 10px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('光屏', cx, top + 28)
  ctx.restore()
}

/** 虚位（build 阶段提示下一件器材装在哪里） */
function drawGhost(ctx, key, clock) {
  if (!key) return
  const a = 0.42 + 0.28 * Math.abs(Math.sin(clock * 3.4))
  ctx.save()
  ctx.strokeStyle = `rgba(230,126,20,${a})`
  ctx.fillStyle = `rgba(255,183,77,0.10)`
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  if (key === 'paper') {
    ctx.beginPath(); ctx.moveTo(-290, DESK_Y); ctx.lineTo(290, DESK_Y); ctx.lineTo(322, PAPER_FRONT); ctx.lineTo(-322, PAPER_FRONT); ctx.closePath()
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '白纸铺这里', 0, 128, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'glass') {
    ctx.beginPath(); ctx.roundRect(-GLASS_HALF - 4, GLASS_TOP, GLASS_HALF * 2 + 8, BASE_Y - GLASS_TOP, 4)
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '薄玻璃板立这里', 0, GLASS_TOP - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'candleA') {
    ctx.beginPath(); ctx.roundRect(-6 * CM - CANDLE_HW, BASE_Y - CANDLE_H, CANDLE_HW * 2, CANDLE_H, 5)
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '蜡烛 A', -6 * CM, BASE_Y - CANDLE_H - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'candleB') {
    ctx.beginPath(); ctx.roundRect(B_START_CM * CM - CANDLE_HW, BASE_Y - CANDLE_H, CANDLE_HW * 2, CANDLE_H, 5)
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '蜡烛 B', B_START_CM * CM, BASE_Y - CANDLE_H - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  } else if (key === 'screen') {
    ctx.beginPath(); ctx.roundRect(SCREEN_PARK, BASE_Y - SCREEN_H, SCREEN_W, SCREEN_H - 3, 5)
    ctx.fill(); ctx.stroke()
    drawOutlinedText(ctx, '光屏', SCREEN_PARK + SCREEN_W / 2, BASE_Y - SCREEN_H - 16, `rgba(180,96,10,${Math.min(1, a + 0.3)})`, { fs: 11 })
  }
  ctx.setLineDash([])
  ctx.restore()
}

/** 距离标注：u（橙）/ v（绿） */
function drawDim(ctx, x1, x2, y, color, label) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke()
  const tick = x => { ctx.beginPath(); ctx.moveTo(x, y - 5.5); ctx.lineTo(x, y + 5.5); ctx.stroke() }
  tick(x1); tick(x2)
  const head = (x, dir) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 6.6, y - 3.4); ctx.lineTo(x + dir * 6.6, y + 3.4); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
  }
  head(x1, 1); head(x2, -1)
  drawOutlinedText(ctx, label, (x1 + x2) / 2 + (x1 + x2 < 0 ? -12 : 12), y + 11.5, color, { fs: 9.8 })
  ctx.restore()
}

/* ================= 组件 ================= */

export default function NbPlaneMirrorLab() {
  const compact = useCompactUI()
  const portrait = usePortrait()
  const S_ = useRef({
    phase: 'build',
    installed: { paper: false, glass: false, candleA: false, candleB: false, screen: false },
    buildMsg: INIT_MSG,
    uA: 6, /* 物距（cm），2~8，0.5 一档 */
    bPos: B_START_CM, /* 蜡烛 B 到玻璃板的距离（cm，镜后为正） */
    screenX: SCREEN_PARK,
    rows: [],
    drag: null,
    clock: 0,
  })

  const keyFn = s => `${s.phase}|${Math.round(s.uA * 10)}|${Math.round(s.bPos * 10)}|${Math.round(s.screenX)}|${s.rows.length}|${PART_ORDER.map(k => (s.installed[k] ? 1 : 0)).join('')}|${s.buildMsg}`
  const { canvasRef, bump, toDesign } = useNbCanvas(S_, draw, keyFn)

  /* ---------- 判定辅助 ---------- */
  const imageX = s => s.uA * CM
  const matchedOf = s => isCoincident(s.bPos, s.uA)
  const recordedOf = s => s.rows.some(r => Math.abs(r.u - s.uA) < 0.01)

  function install(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const nextPart = PART_ORDER.find(k => !s.installed[k])
    if (key !== nextPart) {
      s.buildMsg = `先装「${PART_NAME[nextPart]}」：器材要按顺序一件一件装到左边实验桌上。`
      bump()
      return
    }
    s.installed[key] = true
    if (key === 'candleA') {
      s.buildMsg = '点燃的蜡烛 A 放好了，玻璃板后出现了烛焰的像 A′。接着装与它完全相同的未点燃蜡烛 B。'
    } else if (key === 'candleB') {
      s.buildMsg = '蜡烛 B 放好了（不点燃）。再装上光屏，器材就齐了。'
    } else if (key === 'paper') {
      s.buildMsg = '白纸铺好了，纸上印有镜面位置线 MN 和 cm 刻度。接着把薄玻璃板竖直立在 MN 上。'
    } else if (key === 'glass') {
      s.buildMsg = '薄玻璃板立好了——它既能反射成像，又能透光看到后面的蜡烛。接着放蜡烛 A。'
    } else if (key === 'screen') {
      s.buildMsg = '器材装齐了！拖动未点燃的蜡烛 B，直到它与 A 的像完全重合（先不用管光屏）。'
    }
    if (PART_ORDER.every(k => s.installed[k])) {
      s.phase = 'measure'
      s.uA = 6
      s.bPos = B_START_CM
      s.buildMsg = '器材装齐了！拖动未点燃的蜡烛 B，直到它与 A 的像完全重合（先不用管光屏）。'
    }
    bump()
  }

  function record() {
    const s = S_.current
    if (s.phase !== 'measure' || s.drag) return
    if (!matchedOf(s)) {
      s.buildMsg = '蜡烛 B 还没有与 A 的像完全重合，不能记录。继续拖动 B，直到它与像重合。'
      bump(); return
    }
    if (recordedOf(s)) return
    const row = recordRow(s.rows.length + 1, s.uA)
    s.rows.push(row)
    if (s.rows.length >= 3) {
      s.phase = 'verify'
      s.screenX = SCREEN_PARK
      s.buildMsg = `✓ 三组数据都是 v = u！最后一步：把光屏拖到玻璃板后像的位置（约 ${row.u.toFixed(1)} cm 处），正对像，看光屏上能不能承接像。`
    } else {
      const next = nextDockU(s.rows)
      s.buildMsg = `✓ 已记录第 ${row.no} 组：u = v = ${row.u.toFixed(1)} cm。把蜡烛 A 换个位置${next ? `（如 ${next.toFixed(1)} cm）` : ''}，像的位置也跟着变，再拖 B 与像重合，记录下一组。`
    }
    bump()
  }

  function reset() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { paper: false, glass: false, candleA: false, candleB: false, screen: false }
    s.buildMsg = INIT_MSG
    s.uA = 6
    s.bPos = B_START_CM
    s.screenX = SCREEN_PARK
    s.rows = []
    s.drag = null
    bump()
  }

  /* ---------- 指针交互 ---------- */
  function hitCandleA(p, s) { return Math.abs(p.x + s.uA * CM) < 26 && p.y > BASE_Y - CANDLE_H - 30 && p.y < BASE_Y + 14 }
  function hitCandleB(p, s) { return Math.abs(p.x - s.bPos * CM) < 26 && p.y > BASE_Y - CANDLE_H - 12 && p.y < BASE_Y + 14 }
  function hitScreen(p, s) { return p.x > s.screenX - 8 && p.x < s.screenX + SCREEN_W + 8 && p.y > BASE_Y - SCREEN_H - 10 && p.y < BASE_Y + 16 }

  function onDown(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (s.phase === 'measure') {
      if (hitCandleB(p, s)) {
        s.drag = { type: 'B' }
        ev.preventDefault()
        return
      }
      if (hitCandleA(p, s)) {
        s.drag = { type: 'A' }
        ev.preventDefault()
        return
      }
    } else if (s.phase === 'verify' && hitScreen(p, s)) {
      s.drag = { type: 'screen', gx: p.x - s.screenX }
      ev.preventDefault()
    }
  }

  function onMove(ev) {
    const s = S_.current
    const p = toDesign(ev)
    if (!s.drag) {
      const c = canvasRef.current
      if (c) {
        let cur = 'default'
        if (s.phase === 'measure' && (hitCandleA(p, s) || hitCandleB(p, s))) cur = 'grab'
        if (s.phase === 'verify' && hitScreen(p, s)) cur = 'grab'
        c.style.cursor = cur
      }
      return
    }
    if (s.drag.type === 'B') {
      s.bPos = snapB(clampNum(p.x / CM, B_MIN_CM, B_MAX_CM))
      ev.preventDefault()
    } else if (s.drag.type === 'A') {
      s.uA = snapU(Math.abs(p.x) / CM)
      ev.preventDefault()
    } else if (s.drag.type === 'screen') {
      s.screenX = clampNum(p.x - (s.drag.gx || 0), SCREEN_MIN, SCREEN_MAX)
      ev.preventDefault()
    }
  }

  function onUp() {
    const s = S_.current
    if (!s.drag) return
    const type = s.drag.type
    s.drag = null
    if (type === 'B') {
      if (matchedOf(s)) {
        s.bPos = s.uA
        if (s.phase === 'measure') {
          s.buildMsg = recordedOf(s)
            ? `B 与 A 的像完全重合！这一组 u = v = ${s.uA.toFixed(1)} cm 已经记过了——把蜡烛 A 换个位置再测。`
            : `完全重合！说明像与物大小相等。点「记录这一组数据」把 u = v = ${s.uA.toFixed(1)} cm 记下来。`
        }
      } else {
        s.buildMsg = `还没重合：从 A 一侧看去，B 要和 A 的像完全重合才算数（像在玻璃板后 ${s.uA.toFixed(1)} cm 处）。`
      }
    } else if (type === 'A') {
      if (matchedOf(s)) {
        s.buildMsg = `蜡烛 A 移到了 u = ${s.uA.toFixed(1)} cm，像也移到了 ${s.uA.toFixed(1)} cm 处，B 恰好还重合着——直接点记录。`
      } else if (s.phase === 'measure') {
        s.buildMsg = `蜡烛 A 移到了 u = ${s.uA.toFixed(1)} cm，像也到了玻璃板后 ${s.uA.toFixed(1)} cm 处。拖动蜡烛 B 与像重新重合。`
      }
    } else if (type === 'screen' && s.phase === 'verify') {
      const imgX = imageX(s)
      if (Math.abs(s.screenX - imgX) <= 10) {
        s.screenX = imgX
        s.phase = 'done'
        s.buildMsg = '光屏上什么也没有！平面镜所成的像不是由实际光线会聚而成的，不能用光屏承接——是虚像。'
      } else {
        s.buildMsg = `把光屏移到玻璃板后像的位置（${s.uA.toFixed(1)} cm 处），正对着像，直接看光屏表面有没有像。`
      }
    }
    bump()
  }

  function onLeave() {
    const c = canvasRef.current
    if (c) c.style.cursor = 'default'
  }

  /* ================= 绘制 ================= */
  function draw(ctx, R, s) {
    const W = R.W
    const H = R.H
    ctx.fillStyle = '#F5F9FC'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2, H / 2)

    drawDeskBackdrop(ctx, W, H, DESK_Y)

    const inst = s.installed
    const cnt = instCount(s)

    /* 空桌引导 */
    if (s.phase === 'build' && cnt === 0) {
      ctx.save()
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.font = `800 15px ${FONT}`
      ctx.fillStyle = '#607D8B'
      ctx.fillText('实验桌上还没有器材', 0, -52)
      ctx.font = `600 11px ${FONT}`
      ctx.fillStyle = '#90A4AE'
      ctx.fillText('点右侧「器材台」的卡片，把器材一件件装到左边场景', 0, -28)
      ctx.restore()
    }

    if (inst.paper) drawPaper(ctx)

    const imgX = imageX(s)
    const matched = matchedOf(s)

    /* 像 A′、蜡烛 B（不点燃）、蜡烛 A（点燃）：光屏挡到像的位置时，像与 B 被不透明光屏遮住 */
    const blocked = inst.screen && s.screenX <= imgX + 14 && s.screenX + SCREEN_W >= imgX + 14
    if (inst.candleA && inst.glass && !blocked) {
      drawCandle(ctx, imgX, { lit: true, alpha: 0.5, ghost: true, clock: s.clock })
    }
    if (inst.candleB && !blocked) drawCandle(ctx, s.bPos * CM, { lit: false })
    if (inst.candleA) drawCandle(ctx, -s.uA * CM, { lit: true, clock: s.clock })
    /* 光屏（屏面左边缘在 s.screenX，屏面占 [screenX, screenX+120]，像就在屏面上） */
    if (inst.screen) drawScreen(ctx, s.screenX)
    /* 玻璃板 */
    if (inst.glass) drawGlass(ctx)

    /* build 阶段下一件器材虚位 */
    if (s.phase === 'build') {
      const nextPart = PART_ORDER.find(k => !inst[k])
      drawGhost(ctx, nextPart, s.clock)
    }

    /* 距离标注 u / v（装好玻璃板与蜡烛 A 后） */
    if (inst.candleA && inst.glass && s.phase !== 'build') {
      const y = BASE_Y + 18
      drawDim(ctx, -s.uA * CM, 0, y, AMBER, `u = ${s.uA.toFixed(1)} cm`)
      drawDim(ctx, 0, s.uA * CM, y, GREEN, `v = ${s.uA.toFixed(1)} cm`)
    }

    /* 标注文字 */
    if (inst.candleA) drawOutlinedText(ctx, 'A', -s.uA * CM - 24, BASE_Y - 72, '#37474F', { fs: 12 })
    if (inst.candleB && !blocked) drawOutlinedText(ctx, 'B', s.bPos * CM + 24, BASE_Y - 72, '#37474F', { fs: 12 })
    if (inst.candleA && inst.glass && !matched && !blocked && s.phase !== 'build') {
      drawOutlinedText(ctx, '像 A′', imgX + 44, BASE_Y - 128, '#55778A', { fs: 10.5 })
    }
    if (inst.glass) drawOutlinedText(ctx, '薄玻璃板', 0, GLASS_TOP - 14, '#3B5468', { fs: 10.5 })

    /* 连线 AA′ ⊥ MN（B 与像重合后显示） */
    if (inst.candleB && matched && s.phase !== 'build') {
      const y = BASE_Y - 62
      ctx.save()
      ctx.strokeStyle = '#39536B'; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4])
      ctx.beginPath(); ctx.moveTo(-s.uA * CM, y); ctx.lineTo(s.uA * CM, y); ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath(); ctx.moveTo(11, y); ctx.lineTo(11, y - 11); ctx.lineTo(0, y - 11); ctx.stroke()
      ctx.restore()
      if (s.phase === 'measure') {
        chip(ctx, 0, -54, 158, 24, 'B 与 A 的像完全重合 ✓', {
          fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.8,
        })
      }
    }

    /* verify / done 阶段的画布提示 */
    const screenNear = Math.abs(s.screenX - imgX) <= 10
    const screenMid = imgX + SCREEN_W / 2
    if (s.phase === 'verify') {
      if (screenNear) {
        chip(ctx, screenMid, -56, 138, 24, '光屏上承接不到像', {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.8,
        })
      } else if (s.screenX > 150) {
        chip(ctx, 0, -56, 216, 24, `按住光屏，把它拖到像的位置（${s.uA.toFixed(1)} cm 处）`, {
          fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.8,
        })
      }
    }
    if (s.phase === 'done') {
      chip(ctx, screenMid, -56, 148, 24, '光屏上没有像 → 虚像', {
        fill: '#EDE7F6', stroke: '#B39DDB', color: '#4527A0', fs: 9.8,
      })
    }

    /* 顶部标签 */
    drawTag(ctx, -282, -226, PHASE_TITLE[s.phase], {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })
    const readText = s.phase === 'build'
      ? `器材 ${cnt}/5`
      : `u = ${s.uA.toFixed(1)} cm   v = ${s.uA.toFixed(1)} cm   ${matched ? 'B 与像重合 ✓' : 'B 未重合'}`
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const rw = ctx.measureText(readText).width + 22
    ctx.restore()
    drawTag(ctx, 348 - rw, -226, readText, {
      bg: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.5)', color: '#37474F', fs: 10.5, h: 24,
    })

    /* 底部提示 */
    const cText = chipShort(s)
    ctx.save()
    ctx.font = `800 10.5px ${FONT}`
    const cw = Math.min(688, ctx.measureText(cText).width + 30)
    ctx.restore()
    chip(ctx, 0, 214, cw, 25, cText, {
      fill: 'rgba(255,255,255,0.95)',
      stroke: s.phase === 'done' ? 'rgba(46,125,50,0.6)' : 'rgba(120,144,156,0.45)',
      color: s.phase === 'done' ? '#1B5E20' : '#37474F',
      fs: 10.5,
    })

    ctx.restore()
  }

  function chipShort(s) {
    if (s.phase === 'build') return `${s.buildMsg}`
    const matched = matchedOf(s)
    if (s.phase === 'measure') {
      if (s.drag) return s.drag.type === 'B' ? '左右拖动蜡烛 B，直到与 A 的像完全重合' : '拖动蜡烛 A 改变物距，像随之对称移动'
      if (matched) {
        return recordedOf(s)
          ? `这一组 u = v = ${s.uA.toFixed(1)} cm 已记录 · 拖动 A 换个位置再测`
          : `已重合 · 点右侧「记录这一组数据」记下 u = v = ${s.uA.toFixed(1)} cm`
      }
      if (s.rows.length > 0) return '拖动蜡烛 A 换位置 → 再拖蜡烛 B 与像完全重合'
      return '拖动未点燃的蜡烛 B（或先拖 A 换物距），直到 B 与 A 的像完全重合'
    }
    if (s.phase === 'verify') {
      return Math.abs(s.screenX - imageX(s)) <= 10
        ? '光屏上承接不到像——松开手看看'
        : `按住光屏，把它拖到玻璃板后 ${s.uA.toFixed(1)} cm 处像的位置（让屏面正对像）`
    }
    return '光屏上承接不到像 → 平面镜所成的像是虚像'
  }

  /* ================= 右侧器材台 ================= */
  const s = S_.current
  const inst = s.installed
  const nextPart = PART_ORDER.find(k => !inst[k])
  const matched = matchedOf(s)
  const recorded = recordedOf(s)
  const recordDisabled = !!s.drag || !matched || recorded

  const phaseColor = { build: AMBER, measure: '#1565C0', verify: '#AD4E00', done: GREEN }[s.phase]
  const statusHead = {
    build: `① 装配器材（${instCount(s)}/5）`,
    measure: '② 移动 B 与像重合，记录数据',
    verify: '③ 用光屏检验虚像',
    done: '✓ 实验完成',
  }[s.phase]

  const recordLabel = !matched
    ? (compact ? '🕯 先让 B 与像重合' : '🕯 先让蜡烛 B 与 A 的像重合')
    : recorded
      ? (compact ? `✓ ${s.uA.toFixed(1)} cm 已记录` : `✓ 这一组（u = v = ${s.uA.toFixed(1)} cm）已记录`)
      : (compact
        ? `📌 记录这一组数据（${s.uA.toFixed(1)} cm）`
        : `📌 记录这一组数据（u = v = ${s.uA.toFixed(1)} cm）`)

  const readCards = [
    { label: '物距 u', value: `${s.uA.toFixed(1)} cm`, color: AMBER },
    { label: '像距 v', value: `${s.uA.toFixed(1)} cm`, color: GREEN },
    { label: compact ? 'B/像' : 'B 与像', value: matched ? '重合 ✓' : '未重合', color: matched ? GREEN : '#C62828' },
  ]

  return (
    <div className="pmr" style={{ ...BS.wrap, ...(compact && portrait ? BS.wrapStack : null) }}>
      <div className="pmr-canvas" style={{ ...BS.pane, ...(compact && portrait ? BS.paneStack : null) }}>
        <div style={BS.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={BS.canvas}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
          />
        </div>
      </div>

      <aside
        className="pmr-bench"
        style={{ ...BS.bench, ...(compact ? (portrait ? BS.benchStack : BS.benchCompact) : null) }}
      >
        <div style={BS.benchHead}>
          <span style={{ ...BS.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...BS.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {compact ? '点卡片装到左边' : '点卡片，装到左边场景'}
          </span>
        </div>

        <div style={{ ...BS.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {PARTS.map(p => {
            const on = !!inst[p.key]
            const isNext = !on && p.key === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? BS.palCardOnSmall : BS.palCardSmall)
              : (on ? BS.palCardOn : BS.palCard)
            return (
              <button
                key={p.key}
                type="button"
                data-part={p.key}
                className={`pmr-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? BS.palCardNext : null) }}
                onClick={() => install(p.key)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={p.key} small={compact && !portrait} draw={drawThumb} />
                <span style={BS.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...BS.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: phaseColor, fontSize: compact ? 10.5 : 11 }}>{statusHead}</b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.buildMsg}</span>
        </div>

        {s.phase === 'measure' && (
          <button
            type="button"
            className="pmr-record"
            style={{ ...BS.primary, ...(recordDisabled ? BS.primaryBusy : null), ...(compact ? { fontSize: 10.5, padding: '6px 3px' } : null) }}
            disabled={recordDisabled}
            onClick={record}
          >
            {recordLabel}
          </button>
        )}

        {s.phase !== 'build' && (
          <div style={BS.readRow}>
            {readCards.map(c => (
              <div key={c.label} style={{ ...BS.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                <span>{c.label}</span>
                <b style={{ color: c.color, fontSize: compact ? 10.5 : 12.5 }}>{c.value}</b>
              </div>
            ))}
          </div>
        )}

        {s.phase !== 'build' && (
          <div style={BS.tableBox}>
            <div style={BS.tableTitle}>📒 数据记录（至少 3 组）</div>
            <table style={{ ...BS.table, ...(compact ? { fontSize: 9.5 } : null) }}>
              <thead>
                <tr>
                  <th style={BS.th}>#</th>
                  <th style={BS.th}>物距 u</th>
                  <th style={BS.th}>像距 v</th>
                  {!compact && <th style={BS.th}>比较</th>}
                </tr>
              </thead>
              <tbody>
                {s.rows.length === 0 && (
                  <tr>
                    <td colSpan={compact ? 3 : 4} style={BS.tdEmpty}>
                      还没有数据：拖 B 与像完全重合 → 点「记录这一组数据」
                    </td>
                  </tr>
                )}
                {s.rows.map(r => (
                  <tr key={r.no}>
                    <td style={BS.td}>{r.no}</td>
                    <td style={{ ...BS.td, color: AMBER, fontWeight: 700 }}>{r.u.toFixed(1)} cm</td>
                    <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>{r.v.toFixed(1)} cm</td>
                    {!compact && <td style={{ ...BS.td, color: GREEN, fontWeight: 700 }}>u = v ✓</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {s.phase === 'done' && (
          <div style={BS.conclusion} data-role="conclusion">
            <b style={{ color: GREEN }}>结论：</b>{PM_CONCLUSION}
          </div>
        )}

        <button type="button" className="pmr-reset" style={BS.resetBtn} onClick={reset}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 器材台缩略图（96×44） ================= */
function drawThumb(ctx, kind) {
  ctx.save()
  if (kind === 'paper') {
    ctx.beginPath(); ctx.moveTo(10, 12); ctx.lineTo(86, 12); ctx.lineTo(90, 34); ctx.lineTo(6, 34); ctx.closePath()
    ctx.fillStyle = '#FBFAF6'; ctx.fill()
    ctx.strokeStyle = 'rgba(150,140,120,0.8)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(90,100,112,0.8)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(48, 13); ctx.lineTo(48, 33); ctx.stroke()
    for (let i = 0; i <= 10; i++) {
      const x = 12 + i * 7.2
      ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, 34 - (i % 5 === 0 ? 4 : 2.4)); ctx.stroke()
    }
  } else if (kind === 'glass') {
    const g = ctx.createLinearGradient(0, 4, 0, 38)
    g.addColorStop(0, 'rgba(212,236,247,0.9)'); g.addColorStop(0.5, 'rgba(238,249,253,0.55)'); g.addColorStop(1, 'rgba(196,226,240,0.85)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(42, 4, 12, 34, 2); ctx.fill()
    ctx.strokeStyle = 'rgba(80,124,148,0.95)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(44, 12); ctx.lineTo(52, 22); ctx.stroke()
    ctx.fillStyle = '#2C3238'
    ctx.beginPath(); ctx.roundRect(32, 34, 32, 7, 2); ctx.fill()
  } else if (kind === 'candleA' || kind === 'candleB') {
    const lit = kind === 'candleA'
    const g = ctx.createLinearGradient(39, 0, 57, 0)
    g.addColorStop(0, '#DCC79F'); g.addColorStop(0.3, '#FFF7E4'); g.addColorStop(1, '#C9B186')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(40, 14, 16, 24, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(146,122,84,0.7)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#FFFBF0'
    ctx.beginPath(); ctx.ellipse(48, 15, 8, 2.6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#3A2F26'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(48, 14); ctx.lineTo(48, 10); ctx.stroke()
    if (lit) {
      const fg = ctx.createRadialGradient(48, 9, 0.5, 48, 7, 9)
      fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.45, '#FFD54F'); fg.addColorStop(1, '#FF7043')
      ctx.fillStyle = fg
      ctx.beginPath(); ctx.moveTo(48, 12); ctx.bezierCurveTo(55, 9, 53, 3, 48, 1); ctx.bezierCurveTo(43, 3, 41, 9, 48, 12); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = '#5D666E'
    ctx.beginPath(); ctx.roundRect(35, 36, 26, 4.5, 2); ctx.fill()
  } else if (kind === 'screen') {
    ctx.fillStyle = '#2A3037'
    ctx.beginPath(); ctx.roundRect(28, 36, 8, 4, 1.5); ctx.fill()
    ctx.beginPath(); ctx.roundRect(60, 36, 8, 4, 1.5); ctx.fill()
    const g = ctx.createLinearGradient(0, 5, 0, 37)
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E3EAF0')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(26, 5, 44, 32, 2.5); ctx.fill()
    ctx.strokeStyle = '#98A6B1'; ctx.lineWidth = 1.3; ctx.stroke()
    ctx.fillStyle = '#8C9BA6'; ctx.font = `800 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('光屏', 48, 21)
  }
  ctx.restore()
}