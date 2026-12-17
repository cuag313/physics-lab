import OpticsStepDemo from './OpticsStepDemo'
import NbPlaneMirrorLab from './NbPlaneMirrorLab'
import { chip } from './brownianRig'

/**
 * PlaneMirrorImageScene — 平面镜成像特点（人教版八年级上册 第四章第 3 节）
 *
 * Tab1 实验演示（620×380，四步，1 cm = 9 px）：
 *   ① 立薄玻璃板，点燃蜡烛 A → 玻璃板后出现烛焰的像 A′；
 *   ② 拿未点燃的等大蜡烛 B 在板后移动，直到与 A 的像完全重合 → 像与物等大；
 *   ③ 记下 A、B 位置：u = v = 6.0 cm，AA′ ⊥ 镜面，像与物关于镜面对称；
 *   ④ 把光屏放到像的位置承接不到像，撤走光屏像仍在 → 虚像。
 * Tab2 自己动手：NbPlaneMirrorLab（左实验场景 + 右器材台）。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'
const AMBER = '#EF6C00'
const GREEN = '#2E7D32'
const NAVY = '#39536B'

const DUR = [2.0, 2.6, 2.4, 2.9]

const STEPS = [
  { short: '① 看像', name: '① 立玻璃板，看蜡烛 A 的像' },
  { short: '② 移动 B', name: '② 移动蜡烛 B，与像完全重合' },
  { short: '③ 记位置', name: '③ 记录位置，比较物距与像距' },
  { short: '④ 光屏检验', name: '④ 用光屏检验像的虚实' },
]

const STEP_GUIDE = {
  0: [
    '在水平桌面上铺一张白纸，把薄玻璃板竖直立在白纸中央，在纸上画出玻璃板的位置线 MN。',
    '点燃蜡烛 A 放在玻璃板前（物距 u = 6.0 cm），透过玻璃板观察，玻璃板后出现了烛焰的像 A′。',
    '玻璃板既能反射光成像，又能透光看到板后的物体——用玻璃板代替平面镜，是为了便于确定像的位置。',
  ],
  1: [
    '拿一支与 A 完全相同的蜡烛 B（不点燃），放在玻璃板后。',
    '从玻璃板前不同位置观察，左右（前后）移动蜡烛 B，直到它与 A 的像完全重合。',
    'B 与像完全重合 → 像与物大小相等；B 没有点燃却“亮”了，因为它的位置正好是像的位置。',
  ],
  2: [
    '在白纸上记下蜡烛 A 和 B 的位置（即像的位置），用直线连接这两个位置点。',
    '量出 A 到镜面的距离 u = 6.0 cm，B（像）到镜面的距离 v = 6.0 cm：u = v。',
    '连线 AA′ 与镜面垂直。像与物关于镜面对称：等大、等距、连线垂直于镜面。',
  ],
  3: [
    '把一块白色光屏竖直放在玻璃板后像的位置（不透过玻璃板，直接看光屏）。',
    '光屏上承接不到烛焰的像 → 像不是由实际光线会聚成的。',
    '撤走光屏，从玻璃板前仍能看到像 → 平面镜所成的像是虚像，由反射光线的反向延长线会聚而成。',
  ],
}

const STEP_NOTES = {
  0: [
    '玻璃板要薄且竖直：太厚会看到前、后两个反射面各成一个像。',
    '蜡烛 A 点燃，蜡烛 B 不点燃，两支蜡烛必须完全相同。',
    '实验环境要暗一些，现象才明显；注意不要让烛火靠近纸张和衣袖。',
  ],
  1: [
    '眼睛要从蜡烛 A 的一侧透过玻璃板观察。',
    '移动 B 时要前后左右调整，直到从各角度看都与像完全重合。',
    '判断“完全重合”就是判断“像与物等大”——这里用了等效替代法。',
  ],
  2: [
    '位置点要记在蜡烛底座的中心处，不能记在蜡烛边缘。',
    '连线 AA′ 与镜面 MN 垂直，像与物到镜面的距离相等。',
    '改变蜡烛 A 的位置多测几组，结论仍然相同：多次测量找普遍规律。',
  ],
  3: [
    '光屏要放在玻璃板后，直接观察光屏表面，不能透过玻璃板看。',
    '光屏上承接不到像，说明像不是实际光线会聚而成的。',
    '实像是实际光线会聚而成、能被光屏承接；虚像不能。',
  ],
}

const CONCLUSIONS = {
  0: '玻璃板后出现了与烛焰完全相同的像 A′；玻璃板既能反射光成像，又能透光，便于确定像的位置。',
  1: '未点燃的等大蜡烛 B 与 A 的像完全重合 → 像与物大小相等（等效替代法）。',
  2: 'u = v = 6.0 cm，AA′ ⊥ MN → 像到镜面的距离等于物到镜面的距离，像与物的连线与镜面垂直，像与物关于镜面对称。',
  3: '光屏上承接不到像，撤走光屏像仍在 → 平面镜所成的像是虚像。',
}

const LESSON = {
  purpose: '探究平面镜成像时，像与物的大小关系、像到镜面的距离与物到镜面的距离关系，以及像的虚实。',
  principle: '平面镜成的像由反射光线的反向延长线会聚而成，是虚像。用薄玻璃板代替平面镜，既能反射成像，又能透过玻璃板看到板后的蜡烛 B；用与 A 完全相同的未点燃蜡烛 B 与像重合，等效替代出像的位置和大小，再比较物距 u 与像距 v。',
  apparatus: '薄玻璃板（约 10 cm × 13 cm）及支架、两支完全相同的蜡烛（约 9.5 cm）、白纸、光屏、铅笔、刻度尺。',
}

const HANDS_ON = {
  task: '点右侧器材台，按顺序把白纸、薄玻璃板、蜡烛 A、蜡烛 B、光屏装到左边实验桌 → 拖动蜡烛 B 与 A 的像完全重合 → 再改变蜡烛 A 的位置，再重合一次、记录三组 u 与 v → 拖动光屏到像的位置，看光屏上能否承接像，归纳平面镜成像特点。',
  apparatus: '薄玻璃板（10 cm × 13 cm）、等大蜡烛 A/B（高约 9.5 cm）、光屏（10 cm × 13 cm）、白纸（45 cm × 30 cm，印有 cm 刻度）、铅笔。',
  tips: '用未点燃的等大蜡烛 B 去与像重合（等效替代法），B 与像完全重合时才能记录；改变 A 的位置后，像的位置也随之改变，要重新移动 B；判断光屏上有没有像时直接看光屏。',
}

/* ---------- Tab1 几何（设计坐标 620×380；1 cm = 9 px） ---------- */
const CM1 = 9
const DESK_Y = 96
const PAPER_FRONT = 152
const BASE_Y = 122
const U0 = 6
const A_X = -U0 * CM1
const IMG_X = U0 * CM1
const CANDLE_H = 9.5 * CM1
const GLASS_TOP = BASE_Y - 13 * CM1
const SCREEN_W = 10 * CM1
const SCREEN_H = 13 * CM1
const B_PARK = 150
const SCREEN_PARK = 205
const SCREEN_OUT = 240

