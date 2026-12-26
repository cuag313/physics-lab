import createGenerator from './wf/generator'

/* Walter Fendt 原版发电机 applet 的画布封装（仅左侧 600×400 绘图区）：
   按目标设备分辨率建离屏画布，逐帧重绘后 1:1 贴到主画布；
   右侧 240 宽的绿色面板由真正的 HTML 控件渲染（见 AlternatingCurrentScene），
   与原版页面一致——原版面板本来就是 HTML 表单，不是 canvas 画的。 */

export const WF_W = 600
export const WF_H = 400
export const WF_PANEL = 242   // 240 内容 + 左右各 1px 边框

let gen = null
let off = null
let offK = 0

function ensure(k = 2) {
  const kk = Math.max(1, k)
  if (gen && Math.abs(offK - kk) < 0.01) return gen
  off = off || document.createElement('canvas')
  off.width = Math.round(WF_W * kk)
  off.height = Math.round(WF_H * kk)
  gen = createGenerator()
  gen.setup(off, off.width / WF_W)
  offK = kk
  return gen
}

export function initWf() {
  ensure(2)
}

/* 时间推进：转满 nPer 个周期后回绕，与 WF 原版一致 */
export function stepWf(st, dt, running) {
  const omega = (Math.PI * 2 * st.n) / 100
  if (running && omega > 0) {
    st.t += dt
    const span = ((Math.floor(st.n / 2) || 1) * Math.PI * 2) / omega
    if (st.t > span) st.t -= span
  }
}

/* 一帧：返回画布左上角与缩放，供右侧 HTML 面板定位
   fill=true 时把原版配色（左黄右绿）铺满整个 box，消除演示区四周留白 */
export function drawWf(ctx, box, st, opts = {}) {
  const base = ctx.getTransform().a || 1
  const omega = (Math.PI * 2 * st.n) / 100
  const alpha = st.t * omega * st.dir

  const totalW = WF_W + WF_PANEL
  const scale = Math.min(box.w / totalW, box.h / WF_H)
  const ox = box.x + (box.w - totalW * scale) / 2
  const oy = box.y + (box.h - WF_H * scale) / 2

  if (opts.fill) {
    const px = ox + WF_W * scale
    ctx.save()
    ctx.fillStyle = '#ffff00'
    ctx.fillRect(box.x, box.y, Math.max(0, px - box.x), box.h)
    ctx.fillStyle = '#00ff00'
    ctx.fillRect(px, box.y, Math.max(0, box.x + box.w - px), box.h)
    ctx.fillStyle = '#000'
    ctx.fillRect(px - 0.5, box.y, 1, box.h)
    ctx.restore()
  }

  ensure(scale * base)
  gen.setOmega(omega || 0.0001)
  gen.setDC(st.dc)
  gen.setDirection(st.dir)
  gen.setArrows(st.arrows.v, st.arrows.b, st.arrows.i)
  gen.setTime(st.t)
  gen.setAlpha(alpha)
  gen.paint()

  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(off, ox, oy, off.width / base, off.height / base)
  ctx.restore()

  return { x: ox, y: oy, s: scale }
}

export function resetWf(st) {
  st.t = 0
}
