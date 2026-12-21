/* ==================================================================
 * 验证力的平行四边形定则 · 物理模型（口径唯一来源，无 React 依赖）
 * ------------------------------------------------------------------
 * 实验：橡皮条一端固定在 A，另一端（结点）用两只弹簧测力计互成角度拉到 O，
 *       记下 F₁、F₂ 与两绳方向；再用一只测力计把结点拉到同一位置 O，读 F′。
 * 几何约定（与画面一致，屏幕坐标 x 向右、y 向下）：
 *   - 橡皮条 A → O 竖直向下，AO 延长线方向 = 合力方向 = 竖直向下；
 *   - F₁ 指向左下（在竖直方向左侧偏 α₁ 角），F₂ 指向右下（右侧偏 α₂ 角）；
 *   - 水平分量抵消：F₁ sin α₁ = F₂ sin α₂，且 α₁ + α₂ = φ（F₁、F₂ 夹角）；
 *   - tan α₁ = F₂ sin φ / (F₁ + F₂ cos φ)，α₂ = φ − α₁；
 *   - 作图合力 F = F₁ cos α₁ + F₂ cos α₂ = √(F₁² + F₂² + 2 F₁ F₂ cos φ)；
 *   - 单测力计拉时结点二力平衡 → F′ 沿 AO 延长线（竖直向下），大小 = 橡皮条弹力 ≈ F，
 *     读数按 0.1 N 估读（readingN），方案 B/C 由此出现 0.1 N 级读数误差。
 * ================================================================== */

/** 选定的标度：1 N = 32 px（力的图示） */
export const PR_PPU = 32

/** 误差允许范围（本台从严取 5% / 5°） */
export const TOL_PCT = 5
export const TOL_DEG = 5

/** 结论闸门：至少用 2 个不同方案各完成一次「作图对比」 */
export const MIN_PLANS = 2

/** 三个实验方案（对应教材「改变 F₁、F₂ 的大小和夹角，再重复实验两次」） */
export const PLANS = [
  { id: 'A', F1: 3.0, F2: 4.0, phi: 90, label: '方案 A', brief: 'F₁ = 3.0 N、F₂ = 4.0 N，互成 90°', short: '3.0 + 4.0 N · 90°' },
  { id: 'B', F1: 2.5, F2: 2.5, phi: 60, label: '方案 B', brief: 'F₁ = 2.5 N、F₂ = 2.5 N，互成 60°', short: '2.5 + 2.5 N · 60°' },
  { id: 'C', F1: 2.0, F2: 3.0, phi: 90, label: '方案 C', brief: 'F₁ = 2.0 N、F₂ = 3.0 N，互成 90°', short: '2.0 + 3.0 N · 90°' },
]

export function planFor(id) {
  return PLANS.find((p) => p.id === id) || PLANS[0]
}

/** 弹簧测力计读数按 0.1 N 估读（0–5 N 量程，分度 0.2 N） */
export function readingN(v) {
  return Math.round(v * 10 + 1e-9) / 10
}

const rad = (deg) => (deg * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI

/**
 * 解算一个方案：F₁、F₂ 的大小、方向（单位向量，屏幕坐标 y 向下）与合力。
 * 返回的 F 是作图值（精确），Fp 是单个测力计实测读数（0.1 N），relPct 为大小相对误差（%）。
 */
export function solvePlan(planOrId) {
  const p = typeof planOrId === 'string' ? planFor(planOrId) : planOrId
  const phiR = rad(p.phi)
  const a1 = Math.atan2(p.F2 * Math.sin(phiR), p.F1 + p.F2 * Math.cos(phiR))
  const a2 = phiR - a1
  const F = p.F1 * Math.cos(a1) + p.F2 * Math.cos(a2)
  const Fc = Math.sqrt(p.F1 * p.F1 + p.F2 * p.F2 + 2 * p.F1 * p.F2 * Math.cos(phiR)) // 余弦定理校核
  const Fp = readingN(F)
  const relPct = (Math.abs(Fp - F) / F) * 100
  const dTheta = 0 // 单测力计沿 AO 延长线（竖直向下），与作图合力 F 的方向相同
  return {
    ...p,
    alpha1: deg(a1), // F₁ 在竖直方向左侧偏角（°）
    alpha2: deg(a2), // F₂ 在竖直方向右侧偏角（°）
    F,
    Fc,
    Fp,
    relPct,
    dTheta,
    ok: relPct <= TOL_PCT + 1e-9 && dTheta <= TOL_DEG + 1e-9,
    // 屏幕坐标单位向量（x 右、y 下）
    d1: { x: -Math.sin(a1), y: Math.cos(a1) },
    d2: { x: Math.sin(a2), y: Math.cos(a2) },
    dF: { x: 0, y: 1 }, // 合力 F 与 F′ 都沿 AO 延长线竖直向下
  }
}

/** 已解算的三个方案（只需解一次） */
export const SOLVED = PLANS.map((p) => solvePlan(p))

export function solvedFor(id) {
  return SOLVED.find((s) => s.id === id) || SOLVED[0]
}

/** 最近一次「作图对比」的结果行（用于记录表的去重与展示） */
export function recordFor(id) {
  const s = solvedFor(id)
  return {
    planId: s.id,
    F1: s.F1,
    F2: s.F2,
    phi: s.phi,
    F: s.F,
    Fp: s.Fp,
    relPct: s.relPct,
    dTheta: s.dTheta,
    ok: s.ok,
  }
}

export function hasPlanRecord(records, planId) {
  return (records || []).some((r) => r.planId === planId)
}

/** 追加一条记录：同一方案只记一次（重复验证不重复计数） */
export function addRecord(records, rec) {
  const list = records || []
  if (hasPlanRecord(list, rec.planId)) return { records: list, added: false }
  return { records: [...list, rec], added: true }
}

/** 结论闸门：成功验证的不同方案数 ≥ MIN_PLANS 才可下结论 */
export function concludePara(records) {
  const list = records || []
  const okPlans = []
  list.forEach((r) => {
    if (r.ok && !okPlans.some((x) => x.planId === r.planId)) okPlans.push(r)
  })
  const count = okPlans.length
  const enough = count >= MIN_PLANS
  const brief = okPlans.map((r) => `方案 ${r.planId}（ΔF/F = ${r.relPct.toFixed(1)}%）`).join('、')
  return {
    count,
    enough,
    done: enough,
    hint: enough
      ? '验证充分：点「✓ 得出结论」。'
      : `验证还不充分：至少用 ${MIN_PLANS} 个不同方案各完成一次作图对比（现在 ${count} 组成功记录）。`,
    okText: '结论：在误差允许范围内，F 与 F′ 大小相等、方向相同，验证了力的平行四边形定则。',
    lines: [
      '等效替代：两次都把橡皮条结点拉到同一位置 O，作用效果相同',
      `已用 ${count} 个方案验证：${brief || '—'}`,
      'F 是平行四边形的对角线（作图值），F′ 是单个测力计读数（实测值）',
    ],
  }
}

/** 格式化（DOM 与画布共用） */
export function fmtF(v) { return `${v.toFixed(2)} N` }
export function fmtFp(v) { return `${v.toFixed(1)} N` }
export function fmtPct(v) { return `${v.toFixed(1)}%` }