/**
 * leverRig.js — 探究杠杆平衡条件 共享写实画法（Tab1 四步演示 + Tab2 NbLeverBalanceLab 共用）
 *
 * 力学第 11 项 · 初中力学（九年级）。设计坐标 720×480、原点居中；木台面 y = +196（与浮力台同款墙面/木台）。
 * 器材（先查 NB 同款再定外形）：
 *   · NB 模板「探究杠杆的平衡条件」预览图（https://wl.nobook.com/console/templates/resource/2097_1ff1f700-4bac-11e9-9bcd-fd6afe6dc467/）：
 *     深灰底座 + 银灰立杆的铁架台、银灰带刻度杠杆尺（支点在中间、两侧刻度、两端平衡螺母/旋钮）、
 *     木桌上一排 5–6 个银色钩码、右侧绿色外壳弹簧测力计（白底刻度窗、底部挂环、刻度 0–5 N）。
 *   · NB 旧页（https://www.nobook.com/view/85）：步骤「调平衡螺母 → 左挂 1 个右挂 2 个 → 两端各加 1 个 → 结论 F1L1=F2L2」。
 *   · 实物尺寸折算：杠杆尺全长 50 cm（两侧各 5 格、每格 5 cm）→ PPC = 7.6 px/cm、半长 190 px、格距 38 px；
 *     钩码 50 g（0.5 N），圆柱 Ø2.2 cm × 高 2.0 cm → 22×15 px，竖直串挂；弹簧测力计长 ~15 cm → 110 px，量程 5 N。
 *
 * 分层：墙面 → 木台 → 铁架台立杆 → 底座 → 支点夹环 → 杠杆尺（随倾角旋转，含刻度/数字/挂环/平衡螺母）
 *       → 支点销 → 钩码串（竖直悬挂）或弹簧测力计（斜拉）→ 力臂标注/受力箭头 → 画布顶栏（读数卡/装配横幅）。
 * 注意：本文件自带不透明墙面与木台，调用方必须「先画场景、再画顶栏/读数卡/底栏」。
 */
import { leverState, scaleState, GRID_MAX, GRID_CM, HOOK_N, SCALE_MAX_N, SCALE_DIV } from './leverModel'
import { txt, rr, card } from './densityRig'

/* 力臂括号线的高度（支点上方 32 px）：药丸在其上方 12 px，顶部恰好让开更上方的徽标药丸 */
const ARM_Y_OFF = -26 - 32

const FONT = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

export const C_RED = '#C62828'
export const C_BLUE = '#1565C0'
export const C_TEAL = '#00695C'
export const C_ORANGE = '#E65100'
export const C_GREEN = '#2E7D32'
export const C_PURPLE = '#6A1B9A'

export const LEVER_PPC = 7.6
export const LEVER_BENCH_Y = 196
export const LEVER_GRID_PX = GRID_CM * LEVER_PPC // 38
export const LEVER_BEAM_HALF = GRID_MAX * LEVER_GRID_PX // 190
export const LEVER_PV = { x: 0, y: -26 }
export const LEVER_READ_CARD = { y: -232, h: 56 }

/* ---------------- 装配顺序 / 虚线框（Tab2 用） ---------------- */
export const LB_ORDER = ['stand', 'beam', 'hooks', 'scale']
export const LB_PART_INFO = {
  stand: { name: '铁架台', tip: '铁架台放平：深灰铸铁底座 + 银色立杆，支点夹环朝前' },
  beam: { name: '杠杆尺', tip: '杠杆尺（全长 50 cm，两侧各 5 格、每格 5 cm）装在支点上，两端带平衡螺母，先调水平' },
  hooks: { name: '钩码', tip: '6 个相同钩码，每个 50 g → 0.5 N，挂在杠杆刻度下方的挂环上' },
  scale: { name: '弹簧测力计', tip: '弹簧测力计（量程 0–5 N、分度 0.2 N）：替代右侧钩码斜向下拉，看力臂变短后示数怎么变' },
}
export const LB_GHOSTS = {
  stand: { x: -64, y: 22, w: 128, h: 174, txt: '铁架台' },
  beam: { x: -212, y: -68, w: 424, h: 92, txt: '杠杆尺 + 平衡螺母' },
  hooks: { x: -320, y: 112, w: 138, h: 84, txt: '钩码 ×6' },
  scale: { x: 214, y: 58, w: 76, h: 138, txt: '弹簧测力计' },
}

