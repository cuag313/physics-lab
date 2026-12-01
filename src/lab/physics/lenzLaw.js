/**
 * lenzLaw — 楞次定律判定内核
 *
 * 物理口径（与课堂实验、参考抖音一致）：
 *  1. 条形磁铁一端以 polarity 朝向线圈（N | S）；
 *  2. motion：approach 靠近（插入）/ leave 远离（拔出）/ hold 静止；
 *  3. 闭合回路：穿过线圈的磁通量 Φ 发生变化才产生感应电动势；
 *     回路断开时只有感应电动势、无感应电流，也无磁场作用力。
 *  4. 感应电流的磁场 B′ 总要阻碍引起感应电流的磁通量变化：
 *       Φ 增大 → B′ 与原磁场反向（增反）；
 *       Φ 减小 → B′ 与原磁场同向（减同）。
 *  5. 由右手螺旋定则（四指沿电流方向，大拇指指向 B′ 方向）定电流旋向；
 *       从线圈朝磁铁这一侧看：B′ 指向磁铁（近端感应 N 极）→ 电流 ↺；
 *                           B′ 背离磁铁（近端感应 S 极）→ 电流 ↻。
 *  6. 受力：靠近时感应极性与磁铁端同名 → 排斥（来拒）；
 *          远离时异名 → 吸引（去留）。
 *
 * 约定：线圈轴线水平，磁铁在左端朝线圈运动；“朝向线圈的一端”即磁铁右端。
 * 原磁场方向（在线圈内部）：N 极朝线圈时原磁场向右（离开 N 极），S 极朝线圈时原磁场向左（指向 S 极）。
 */

/**
 * 判定一次感应结果
 * @param {object} p
 * @param {'N'|'S'} p.polarity  磁铁朝向线圈的一端
 * @param {'approach'|'leave'|'hold'} p.motion 运动方式
 * @param {boolean} [p.closed=true] 回路是否闭合（断开则无感应电流/作用力）
 * @param {number} [p.speed=1] 运动速度倍率（只影响强度，不影响方向）
 * @returns {object} 判定结果，方向字段在断开/静止时给 null
 */
export function lenzJudge({ polarity, motion, closed = true, speed = 1 }) {
  const pol = polarity === 'S' ? 'S' : 'N'
  const moving = motion === 'approach' || motion === 'leave'
  const fluxIncreasing = motion === 'approach'

  // 原磁场沿线圈轴线的方向（+1 向右，-1 向左）
  const originalB = pol === 'N' ? 1 : -1

  // 回路断开：有磁通变化与感应电动势，但无感应电流
  if (!closed) {
    return base({
      pol, motion, closed: false, speed,
      fluxChange: moving ? (fluxIncreasing ? '增加' : '减少') : '不变',
      inducedCurrent: null,
      inducedB: null,
      inducedPole: null,
      force: null,
      galv: null,
      intensity: 0,
    })
  }

  // 静止：Φ 不变，无感应电流
  if (!moving) {
    return base({
      pol, motion, closed, speed,
      fluxChange: '不变',
      inducedCurrent: null,
      inducedB: null,
      inducedPole: null,
      force: null,
      galv: null,
      intensity: 0,
    })
  }

  // 感应磁场 B′ 方向（轴线 +1/-1）：增反减同
  const inducedB = fluxIncreasing ? -originalB : originalB

  // 靠近（来拒）：线圈近端必须与磁铁端同名 → 排斥；远离（去留）：异名 → 吸引。
  // 这是楞次定律「阻碍靠近/挽留远离」的直接结果，极性与受力一一对应。
  const inducedPole = fluxIncreasing ? pol : (pol === 'N' ? 'S' : 'N')

  // 电流旋向（从磁铁一侧、朝线圈看）：近端为 N → ↺；近端为 S → ↻
  const inducedCurrent = inducedPole === 'N' ? 'CCW' : 'CW'

  // 受力：靠近排斥（同名极），远离吸引（异名极）
  const force = fluxIncreasing ? 'repel' : 'attract'

  // 检流计偏转方向（以 N 极靠近 → 右偏为基准标定）
  const galv = galvanDeflect({ pol, fluxIncreasing })

  // 强度随速度单调，方向判定不依赖它
  const intensity = Math.min(1, Math.abs(speed))

  return base({
    pol, motion, closed, speed,
    fluxChange: fluxIncreasing ? '增加' : '减少',
    inducedCurrent,
    inducedB,
    inducedPole,
    force,
    galv,
    intensity,
  })
}

/** N 极靠近标定为指针右偏；方向翻转规则：极性换、运动换，任一换则偏转换向 */
function galvanDeflect({ pol, fluxIncreasing }) {
  const baseRight = pol === 'N' ? 1 : -1
  const sign = fluxIncreasing ? baseRight : -baseRight
  return sign > 0 ? 'right' : 'left'
}

function base(o) {
  return {
    ...o,
    currentSymbol: o.inducedCurrent === 'CCW' ? '↺' : o.inducedCurrent === 'CW' ? '↻' : '—',
    forceLabel: o.force === 'repel' ? '来拒（排斥）' : o.force === 'attract' ? '去留（吸引）' : '—',
    galvLabel: o.galv === 'right' ? '右偏' : o.galv === 'left' ? '左偏' : '—',
  }
}

/**
 * 四象限规律表（课堂记录口径）
 * 每行：磁铁端 | 运动 | Φ 变化 | 感应磁场 | 电流旋向 | 近端感应极 | 受力 | 检流计
 */
export function lenzTable() {
  const rows = []
  for (const pol of ['N', 'S']) {
    for (const motion of ['approach', 'leave']) {
      rows.push(lenzJudge({ polarity: pol, motion, closed: true }))
    }
  }
  return rows
}
