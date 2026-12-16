/**
 * 气体实验定律 · 统一物理口径（Tab1 演示 / Tab2 自己动手 / 侧栏 / 数据表 / 单测共用）
 *
 * 参考：
 *   · 人教版选择性必修三 第二章「气体、固体和液体」
 *     2.1 实验：探究等温情况下一定质量气体压强与体积的关系（玻意耳定律 pV = C）
 *     2.2 气体的等容变化和等压变化（查理定律 p/T = C、盖-吕萨克定律 V/T = C）
 *   · NB「AirTempExp / 探究气体等温变化的规律」图集：刻度管 0~4 cm、S = 1 cm²、压力表 0~2.0×10⁵ Pa
 *   · NB「SensorTempAndPascal」图集：带塞试管浸在水浴中 + 温度传感器（−10~200 ℃）+ 压强传感器（0~700 kPa）
 *
 * 三条定律都描述「一定质量的某种气体」，温度一律用热力学温度 T = t + 273（K），压强单位取 ×10⁵ Pa。
 */

export const T_KELVIN = 273          // T = t + 273（K），高中口径
export const ROOM_T_C = 27           // 室温 27 ℃ → T = 300 K

/* ======================= ① 玻意耳定律（等温 · 玻意耳实验） =======================
 * 装置：带刻度玻璃管（0~4 cm，横截面积 S = 1 cm²），上端接压力表，下端活塞可推。
 * 初始：活塞在 0 刻线（管底），空气柱长 L0 = 4.0 cm → V0 = L0·S = 4.0 mL；
 *       压强等于大气压 p0 = 1.00×10⁵ Pa。
 * 缓慢推活塞（等温）：p·V = p0·V0 = 4.00×10⁵ Pa·mL = 恒量（≈ 0.40 J）。
 * 6 个读数位置 L = 4.0 / 3.6 / 3.2 / 2.8 / 2.5 / 2.0 cm（活塞停靠位），
 * 对应 p = 4.00/L = 1.00 / 1.11 / 1.25 / 1.43 / 1.60 / 2.00（×10⁵ Pa）—— 都在压力表 0~2.0 量程内。
 * 读数按 0.01×10⁵ Pa 估读，逐组 p×V 四舍五入到 0.01 都是 4.00，便于学生自己乘出来核对。
 */
export const BOYLE = {
  S: 1.0,               // 横截面积 cm²（NB 图集标注 S=1cm²）
  T: ROOM_T_C + T_KELVIN, // 300 K（等温：缓慢推拉，气体与外界充分热交换）
  L0: 4.0,              // 初始空气柱长 cm
  p0: 1.0,              // 初始压强 ×10⁵ Pa（大气压）
  pMax: 2.0,            // 压力表量程 ×10⁵ Pa（NB 表盘 0~2.0）
  LMin: 2.0,            // 活塞能推到的最短空气柱 cm（再压压强就超量程）
  stops: [4.0, 3.6, 3.2, 2.8, 2.5, 2.0], // 6 个读数位置（cm）
}

export const BOYLE_V0 = BOYLE.L0 * BOYLE.S              // 4.0 mL
export const BOYLE_C = BOYLE.p0 * BOYLE_V0              // 4.00（×10⁵ Pa·mL）= pV 恒量

/** 空气柱长 L(cm) → 体积 V(mL) */
export function boyleV(L) { return L * BOYLE.S }

/** 空气柱长 L(cm) → 压强读数 p（×10⁵ Pa，两位小数） */
export function boyleP(L) { return Math.round((BOYLE_C / (L * BOYLE.S)) * 100) / 100 }

/** 空气柱长 L(cm) → pV（×10⁵ Pa·mL，两位小数）：由读数 p×V 得到，恒为 4.00 */
export function boylePV(L) { return Math.round(boyleP(L) * L * BOYLE.S * 100) / 100 }

