/**
 * LabPage — 实验平台主页
 *
 * 实验目录 + 实验台
 * 点击目录中的实验卡片直接进入对应实验
 */

import { useState, useCallback, useEffect, Suspense } from 'react'
import ExperimentBench from './ui/ExperimentBench'
import MobileZoom from './ui/MobileZoom'
import { installCanvasPointerBridge } from './utils/canvasPointerBridge'
import { installRotatedScroll } from './utils/rotatedScroll'
import { installMobilePanels } from './utils/mobilePanels'
import { getScene } from './scenes/registry'
import { PRESETS } from './scenes'
import { EXPERIMENT_CATALOG, CATEGORIES, DIFFICULTY_LABELS } from './scenes/catalog'
import { preloadScene } from './scenes/registry'

export default function LabPage({ onBack }) {
  const [currentExperiment, setCurrentExperiment] = useState(null)
  const [showCatalog, setShowCatalog] = useState(true)
  const [activeCategory, setActiveCategory] = useState('mechanics')
  const [showBeyond, setShowBeyond] = useState(true)
  const [gradeFilter, setGradeFilter] = useState('all')
  /* 力学手机横屏：Tab1 右侧信息栏改为右侧滑出抽屉（演示区占满整屏宽）。
     默认收起，避免 240px 信息栏把 844px 屏宽吃掉近三成。桌面/平板不受影响。 */
  const [mechInfoOpen, setMechInfoOpen] = useState(false)
  const [mechHasSide, setMechHasSide] = useState(false)

  // 手机强制横屏下：修正 canvas 的 rect 与触摸→鼠标翻译（桌面/平板不生效）
  useEffect(() => {
    installCanvasPointerBridge()
    installRotatedScroll()
    installMobilePanels()
  }, [])

  // 切换实验/回到目录时收起力学说明抽屉
  useEffect(() => {
    setMechInfoOpen(false)
  }, [currentExperiment?.key, showCatalog])

  // 力学 Tab1 才有 .scene-side[data-mp-keep="1"]；切到 Tab2 时隐藏「说明」浮钮
  useEffect(() => {
    if (showCatalog || currentExperiment?.category !== 'mechanics') {
      setMechHasSide(false)
      return undefined
    }
    const check = () => {
      const root = document.querySelector('.lab-body')
      setMechHasSide(!!(root && root.querySelector('.scene-side[data-mp-keep="1"]')))
    }
    check()
    const root = document.querySelector('.lab-body')
    const ob = root ? new MutationObserver(check) : null
    if (ob && root) ob.observe(root, { childList: true, subtree: true })
    const timer = setInterval(check, 700)
    return () => {
      if (ob) ob.disconnect()
      clearInterval(timer)
    }
  }, [showCatalog, currentExperiment])

  const handleSelectExperiment = useCallback((exp) => {
    if (exp.comingSoon) return
    setCurrentExperiment(exp)
    setShowCatalog(false)
    document.body.classList.add('in-experiment')
    document.body.dataset.exp = exp.key || ''
    // 同步进横屏，不靠 effect 延时（延时会被 StrictMode/重渲染 cleanup 清掉）
    if (window.mimoEnterLandscape) window.mimoEnterLandscape()
    // 自带竖屏布局的实验：只全屏，不锁横屏
    const portraitFriendly = (window.mimoPortraitExperiments || []).indexOf(exp.key) >= 0
    // 尽量全屏 + 尝试锁定横屏方向（Android Chrome 有效；iOS 不支持则静默失败）
    try {
      const el = document.documentElement
      if (el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen()
          .then(() => {
            try {
              if (!portraitFriendly && screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => {})
              }
            } catch (_) {}
            if (window.mimoEnterLandscape) window.mimoEnterLandscape()
          })
          .catch(() => {})
      }
    } catch (_) {}
  }, [])

  const handleBackToCatalog = useCallback(() => {
    setShowCatalog(true)
    setCurrentExperiment(null)
    // 回目录必须退出横屏，恢复竖屏目录
    if (window.mimoExitLandscape) window.mimoExitLandscape()
    document.body.classList.remove('in-experiment')
    delete document.body.dataset.exp
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } catch (_) {}
  }, [])

  // 深链：?exp=<key> 直接进对应实验（方便分享与逐项自测）
  useEffect(() => {
    let key = ''
    try {
      key = new URLSearchParams(window.location.search).get('exp') || ''
    } catch (_) { key = '' }
    if (!key) return
    const exp = EXPERIMENT_CATALOG.find((e) => e.key === key)
    if (exp) handleSelectExperiment(exp)
  }, [handleSelectExperiment])

  // 进入实验：统一手机横屏（真横屏或强制横屏，只保留一种体验）
  // 回目录：必须退出横屏
  useEffect(() => {
    if (currentExperiment && !showCatalog) {
      document.body.classList.add('in-experiment')
      document.body.dataset.exp = currentExperiment.key || ''
      if (window.mimoEnterLandscape) window.mimoEnterLandscape()
      return () => {
        document.body.classList.remove('in-experiment')
      }
    }
    // 目录态：退出横屏 + 清标记
    document.body.classList.remove('in-experiment')
    delete document.body.dataset.exp
    if (window.mimoExitLandscape) window.mimoExitLandscape()
    return () => document.body.classList.remove('in-experiment')
  }, [currentExperiment, showCatalog])

  // 目录页：空闲时先把当前分类的前几个实验悄悄下载好，手指点下去就不用干等。
  // 省流量模式或 2G 网络下不预取，避免偷用户流量。
  useEffect(() => {
    if (!showCatalog) return undefined
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    if (conn && (conn.saveData || /2g/i.test(conn.effectiveType || ''))) return undefined
    const keys = EXPERIMENT_CATALOG
      .filter(e => e.category === activeCategory && !e.comingSoon)
      .slice(0, 3)
      .map(e => e.key)
    if (!keys.length) return undefined
    let cancelled = false
    const run = () => keys.forEach(key => { if (!cancelled) preloadScene(key) })
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(run, { timeout: 4000 })
      : setTimeout(run, 2500)
    return () => {
      cancelled = true
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [showCatalog, activeCategory])

  // 获取当前实验的预设
  const getPreset = useCallback(() => {
    if (!currentExperiment) return null
    if (currentExperiment.preset && PRESETS[currentExperiment.preset]) {
      return PRESETS[currentExperiment.preset]
    }
    return null
  }, [currentExperiment])

  // 目录页
  if (showCatalog) {
    const filteredExps = EXPERIMENT_CATALOG.filter(e => {
      if (e.category !== activeCategory) return false
      if (!showBeyond && e.beyondCurriculum) return false
      if (gradeFilter !== 'all' && e.grade !== gradeFilter) return false
      return true
    })

    return (
      <div className="catalog-shell" style={styles.catalogPage}>
        {/* 顶部导航 */}
        <div style={styles.catalogHeader}>
          {onBack && (
            <div style={styles.backBtn} onClick={onBack}>← 返回</div>
          )}
          <div style={styles.catalogTitle}>
            <span style={styles.catalogLogo}>🔬</span>
            <span>物理仿真实验室</span>
          </div>
          <div style={styles.catalogSubtitle}>课程标准 · 交互仿真 · 实时数据</div>
        </div>

        {/* 分类标签：手机横向可滑，保证电学/光学等可见 */}
        <div className="category-tabs" style={styles.categoryTabs}>
          {CATEGORIES.map(cat => {
            const count = EXPERIMENT_CATALOG.filter(e => e.category === cat.key).length
            const ready = EXPERIMENT_CATALOG.filter(e => e.category === cat.key && !e.comingSoon).length
            return (
              <div
                key={cat.key}
                className="category-tab"
                style={{
                  ...styles.categoryTab,
                  borderColor: activeCategory === cat.key ? cat.color : 'transparent',
                  background: activeCategory === cat.key ? `${cat.color}15` : 'transparent',
                }}
                onClick={() => setActiveCategory(cat.key)}
              >
                <span style={styles.categoryIcon}>{cat.icon}</span>
                <span style={{
                  ...styles.categoryName,
                  color: activeCategory === cat.key ? cat.color : '#8b949e',
                }}>
                  {cat.name}
                </span>
                <span style={styles.categoryCount}>{ready}/{count}</span>
              </div>
            )
          })}
        </div>

        {/* 筛选工具栏 */}
        <div style={styles.filterBar}>
          <div style={styles.filterGroup}>
            <span style={styles.filterLabel}>超纲：</span>
            <button
              style={{
                ...styles.filterBtn,
                background: !showBeyond ? '#4A90D9' : '#f0f0f0',
                color: !showBeyond ? '#fff' : '#555',
              }}
              onClick={() => setShowBeyond(false)}
            >仅课标</button>
            <button
              style={{
                ...styles.filterBtn,
                background: showBeyond ? '#4A90D9' : '#f0f0f0',
                color: showBeyond ? '#fff' : '#555',
              }}
              onClick={() => setShowBeyond(true)}
            >含超纲</button>
          </div>
          <div style={styles.filterGroup}>
            <span style={styles.filterLabel}>年级：</span>
            {['all', '八年级', '九年级', '高一', '高二', '高三'].map(g => (
              <button
                key={g}
                style={{
                  ...styles.filterBtn,
                  background: gradeFilter === g ? '#4A90D9' : '#f0f0f0',
                  color: gradeFilter === g ? '#fff' : '#555',
                }}
                onClick={() => setGradeFilter(g)}
              >{g === 'all' ? '全部' : g}</button>
            ))}
          </div>
          {(gradeFilter !== 'all' || !showBeyond) && (
            <div style={{...styles.filterGroup, marginLeft: 'auto'}}>
              <button
                style={{...styles.filterBtn, background: '#eee', color: '#888'}}
                onClick={() => { setGradeFilter('all'); setShowBeyond(true) }}
              >重置筛选</button>
            </div>
          )}
        </div>

        {/* 实验卡片网格 */}
        <div style={styles.experimentGrid}>
          {filteredExps.map(exp => (
            <div
              key={exp.key}
              style={{
                ...styles.experimentCard,
                opacity: exp.comingSoon ? 0.66 : 1,
                cursor: exp.comingSoon ? 'not-allowed' : 'pointer',
                borderColor: exp.comingSoon ? '#21262d' : '#30363d',
              }}
              onPointerEnter={() => preloadScene(exp.key)}
              onTouchStart={() => preloadScene(exp.key)}
              onFocus={() => preloadScene(exp.key)}
              onClick={() => handleSelectExperiment(exp)}
            >
              {/* 卡片头部 */}
              <div style={styles.cardHeader}>
                <span style={styles.cardIcon}>
                  {CATEGORIES.find(c => c.key === exp.category)?.icon ?? '🔬'}
                </span>
                <div style={styles.cardBadges}>
                  {exp.examLevel && (
                    <span style={{
                      fontSize: 11,
                      color: exp.examLevel === '★★★' ? '#f44336' : exp.examLevel === '★★' ? '#FF9800' : '#8b949e',
                      background: exp.examLevel === '★★★' ? 'rgba(244,67,54,0.1)' : exp.examLevel === '★★' ? 'rgba(255,152,0,0.1)' : 'rgba(139,148,158,0.1)',
                      padding: '2px 8px',
                      borderRadius: 4,
                    }}>
                      {exp.examLevel}
                    </span>
                  )}
                  <span style={styles.difficultyBadge}>
                    {DIFFICULTY_LABELS[exp.difficulty]}
                  </span>
                  <span style={styles.gradeBadge}>{exp.grade}</span>
                  {exp.beyondCurriculum && (
                    <span style={styles.beyondBadge} title={exp.beyondReason || '超出中学物理课标'}>超纲</span>
                  )}
                </div>
              </div>

              {/* 卡片内容 */}
              <div style={styles.cardBody}>
                <div style={styles.cardName}>{exp.name}</div>
                <div style={styles.cardDesc}>{exp.objective || exp.description}</div>
              </div>

              {/* 标签 */}
              <div style={styles.cardTags}>
                {exp.tags.map(tag => (
                  <span key={tag} style={styles.tag}>{tag}</span>
                ))}
              </div>

              {/* 状态指示 */}
              {exp.comingSoon ? (
                <div style={styles.comingSoon}>{exp.comingSoonText || '🔜 即将上线'}</div>
              ) : (
                <div style={styles.startHint}>▶ 点击进入实验</div>
              )}
            </div>
          ))}
        </div>

        {/* 底部统计 */}
        <div style={styles.catalogFooter}>
          <span>共 {EXPERIMENT_CATALOG.length} 个实验</span>
          <span style={{color:'#4CAF50'}}>已上线 {EXPERIMENT_CATALOG.filter(e => !e.comingSoon).length} 个</span>
          <span style={{color:'#FF9800'}}>待上线 {EXPERIMENT_CATALOG.filter(e => e.comingSoon).length} 个</span>
          <span style={{color:'#9C27B0'}}>超纲 {EXPERIMENT_CATALOG.filter(e => e.beyondCurriculum).length} 个</span>
        </div>
      </div>
    )
  }

  // 实验台：查注册表拿懒加载组件；未实现的 key 回落到通用实验台
  const sceneEntry = getScene(currentExperiment?.key)
  const SceneComp = sceneEntry?.Component ?? null

  return (
    <div className="lab-shell" style={styles.labContainer}>
      <div className="lab-header" style={styles.labHeader}>
        <div style={styles.backToCatalog} onClick={handleBackToCatalog}>
          ← 返回目录
        </div>
        <div style={styles.labTitle}>
          <span>{CATEGORIES.find(c => c.key === currentExperiment?.category)?.icon}</span>
          <span>{currentExperiment?.name ?? '自由实验'}</span>
          {currentExperiment?.headerSubtitle && (
            <span style={styles.labSubtitle}>· {currentExperiment.headerSubtitle}</span>
          )}
        </div>
        <div style={styles.labMeta}>
          {currentExperiment?.headerMeta ? (
            <span>{currentExperiment.headerMeta}</span>
          ) : (
            <>
              <span>{currentExperiment?.grade}</span>
              <span>{DIFFICULTY_LABELS[currentExperiment?.difficulty ?? 0]}</span>
            </>
          )}
          {currentExperiment?.beyondCurriculum && (
            <span style={{
              fontSize: 11,
              color: '#e6db74',
              background: 'rgba(230,219,116,0.15)',
              padding: '2px 8px',
              borderRadius: 4,
            }} title={currentExperiment?.beyondReason || '超出中学物理课标'}>
              超纲
            </span>
          )}
        </div>
      </div>

      <div
        className={`lab-body lab-cat-${currentExperiment?.category ?? 'none'}${mechInfoOpen ? ' mech-info-open' : ''}`}
        style={styles.labBody}
      >
        <MobileZoom>
        {SceneComp ? (
          <Suspense fallback={<SceneFallback />}>
            <SceneComp {...sceneEntry.props} />
          </Suspense>
        ) : (
          <ExperimentBench
            preset={getPreset()}
            title={currentExperiment?.name ?? '自由实验'}
            quickCircuit={currentExperiment?.quickCircuit ?? false}
            category={currentExperiment?.category ?? null}
          />
        )}
        </MobileZoom>
        {currentExperiment?.category === 'mechanics' && mechHasSide && (
          <button
            type="button"
            className="mech-info-toggle"
            aria-expanded={mechInfoOpen}
            onClick={() => setMechInfoOpen((v) => !v)}
          >
            {mechInfoOpen ? '✕ 收起' : '📖 说明'}
          </button>
        )}
      </div>
    </div>
  )
}

/** 懒加载占位：该实验的 chunk 下载期间显示 */
function SceneFallback() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 2500)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="scene-fallback" style={styles.sceneFallback}>
      <span className="scene-fallback-dot" />
      <span>{slow ? '正在下载实验资源，网速慢时会久一点…' : '正在加载实验…'}</span>
    </div>
  )
}

