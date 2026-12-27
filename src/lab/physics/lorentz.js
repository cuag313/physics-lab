/**
 * lorentz — 带电粒子在匀强磁场中的运动（洛伦兹力演示仪口径）
 *
 * 场景里所有长度按 cm 计（与 3D 器材 1 单位 = 1 cm 一致）。
 *   v = √(2eU/m) · B = k·I · r = mv/(qB) · T = 2πm/(qB)
 *
 * 常数来源：电子 m/e = 5.6857e-12 kg/C，√(2e/m) = 5.9309e5。
 * k = 1.5 mT/A：按实机用 HT20 特斯拉计实测标定 ——
 *   I = 0.4 A → B = 0.6 mT；0.8 A → 1.2 mT；1.2 A → 1.8 mT，线性外推 2.5 A → 3.75 mT。
 */

export const E_OVER_M = 5.6857e-12 // kg/C
export const V_K = 5.9309e5 // √(2e/m)，v = V_K·√U
export const B_PER_A = 1.5e-3 // T/A（特斯拉计实测）
export const I_ON = 0.05 // 小于该电流视为无磁场（A）
export const U_ON = 60 // 低于该加速电压不出束（V）

/** 加速电压 U[V]、励磁电流 I[A] → 速度、场强、半径、周期 */
export function beamPhysics(U, I) {
  const v = V_K * Math.sqrt(Math.max(0, U))
  const B = B_PER_A * Math.max(0, I)
  const live = B > 1e-9
  const r = live ? (E_OVER_M * v) / B : Infinity
  const T = live ? (2 * Math.PI * E_OVER_M) / B : Infinity
  return { v, B, r, rCm: r * 100, T, live }
}

/**
 * 速度与磁场成 θ 角时的三量（θ=90° 退化为垂直入射的圆周）
 *   v⊥ = v·sinθ 决定半径 r = m·v⊥/(qB)
 *   v∥ = v·cosθ 沿 B 匀速，一圈前进一个螺距 h = v∥·T
 */
export function beamPhysicsT(U, I, thetaDeg = 90) {
  const base = beamPhysics(U, I)
  const th = Math.min(90, Math.max(0, thetaDeg)) * Math.PI / 180
  const sin = Math.sin(th)
  const cos = Math.cos(th)
  const vPerp = base.v * sin
  const vPara = base.v * cos
  const r = base.live ? (E_OVER_M * vPerp) / base.B : Infinity
  const h = base.live ? vPara * base.T : Infinity
  return {
    ...base,
    thetaDeg: (th * 180) / Math.PI,
    vPerp,
    vPara,
    rCm: r * 100,
    h,
    hCm: h * 100,
    kind: !base.live ? 'line' : sin < 0.02 ? 'line' : cos < 0.02 ? 'circle' : 'helix',
  }
}

/** 电子比荷 e/m（C/kg），用于偏转板电场加速度 */
export const E_PER_M = 1 / E_OVER_M

/** 泡内上下偏转板（与 3D 器材一致，场景单位 cm，y 相对枪口轴线） */
export const PLATE = {
  xRight: 0.9, // 板右端（靠枪口）
  xLeft: -2.0, // 板左端（沿射向）
  len: 2.9,
  // 上下板间距 d = 2.2 cm（示教偏转板口径）。
  // 原取 3.0 cm 时 U=200 V、U_d=190 V 下 y₁ 只有 0.63 cm（板隙的 42%），
  // 泡内板区本来就小，肉眼看不出「类平抛」；改 2.2 cm 后同一工况
  // y₁≈0.91 cm（占板隙 83%）、出板角 ≈32°，且 U_d ≤ 250 V 时仍不撞板。
  // U_d 再高会打在板上——那是真实现象，读数卡给提示。
  gap: 2.2,
  halfGap: 1.1,
}
export const UD_MAX = 300

/**
 * 偏转极板：Ud[V] + 极性 pol（+1 上板正 / −1 下板正 / 0 断路）
 *   E = Ud/d（正 = 指向下板）· a = eE/m（正 = 电子向上）· 板内类平抛
 * @returns {{v0:number, E:number, a:number, t1:number, y1Cm:number, vy:number, thetaDeg:number, hit:'none'|'up'|'down'}}
 */
export function plateDeflect(U, Ud, pol = 1) {
  const v0 = V_K * Math.sqrt(Math.max(0, U))
  const sign = pol === 0 ? 0 : Math.sign(pol)
  const E = (sign * Math.max(0, Ud)) / PLATE.gap // V/cm，正 = 指向下板
  const a = (E * 100) * E_PER_M // m/s²，正 = 向上
  const L = PLATE.len / 100 // m
  const t1 = v0 > 0 ? L / v0 : 0
  const y1 = 0.5 * a * t1 * t1 // m
  const vy = a * t1 // m/s
  const half = PLATE.halfGap / 100
  // 板内是否已经撞板：解 ½|a|t² = d/2 的时刻，早于出板时刻就撞
  let hit = 'none'
  if (Math.abs(a) > 1e-9) {
    const tHit = Math.sqrt((2 * half) / Math.abs(a))
    if (tHit <= t1) hit = a > 0 ? 'up' : 'down'
  }
  return {
    v0, E, a, t1,
    y1Cm: y1 * 100,
    vy,
    thetaDeg: (Math.atan2(Math.abs(vy), Math.max(v0, 1e-9)) * 180) / Math.PI,
    hit,
  }
}