/* ---------------- 墙面 / 木台（与浮力台同款） ---------------- */
function drawLabWall(ctx, benchY = LEVER_BENCH_Y) {
  const g = ctx.createLinearGradient(0, -240, 0, benchY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(-700, -250, 1400, benchY + 250)
  ctx.strokeStyle = 'rgba(180,200,214,0.18)'
  ctx.lineWidth = 1
  for (let x = -660; x <= 660; x += 120) {
    ctx.beginPath()
    ctx.moveTo(x, -250)
    ctx.lineTo(x, benchY)
    ctx.stroke()
  }
  ctx.restore()
}

function drawWoodBench(ctx, benchY = LEVER_BENCH_Y) {
  ctx.save()
  const tg = ctx.createLinearGradient(0, benchY, 0, benchY + 10)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-700, benchY, 1400, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-700, benchY, 1400, 1.8)
  const fg = ctx.createLinearGradient(0, benchY + 10, 0, 240)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-700, benchY + 10, 1400, 240 - benchY - 10)
  ctx.strokeStyle = 'rgba(80,50,18,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = benchY + 22 + i * 16
    ctx.beginPath()
    ctx.moveTo(-700, y)
    ctx.bezierCurveTo(-240, y + 2, 240, y - 2, 700, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

/* ---------------- 顶栏：读数卡 / 装配横幅 / 下一件虚线框 ---------------- */
export function drawReadCards(ctx, cards, compact = false) {
  const w = compact ? 150 : 163
  const gap = compact ? 8 : 9
  const h = LEVER_READ_CARD.h
  const y = LEVER_READ_CARD.y
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    const lit = !!c.lit
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: lit ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 13.5, { color: '#78909C', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 32, {
      color: c.active ? c.color : '#B0BEC5', fs: compact ? 14 : 16.5, weight: 900, align: 'center', font: MONO,
    })
    txt(ctx, c.sub || '', x + w / 2, y + 48, { color: c.wait ? c.color : '#90A4AE', fs: 7.2, weight: 700, align: 'center' })
  })
}

export function drawBuildBanner(ctx, title, sub, compact = false) {
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -230, bw, 54, { r: 12 })
  txt(ctx, title, bx0 + 16, -210, { color: '#263238', fs: 14.6, weight: 800 })
  if (sub) txt(ctx, sub, bx0 + 16, -191, { color: '#E65100', fs: 10.6, weight: 700 })
}

