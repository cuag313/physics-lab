import { rr, txt, hexA } from './shmRig.js'

/**
 * darkRheostat — Tab1 暗场「滑动变阻器（限流）」统一画法（唯一来源）
 *
 * 为什么单独立这一处：滑变是全电学最容易被画错、且一画错就是物理错的器材。
 * 反复出过的 4 个错法（都要避免）：
 *   ① 导线接两根金属杆两端（上上）—— 滑片被短路，R 恒为 0，不能调；
 *   ② 导线接电阻丝两端（下下）—— 整根丝全接入，滑片移动无效，R 恒为最大；
 *   ③ 导线直接插进瓷筒（画在筒体侧面）—— 没有接线柱，学生看不出接哪两柱；
 *   ④ 贴片式两个端头 —— 同上，看不出「一上一下」。
 * 正确口径（人教版教材 / 实物 20 Ω 2 A 滑变）：
 *   四柱：A 下左、B 下右（电阻丝两端）｜ C 上左、D 上右（金属杆两端）。
 *   限流接法一上一下：本画法固定走「A（下左）+ D（上右）」——
 *   实际接入段 = A → 滑片 P，滑片左移段变短、R 变小（与 r 成正比，r=0 在左端）。
 *   左引线必须从 D 那一侧之外绕回：xL → jog（bxL 左侧 10s）→ 下落到筒体高度 → 接 A 柱；
 *   右引线直接落在 D 柱（bxR, yT）。B、C 空置（画成灰色空心柱，不接任何线）。
 *
 *   分压接法 mode='divider'（2026-12-26 bulbIVCurve 起）：两下柱 A、B 接电源两端（整根丝跨在
 *   电源上），从**上柱 D（金属杆，与滑片同一电位）**取输出。此时 A、B、D 三个柱都接线，C 空置；
 *   整根丝都在通流，其中 A → P 那一段就是「被取出来的电压 U_AP」。
 *   ⚠ 只接两下柱 = 滑片不起作用；只接一上一下 = 那是限流；分压必须**两下 + 一上**。
 *
 * 场景用法：
 *   const { ax, posts } = drawDarkRheostat(ctx, LG, { r: ui.r, on: ui.on, hl, clock, mode })
 *   导线：ctx.moveTo(xL, yT); 沿 darkRheoLeadLeft(LG) 折到 A 柱；右引线 bxR,yT → xR,yT
 *   流动点：darkRheoFlow(LG, ax) 拼进回路点序列（杆 → 滑片 → 丝 → A 柱 → jog → 回 xL）
 *   分压：darkRheoDividerFlow(LG, ax) 给「丝 A→P → 杆 P→D」这一段（外部回路自己接）
 *
 * LG 需提供：{ s, yT, bxL, bxR, RW, boxH, jog }，另可选 yBox / yBoxTop / yBoxBot / pMin / pMax。
 */

export const RHEO_POSTS = ['A', 'B', 'C', 'D']

function geom(LG) {
  const { s, yT, bxL, bxR, RW, boxH } = LG
  const yBoxTop = LG.yBoxTop ?? (LG.yBox - boxH / 2)
  const yBoxBot = LG.yBoxBot ?? (LG.yBox + boxH / 2)
  const yBox = (yBoxTop + yBoxBot) / 2
  const jog = LG.jog ?? bxL - 10 * s
  const pMin = LG.pMin ?? bxL + RW * 0.05
  const pMax = LG.pMax ?? bxR - RW * 0.05
  const off = 7 * s            // 上下柱在筒体端头外伸的横向偏移
  return {
    s, yT, bxL, bxR, RW, boxH, yBoxTop, yBoxBot, yBox, jog, pMin, pMax, off,
    postA: { x: bxL - off, y: yBox },
    postB: { x: bxR + off, y: yBox },
    postC: { x: bxL, y: yT },
    postD: { x: bxR, y: yT },
  }
}

/** 滑片横坐标（与 drawDarkRheostat 同一公式，供先算流动点路径用） */
export function darkRheoAx(LG, r = 1) {
  const g = geom(LG)
  return g.pMin + Math.max(0, Math.min(1, r)) * (g.pMax - g.pMin)
}