/** 6 组标准数据（Tab1 步骤① 与 Tab2 数据表同一套） */
export const BOYLE_ROWS = BOYLE.stops.map((L, i) => ({
  no: i + 1, L, V: boyleV(L), p: boyleP(L), pV: boylePV(L),
}))

/* ======================= ② 查理定律（等容 · 水浴加热） =======================
 * 装置：带塞试管（内封一定质量空气）浸在水浴烧杯中，插入温度传感器与压强传感器。
 * 封闭体积 V 不变；27 ℃ 时管内压强等于大气压 p0 = 1.00×10⁵ Pa。
 * 水浴缓慢升温（不沸腾，上限 87 ℃ ＜ 100 ℃）：p = p0·T/T0，p/T = 1.00×10⁵/300 = 333 Pa/K = 恒量。
 * 6 组水浴温度 27 / 39 / 51 / 63 / 75 / 87 ℃ → T = 300…360 K → p = 1.00…1.20（×10⁵ Pa）。
 * 量程：温度传感器 −10~200 ℃、压强传感器 0~700 kPa（NB 器材标注），全部读数都在量程内。
 */
export const CHARLES = {
  V: 2.0,               // 封闭气体体积 mL（试管内空气，保持不变）
  t0: ROOM_T_C,         // 27 ℃
  T0: ROOM_T_C + T_KELVIN, // 300 K
  p0: 1.0,              // 27 ℃ 时压强 ×10⁵ Pa
  tempsC: [27, 39, 51, 63, 75, 87],
  tSensorMin: -10, tSensorMax: 200, // 温度传感器量程 ℃
  pSensorMaxKPa: 700,   // 压强传感器量程 kPa（= 7.0×10⁵ Pa）
}

export const CHARLES_K = CHARLES.p0 / CHARLES.T0 * 1e5   // p/T 恒量 = 333.3 Pa/K

export function cToK(t) { return t + T_KELVIN }

/** 水浴温度 t(℃) → 压强读数 p（×10⁵ Pa，两位小数） */
export function charlesP(t) { return Math.round(CHARLES.p0 * cToK(t) / CHARLES.T0 * 100) / 100 }

/** 水浴温度 t(℃) → p/T（Pa/K，取整） */
export function charlesPT(t) { return Math.round(charlesP(t) * 1e5 / cToK(t)) }

export const CHARLES_ROWS = CHARLES.tempsC.map((t, i) => ({
  no: i + 1, t, T: cToK(t), p: charlesP(t), pT: charlesPT(t),
}))

/* ======================= ③ 盖-吕萨克定律（等压 · 自由活塞） =======================
 * 装置：竖直玻璃筒（S = 2.0 cm²）浸在水浴中，筒内轻活塞上方与大气相通、可自由滑动，
 *       所以气体压强始终等于大气压 p = 1.00×10⁵ Pa（等压）。
 * 27 ℃ 时空气柱长 L0 = 5.0 cm → V0 = L0·S = 10.0 mL；水浴缓慢升温到 87 ℃，V = V0·T/T0。
 * V/T = 10.0/300 = 0.0333 mL/K = 恒量；6 组 V = 10.0 / 10.4 / 10.8 / 11.2 / 11.6 / 12.0 mL
 * （对应空气柱长 5.0 → 6.0 cm，活塞始终在水面以下、与外界无摩擦自由滑动）。
 */
export const GAYLUSSAC = {
  S: 2.0,               // 玻璃筒横截面积 cm²
  V0: 10.0,             // 27 ℃ 时气体体积 mL
  L0: 5.0,              // 27 ℃ 时空气柱长 cm
  LMax: 6.0,            // 87 ℃ 时空气柱长 cm
  p: 1.0,               // 恒定压强 ×10⁵ Pa（大气压）
  t0: ROOM_T_C,
  T0: ROOM_T_C + T_KELVIN,
  tempsC: [27, 39, 51, 63, 75, 87],
}

