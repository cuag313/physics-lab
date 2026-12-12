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

/** 手机上必须在用户手势里把 AudioContext 唤醒，否则前几秒全是哑的 */
export function primeStopwatchAudio() {
  const ac = ensureCtx()
  if (ac && ac.state === 'suspended') ac.resume()
}

/** accent=true 时更响更亮：用于起表 / 停表；tock=true 是"嗒—嗒"里的低一声 */
export function playStopwatchTick(accent = false, tock = false) {
  try {
    const ac = ensureCtx()
    if (!ac) return
    if (ac.state === 'suspended') ac.resume()
    const t = ac.currentTime
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'square'
    const base = accent ? 2400 : (tock ? 1320 : 1860)
    osc.frequency.setValueAtTime(base, t)
    osc.frequency.exponentialRampToValueAtTime(base * 0.48, t + 0.012)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(accent ? 0.14 : 0.055, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
    osc.connect(gain)
    gain.connect(ac.destination)
    osc.start(t)
    osc.stop(t + 0.06)
  } catch (_e) {
    /* 浏览器不支持或被策略拦截时静默失败，不影响实验本身 */
  }
}