const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = t => {
  const u = clamp01(t)
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2
}
const lerp = (a, b, t) => a + (b - a) * t

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const st = {
    aIn: 1, imgIn: 1, bShow: step >= 1, bX: B_PARK, matched: false,
    conn: 0, annot: 0, dots: 0, screenX: SCREEN_PARK, atImage: false, rowsShown: 0,
    done, running,
  }
  if (step === 0) {
    st.aIn = run ? clamp01(t / 0.8) : 1
    st.imgIn = run ? clamp01((t - 0.6) / 1.0) : 1
  } else if (step === 1) {
    st.bX = run ? lerp(B_PARK, IMG_X, ease((t - 0.3) / 1.5)) : B_PARK
    st.matched = run && t >= 1.82
  } else if (step === 2) {
    st.bX = IMG_X
    st.matched = true
    st.conn = run ? clamp01(t / 0.9) : 1
    st.annot = run ? clamp01((t - 0.5) / 0.9) : 1
    st.dots = run ? clamp01((t - 0.75) / 0.4) : 1
    st.rowsShown = run ? (t >= 1.35 ? 1 : 0) : 1
  } else {
    st.bX = IMG_X
    st.matched = true
    st.conn = 1
    st.annot = 1
    st.dots = 1
    st.rowsShown = 1
    if (run) {
      if (t < 0.9) st.screenX = lerp(SCREEN_PARK, IMG_X, ease(t / 0.9))
      else if (t < 1.9) st.screenX = IMG_X
      else st.screenX = lerp(IMG_X, SCREEN_OUT, ease((t - 1.9) / 0.8))
      st.atImage = Math.abs(st.screenX - IMG_X) < 8
    }
  }
  return st
}