/** 水浴温度 t(℃) → 体积读数 V（mL，一位小数） */
export function gayV(t) { return Math.round(GAYLUSSAC.V0 * cToK(t) / GAYLUSSAC.T0 * 10) / 10 }

/** 水浴温度 t(℃) → 空气柱长 L（cm，两位小数） */
export function gayL(t) { return Math.round(GAYLUSSAC.L0 * cToK(t) / GAYLUSSAC.T0 * 100) / 100 }

/** 水浴温度 t(℃) → V/T（mL/K，四位有效数字） */
export function gayVT(t) { return Number((gayV(t) / cToK(t)).toFixed(4)) }

export const GAYLUSSAC_ROWS = GAYLUSSAC.tempsC.map((t, i) => ({
  no: i + 1, t, T: cToK(t), V: gayV(t), VT: gayVT(t),
}))

/* ======================= 图像配置（Tab1 三幅图 + Tab2 两幅图） =======================
 * 每个图：x/y 轴范围、刻度、轴名、理论曲线（用于「连线作图」）与恒量说明。
 */
export const CHARTS = {
  /* ① 等温线 p–V：双曲线的一支（V 从 4.0 压到 2.0，p 从 1.00 升到 2.00） */
  boylePV: {
    title: 'p–V 图像（等温线）',
    xLabel: 'V / mL', yLabel: 'p / ×10⁵ Pa',
    xMax: 4.5, yMax: 2.2,
    xTicks: [0, 1, 2, 3, 4], yTicks: [0, 0.5, 1.0, 1.5, 2.0],
    curve: v => (v > 0 ? BOYLE_C / v : NaN),
    domain: [BOYLE_C / 2.2, 4.4],
    note: 'pV = 4.00（双曲线的一支）',
  },
  /* ② 等容线 p–T：过原点的直线（T 用热力学温度 K） */
  charlesPT: {
    title: 'p–T 图像（等容线）',
    xLabel: 'T / K', yLabel: 'p / ×10⁵ Pa',
    xMax: 420, yMax: 1.5,
    xTicks: [0, 100, 200, 300, 400], yTicks: [0, 0.4, 0.8, 1.2],
    curve: T => (T / CHARLES.T0) * CHARLES.p0,
    domain: [0, 420],
    originExt: true,          // 延长的虚线指向原点 → 过原点
    note: 'p/T = 3.33×10² Pa/K（直线过原点）',
  },
  /* ③ 等压线 V–T：过原点的直线 */
  gayVT: {
    title: 'V–T 图像（等压线）',
    xLabel: 'T / K', yLabel: 'V / mL',
    xMax: 420, yMax: 14,
    xTicks: [0, 100, 200, 300, 400], yTicks: [0, 4, 8, 12],
    curve: T => (T / GAYLUSSAC.T0) * GAYLUSSAC.V0,
    domain: [0, 420],
    originExt: true,
    note: 'V/T = 0.0333 mL/K（直线过原点）',
  },
  /* Tab2 自己动手：p–V 与 p–1/V 两种作图 */
  boylePInvV: {
    title: 'p–1/V 图像',
    xLabel: '1/V / mL⁻¹', yLabel: 'p / ×10⁵ Pa',
    xMax: 0.58, yMax: 2.2,
    xTicks: [0, 0.1, 0.2, 0.3, 0.4, 0.5], yTicks: [0, 0.5, 1.0, 1.5, 2.0],
    curve: u => BOYLE_C * u,
    domain: [0, 0.56],
    originExt: true,
    note: 'p 与 1/V 成正比 → p 与 V 成反比',
  },
}

/** 把一组读数映射成图上的点 */
export function boylePoint(row, mode = 'pv') {
  return mode === 'pv' ? { x: row.V, y: row.p } : { x: 1 / row.V, y: row.p }
}
export function charlesPoint(row) { return { x: row.T, y: row.p } }
export function gayPoint(row) { return { x: row.T, y: row.V } }