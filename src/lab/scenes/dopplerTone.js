/**
 * dopplerTone.js — 「多普勒效应」音效发生器（WebAudio，懒惰创建）
 *
 * 单路可连续变调正弦振荡器（osc + gain → master）：
 *   hold(freq, level) —— 按接收频率 f′ 持续发声（真实频率，Hz）；每次调用用 setTargetAtTime 平滑过渡，
 *                        所以 Tab1 步骤③ 的速度扫描、Tab2 小车驶过时能听到连续升高/降低的音调。
 *   stopHold()        —— 停止持续发声
 *   tone(freq, level, { dur, delay, type }) —— 短纯音
 *   tick(level)       —— 轻提示音
 *   stop() / close()
 *
 * 说明：频率为真实数值（Hz），音量只作示意，不代表真实声压级。
 */

export function createDopplerTone() {
  let ctx = null
  let master = null
  let osc = null
  let gain = null
  const live = new Set()

  function ensure() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.9
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }

  function track(...srcs) {
    for (const s of srcs) {
      live.add(s)
      s.onended = () => live.delete(s)
    }
  }

  function unlock() {
    ensure()
  }

  function ensureOsc(c) {
    if (osc) return
    gain = c.createGain()
    gain.gain.value = 0.0001
    gain.connect(master)
    osc = c.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 500
    osc.connect(gain)
    osc.start()
  }

  const clampF = f => Math.max(40, Math.min(6000, f || 220))

  /** 按频率 freq 持续发声：level 为幅度系数（0 → 静音） */
  function hold(freq, level = 0.16) {
    const c = ensure()
    if (!c) return
    ensureOsc(c)
    const now = c.currentTime
    const lv = Math.max(0, Math.min(1, level || 0)) * 0.22
    osc.frequency.setTargetAtTime(clampF(freq), now, 0.05)
    gain.gain.setTargetAtTime(Math.max(0.0001, lv), now, 0.04)
  }

  function stopHold() {
    if (!gain || !ctx) return
    const now = ctx.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0.0001, now, 0.04)
  }

  function tone(freq = 500, level = 0.5, { dur = 0.8, delay = 0, type = 'sine' } = {}) {
    const c = ensure()
    if (!c) return
    const f = Math.max(40, Math.min(8000, freq))
    const t0 = c.currentTime + Math.max(0, delay)
    const d = Math.max(0.08, dur)
    const lv = Math.max(0.001, Math.min(1, level)) * 0.38
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.025)
    g.gain.setValueAtTime(lv, t0 + Math.max(0.03, d - 0.1))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    g.connect(master)
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t0)
    o.connect(g)
    o.start(t0)
    o.stop(t0 + d + 0.04)
    track(o)
  }

  function tick(level = 0.4) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1180, t0)
    o.frequency.exponentialRampToValueAtTime(780, t0 + 0.05)
    const g = c.createGain()
    const lv = Math.max(0, Math.min(1, level)) * 0.24
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07)
    o.connect(g)
    g.connect(master)
    o.start(t0)
    o.stop(t0 + 0.1)
    track(o)
  }

  function stop() {
    for (const src of live) {
      try { src.stop() } catch { /* 已结束 */ }
    }
    live.clear()
    stopHold()
  }

  function close() {
    stop()
    if (osc) {
      try { osc.stop() } catch { /* ignore */ }
      osc = null
      gain = null
    }
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, hold, stopHold, tone, tick, stop, close }
}