/* ================= Tab1 画布绘制 ================= */

function tag(ctx, x, y, text, {
  bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fillStyle = bg; ctx.fill()
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke() }
  ctx.fillStyle = color
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.4)
  ctx.restore()
  return w
}

function flame(ctx, x, y, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const gl = ctx.createRadialGradient(x, y - 9, 0, x, y - 9, 34)
  gl.addColorStop(0, 'rgba(255,176,64,0.34)')
  gl.addColorStop(1, 'rgba(255,176,64,0)')
  ctx.fillStyle = gl
  ctx.beginPath(); ctx.arc(x, y - 9, 34, 0, Math.PI * 2); ctx.fill()
  const shape = s => {
    ctx.beginPath()
    ctx.moveTo(x, y + 2)
    ctx.bezierCurveTo(x + 8 * s, y - 4 * s, x + 7 * s, y - 16 * s, x, y - 24 * s)
    ctx.bezierCurveTo(x - 7 * s, y - 16 * s, x - 8 * s, y - 4 * s, x, y + 2)
    ctx.closePath()
  }
  shape(1)
  const fg = ctx.createRadialGradient(x, y - 6, 1, x, y - 10, 22)
  fg.addColorStop(0, '#FFF9D6'); fg.addColorStop(0.35, '#FFD54F'); fg.addColorStop(0.7, '#FF9800'); fg.addColorStop(1, '#FF6F3C')
  ctx.fillStyle = fg; ctx.fill()
  shape(0.52)
  ctx.fillStyle = 'rgba(255,252,230,0.92)'; ctx.fill()
  ctx.restore()
}

function drawCandle(ctx, x, { lit = false, alpha = 1, ghost = false } = {}) {
  if (alpha <= 0.02) return
  const w = 10
  const top = BASE_Y - CANDLE_H
  ctx.save()
  ctx.globalAlpha *= alpha
  if (!ghost) {
    /* 烛台底盘 */
    const bg = ctx.createLinearGradient(0, BASE_Y - 2, 0, BASE_Y + 8)
    bg.addColorStop(0, '#B7C0C7'); bg.addColorStop(0.5, '#6E7A83'); bg.addColorStop(1, '#39424A')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.ellipse(x, BASE_Y + 3, 15, 5, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.8)'; ctx.lineWidth = 1; ctx.stroke()
  }
  /* 蜡身 */
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0)
  g.addColorStop(0, '#E4D3AE'); g.addColorStop(0.34, '#FFF8E8'); g.addColorStop(0.7, '#F0E1C2'); g.addColorStop(1, '#CFBA92')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - w, top, w * 2, CANDLE_H, 4); ctx.fill()
  ctx.strokeStyle = 'rgba(150,128,92,0.6)'; ctx.lineWidth = 1.1; ctx.stroke()
  /* 顶面 */
  ctx.fillStyle = '#FFFBF0'
  ctx.beginPath(); ctx.ellipse(x, top + 1, w, 3.4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(160,138,100,0.6)'; ctx.lineWidth = 1; ctx.stroke()
  /* 蜡泪 */
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(x - 5, top + 5); ctx.lineTo(x - 5, top + 15); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + 4, top + 4); ctx.lineTo(x + 4, top + 11); ctx.stroke()
  /* 烛芯 */
  ctx.strokeStyle = '#3B3129'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top - 6); ctx.stroke()
  if (lit) flame(ctx, x, top - 5)
  if (ghost) {
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = 'rgba(90,120,140,0.85)'
    ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.roundRect(x - w - 3, top - 30, w * 2 + 6, CANDLE_H + 34, 6); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
}

