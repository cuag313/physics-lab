import { useRef } from 'react'

/**
 * 自己动手模式的器材栏（DOM）
 * 横屏优先：放在右侧竖向滑动，把高度留给画布。
 */
const DEFAULT_ITEMS = [
  { type: 'battery', name: '电源', icon: '🔋' },
  { type: 'bulb', name: '灯泡', icon: '💡' },
  { type: 'switch', name: '开关', icon: '🔌' },
  { type: 'resistor', name: '电阻', icon: '⚡' },
  { type: 'rheostat', name: '滑变', icon: '🔧' },
  { type: 'inductor', name: '电感', icon: '🌀' },
  { type: 'capacitor', name: '电容', icon: '⚡' },
  { type: 'ammeter', name: '电流表', icon: 'Ⓐ' },
  { type: 'voltmeter', name: '电压表', icon: 'Ⓥ' },
]

const COLORS = [
  { color: '#F44336', name: '红（火线 L）' },
  { color: '#2f6fdc', name: '蓝（零线 N）' },
  { color: '#8bc34a', name: '黄绿（地线 E）' },
  { color: '#1c1f24', name: '黑（接地/负极）' },
  { color: '#FFC107', name: '黄' },
  { color: '#4CAF50', name: '绿' },
]

export default function BuilderPalette({
  items = DEFAULT_ITEMS,
  wireColor,
  onPickColor,
  onAdd,
  onDropAt,       // (type, clientX, clientY) 拖到桌面上松手时按落点放置
  hint,
  side = 'right', // right | bottom
}) {
  const isRight = side === 'right'
  const dragRef = useRef(null)
  const listRef = useRef(null)
  const suppressUntilRef = useRef(0)

  /* 手机「强制横屏」时整页被 rotate(90deg)：器材栏的排列方向（滚动方向）在屏幕上变成横向，
     而"往画布拖"的方向变成竖向。所以这里按位移主轴自己判定是滚动还是拖拽，
     不再依赖浏览器原生滚动（旋转后原生滚动方向与手指不一致，表现为"滚不动"）。 */
  const isForcedLandscape = () => typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape')

  /* 拖拽加入：在器材上按下 → 拖进桌面 → 松手，按落点放置（onDropAt）。
   * 沿器材栏方向滑动 = 滚动列表；垂直器材栏方向拖动 = 把器材拖到桌面。
   * 原地点击仍然走 onAdd。 */
  const handlePointerDown = (it) => (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const list = listRef.current
    const d = {
      type: it.type,
      x0: e.clientX,
      y0: e.clientY,
      startTop: list ? list.scrollTop : 0,
      startLeft: list ? list.scrollLeft : 0,
      rotated: isForcedLandscape(),
      mode: 'pending',
    }
    dragRef.current = d

    const move = (ev) => {
      const dx = ev.clientX - d.x0
      const dy = ev.clientY - d.y0
      /* 器材栏自身的排列方向（右侧栏=纵向，底栏=横向）与「指向画布方向」。
         整页被 rotate(90deg) 时，画布坐标 x↔屏幕 y、y↔屏幕 -x，两个方向要一起换。 */
      const along = isRight ? (d.rotated ? -dx : dy) : (d.rotated ? dy : dx)
      const across = isRight ? (d.rotated ? dy : dx) : (d.rotated ? -dx : dy)
      if (d.mode === 'pending') {
        if (Math.abs(along) > 8 || Math.abs(across) > 8) {
          d.mode = Math.abs(along) > Math.abs(across) ? 'scroll' : 'drag'
        }
      }
      if (d.mode === 'scroll' && list) {
        if (isRight) list.scrollTop = d.startTop - along
        else list.scrollLeft = d.startLeft - along
        if (ev.cancelable) ev.preventDefault()
      }
    }
    const up = (ev) => {
      dragRef.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (d.mode === 'scroll') {
        suppressUntilRef.current = performance.now() + 300   // 滚动顺手带出的 click 不算点击
        return
      }
      if (d.mode !== 'drag') return
      suppressUntilRef.current = performance.now() + 400     // 拖完 400ms 内的 click 不算点击
      if (onDropAt) onDropAt(d.type, ev.clientX, ev.clientY)
      else if (onAdd) onAdd(d.type)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const handleChipClick = (type) => {
    if (performance.now() < suppressUntilRef.current) return
    if (onAdd) onAdd(type)
  }

  return (
    <div style={isRight ? styles.wrapRight : styles.wrapBottom}>
      {/* 器材缩略图：icon 可直接传器材图纸渲染出的 SVG / 图片，统一按 40×24 缩放 */}
      <style>{`.bp-ic{display:flex;align-items:center;justify-content:center;height:24px}
.bp-ic svg{width:40px;height:24px}
.bp-ic img{width:40px;height:24px;object-fit:contain}`}</style>
      <div
        className="toolbox-list"
        ref={listRef}
        style={isRight ? styles.scrollRight : styles.scrollBottom}
      >
        <div style={isRight ? styles.labelRight : styles.label}>器材</div>
        {items.map((it, idx) => {
          /* 分组标题项：{ group: '家庭电路' } —— 只画一行小标题，不是按钮（S1-R⑫） */
          if (it.group) {
            return (
              <div key={`g-${idx}-${it.group}`} style={isRight ? styles.groupRight : styles.group}>{it.group}</div>
            )
          }
          return (
            <button
              key={it.type}
              type="button"
              style={isRight ? styles.chipRight : styles.chip}
              onPointerDown={handlePointerDown(it)}
              onClick={() => handleChipClick(it.type)}
              title={`添加${it.name}（也可直接拖到桌面）`}
            >
              <span className="bp-ic" style={styles.icon}>{it.icon}</span>
              <span style={isRight ? styles.nameRight : styles.name}>{it.name}</span>
            </button>
          )
        })}
        <div style={isRight ? styles.labelRight : styles.label}>导线</div>
        {COLORS.map((c) => (
          <button
            key={c.color}
            type="button"
            style={{
              ...(isRight ? styles.chipRight : styles.chip),
              borderColor: wireColor === c.color ? c.color : 'transparent',
              background: wireColor === c.color ? `${c.color}22` : '#fff',
            }}
            onClick={() => onPickColor && onPickColor(c.color)}
          >
            <span style={{ ...styles.swatch, background: c.color }} />
            <span style={isRight ? styles.nameRight : styles.name}>{c.name}</span>
          </button>
        ))}
        {hint && <div style={isRight ? styles.hintRight : styles.hint}>{hint}</div>}
      </div>
    </div>
  )
}

const styles = {
  wrapRight: {
    flexShrink: 0,
    width: 108,
    borderLeft: '1px solid #d0d7de',
    background: '#f6f8fa',
    minHeight: 0,
    display: 'flex',
  },
  wrapBottom: {
    flexShrink: 0,
    borderTop: '1px solid #d0d7de',
    background: '#f6f8fa',
  },
  scrollRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 6,
    overflowY: 'auto',
    overflowX: 'hidden',
    WebkitOverflowScrolling: 'touch',
    overscrollBehaviorY: 'contain',
    /* 滚动自己做（见 handlePointerDown）：旋转 90° 后原生滚动方向和手指对不上 */
    touchAction: 'none',
    padding: '8px 6px',
    width: '100%',
  },
  scrollBottom: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    overflowX: 'auto',
    overflowY: 'hidden',
    WebkitOverflowScrolling: 'touch',
    overscrollBehaviorX: 'contain',
    touchAction: 'none',
    padding: '8px 10px',
    minHeight: 56,
  },
  label: {
    flexShrink: 0,
    fontSize: 11,
    color: '#666',
    fontWeight: 600,
  },
  labelRight: {
    fontSize: 10,
    color: '#666',
    fontWeight: 700,
    textAlign: 'center',
    padding: '2px 0 0',
    flexShrink: 0,
  },
  /* 分组小标题（器材栏里把「家庭电路」和「电池组电路」隔开） */
  groupRight: {
    fontSize: 9.5,
    color: '#475569',
    fontWeight: 700,
    textAlign: 'center',
    padding: '4px 2px 1px',
    marginTop: 2,
    borderTop: '1px dashed #cbd5e1',
    letterSpacing: 0.2,
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  group: {
    fontSize: 11,
    color: '#475569',
    fontWeight: 700,
    padding: '0 6px 0 2px',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  chip: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #d0d7de',
    background: '#fff',
    cursor: 'pointer',
    minHeight: 44,
    fontSize: 12,
    color: '#24292f',
    touchAction: 'none',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
  },
  chipRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: '8px 4px',
    borderRadius: 8,
    border: '1px solid #d0d7de',
    background: '#fff',
    cursor: 'pointer',
    minHeight: 52,
    width: '100%',
    fontSize: 11,
    color: '#24292f',
    touchAction: 'none',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
    flexShrink: 0,
  },
  icon: { fontSize: 16 },
  name: { fontWeight: 600, whiteSpace: 'nowrap' },
  nameRight: { fontWeight: 600, whiteSpace: 'nowrap', fontSize: 10 },
  swatch: {
    width: 18,
    height: 10,
    borderRadius: 3,
    display: 'inline-block',
    flexShrink: 0,
  },
  hint: {
    flexShrink: 0,
    fontSize: 11,
    color: '#8b949e',
    marginLeft: 8,
    whiteSpace: 'nowrap',
  },
  hintRight: {
    fontSize: 9,
    color: '#8b949e',
    textAlign: 'center',
    lineHeight: 1.3,
    padding: '4px 0',
    flexShrink: 0,
  },
}

