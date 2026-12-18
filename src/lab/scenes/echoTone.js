/**
 * echoTone.js — 「回声与声测距」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                          —— 在用户手势里调用，创建/恢复 AudioContext
 *   shout(level, { echo, delay, dur })   —— 喊声“喂——”（带共振峰滤波的合成人声）
 *   ping(freq, level, { echo, delay })   —— 声呐/超声测距的“嘀”声（超声本身听不到，此处用可听提示音示意）
 *   stop()                            —— 立即停止所有正在发声的节点
 *   close()                           —— 释放 AudioContext
 */

export function createEchoTone() {
  let ctx = null
  let master = null
  let muted = false
  const live = new Set()

  function ensure() {
    if (muted) return null
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.9
      const comp = ctx.createDynamicsCompressor()
      master.connect(comp)
      comp.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }

  function track(src) {
    live.add(src)
    src.onended = () => live.delete(src)
  }

  function unlock() {
    ensure()
  }

  /** 合成人声“喂——”：锯齿波 + 带通（共振峰）包络，回声版本更弱更闷 */
  function shout(level = 0.85, { echo = false, delay = 0, dur = null } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + Math.max(0, delay)
    const d = dur ?? (echo ? 0.24 : 0.3)
    const lv = Math.max(0, level) * (echo ? 0.16 : 0.42)

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.035)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, lv * 0.55), t0 + d * 0.55)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)

    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(echo ? 650 : 820, t0)
    bp.Q.value = echo ? 0.9 : 1.2
    if (echo) {
      const lp = c.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 1600
      bp.connect(lp)
      lp.connect(g)
    } else {
      bp.connect(g)
    }
    g.connect(master)

    const o1 = c.createOscillator()
    o1.type = 'sawtooth'
    o1.frequency.setValueAtTime(echo ? 255 : 315, t0)
    o1.frequency.exponentialRampToValueAtTime(echo ? 195 : 225, t0 + d)

    const o2 = c.createOscillator()
    o2.type = 'triangle'
    o2.frequency.setValueAtTime(echo ? 380 : 470, t0)
    o2.frequency.exponentialRampToValueAtTime(echo ? 300 : 340, t0 + d)

    o1.connect(bp)
    o2.connect(bp)
    for (const o of [o1, o2]) {
      o.start(t0)
      o.stop(t0 + d + 0.03)
      track(o)
    }
  }

  /** 声呐 / 测距“嘀”声；echo=true 时更弱、稍闷 */
  function ping(freq = 1050, level = 0.5, { echo = false, delay = 0, dur = 0.09 } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + Math.max(0, delay)
    const d = echo ? Math.max(dur, 0.11) : dur
    const lv = Math.max(0, level) * (echo ? 0.26 : 0.62)
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(echo ? freq * 0.86 : freq, t0)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    if (echo) {
      const lp = c.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 2200
      o.connect(lp)
      lp.connect(g)
    } else {
      o.connect(g)
    }
    g.connect(master)
    o.start(t0)
    o.stop(t0 + d + 0.03)
    track(o)
  }

  function stop() {
    for (const src of live) {
      try { src.stop() } catch { /* 已结束 */ }
    }
    live.clear()
  }

  function close() {
    stop()
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, shout, ping, stop, close }
}