function drawGlass(ctx) {
  ctx.save()
  /* 黑色支架底座 */
  const bg = ctx.createLinearGradient(0, BASE_Y - 10, 0, BASE_Y + 4)
  bg.addColorStop(0, '#555E66'); bg.addColorStop(0.45, '#2C3238'); bg.addColorStop(1, '#14181C')
  ctx.fillStyle = bg
  ctx.beginPath(); ctx.roundRect(-20, BASE_Y - 9, 40, 12, 3); ctx.fill()
  ctx.strokeStyle = 'rgba(8,10,12,0.9)'; ctx.lineWidth = 1.1; ctx.stroke()
  /* 薄玻璃板 */
  const gh = BASE_Y - 9 - GLASS_TOP
  const gg = ctx.createLinearGradient(0, GLASS_TOP, 0, BASE_Y - 9)
  gg.addColorStop(0, 'rgba(214,238,248,0.80)'); gg.addColorStop(0.5, 'rgba(236,248,253,0.52)'); gg.addColorStop(1, 'rgba(200,228,240,0.72)')
  ctx.fillStyle = gg
  ctx.beginPath(); ctx.roundRect(-5, GLASS_TOP, 10, gh, 2); ctx.fill()
  ctx.strokeStyle = 'rgba(86,128,150,0.92)'; ctx.lineWidth = 1.3; ctx.stroke()
  /* 玻璃反光斜条 */
  ctx.save()
  ctx.beginPath(); ctx.roundRect(-5, GLASS_TOP, 10, gh, 2); ctx.clip()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.4
  ctx.beginPath(); ctx.moveTo(-4, GLASS_TOP + 22); ctx.lineTo(4, GLASS_TOP + 46); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-4, GLASS_TOP + 66); ctx.lineTo(4, GLASS_TOP + 86); ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(-4, GLASS_TOP + 1.5); ctx.lineTo(4, GLASS_TOP + 1.5); ctx.stroke()
  ctx.restore()
}

function drawScreen(ctx, x, alpha = 1) {
  if (alpha <= 0.02) return
  const hw = SCREEN_W / 2
  const top = BASE_Y - SCREEN_H
  ctx.save()
  ctx.globalAlpha *= alpha
  /* 支脚 */
  ctx.fillStyle = '#2B3138'
  ctx.beginPath(); ctx.roundRect(x - hw + 8, BASE_Y - 2, 16, 8, 2); ctx.fill()
  ctx.beginPath(); ctx.roundRect(x + hw - 24, BASE_Y - 2, 16, 8, 2); ctx.fill()
  /* 屏面 */
  const g = ctx.createLinearGradient(0, top, 0, BASE_Y)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.6, '#F6F9FB'); g.addColorStop(1, '#E4EBF0')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(x - hw, top, SCREEN_W, SCREEN_H - 3, 4); ctx.fill()
  ctx.strokeStyle = '#9AA8B2'; ctx.lineWidth = 1.6; ctx.stroke()
  ctx.strokeStyle = 'rgba(154,168,178,0.45)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.roundRect(x - hw + 5, top + 5, SCREEN_W - 10, SCREEN_H - 13, 2); ctx.stroke()
  ctx.fillStyle = '#8A99A4'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('光屏', x, top + 20)
  ctx.restore()
}