/** 左引线折线（不含末端 xL,yT）：A 柱 → jog 竖落点 → 上折到杆高度 */
export function darkRheoLeadLeft(LG) {
  const g = geom(LG)
  return [
    { x: g.postA.x, y: g.yBox },
    { x: g.jog, y: g.yBox },
    { x: g.jog, y: g.yT },
  ]
}

/** 滑变内部电流路径点（杆 → 滑片 → 有效丝段 → A 柱 → jog），末端接场景的 xL,yT */
export function darkRheoFlow(LG, ax) {
  const g = geom(LG)
  return [
    { x: g.bxR, y: g.yT },
    { x: ax, y: g.yT },
    { x: ax, y: g.yBox },
    { x: g.bxL, y: g.yBox },
    { x: g.postA.x, y: g.yBox },
    { x: g.jog, y: g.yBox },
    { x: g.jog, y: g.yT },
  ]
}

/** 分压接法内部电流路径：丝 A → 滑片 P（向上）→ 金属杆 → D 柱 */
export function darkRheoDividerFlow(LG, ax) {
  const g = geom(LG)
  return [
    { x: g.postA.x, y: g.yBox },
    { x: ax, y: g.yBox },
    { x: ax, y: g.yT },
    { x: g.postD.x, y: g.yT },
  ]
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} LG 见文件头
 * @param {object} o { r:0..1, on:boolean, hl:0..1（接线柱高亮）, clock:number（高亮呼吸）,
 *                      mode:'limit'|'divider'（限流 A+D / 分压 A+B+D） }
 * @returns {{ ax:number, posts:{A:{x,y},B:{x,y},C:{x,y},D:{x,y}} }}
 */
