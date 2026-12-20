/**
 * HandsOnGuide — Tab2「自己动手」的「动手任务」气泡
 *
 * 以前是一条横贯整屏的提示条，会把实验区压掉一截（手机横屏尤其明显）。
 * 现在改成浮在实验区左上角的气泡：收起时只有一枚「🧩 动手任务」小胶囊，
 * 点开是任务卡（任务一句话 + 建议器材 + 提示），点「收起」再变回气泡。
 */
import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI'

export default function HandsOnGuide({ task, goal, apparatus, tips, note }) {
  /* 兼容两套字段：老场景 task/tips，近代场景 goal/note */
  const taskText = task || goal
  const tipsText = tips || note
  const compact = useCompactUI()
  /* 默认收成一枚气泡：Tab2 的实验区本来就不宽裕，任务卡随时点开看 */
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        className="hog-bubble"
        style={{ ...styles.bubble, ...(compact ? styles.bubbleCompact : null) }}
        onClick={() => setOpen(true)}
        title="展开动手任务"
      >
        <span style={styles.bubbleIcon}>🧩</span>
        <span style={styles.bubbleLabel}>动手任务</span>
      </button>
    )
  }

  return (
    <div
      className="hog-card"
      style={{ ...styles.card, ...(compact ? styles.cardCompact : null) }}
    >
      <div style={styles.head}>
        <span style={styles.badge}>🧩 动手任务</span>
        <button type="button" style={styles.close} onClick={() => setOpen(false)} title="收起成气泡">
          收起 ▴
        </button>
      </div>
      <div style={styles.task}>{taskText}</div>
      {apparatus && <div style={styles.meta}><b>建议器材：</b>{apparatus}</div>}
      {tipsText && <div style={styles.meta}><b>提示：</b>{tipsText}</div>}
      <style>{`@keyframes hog-pop{from{opacity:0;transform:translateY(-5px) scale(.97)}to{opacity:1;transform:none}}`}</style>
    </div>
  )
}

const styles = {
  bubble: {
    position: 'absolute',
    left: 10,
    top: 8,
    zIndex: 40,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 13px 6px 9px',
    borderRadius: 999,
    border: '1px solid #F0C58A',
    background: 'linear-gradient(#FFFBEF, #FFEDCE)',
    color: '#8D4E12',
    fontSize: 12,
    fontWeight: 700,
    boxShadow: '0 6px 16px rgba(90,60,20,.18)',
    cursor: 'pointer',
    animation: 'hog-pop .16s ease-out',
  },
  bubbleCompact: {
    padding: '4px 10px 4px 7px',
    fontSize: 11,
  },
  bubbleIcon: { fontSize: 14, lineHeight: 1 },
  bubbleLabel: { whiteSpace: 'nowrap' },
  card: {
    position: 'absolute',
    left: 10,
    top: 8,
    zIndex: 40,
    width: 336,
    maxWidth: 'calc(100% - 20px)',
    maxHeight: 'calc(100% - 22px)',
    overflow: 'auto',
    padding: '9px 12px 11px',
    borderRadius: 14,
    border: '1px solid #F0C58A',
    background: 'linear-gradient(#FFFDF8, #FFF5E1)',
    color: '#5D4037',
    fontSize: 11.5,
    lineHeight: 1.62,
    boxShadow: '0 12px 30px rgba(90,60,20,.22)',
    animation: 'hog-pop .16s ease-out',
  },
  cardCompact: {
    width: 296,
    fontSize: 11,
    padding: '7px 10px 9px',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  badge: {
    fontWeight: 700,
    color: '#fff',
    background: '#E8892B',
    borderRadius: 999,
    padding: '1px 9px',
    fontSize: 11,
  },
  close: {
    border: 0,
    background: 'transparent',
    color: '#A1887F',
    fontSize: 11,
    cursor: 'pointer',
    padding: '2px 3px',
  },
  task: { color: '#4E342E', fontWeight: 600, marginBottom: 2 },
  meta: { color: '#7B5A4B', marginTop: 2 },
}
