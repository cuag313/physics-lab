# keplerLaws「开普勒三大定律」Tab2 对标与实验台设计（v1，2026-12-22）

> 本项目**无实体实验器材**（研究对象是行星轨道），「器材」= 太阳 + 行星 + 椭圆轨道 + 计时/采样工具；
> **1:1 口径**：太阳半径、行星半径为示意尺寸（画布标注"示意"）；**轨道几何与数据 1:1 真实**——六大行星的半长轴 a（AU）、偏心率 e、公转周期 T（年）取 NASA Planetary Fact Sheet 实测值，Tab1 ③ 四颗内行星同屏时同一比例尺（100 px/AU，比例误差 0）；Tab2 ③ 单颗行星各自放大时画布左侧标注当前比例尺"1 AU = xx px"。
> 旧版项目没有任何 Tab2（`catalog` 里 `keplerLaws.hasLab` 原为 false）。

## 一、对标：PhET「Kepler's Laws」1.2.0（HTML5，官方 4 屏）

- 地址：`https://phet.colorado.edu/sims/html/keplers-laws/1.2.0/keplers-laws_all_iframe.html`
- 屏幕：**First Law / Second Law / Third Law / All Laws** 四屏。
- 控件（官方无障碍清单）：
  - Play Area：Body 2、Velocity Body 2、Measure period（周期测量）、Measuring Tape（卷尺）。
  - Control Area：Target orbit selector（None / Apoapsis / Periapsis / Always Circular）、**Foci**（焦点）、**String**（绳画椭圆）、Axes（坐标轴）、Semiaxes（半轴）、**Eccentricity**（偏心率）、Always Circular、Speed (km/s)、Velocity、Gravity Force、Scale Slider、Grid、Measuring Tape、Stopwatch、Info button（轨道数据）、**Period Divisions**（周期等分）、**Area Values**、**Time Values**、**Swept Area**（扫过面积图）、Eraser、**T vs a Graph**（T / T² / T³ 对 a / a² / a³ 可选）、Mass Slider、Restart / Play / Step Forward、Fast / Normal / Slow、Body 1（None / Mercury / Venus / Earth / Mars / Jupiter）、Target Orbit 1–4。
- 截图观感（存档描述）：黑底太空；Second Law 屏每个等时扇形用不同亮度的紫/品红填充并标 `1.19 AU² / 0.33 years`；左栏「Swept Area」柱状图每根柱子 = 一个扇形的面积（全等高）；右栏开关标签用白字。
- 取舍：
  - 取 → 一屏一主题（First / Second / Third）三方案 + 逐项装配；"周期等分 → 扇形面积柱状图"（Area Values 可视化）；"T² vs a³ 图"；"Body 1 行星选择"（水 / 金 / 地 / 火 / 木 / 土）。
  - 不取 → 拖拽改轨道（Always Circular / 速度矢量手柄，Tab2 用选项按钮代替）；Mass Slider（教学拓展，留到万有引力项目）；Step Forward 逐帧（保留 ▶/⏸/↺ 即可）。

## 二、Tab2 实验台结构（亮色画布，画布列 + HTML 右栏）

五段式「装 → 调 → 跑 → 读 → 结」：

| 段 | 交互 | 说明 |
| --- | --- | --- |
| 选方案 | 三个方案按钮 `[data-act="scheme"][data-v="first|second|third"]` | ① 轨道定律 ② 面积定律 ③ 周期定律（各 4 件，`installed` 分桶互不影响） |
| 装 | 点部件按钮 `[data-part]` 按顺序装入；点错 → warn「先装…」 | 见下表 |
| 调 | `[data-act="opt"][data-val="e"|"pid"]` | ① e ∈ {0, 0.30, 0.60, 0.85}；② e ∈ {0.30, 0.60, 0.85}；③ 行星 ∈ {水星, 金星, 地球, 火星, 木星, 土星} |
| 跑 | `[data-act="drive"]`（▶ 演示 / ⏸ 暂停 / ▶ 继续）、`[data-act="rewind"]`（↺ 回起点） | ① 1 圈 5.0 s 画面；② 1 圈 6.0 s（8 扇区各 0.75 s）；③ 1 圈 3.2 s 画面（每颗行星单独放大，计时按各自周期 T 年） |
| 读 | 画布右列 4 张读数卡（`drawECards`）与 HTML `.res-readrow [data-read]` 同源 | ① r₁ / r₂ / r₁+r₂ / e；② 扇区面积 / 面积速度 / v近 / v远；③ a / 计时t / a³ / a³/T² |
| 结 | `[data-act="record"]` 记录（3 槽记录表 `[data-role="records"]`）；`[data-act="conclude"]` 下结论（`[data-role="conclusion"][data-done]`）；`[data-act="res-reset"]` 重置 | 闸门见下 |

### 三方案部件（错序拦截）

| 方案 | 顺序 | 未按顺序点击的提示 |
| --- | --- | --- |
| ① 轨道定律 `first` | `orbit`（椭圆轨道，a = 1.00 AU）→ `sun`（太阳放在焦点 F₁）→ `planet`（行星放在近日点）→ `aux`（第二焦点 F₂ + 连线 PF₁、PF₂） | 「先装…」 |
| ② 面积定律 `second` | `orbit` → `sun` → `planet` → `ticker`（等时计时器：周期 8 等分刻度） | 同上 |
| ③ 周期定律 `third` | `sun`（中心太阳）→ `orbit`（所选行星轨道，按真实 a、e）→ `planet`（行星放在近日点）→ `clock`（周期计时表 + 起跑线） | 同上 |