function drawDim(ctx, x1, x2, y, color, label, prog = 1) {
  if (prog <= 0.02) return
  const xe = lerp(x1, x2, prog)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.9
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(xe, y); ctx.stroke()
  /* 两端短竖线 */
  const tick = (x) => { ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.stroke() }
  tick(x1); if (prog > 0.95) tick(x2)
  /* 箭头（指向两端） */
  const head = (x, dir) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 6, y - 3.2); ctx.lineTo(x + dir * 6, y + 3.2); ctx.closePath()
    ctx.fillStyle = color; ctx.fill()
  }
  head(xe, -1)
  if (prog > 0.95) head(x1, 1)
  ctx.globalAlpha *= prog
  ctx.font = `800 9.6px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  const lx = (x1 + x2) / 2 + (x1 + x2 < 0 ? -10 : 10)
  ctx.strokeText(label, lx, y + 11)
  ctx.fillStyle = color
  ctx.fillText(label, lx, y + 11)
  ctx.restore()
}

function drawDataCard(ctx, rowsShown) {
  const x = 186
  const y = -178
  const w = 116
  const h = 58
  ctx.save()
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = '#455A64'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('实验数据（u 与 v）', x + 10, y + 14)
  ctx.font = `700 8.8px ${FONT}`
  ctx.fillStyle = '#78909C'
  ctx.textAlign = 'center'
  ctx.fillText('次数', x + 26, y + 31)
  ctx.fillText('物距 u', x + 66, y + 31)
  ctx.fillText('像距 v', x + 99, y + 31)
  ctx.font = `800 10px ${FONT}`
  ctx.fillStyle = '#37474F'; ctx.fillText('1', x + 26, y + 47)
  if (rowsShown > 0) {
    ctx.fillStyle = AMBER; ctx.fillText('6.0', x + 66, y + 47)
    ctx.fillStyle = GREEN; ctx.fillText('6.0', x + 99, y + 47)
  } else {
    ctx.fillStyle = '#B0BEC5'; ctx.fillText('—', x + 66, y + 47); ctx.fillText('—', x + 99, y + 47)
  }
  ctx.restore()
}

function summaryText(step, st) {
  if (step === 0) return '点燃的蜡烛 A 在玻璃板前，玻璃板后出现了它的像 A′'
  if (step === 1) {
    return st.matched
      ? '蜡烛 B 与 A 的像完全重合 → 像与物大小相等'
      : '移动未点燃的等大蜡烛 B，直到它与 A 的像完全重合…'
  }
  if (step === 2) return 'u = v = 6.0 cm，AA′ ⊥ 镜面 → 像距等于物距，像与物关于镜面对称'
  return st.atImage
    ? '光屏上承接不到像 → 像不是实际光线会聚成的'
    : '光屏移到像的位置仍承接不到像；撤走光屏，像仍在 → 虚像'
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(W / 2, H / 2)

  /* 背景：墙面 + 桌面 */
  const lx = -Math.max(310, W / 2 + 10)
  const rx = Math.max(310, W / 2 + 10)
  const top = -Math.max(190, H / 2 + 10)
  const bot = Math.max(190, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, DESK_Y)
  wall.addColorStop(0, '#FAFCFE'); wall.addColorStop(1, '#EDF4F8')
  ctx.fillStyle = wall; ctx.fillRect(lx, top, rx - lx, DESK_Y - top)
  const desk = ctx.createLinearGradient(0, DESK_Y, 0, bot)
  desk.addColorStop(0, '#DCEAF1'); desk.addColorStop(1, '#C9DFEA')
  ctx.fillStyle = desk; ctx.fillRect(lx, DESK_Y, rx - lx, bot - DESK_Y)
  ctx.beginPath(); ctx.moveTo(lx, DESK_Y); ctx.lineTo(rx, DESK_Y)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2; ctx.stroke()

  /* 白纸 */
  ctx.beginPath()
  ctx.moveTo(-256, DESK_Y); ctx.lineTo(256, DESK_Y); ctx.lineTo(282, PAPER_FRONT); ctx.lineTo(-282, PAPER_FRONT)
  ctx.closePath()
  const pg = ctx.createLinearGradient(0, DESK_Y, 0, PAPER_FRONT)
  pg.addColorStop(0, '#FBFAF6'); pg.addColorStop(1, '#F3F1EA')
  ctx.fillStyle = pg; ctx.fill()
  ctx.strokeStyle = 'rgba(170,160,140,0.6)'; ctx.lineWidth = 1.2; ctx.stroke()
  ctx.strokeStyle = 'rgba(120,110,96,0.55)'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(0, DESK_Y + 2); ctx.lineTo(0, PAPER_FRONT); ctx.stroke()

  /* 标题与步骤标签 */
  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('平面镜成像特点 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name)

  drawDataCard(ctx, st.rowsShown)

  /* 像 A′（玻璃板后，半透明虚线轮廓） */
  if (st.imgIn > 0.02) {
    drawCandle(ctx, IMG_X, { lit: true, alpha: 0.52 * st.imgIn, ghost: true })
  }
  /* 蜡烛 B（不点燃） */
  if (st.bShow) drawCandle(ctx, st.bX, { lit: false })
  /* 蜡烛 A（点燃） */
  if (st.aIn > 0.02) drawCandle(ctx, A_X + (1 - st.aIn) * -18, { lit: true, alpha: st.aIn })
  /* 玻璃板 */
  drawGlass(ctx)

  /* 记录点与连线 */
  if (st.dots > 0.02) {
    ctx.save()
    ctx.globalAlpha *= st.dots
    ctx.fillStyle = '#37474F'
    ctx.beginPath(); ctx.arc(A_X, BASE_Y + 12, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(IMG_X, BASE_Y + 12, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  if (st.conn > 0.02) {
    const y = BASE_Y - 56
    ctx.save()
    ctx.strokeStyle = NAVY; ctx.lineWidth = 1.7; ctx.setLineDash([6, 4])
    ctx.beginPath(); ctx.moveTo(A_X, y); ctx.lineTo(lerp(A_X, IMG_X, st.conn), y); ctx.stroke()
    ctx.setLineDash([])
    if (st.conn > 0.9) {
      /* 直角符号：连线 ⊥ 镜面 */
      ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.moveTo(9, y); ctx.lineTo(9, y - 9); ctx.lineTo(0, y - 9); ctx.stroke()
    }
    ctx.restore()
  }

  /* 光屏（不透明，放到像的位置就遮住像与 B） */
  if (step === 3) drawScreen(ctx, st.screenX)

  /* 距离标注 u / v */
  if (st.annot > 0.02) {
    drawDim(ctx, A_X, 0, BASE_Y + 22, AMBER, 'u = 6.0 cm', st.annot)
    drawDim(ctx, 0, IMG_X, BASE_Y + 22, GREEN, 'v = 6.0 cm', st.annot)
  }

  /* 标注文字 */
  const txt = (t, x, y, color, fs = 10.5) => {
    ctx.save()
    ctx.font = `800 ${fs}px ${FONT}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y)
    ctx.restore()
  }
  txt('A', A_X - 18, BASE_Y - 60, '#37474F', 12)
  const screenCovers = step === 3 && Math.abs(st.screenX - IMG_X) < SCREEN_W / 2 + 4
  if (st.bShow && !screenCovers) txt(st.matched ? 'B（像）' : 'B', st.bX + (st.matched ? 26 : 18), BASE_Y - 60, st.matched ? GREEN : '#37474F', 11)
  if (!st.matched && st.imgIn > 0.6) txt('像 A′', IMG_X + 34, BASE_Y - 100, '#5B7C8D', 10.5)
  txt('薄玻璃板', 0, GLASS_TOP - 13, '#3B5468', 10.5)

  /* 重合提示 */
  if (st.matched && step !== 3) {
    chip(ctx, 54, -34, 148, 22, 'B 与 A 的像完全重合 ✓', {
      fill: '#E8F5E9', stroke: '#81C784', color: '#1B5E20', fs: 9.6,
    })
  }
  if (step === 3 && st.atImage) {
    chip(ctx, 54, -34, 132, 22, '光屏上承接不到像', {
      fill: '#FFF3E0', stroke: '#F0A75A', color: '#AD4E00', fs: 9.6,
    })
  }
  if (step === 3 && st.done && !st.atImage) {
    chip(ctx, 54, -34, 156, 22, '撤走光屏，像仍在 → 虚像', {
      fill: '#EDE7F6', stroke: '#B39DDB', color: '#4527A0', fs: 9.6,
    })
  }

  /* 底部结论 chip */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(580, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(120,144,156,0.45)', color: '#37474F', fs: 10.5,
  })

  ctx.restore()
}