export function drawNextGhost(ctx, box, clock, idx = 0) {
  ctx.save()
  const pulse = 0.55 + 0.45 * Math.sin(clock * 4 + idx)
  ctx.setLineDash([8, 5])
  ctx.lineDashOffset = -clock * 16
  rr(ctx, box.x, box.y, box.w, box.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.07 + 0.06 * pulse})`
  ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.6 + 0.35 * pulse})`
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 12px ${FONT}`
  const tw = Math.max(64, ctx.measureText(box.txt).width + 20)
  const tx = box.x + box.w / 2 - tw / 2
  const ty = box.y + box.h / 2 - 11
  rr(ctx, tx, ty, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,243,224,0.96)'
  ctx.fill()
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#E65100'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(box.txt, box.x + box.w / 2, box.y + box.h / 2 + 0.5)
  ctx.restore()
}

/* ---------------- 挂点世界坐标（随杠杆倾角旋转；钩码/测力计始终沿重力或拉力方向竖直悬挂） ---------------- */
export function attachWorld(k, tiltDeg = 0) {
  const t = (tiltDeg * Math.PI) / 180
  const xl = k * LEVER_GRID_PX
  const yl = 13
  return {
    x: LEVER_PV.x + xl * Math.cos(t) + yl * Math.sin(t),
    y: LEVER_PV.y - xl * Math.sin(t) + yl * Math.cos(t),
  }
}

/* ---------------- 铁架台（立杆 / 底座 / 支点夹环） ---------------- */
function drawStand(ctx) {
  const pv = LEVER_PV
  // 立杆
  const rg = ctx.createLinearGradient(-4, 0, 4, 0)
  rg.addColorStop(0, '#F2F5F7')
  rg.addColorStop(0.35, '#C3CED6')
  rg.addColorStop(0.7, '#8C99A4')
  rg.addColorStop(1, '#65727D')
  ctx.save()
  rr(ctx, pv.x - 4, pv.y, 8, 176 - pv.y, 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#5F6C76'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 底座上表面（梯形透视）
  ctx.beginPath()
  ctx.moveTo(-46, 174)
  ctx.lineTo(46, 174)
  ctx.lineTo(56, 189)
  ctx.lineTo(-56, 189)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, 174, 0, 189)
  tg.addColorStop(0, '#6B7781')
  tg.addColorStop(1, '#4C5861')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#2F383F'
  ctx.lineWidth = 1
  ctx.stroke()
  // 底座前面
  const fg = ctx.createLinearGradient(0, 189, 0, 197)
  fg.addColorStop(0, '#3E4850')
  fg.addColorStop(1, '#1F262C')
  rr(ctx, -56, 189, 112, 8, 2.5)
  ctx.fillStyle = fg
  ctx.fill()
  ctx.strokeStyle = '#1A2126'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 底座高光
  ctx.beginPath()
  ctx.moveTo(-42, 175.6)
  ctx.lineTo(42, 175.6)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 支点夹环（立杆上的滑动套 + 紧固旋钮）
  const cg = ctx.createLinearGradient(-13, 0, 13, 0)
  cg.addColorStop(0, '#7B8893')
  cg.addColorStop(0.4, '#55626D')
  cg.addColorStop(1, '#333D45')
  rr(ctx, pv.x - 13, pv.y + 13, 26, 20, 4)
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#27313A'
  ctx.lineWidth = 1
  ctx.stroke()
  // 支点轴承座（在杠杆尺后方）
  rr(ctx, pv.x - 10, pv.y - 10, 20, 20, 4)
  ctx.fillStyle = '#455A64'
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1
  ctx.stroke()
  // 紧固旋钮
  ctx.beginPath()
  ctx.arc(pv.x + 17, pv.y + 23, 5, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1
  ctx.stroke()
  // 底座落在木台上的投影
  ctx.beginPath()
  ctx.ellipse(0, 196.5, 56, 2.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(60,40,20,0.16)'
  ctx.fill()
  ctx.restore()
}

/* ---------------- 杠杆尺（含刻度、数字、挂环、平衡螺母） ---------------- */
function drawBeamAndNuts(ctx, tiltDeg, nutShift) {
  const pv = LEVER_PV
  const t = (tiltDeg * Math.PI) / 180
  const half = LEVER_BEAM_HALF
  ctx.save()
  ctx.translate(pv.x, pv.y)
  ctx.rotate(-t)

  // 两端平衡螺母的螺杆（随尺一起转）
  ctx.strokeStyle = '#6E7C87'
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(-half, 0)
  ctx.lineTo(-half - 10, 0)
  ctx.moveTo(half, 0)
  ctx.lineTo(half + 10, 0)
  ctx.stroke()

  // 尺身
  const g = ctx.createLinearGradient(0, -8, 0, 8)
  g.addColorStop(0, '#FBFDFE')
  g.addColorStop(0.35, '#E3E9ED')
  g.addColorStop(0.75, '#C7D1D8')
  g.addColorStop(1, '#AEBAC3')
  rr(ctx, -half, -8, half * 2, 16, 3.2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#7C8A95'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 尺身上沿高光
  ctx.beginPath()
  ctx.moveTo(-half + 4, -6.2)
  ctx.lineTo(half - 4, -6.2)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  // 刻度：支点两侧各 5 格（每格 5 cm），半格小刻度
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 0; k <= GRID_MAX; k += 1) {
      const x = side * k * LEVER_GRID_PX
      // 半格小刻度（3 格之后到 5 格不画也无妨，统一画在 0..5 之间右侧）
      if (k < GRID_MAX) {
        const xm = side * (k + 0.5) * LEVER_GRID_PX
        ctx.beginPath()
        ctx.moveTo(xm, 8)
        ctx.lineTo(xm, 4.4)
        ctx.strokeStyle = '#7B8A95'
        ctx.lineWidth = 0.9
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.moveTo(x, 8)
      ctx.lineTo(x, 2.2)
      ctx.strokeStyle = '#2B3A44'
      ctx.lineWidth = k === 0 ? 1.6 : 1.3
      ctx.stroke()
      if (k > 0 || side === -1) {
        txt(ctx, String(k), x, -2.6, { color: '#1F2D36', fs: 8.4, weight: 800, align: 'center', font: MONO })
      }
    }
  }
  // 挂环（每格下方一个小钢环，纱线/挂钩从这里垂下）
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 1; k <= GRID_MAX; k += 1) {
      const x = side * k * LEVER_GRID_PX
      ctx.beginPath()
      ctx.moveTo(x, 8)
      ctx.lineTo(x, 10.5)
      ctx.strokeStyle = '#546E7A'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, 12.8, 2.6, 0, Math.PI * 2)
      ctx.strokeStyle = '#455A64'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  // 两端平衡螺母（六角铜螺母，拧动时位置左右移）
  for (let side = -1; side <= 1; side += 2) {
    const nx = side * (half + 15 + nutShift)
    ctx.save()
    ctx.translate(nx, 0)
    ctx.beginPath()
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i + Math.PI / 6
      const px = Math.cos(a) * 7.4
      const py = Math.sin(a) * 7.4
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    const ng = ctx.createLinearGradient(-7, -7, 7, 7)
    ng.addColorStop(0, '#E8C56A')
    ng.addColorStop(0.5, '#B88B2B')
    ng.addColorStop(1, '#7A5B17')
    ctx.fillStyle = ng
    ctx.fill()
    ctx.strokeStyle = '#5E4510'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#4E3A0E'
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

function drawPivotPin(ctx) {
  const pv = LEVER_PV
  ctx.save()
  ctx.beginPath()
  ctx.arc(pv.x, pv.y, 4.6, 0, Math.PI * 2)
  const g = ctx.createRadialGradient(pv.x - 1.5, pv.y - 1.5, 0.5, pv.x, pv.y, 5)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.5, '#B0BEC5')
  g.addColorStop(1, '#546E7A')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#263238'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(pv.x, pv.y, 1.4, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.restore()
}

/* ---------------- 钩码串（50 g / 0.5 N 银色圆柱，竖直悬挂） ---------------- */
export function drawHookStack(ctx, x, yTop, n, opts = {}) {
  if (!n || n <= 0) return yTop
  const { link = true } = opts
  ctx.save()
  let y = yTop
  if (link) {
    ctx.beginPath()
    ctx.moveTo(x, yTop - 3)
    ctx.lineTo(x, yTop + 3.5)
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 1.8
    ctx.stroke()
    y = yTop + 3.5
  }
  for (let i = 0; i < n; i += 1) {
    // 顶部小挂钩
    if (i > 0) {
      ctx.beginPath()
      ctx.arc(x, y, 2.2, 0, Math.PI * 2)
      ctx.strokeStyle = '#607D8B'
      ctx.lineWidth = 1.5
      ctx.stroke()
      y += 2.2
    }
    const wy = y
    // 圆柱体（竖向金属渐变模拟圆柱）
    const g = ctx.createLinearGradient(x - 11, wy, x + 11, wy + 15)
    g.addColorStop(0, '#F8FAFC')
    g.addColorStop(0.28, '#DDE5EA')
    g.addColorStop(0.55, '#B5C1CA')
    g.addColorStop(0.82, '#8E9DA8')
    g.addColorStop(1, '#D2DBE1')
    rr(ctx, x - 11, wy, 22, 15, 3)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#6B7A86'
    ctx.lineWidth = 1
    ctx.stroke()
    // 顶面椭圆高光 / 底面暗边
    ctx.beginPath()
    ctx.ellipse(x, wy + 1.6, 9.6, 1.8, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(x, wy + 13.4, 9.6, 1.9, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(38,50,56,0.18)'
    ctx.fill()
    txt(ctx, '50g', x, wy + 8.4, { color: '#3E4E59', fs: 6.3, weight: 800, align: 'center', font: FONT })
    y = wy + 15
  }
  // 末端小挂钩
  ctx.beginPath()
  ctx.arc(x, y + 1.6, 2.2, 0, Math.PI * 2)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()
  return y + 4
}

/* ---------------- 弹簧测力计（NB 同款绿壳 + 白色刻度窗 + 红指针 + 底部挂环） ---------------- */
export function drawSpringScale(ctx, ax, ay, rotRad, F, opts = {}) {
  const { alphaLabel = 0 } = opts
  const fShow = Math.max(0, Math.min(SCALE_MAX_N, Number(F) || 0))
  ctx.save()
  ctx.translate(ax, ay)
  ctx.rotate(rotRad)
  // 顶部挂钩（挂到杠杆尺挂环上）
  ctx.beginPath()
  ctx.arc(0, 3.4, 3.2, 0, Math.PI * 2)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 6.4)
  ctx.lineTo(0, 9)
  ctx.stroke()
  // 外壳
  const g = ctx.createLinearGradient(-13, 0, 13, 0)
  g.addColorStop(0, '#43B673')
  g.addColorStop(0.35, '#2E9B57')
  g.addColorStop(1, '#1B713F')
  rr(ctx, -13, 8, 26, 104, 9)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#12532E'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 外壳高光条
  rr(ctx, -10, 12, 4, 94, 2)
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.fill()
  // 白色刻度窗
  rr(ctx, -7.6, 14, 15.2, 84, 3.5)
  ctx.fillStyle = '#FBFDFB'
  ctx.fill()
  ctx.strokeStyle = '#C8D3CC'
  ctx.lineWidth = 0.8
  ctx.stroke()
  // 刻度：0 在下方(局部 y=93)，5 N 在上方(y=21)；分度 0.2 N（25 小格）
  const yOf = (f) => 93 - (f / SCALE_MAX_N) * 72
  const nTicks = Math.round(SCALE_MAX_N / SCALE_DIV) // 25
  for (let i = 0; i <= nTicks; i += 1) {
    const f = i * SCALE_DIV
    const y = yOf(f)
    const isInt = i % 5 === 0
    ctx.beginPath()
    ctx.moveTo(-7.2, y)
    ctx.lineTo(isInt ? -1.2 : -3.8, y)
    ctx.strokeStyle = isInt ? '#263238' : '#78909C'
    ctx.lineWidth = isInt ? 1.2 : 0.8
    ctx.stroke()
    if (isInt) {
      txt(ctx, String(Math.round(f)), 3.6, y, { color: '#1F2D36', fs: 5.6, weight: 800, align: 'center', font: MONO })
    }
  }
  // 红指针
  const py = yOf(fShow)
  rr(ctx, -8.2, py - 1.6, 16.4, 3.2, 1.3)
  ctx.fillStyle = '#D32F2F'
  ctx.fill()
  // 底部拉环
  ctx.beginPath()
  ctx.moveTo(0, 112)
  ctx.lineTo(0, 115)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 119, 4, 0, Math.PI * 2)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 2.1
  ctx.stroke()
  void alphaLabel
  ctx.restore()
}

/* ---------------- 标注小药丸 ---------------- */
function pill(ctx, cx, cy, text, color, bg = 'rgba(255,255,255,0.94)', fs = 9.4) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 14
  const h = fs + 9
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cx, cy + 0.4)
  ctx.restore()
}

function arrowHead(ctx, x, y, ux, uy, size, color) {
  const px = -uy
  const py = ux
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x - ux * size + px * size * 0.45, y - uy * size + py * size * 0.45)
  ctx.lineTo(x - ux * size - px * size * 0.45, y - uy * size - py * size * 0.45)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function forceArrow(ctx, x, y, ux, uy, len, color, label, align = 'left') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + ux * len, y + uy * len)
  ctx.stroke()
  arrowHead(ctx, x + ux * len, y + uy * len, ux, uy, 10, color)
  if (label) {
    const lx = x + ux * len + (align === 'right' ? -10 : 10)
    const ly = y + uy * len + (uy === 0 ? 0 : (uy > 0 ? 8 : -8))
    txt(ctx, label, lx, ly, { color, fs: 10.2, weight: 800, align, font: FONT })
  }
  ctx.restore()
}

/* ---------------- 水平力臂括号（支点到悬挂点的水平距离） ----------------
 * side：0 = 药丸居中于括号中点；-1 = 药丸右缘贴在支点左侧；+1 = 药丸左缘贴在支点右侧。
 * 左右两条力臂的标签各自贴向支点两侧（不再按括号中点居中），无论力臂长短都不互相压盖。 */
function drawArmBracket(ctx, xA, xB, y, color, label, side = 0) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  // 两条竖直引线（从杠杆尺高度到标注线）
  ctx.setLineDash([4, 3])
  ctx.lineWidth = 1.2
  for (const x of [xA, xB]) {
    ctx.beginPath()
    ctx.moveTo(x, y - 4)
    ctx.lineTo(x, LEVER_PV.y)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // 双箭头
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(xA, y)
  ctx.lineTo(xB, y)
  ctx.stroke()
  const dir = xB >= xA ? 1 : -1
  arrowHead(ctx, xB, y, dir, 0, 8, color)
  arrowHead(ctx, xA, y, -dir, 0, 8, color)
  ctx.restore()
  const fs = 9.4
  if (!side) {
    pill(ctx, (xA + xB) / 2, y - 12, label, color, 'rgba(255,255,255,0.94)', fs)
    return
  }
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(label).width + 14
  ctx.restore()
  const cx = side < 0 ? LEVER_PV.x - 7 - w / 2 : LEVER_PV.x + 7 + w / 2
  pill(ctx, cx, y - 12, label, color, 'rgba(255,255,255,0.94)', fs)
}

/* ---------------- 斜拉：拉力作用线延长线 + 支点到作用线的垂线段（力臂） ---------------- */
function drawPrimeArm(ctx, ax, ay, rot, lEffCm) {
  const O = { x: LEVER_PV.x, y: LEVER_PV.y }
  const dx = -Math.sin(rot)
  const dy = Math.cos(rot)
  // 拉力作用线（过挂点，沿拉力方向；向反方向延长到上方）
  ctx.save()
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.4
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.lineTo(ax - dx * 170, ay - dy * 170)
  ctx.stroke()
  ctx.setLineDash([])
  // 垂足
  const wx = O.x - ax
  const wy = O.y - ay
  const tt = wx * dx + wy * dy
  const fx = ax + dx * tt
  const fy = ay + dy * tt
  // 垂线段（力臂）
  ctx.strokeStyle = C_TEAL
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(O.x, O.y)
  ctx.lineTo(fx, fy)
  ctx.stroke()
  // 直角符号
  const dist = Math.hypot(O.x - fx, O.y - fy) || 1
  const nx = (O.x - fx) / dist
  const ny = (O.y - fy) / dist
  const s = 7
  // 沿作用线朝挂点方向的单位向量
  let sx = ax - fx
  let sy = ay - fy
  const sl = Math.hypot(sx, sy)
  if (sl < 0.5) { sx = -dx; sy = -dy } else { sx /= sl; sy /= sl }
  ctx.beginPath()
  ctx.moveTo(fx + sx * s, fy + sy * s)
  ctx.lineTo(fx + sx * s + nx * s, fy + sy * s + ny * s)
  ctx.lineTo(fx + nx * s, fy + ny * s)
  ctx.strokeStyle = C_TEAL
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 标签
  const mx = (O.x + fx) / 2
  const my = (O.y + fy) / 2
  pill(ctx, mx - dx * 4, my + 14, `l₂′ = ${lEffCm.toFixed(1)} cm`, C_TEAL, 'rgba(232,245,233,0.96)', 9)
  ctx.restore()
}

/* ---------------- 主入口：杠杆场景 ---------------- */
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} v
 *   n1,k1,n2,k2 钩码个数/格数；mode 'hook'|'scale'；angle 斜拉角（与竖直方向夹角，度）
 *   tilt 覆盖倾角（度，正=左端下沉）；arrows 是否画受力箭头；arms 力臂标注（false | true | {l1,l2,prime}）
 *   nutShift 平衡螺母整体位移 px（正=向右）；badge / badgeColor 画布顶部徽标
 *   stand / beam 是否绘制（装配阶段逐件显形）；hooksRest 钩码排放在台面；scaleRest 测力计立在台面
 */
export function drawLeverScene(ctx, v = {}, o = {}) {
  const {
    n1 = 0, k1 = 1, n2 = 0, k2 = 1, mode = 'hook', angle = 0,
    arrows = false, arms = false, nutShift = 0, badge = '', badgeColor = C_GREEN,
    stand = true, beam = true, hooksRest = false, scaleRest = false,
  } = v
  const ls = leverState({ n1, k1, n2, k2 })
  const ss = scaleState({ n1, k1, k2, angleDeg: angle })
  const isScale = mode === 'scale'
  const tiltDeg = v.tilt !== undefined ? v.tilt : (isScale ? ss.tiltDeg : ls.tiltDeg)

  drawLabWall(ctx)
  drawWoodBench(ctx)

  if (stand) drawStand(ctx)

  if (beam) {
    drawBeamAndNuts(ctx, tiltDeg, nutShift)
    drawPivotPin(ctx)
  }

  // 钩码排（装配阶段放在台面左侧）
  if (hooksRest) {
    for (let i = 0; i < 6; i += 1) {
      drawHookStack(ctx, -300 + i * 24, LEVER_BENCH_Y - 19, 1, { link: false })
    }
    txt(ctx, '钩码 ×6（每个 50 g = 0.5 N）', -240, LEVER_BENCH_Y - 32, { color: '#546E7A', fs: 9.4, weight: 800, align: 'center' })
  }
  // 测力计立在台面右侧（装配阶段）
  if (scaleRest) {
    drawSpringScale(ctx, 252, 56, 0, 0)
  }

  if (!beam) {
    if (badge) pill(ctx, 0, LEVER_PV.y - 66, badge, badgeColor, '#FFFFFF', 10.4)
    void o
    return { ls, ss, tiltDeg }
  }

  const attL = attachWorld(-k1, tiltDeg)
  const attR = attachWorld(k2, tiltDeg)

  if (!isScale) {
    if (n1 > 0) drawHookStack(ctx, attL.x, attL.y + 2, n1)
    if (n2 > 0) drawHookStack(ctx, attR.x, attR.y + 2, n2)
    if (arrows) {
      if (n1 > 0) forceArrow(ctx, attL.x - 34, attL.y + 4, 0, 1, 18 + ls.F1 * 26, C_RED, `F₁ = ${ls.F1.toFixed(1)} N`, 'right')
      if (n2 > 0) forceArrow(ctx, attR.x + 34, attR.y + 4, 0, 1, 18 + ls.F2 * 26, C_BLUE, `F₂ = ${ls.F2.toFixed(1)} N`, 'left')
    }
    const showArm = arms === true ? { l1: true, l2: true } : (arms || {})
    if (showArm.l1 && n1 > 0) {
      drawArmBracket(ctx, LEVER_PV.x, attL.x, ARM_Y_OFF, C_ORANGE, `l₁ = ${ls.l1.toFixed(0)} cm（${k1} 格）`, -1)
    }
    if (showArm.l2 && n2 > 0) {
      drawArmBracket(ctx, LEVER_PV.x, attR.x, ARM_Y_OFF, C_BLUE, `l₂ = ${ls.l2.toFixed(0)} cm（${k2} 格）`, 1)
    }
  } else {
    const rot = ((angle - tiltDeg) * Math.PI) / 180
    const dx = -Math.sin(rot)
    const dy = Math.cos(rot)
    // 测力计本体（沿拉力方向）
    drawSpringScale(ctx, attR.x, attR.y + 2, rot, ss.F2)
    // 拉力箭头
    if (arrows) {
      const len = 26 + Math.min(SCALE_MAX_N, ss.F2) * 18
      const sx = attR.x + dx * 128
      const sy = attR.y + dy * 128
      forceArrow(ctx, sx, sy, dx, dy, len, C_RED, `${ss.inRange ? 'F₂' : '最多'} = ${Math.min(SCALE_MAX_N, ss.F2).toFixed(2)} N`, 'left')
    }
    const showArm = arms === true ? { l1: true, l2: true, prime: true } : (arms || {})
    if (showArm.l1 && n1 > 0) {
      drawArmBracket(ctx, LEVER_PV.x, attL.x, ARM_Y_OFF, C_ORANGE, `l₁ = ${ls.l1.toFixed(0)} cm（${k1} 格）`, -1)
    }
    if (showArm.prime) {
      drawPrimeArm(ctx, attR.x, attR.y, rot, ss.l2Eff)
    } else if (showArm.l2) {
      drawArmBracket(ctx, LEVER_PV.x, attR.x, ARM_Y_OFF, C_BLUE, `l₂ = ${ss.l2.toFixed(0)} cm（${k2} 格）`, 1)
    }
    // 竖直参考虚线与倾角 α
    if (angle > 0.5) {
      ctx.save()
      ctx.strokeStyle = 'rgba(120,144,156,0.85)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(attR.x, attR.y)
      ctx.lineTo(attR.x, attR.y + 62)
      ctx.stroke()
      ctx.setLineDash([])
      // 从竖直向下到拉力方向画圆弧
      const a0 = Math.PI / 2
      const a1 = Math.PI / 2 + rot
      ctx.beginPath()
      ctx.arc(attR.x, attR.y, 40, Math.min(a0, a1), Math.max(a0, a1))
      ctx.strokeStyle = C_PURPLE
      ctx.lineWidth = 1.6
      ctx.stroke()
      const am = Math.PI / 2 + rot / 2
      pill(ctx, attR.x + Math.cos(am) * 58, attR.y + Math.sin(am) * 58, `α = ${Math.round(angle)}°`, C_PURPLE, 'rgba(255,255,255,0.94)', 9)
      ctx.restore()
    }
    if (!ss.inRange) {
      pill(ctx, attR.x + 6, attR.y + 152, `需 ${ss.F2.toFixed(1)} N > 量程 5 N`, C_RED, 'rgba(255,235,238,0.97)', 9.4)
    }
  }

  // 平衡螺母调节提示（Tab1 第 1 步用）
  if (o.nutHint) {
    pill(ctx, LEVER_PV.x + (o.nutHintDir || 1) * 118, LEVER_PV.y - 30, o.nutHint, C_ORANGE, 'rgba(255,243,224,0.97)', 9.6)
  }
  if (badge) pill(ctx, 0, LEVER_PV.y - 66, badge, badgeColor, '#FFFFFF', 10.4)
  return { ls, ss, tiltDeg }
}

export { HOOK_N, SCALE_MAX_N, txt, rr, card, FONT, MONO }