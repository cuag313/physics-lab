/**
 * CircuitLibrary.jsx — “电路图库 / 一键搭建”弹窗
 *
 * 数据来自 nbCircuits.json（由 D:\NB物理实验 的 .nbres 解密、筛选、转换而来）。
 * 每张卡片先看电路图，点一下就把整张电路搭到画布上。
 */
import { useMemo, useState } from 'react'
import CircuitDiagram, { diagramFromCircuit } from './CircuitDiagram.jsx'

const GROUPS = ['全部', '基础电路', '规律探究', '测量实验', '故障与动态', '生活应用', '高中拓展']

/* 用「器材 + 接线」重新生成标准原理图，而不是直接照搬 NB 原始坐标；
   这样电池、开关、灯泡的符号和走线都按教材图重排，不会出现 NB 原图的怪折线。 */
function standardDiagram(c) {
  if (c.key === 'nb-ammeter-practice' && c.diagram) return c.diagram
  const comps = (c.parts || []).map((p, i) => ({ id: i + 1, ...p }))
  const wires = (c.wires || []).map((w) => {
    const a = Array.isArray(w) ? w[0] : w.a
    const ta = Array.isArray(w) ? w[1] : w.ta
    const b = Array.isArray(w) ? w[2] : w.b
    const tb = Array.isArray(w) ? w[3] : w.tb
    return { a: `${Number(a) + 1}:${ta}`, b: `${Number(b) + 1}:${tb}` }
  })
  // 纯串联环用拓扑矩形重排；有分支的复杂图保留 NB 作者的原始布局，
  // 强行分层反而会把并联/电表支路挤成一团。
  const deg = new Array(comps.length).fill(0)
  for (const w of wires) {
    const ai = Number(w.a.split(':')[0]) - 1
    const bi = Number(w.b.split(':')[0]) - 1
    if (deg[ai] != null) deg[ai]++
    if (deg[bi] != null) deg[bi]++
  }
  const pure = comps.length >= 3 && deg.every((d) => d === 2)
  if (!pure && c.diagram && comps.length > 7) return c.diagram
  const out = diagramFromCircuit(comps, wires)
  return out || c.diagram
}

export default function CircuitLibrary({ open, onClose, circuits, onBuild, activeKey }) {
  const [group, setGroup] = useState('全部')
  const [q, setQ] = useState('')

  const shown = useMemo(() => {
    const key = q.trim()
    return circuits.filter((c) => {
      if (group !== '全部' && c.group !== group) return false
      if (!key) return true
      return (c.name + c.desc + c.level).includes(key)
    })
  }, [circuits, group, q])

  if (!open) return null

  return (
    <div className="csx-lib-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="csx-lib" role="dialog" aria-label="电路图库">
        <header className="csx-lib-head">
          <div>
            <h3>电路图库 <span className="csx-lib-tag">NB 物理实验</span></h3>
            <p>选一张电路图，一键搭成桌面上的实物电路；搭好后仍可自由改线、换器材。</p>
          </div>
          <button type="button" className="csx-lib-close" onClick={onClose} aria-label="关闭">×</button>
        </header>

        <div className="csx-lib-tools">
          <div className="csx-lib-tabs">
            {GROUPS.map((g) => (
              <button key={g} type="button" className={`csx-lib-tab ${group === g ? 'on' : ''}`} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
          <input className="csx-lib-search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="搜索电路 / 知识点…" aria-label="搜索电路" />
        </div>

        <div className="csx-lib-grid">
          {shown.map((c) => (
            <article key={c.key} className={`csx-lib-card ${activeKey === c.key ? 'active' : ''}`}>
              <button type="button" className="csx-lib-thumb" onClick={() => onBuild(c)} title={`一键搭建：${c.name}`}>
                <CircuitDiagram data={standardDiagram(c)} width={300} height={168} title={c.name} />
                <span className="csx-lib-build">⚡ 一键搭建</span>
              </button>
              <div className="csx-lib-meta">
                <div className="csx-lib-title">
                  <b>{c.name}</b>
                  {activeKey === c.key ? <span className="csx-lib-now">当前</span> : null}
                </div>
                <p>{c.desc}</p>
                <div className="csx-lib-foot">
                  <span>
                    <span className={`csx-lib-lv ${c.level === '高中' ? 'senior' : ''}`}>{c.level}</span>
                    {' '}{c.group} · {c.parts.length} 件器材
                  </span>
                  <button type="button" className="csx-lib-btn" onClick={() => onBuild(c)}>搭到桌面 →</button>
                </div>
              </div>
            </article>
          ))}
          {!shown.length ? <div className="csx-lib-none">没有匹配的电路，换个关键词试试。</div> : null}
        </div>

        <footer className="csx-lib-footbar">
          <span>共 {circuits.length} 个电路 · 电路图取自 NB 物理实验本地资源（.nbres 解密后转换）</span>
          <span>初中 {circuits.filter((c) => c.level === '初中').length} · 高中 {circuits.filter((c) => c.level === '高中').length}</span>
        </footer>
      </div>
    </div>
  )
}
