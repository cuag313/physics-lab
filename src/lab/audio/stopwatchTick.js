/**
 * 秒表走针音效：Web Audio 合成一声短促的机械"嗒"，
 * 不加载音频文件，也不依赖 useAudio（那是给连续音/波形用的）。
 */
let ctx = null

function ensureCtx() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** accent=true 时更响更亮：用于起表 / 停表；普通走针用默认值 */
export function playStopwatchTick(accent = false) {
  try {
    const ac = ensureCtx()
    if (!ac) return
    const t = ac.currentTime
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(accent ? 2400 : 1750, t)
    osc.frequency.exponentialRampToValueAtTime(accent ? 1150 : 820, t + 0.012)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(accent ? 0.16 : 0.075, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    osc.connect(gain)
    gain.connect(ac.destination)
    osc.start(t)
    osc.stop(t + 0.065)
  } catch (_e) {
    /* 浏览器不支持或被策略拦截时静默失败，不影响实验本身 */
  }
}