/**
 * 数值积分电子轨迹（E 与 B 同时存在时用；纯磁场仍走解析圆）
 * F = q(E + v×B)，q = −e ⇒ a = (e/m)·(E_down ŷ − v×B) 在 (x,y) 平面内
 * @param {object} o start{x,y,z}[cm] · v0[m/s] · thetaDeg · B[T] · dir · Edown[V/m](向下为正)
 * @param {object} [o.zone] {x0,x1,halfGap}[cm] 板间区域（x0<x1），y 相对 start.y
 * @param {function} [o.stop] (p:{x,y,z}) => true 出界
 * @returns {{pts:{x,y,z}[], hit:'none'|'up'|'down'|'wall'}}
 */
export function integrateBeam({ start, v0, thetaDeg = 90, B = 0, dir = 'in', Edown = 0, zone = null, stop = null, arcStep = 0.035, maxSteps = 6000 }) {
  const sz = dir === 'out' ? 1 : -1 // B 的 z 方向
  const Bz = sz * B
  const th = (Math.min(90, Math.max(0, thetaDeg)) * Math.PI) / 180
  const sin = Math.sin(th)
  const cos = Math.cos(th)
  let x = start.x / 100
  let y = start.y / 100
  let z = start.z / 100
  let vx = -v0 * sin
  let vy = 0
  let vz = sz * v0 * cos
  const y0 = start.y
  const inZone = (px, py) => (
    !!zone && px * 100 >= zone.x0 && px * 100 <= zone.x1 && Math.abs(py * 100 - y0) <= zone.halfGap
  )
  const acc = (px, py, ax, ay) => {
    const Eon = inZone(px, py)
    return [
      -E_PER_M * ay * Bz,
      E_PER_M * ((Eon ? Edown : 0) + ax * Bz),
      0,
    ]
  }
  const pts = [{ x: start.x, y: start.y, z: start.z }]
  let hit = 'none'
  for (let i = 0; i < maxSteps; i += 1) {
    const v = Math.hypot(vx, vy, vz)
    if (v < 1) break
    const dt = (arcStep / 100) / v
    // RK4
    const k1 = acc(x, y, vx, vy)
    const x2 = x + (vx * dt) / 2, y2 = y + (vy * dt) / 2, _z2 = z + (vz * dt) / 2
    const vx2 = vx + (k1[0] * dt) / 2, vy2 = vy + (k1[1] * dt) / 2
    const k2 = acc(x2, y2, vx2, vy2)
    const x3 = x + (vx2 * dt) / 2, y3 = y + (vy2 * dt) / 2, _z3 = z + (vz * dt) / 2
    const vx3 = vx + (k2[0] * dt) / 2, vy3 = vy + (k2[1] * dt) / 2
    const k3 = acc(x3, y3, vx3, vy3)
    const x4 = x + vx3 * dt, y4 = y + vy3 * dt, _z4 = z + vz * dt
    const vx4 = vx + k3[0] * dt, vy4 = vy + k3[1] * dt
    const k4 = acc(x4, y4, vx4, vy4)
    x += ((vx + 2 * vx2 + 2 * vx3 + vx4) / 6) * dt
    y += ((vy + 2 * vy2 + 2 * vy3 + vy4) / 6) * dt
    z += vz * dt
    vx += ((k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6) * dt
    vy += ((k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6) * dt
    const p = { x: x * 100, y: y * 100, z: z * 100 }
    // 撞板优先：进入板间隙外沿即停
    if (zone && p.x >= zone.x0 && p.x <= zone.x1) {
      const dy = p.y - y0
      if (Math.abs(dy) >= zone.halfGap) {
        pts.push({ x: p.x, y: y0 + Math.sign(dy) * zone.halfGap, z: p.z })
        hit = dy > 0 ? 'up' : 'down'
        return { pts, hit }
      }
    }
    pts.push(p)
    if (stop && stop(p)) { hit = 'wall'; return { pts, hit } }
  }
  return { pts, hit }
}

/**
 * 玻璃泡内能完整画出一个圆的最大半径（cm）。
 * 枪口水平发射、圆心在枪口正上方 r 处，要求 |C−O| + r ≤ R − margin：
 *   √(gunX² + r²) + r = R − margin  ⇒  r = (L² − gunX²) / (2L)，L = R − margin
 */
export function maxFitRadius({ R, gunX, margin = 0.7 }) {
  const L = R - margin
  if (L <= 0) return 0
  return Math.max(0, (L * L - gunX * gunX) / (2 * L))
}