export function drawDarkRheostat(ctx, LG, o = {}) {
  const { r = 1, on = true, hl = 0, clock = 0, mode = 'limit' } = o
  const div = mode === 'divider'
  const g = geom(LG)
  const { s, yT, bxL, bxR, RW, boxH, yBoxTop, yBoxBot, yBox, postA, postB, postC, postD } = g
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const STEEL = on ? '#B0BEC5' : '#78909C'
  const ax = g.pMin + Math.max(0, Math.min(1, r)) * (g.pMax - g.pMin)

  /* 端头支架：把金属杆两头顶起来（没有这两根，杆会像导线一样穿过器件） */
  ctx.save()
  for (const px of [bxL, bxR]) {
    ctx.fillStyle = on ? 'rgba(144,164,174,0.92)' : 'rgba(120,144,156,0.7)'
    rr(ctx, px - 1.6 * s, yT, 3.2 * s, (yBoxTop - yT) + 1.5 * s, 1.2 * s)
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,32,48,0.65)'; ctx.lineWidth = 0.8 * s; ctx.stroke()
  }
  ctx.restore()

  /* 瓷筒（电阻体） */
  rr(ctx, bxL, yBoxTop, RW, boxH, 2.6 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.40)'; ctx.lineWidth = 0.8 * s
  ctx.beginPath()
  const n = 20
  for (let i = 1; i < n; i++) {
    const tx = bxL + (RW * i) / n
    ctx.moveTo(tx, yBoxTop + 2.2 * s); ctx.lineTo(tx, yBoxBot - 2.2 * s)
  }
  ctx.stroke()
  ctx.restore()

  /* 电阻丝：分压时整根都通流（A→B 都在电路里），限流时只有 A→滑片 这一段接入 */
  ctx.save()
  ctx.lineCap = 'round'
  if (div) {
    ctx.strokeStyle = on ? '#E59A3C' : '#8D6E63'
    ctx.lineWidth = 3.2 * s
    ctx.beginPath(); ctx.moveTo(bxL + 1.5 * s, yBox); ctx.lineTo(bxR - 1.5 * s, yBox); ctx.stroke()
  }
  ctx.strokeStyle = on ? '#FFB74D' : '#8D6E63'
  ctx.lineWidth = 3.2 * s
  if (on) { ctx.shadowColor = 'rgba(255,183,77,0.6)'; ctx.shadowBlur = 6 }
  ctx.beginPath(); ctx.moveTo(bxL + 1.5 * s, yBox); ctx.lineTo(ax, yBox); ctx.stroke()
  ctx.restore()

  /* 筒体边框（压在有效段上，让橙线看起来在筒内） */
  rr(ctx, bxL, yBoxTop, RW, boxH, 2.6 * s)
  ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * s; ctx.stroke()

  /* 金属杆：比导线粗一档、钢灰，视觉上不是导线 */
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(10,19,37,0.85)'; ctx.lineWidth = 4.4 * s
  ctx.beginPath(); ctx.moveTo(bxL, yT); ctx.lineTo(bxR, yT); ctx.stroke()
  ctx.strokeStyle = STEEL; ctx.lineWidth = 2.8 * s
  ctx.beginPath(); ctx.moveTo(bxL, yT); ctx.lineTo(bxR, yT); ctx.stroke()
  ctx.strokeStyle = on ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.9 * s
  ctx.beginPath(); ctx.moveTo(bxL + 2 * s, yT - 0.9 * s); ctx.lineTo(bxR - 2 * s, yT - 0.9 * s); ctx.stroke()
  ctx.restore()

  /* 滑片：卡在杆上的滑块 + 顶到电阻丝的触片（箭头）+ P 旋钮 */
  ctx.save()
  const stem = on ? '#FFE082' : '#B0BEC5'
  ctx.fillStyle = on ? 'rgba(255,213,79,0.92)' : 'rgba(176,190,197,0.85)'
  rr(ctx, ax - 4.6 * s, yT - 2.6 * s, 9.2 * s, 5.2 * s, 1.6 * s)
  ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 0.9 * s; ctx.stroke()
  ctx.strokeStyle = stem; ctx.fillStyle = stem; ctx.lineWidth = 2.0 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(ax, yT + 2.4 * s); ctx.lineTo(ax, yBoxTop - 4.2 * s); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax, yBoxTop + 1.2 * s)
  ctx.lineTo(ax - 4.0 * s, yBoxTop - 4.4 * s)
  ctx.lineTo(ax + 4.0 * s, yBoxTop - 4.4 * s)
  ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.arc(ax, yT, 4.2 * s, 0, Math.PI * 2)
  ctx.fillStyle = '#FFD54F'; ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.1 * s; ctx.stroke()
  ctx.restore()
  txt(ctx, 'P', ax, yT - 11 * s, { color: '#FFD54F', fs: 8.4 * s, weight: 900, align: 'center' })

  /* 四个接线柱：限流 A（下左）+ D（上右）接入；分压 A + B（两下）+ D（上右）接入，C 空置 */
  const post = (p, active) => {
    ctx.save()
    if (p === postA || p === postB) {
      ctx.strokeStyle = ink; ctx.lineWidth = 1.4 * s; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(p === postA ? bxL : bxR, yBox)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
    }
    if (active) {
      const pul = 0.5 + 0.5 * Math.sin(clock * 4.2 + 1.2)
      ctx.strokeStyle = hexA('#FFD54F', 0.20 + 0.40 * hl * pul)
      ctx.lineWidth = 1.3 * s
      ctx.beginPath(); ctx.arc(p.x, p.y, (4.6 + 2.2 * pul * hl) * s, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = '#FFD54F'
      if (hl > 0) { ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 7 * hl }
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.0 * s, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.0 * s; ctx.stroke()
    } else {
      ctx.fillStyle = '#0E1A2E'; ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.4 * s
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    ctx.restore()
  }
  const letters = [
    ['A', postA, true, -1, 1],
    ['B', postB, div, 1, 1],
    ['C', postC, false, -1, -1],
    ['D', postD, true, 1, -1],
  ]
  for (const [name, p, active, dx, dy] of letters) {
    post(p, active)
    txt(ctx, name, p.x + dx * 6.4 * s, p.y + (dy > 0 ? 9.6 * s : -8.4 * s), {
      color: active ? '#FFD54F' : '#78909C', fs: 8.2 * s, weight: 900, align: dx > 0 ? 'left' : 'right',
    })
  }

  return { ax, posts: { A: postA, B: postB, C: postC, D: postD } }
}