const CFG = {
  title: '平面镜成像特点',
  panelTitle: '🪞 平面镜成像特点',
  panelSub: '等大 · 等距 · 连线垂直镜面 · 虚像',
  badge: '八年级上册',
  designW: DESIGN_W,
  designH: DESIGN_H,
  steps: STEPS,
  dur: DUR,
  demoState,
  drawScene,
  stateKey: st => `${Math.round(st.bX)}|${Math.round(st.imgIn * 10)}|${Math.round(st.conn * 10)}|${Math.round(st.annot * 10)}|${Math.round(st.screenX)}|${st.rowsShown}|${st.matched ? 1 : 0}`,
  primaryIdle: [
    '▶ 点燃蜡烛 A，看玻璃板后的像',
    '▶ 移动蜡烛 B，与像完全重合',
    '▶ 记录位置，比较 u 与 v',
    '▶ 把光屏移到像的位置',
  ],
  primaryRun: [
    '蜡烛 A 成像中…',
    '移动蜡烛 B 中…',
    '标注位置与距离中…',
    '光屏检验中…',
  ],
  footNote: [
    '玻璃板代替平面镜：既能成像，又能看到板后的蜡烛 B',
    '等效替代法：用等大的蜡烛 B 替代 A 的像',
    '像与物关于镜面对称：等大、等距、连线垂直于镜面',
    '光屏承接不到 → 虚像（反射光线的反向延长线会聚）',
  ],
  guides: STEP_GUIDE,
  notes: STEP_NOTES,
  conclusions: CONCLUSIONS,
  lesson: LESSON,
  handsOn: HANDS_ON,
  liveItems: (step, st) => {
    if (step === 0) {
      return [
        ['玻璃板后', st.imgIn > 0.6 ? '出现烛焰的像' : '观察中…', '#2E7D32'],
        ['物距 u', '6.0 cm', AMBER],
        ['像与物', '等大', '#1565C0'],
      ]
    }
    if (step === 1) {
      return [
        ['B 与像', st.matched ? '完全重合' : '未重合', st.matched ? GREEN : '#C62828'],
        ['像与物', st.matched ? '大小相等' : '待验证', '#1565C0'],
        ['方法', '等效替代法', '#6A1B9A'],
      ]
    }
    if (step === 2) {
      return [
        ['物距 u', '6.0 cm', AMBER],
        ['像距 v', '6.0 cm', GREEN],
        ['连线 AA′', '⊥ 镜面', '#1565C0'],
      ]
    }
    return [
      ['光屏上', st.atImage ? '承接不到像' : st.done ? '无像' : '未放到位', st.atImage || st.done ? '#C62828' : '#78909C'],
      ['虚像成因', '反向延长线', '#6A1B9A'],
      ['结论', '虚像', GREEN],
    ]
  },
}

export default function PlaneMirrorImageScene() {
  return <OpticsStepDemo cfg={CFG} Lab={NbPlaneMirrorLab} />
}