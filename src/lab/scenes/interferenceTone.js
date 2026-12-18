/**
 * interferenceTone.js — 「声波干涉」音效发生器（WebAudio，懒惰创建）
 *
 * 两路同频/近频正弦振荡器（oscA、oscB），通过各自增益叠加后输出：
 *   holdPair(freq, level, phase) —— 两列同频正弦波叠加：phase = 0 同相（合振幅加倍、声音最响），
 *                                   phase = π 反相（两路等幅反号 → 精确抵消，真正静音）；
 *                                   其它 phase 按 cos(phase) 折算第二路增益（近似）。
 *                                   level 为每路幅度系数（0 → 静音），用于 Tab2 按合振幅缩放音量。
 *   holdBeat(f1, f2, level)      —— 两列频率相近的正弦波同时发声：真实产生拍（拍频 |f1−f2|）。
 *   stopHold()                   —— 停止持续发声
 *   tone(freq, level, { dur, delay, type }) —— 短纯音
 *   tick(level)                  —— 轻提示音
 *   stop() / close()
 *
 * 说明：频率为真实数值（Hz），不做慢放变调；音量只作示意，不代表真实声压级。
 */

export function createInterferenceTone() {
  let ctx = null
  let master = null
  let pair = null // { oscA, oscB, gA, gB }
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

  function ensurePair(c) {
    if (pair) return pair
    const gA = c.createGain()
    gA.gain.value = 0.0001
    gA.connect(master)
    const gB = c.createGain()
    gB.gain.value = 0.0001
    gB.connect(master)
    const oscA = c.createOscillator()
    oscA.type = 'sine'
    oscA.frequency.value = 340
    oscA.connect(gA)
    oscA.start()
    const oscB = c.createOscillator()
    oscB.type = 'sine'
    oscB.frequency.value = 340
    oscB.connect(gB)
    oscB.start()
    pair = { oscA, oscB, gA, gB }
    return pair
  }

  const clampF = f => Math.max(40, Math.min(6000, f || 220))

  /** 两列同频声波叠加：level 为单列幅度系数，phase 为两列相位差（0 同相 / π 反相） */
  function holdPair(freq, level, phase = 0) {
    const c = ensure()
    if (!c) return
    const p = ensurePair(c)
    const now = c.currentTime
    const f = clampF(freq)
    const a = Math.max(0, Math.min(1, level || 0)) * 0.11
    const b = a * Math.cos(phase)
    p.oscA.frequency.setTargetAtTime(f, now, 0.02)
    p.oscB.frequency.setTargetAtTime(f, now, 0.02)
    p.gA.gain.setTargetAtTime(Math.max(0.0001, a), now, 0.03)
    p.gB.gain.setTargetAtTime(b, now, 0.03)
  }

  /** 两列频率相近的声波同时发声（拍现象）：f1、f2 各自幅度系数 level */
  function holdBeat(f1, f2, level = 0.2) {
    const c = ensure()
    if (!c) return
    const p = ensurePair(c)
    const now = c.currentTime
    const lv = Math.max(0, Math.min(1, level || 0)) * 0.11
    p.oscA.frequency.setTargetAtTime(clampF(f1), now, 0.02)
    p.oscB.frequency.setTargetAtTime(clampF(f2), now, 0.02)
    p.gA.gain.setTargetAtTime(Math.max(0.0001, lv), now, 0.03)
    p.gB.gain.setTargetAtTime(Math.max(0.0001, lv), now, 0.03)
  }

  function stopHold() {
    if (!pair || !ctx) return
    const now = ctx.currentTime
    pair.gA.gain.cancelScheduledValues(now)
    pair.gB.gain.cancelScheduledValues(now)
    pair.gA.gain.setTargetAtTime(0.0001, now, 0.03)
    pair.gB.gain.setTargetAtTime(0.0001, now, 0.03)
  }

  function tone(freq = 440, level = 0.5, { dur = 0.8, delay = 0, type = 'sine' } = {}) {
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
    if (pair) {
      try { pair.oscA.stop() } catch { /* ignore */ }
      try { pair.oscB.stop() } catch { /* ignore */ }
      pair = null
    }
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, holdPair, holdBeat, stopHold, tone, tick, stop, close }
}