### 记录键与结论闸门

- ① 记录键 `first|e=<e>`：记 e、a = 1.00 AU、b、c、r_min、r_max、r₁+r₂ = 2.000 AU；**需 ≥ 2 个不同 e**。
- ② 记录键 `second|e=<e>`：记 e、8 个扇区的实测多边形面积（采样 48 点/扇区，鞋带公式）、平均、极差(%)、面积速度 dA/dt (AU²/年)、v近、v远、v·r；**需 ≥ 2 个不同 e**，且极差 ≤ 0.5% 才允许记录。
- ③ 记录键 `third|pid=<id>`：记行星名、a、T、e、a³、T²、a³/T² = k；**需 ≥ 3 颗不同行星**。
- 全部达标 → `conclude` 通过（`data-done="1"`）；否则只给"还差…"清单（`data-done="0"`）。
- 同键重复记录 → 拒绝「这组已经记录过了」。

### 读数卡（`data-read`）

| 方案 | 卡 1 | 卡 2 | 卡 3 | 卡 4 |
| --- | --- | --- | --- | --- |
| first | `r1` r₁ 行星到太阳（AU） | `r2` r₂ 行星到 F₂（AU） | `sum` r₁+r₂（恒 = 2.000 AU） | `ecc` 偏心率 e |
| second | `area` 扇区面积 ΔA（AU²） | `dadt` 面积速度 ΔA/Δt（AU²/年） | `vperi` 近日点速度（km/s） | `vaph` 远日点速度（km/s） |
| third | `a` 半长轴 a（AU） | `t` 计时 t（年）→ 满 1 圈锁定 T | `a3` a³（AU³） | `k` a³/T²（AU³/年²，计时中显示 "—"） |

## 三、物理自检（与指南 ①–⑥ 逐条对照）

1. **量程覆盖全部读数**：② 面积柱状图 yMax = 1.28×πab/8（e 越大 πab/8 越小，自动覆盖，顶部留出数值标签）；③ 单颗视图按 1 AU = 132 px/AU 放大并标注比例尺；a³–T² 图（横轴 a³、纵轴 T²）xMax = yMax = niceAxis 取 ≥ 1.05×max(a³, T²) 的最小档（档位表 0.08/0.2/0.4/1/4/10/40/160/400/900/1000/2000，实测取 4）；刻度只标 25% / 50% / 75%，不放最右端；③ 计时表量程 0..T（满圈停止、不再涨）；读数卡 r₁ ∈ [0.40, 1.60] AU 在设计椭圆内。
2. **平台只在持续吸热时成立**：N/A（无热学）。
3. **相变顺序**：N/A。
4. **无制冷源不能降到环境温度以下**：N/A。
5. **面积/守恒量**：8 扇区实测面积由 48 点/扇区鞋带公式计算，极差 ≤ 0.5%（几何离散误差 ≈ 0.01%）；v·r = 2·dA/dt（AU²/年 → km·AU/s 单位换算：1 AU²/年 = 4.74047 km·AU/s）；近日点 v_p = 2π·a/T·√((1+e)/(1−e))，远日点 v_a = 2π·a/T·√((1−e)/(1+e))（a = 1 AU、T = 1 年、e = 0.60：v_p = 12.566 AU/年 = 59.57 km/s；v_a = 3.142 AU/年 = 14.89 km/s；比值 4.00 = r_a/r_p）。
6. **文案与状态量一致**：所有读数由 `keplerModel.js` 统一计算（`toFixed` 规则：AU 3 位、km/s 1 位、T 3 位、k 3 位；`fmtSci` 处理 3.03×10⁻⁶）；未运行时几何读数按行星位于近日点的初始状态显示（r₁ = r近、r₂ = r远，v近 / v远 为轨道属性），计时 t 未满圈为 0、a³/T² 未满圈显示 "—"；满 1 圈后运行结束才可「记录」。

## 四、配色与版式

- 亮色画布：`#F3F7FB → #E7EEF6` 渐变 + 40 px 细网格（`rgba(120,150,180,0.10)`）。
- 太阳：径向渐变 `#FFF6C9 → #FFD54F → #F9A825`，外发光 `rgba(255,193,7,0.28)`。
- 行星（示意球体，左上高光 + 右下暗部）：水星 `#9AA7B2`、金星 `#E8C27A`、地球 `#4F9FDC`、火星 `#D2654A`、木星 `#C9A57A`、土星 `#D9C48C`；Tab1 ①② 的"演示行星"用地球蓝 `#4F9FDC`。
- 轨道线：亮场 `rgba(70,110,160,0.55)` 细实线；暗场 `rgba(140,190,255,0.55)`。
- 扇区 8 色（暗场半透明 0.26、亮场 0.30）：`#FF8A65 #FFD54F #AED581 #4DD0E1 #7986CB #BA68C8 #F06292 #90A4AE`。
- 右栏 300 px 读数卡/图表卡沿用 `drawEPanel / drawECards`；状态条 `drawEStatus`（info/ok/warn/err）；左下 `drawETag` 台前药丸。
- 手机横屏（compact）：画布顶部时间 / 参数药丸右对齐到 `G.stageRight`、y = L.top + 14（避让「🤹 动手任务」气泡）；右栏 284 px；读数卡 2×2、字号不变。