const styles = {
  // ===== 目录页 =====
  catalogPage: {
    minHeight: '100dvh',
    height: '100dvh',
    overflow: 'auto',
    WebkitOverflowScrolling: 'touch',
    background: '#0d1117',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    display: 'flex',
    flexDirection: 'column',
  },
  catalogHeader: {
    padding: '24px 16px 0',
    textAlign: 'center',
  },
  backBtn: {
    position: 'absolute',
    top: 20,
    left: 20,
    padding: '6px 16px',
    background: '#161b22',
    color: '#8b949e',
    border: '1px solid #30363d',
    borderRadius: 6,
    fontSize: 13,
    cursor: 'pointer',
  },
  catalogTitle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    fontSize: 28,
    fontWeight: 700,
    color: '#c9d1d9',
  },
  catalogLogo: { fontSize: 36 },
  catalogSubtitle: {
    fontSize: 14,
    color: '#8b949e',
    marginTop: 8,
  },

  // 分类标签
  categoryTabs: {
    display: 'flex',
    justifyContent: 'center',
    gap: 8,
    padding: '24px 16px 0',
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
    flexWrap: 'wrap',
  },
  categoryTab: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 20px',
    borderRadius: 8,
    border: '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  categoryIcon: { fontSize: 20 },
  categoryName: {
    fontSize: 15,
    fontWeight: 600,
  },
  categoryCount: {
    fontSize: 11,
    color: '#484f58',
    fontFamily: 'monospace',
  },

  // 筛选工具栏
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    flexWrap: 'wrap',
  },
  filterGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  filterLabel: {
    fontSize: 13,
    color: '#8b949e',
    marginRight: 4,
  },
  filterBtn: {
    padding: '4px 12px',
    borderRadius: 6,
    border: '1px solid #ccc',
    fontSize: 12,
    cursor: 'pointer',
    transition: 'all 0.15s',
    fontWeight: 500,
  },

  // 实验卡片网格
  experimentGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
    gap: 16,
    padding: '20px 16px 48px',
    flex: 1,
  },
  experimentCard: {
    background: '#161b22',
    border: '1px solid #30363d',
    borderRadius: 12,
    padding: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    transition: 'all 0.2s',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardIcon: { fontSize: 28 },
  cardBadges: {
    display: 'flex',
    gap: 6,
  },
  difficultyBadge: {
    fontSize: 11,
    color: '#FFD700',
    background: 'rgba(255, 215, 0, 0.1)',
    padding: '2px 8px',
    borderRadius: 4,
  },
  gradeBadge: {
    fontSize: 11,
    color: '#8b949e',
    background: '#21262d',
    padding: '2px 8px',
    borderRadius: 4,
  },
  cardBody: {
    flex: 1,
  },
  cardName: {
    fontSize: 16,
    fontWeight: 600,
    color: '#c9d1d9',
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 13,
    color: '#8b949e',
    lineHeight: 1.5,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  cardTags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
  },
  tag: {
    fontSize: 10,
    color: '#58a6ff',
    background: 'rgba(88, 166, 255, 0.1)',
    padding: '2px 8px',
    borderRadius: 4,
  },
  startHint: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: 500,
    textAlign: 'center',
    padding: '6px 0',
    borderTop: '1px solid #21262d',
  },
  comingSoon: {
    fontSize: 12,
    color: '#8b949e',
    textAlign: 'center',
    padding: '6px 0',
    borderTop: '1px solid #21262d',
  },
  beyondBadge: {
    fontSize: 10,
    color: '#e6db74',
    background: 'rgba(230,219,116,0.12)',
    padding: '1px 6px',
    borderRadius: 3,
    fontWeight: 600,
  },
  catalogFooter: {
    padding: '16px 40px',
    textAlign: 'center',
    fontSize: 12,
    color: '#484f58',
    borderTop: '1px solid #21262d',
  },

  // ===== 实验台 =====
  labContainer: {
    height: '100%',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    background: '#0d1117',
    overflow: 'hidden',
  },
  labHeader: {
    minHeight: 40,
    height: 'auto',
    background: '#161b22',
    borderBottom: '1px solid #30363d',
    display: 'flex',
    alignItems: 'center',
    padding: '4px 12px',
    gap: 10,
    flexShrink: 0,
    flexWrap: 'wrap',
    zIndex: 50,
    position: 'relative',
  },
  backToCatalog: {
    padding: '4px 12px',
    background: '#21262d',
    color: '#c9d1d9',
    border: '1px solid #30363d',
    borderRadius: 4,
    fontSize: 12,
    cursor: 'pointer',
    flexShrink: 0,
  },
  labTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 15,
    fontWeight: 600,
    color: '#c9d1d9',
    minWidth: 0,
    flex: 1,
  },
  labMeta: {
    display: 'flex',
    gap: 8,
    fontSize: 12,
    color: '#8b949e',
    marginLeft: 'auto',
    flexShrink: 0,
    whiteSpace: 'nowrap',
    overflow: 'visible',
    alignItems: 'center',
  },
  labSubtitle: {
    fontSize: 11.5,
    fontWeight: 400,
    color: '#8b949e',
    marginLeft: 2,
    whiteSpace: 'nowrap',
  },
  sceneFallback: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    fontSize: 13,
    color: '#8b949e',
  },
  labBody: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    // 必须建定位上下文：场景根节点是 position:absolute; inset:0，
    // 少了这一行它会越过 lab-body 相对 #root 铺满全屏，把「返回目录」顶栏盖住。
    position: 'relative',
  },
}


