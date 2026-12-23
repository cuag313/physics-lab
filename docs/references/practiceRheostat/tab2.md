# practiceRheostat「练习使用滑动变阻器」Tab2 对标记录（1:1 实物 · 电学第 3 项，2026-12-23）

## 结论：Tab2 保持原样（冻结）

- 本次只重写 Tab1；Tab2 的 JSX 与改造前**逐字一致**：`BuilderSVG`（初始 `wireColor`）+ `InfoDock align="left" offset {left:26,top:26} hintTitle="操作说明"` + `BuilderPalette` 9 项器材 + `thumb()` 缩略图；**不改 `BuilderSVG`、`electricSvgInstruments.js`、`electricLab.js`、`BuilderPalette`**。
- Tab2 是「自己动手」自由搭建台：学生从右侧器材栏点选加入电池组、开关、灯泡、滑动变阻器、电流表、电压表等，拖拽摆放、点接线柱连线、轻点开关通断、双击电表看读数、双击器材或按 Delete 删除 —— 器材全部是 NB 同款 1:1 实物画法（`TYPES[type].render()` 同源缩略图）。
- 本课在 Tab2 里能完整复现 Tab1 的结论：滑变要「**一上一下**」接才起作用；轻点开关通断；双击电流表/电压表读示数；接成同上（短路）/同下（定值）时引擎按 `rheostatMode(wired)` 给出与 Tab1 一致的告警/读数。

## 对标来源

- NB（NOBOOK）初中物理「练习使用滑动变阻器 / 滑动变阻器的使用」：台面上 1:1 滑动变阻器（长方体瓷筒 + 绕线 + 上金属杆 + 滑片 + 四接线柱），配电池组、单刀开关、小灯泡、电流表、电压表、导线。
- 人教九上教材插图与实验室实物：常见滑变「20 Ω 2 A / 50 Ω 1.5 A」，课堂演示多用 10 Ω 2 A 量级；本平台 Tab2 器材 `rmax = CFG.RHEO_MAX = 10 Ω`（`BuilderSVG.jsx` 中滑变读数按 `rmax` 显示），本次 Tab1 铭牌统一到 10 Ω 2 A，与 Tab2 一致（不改引擎）。

## 五段式实验台对照（电学 A 类 = BuilderSVG 自由搭建）

| 段 | 力学 / 固定流程实验台 | 本项 Tab2（电学） |
| --- | --- | --- |
| ① 器材区 | 左侧固定器材架 | 右侧 `BuilderPalette` 9 项：电池（battery）、蓄电池（accumulator）、小灯泡（bulb）、单刀开关（switch）、定值电阻 5 Ω（resistor5）、**滑动变阻器（rheostat）**、电流表（ammeter）、灵敏/教学电流表（ammeterA）、电压表（voltmeter） |
| ② 工作区 | 固定坐标画布 | `BuilderSVG` 1800×1100 逻辑画布，留白→拖拽摆放→点接线柱连线，自由搭建 |
| ③ 读数 | 仪表贴在装置上 | 双击电表看读数（电流表 0.6 A / 3 A 量程、电压表 3 V / 15 V 量程按引擎 `_over` 判定），引擎读数为准 |
| ④ 记录 | 表格 | `BuilderSVG` 内置 `.esb-log` 实验记录 |
| ⑤ 结论 | 底部结论条 | Tab1 六栏 + live 卡；Tab2 用 `InfoDock` 操作说明（只讲操作） |

## 写实画法口径（`electricSvgInstruments.js` → `TYPES.rheostat`）

- 外形：190 × 79 逻辑单位；**四接线柱**位置：上排 `tl(5,5)`（C，左上）、`tr(184,6)`（D，右上）；下排 `bl(18,39)`（A，左下）、`br(174,39)`（B，右下）；中间是绕在瓷筒上的电阻丝线圈，上方一根金属杆配滑片/滑钮。
- 接线判定 `rheostatMode(wired)`（`wired` 是接入的柱 id 集合 `tl / tr / bl / br`）：上排 `tl、tr` 两个都接（`rodN >= 2`）且下排一个都没接 → `'short'`（同上两柱，只接入金属杆，R ≈ 0，告警）；`groups = 左下 + 右下 + 上排(>0 记 1)`，`groups <= 1` → `'open'`（只接一根/未接）；左下 + 上排 → `'left-wire'`（接入 A→滑片段，可变）；右下 + 上排 → `'right-wire'`（接入 滑片→B 段，可变）；其余组合（含**同下两柱 bl + br**）→ `'full-wire'`（整根电阻丝全部接入 = 10 Ω 定值，滑片不起作用）。
- 滑片拖动：`f = (p.x − c.x − RHEO_TRACK.x0) / (RHEO_TRACK.x1 − RHEO_TRACK.x0)`（0 ~ 1），`rEff` 随 `mode` 决定（`'short'` → ≈ 0；`'full-wire'` → `rmax` 定值；`'left-wire'` / `'right-wire'` → 随 `f` 线性变化）。
- 不改 `TYPES.rheostat` 外形、不改柱位、不改 `rheostatMode` 判定（13 项共用）。

## 物理口径（同一份 CFG）

- `CFG.VS = { V: 3.0, r: 0.1 }`、`CFG.BULB_R = 5.0`、`CFG.BULB_RATED = 1.8`、`CFG.RHEO_MAX = 10`、`CFG.AMM_R = 0.01`、`CFG.VOLT_R = 1e7`、`CFG.AMM_FS = 0.6`、`CFG.VOLT_FS = 3.0`。
- Tab2 `BuilderSVG` 滑变 `rmax: CFG.RHEO_MAX = 10 Ω` —— 与 Tab1 铭牌「10 Ω 2 A」、公式 `I = E/(R_L + R₁ + r)`、读数一致；Tab1 的 `RATED_I = 2 A` 是本地常量（引擎无额定电流常量），仅用于铭牌文案（电路最大电流 0.59 A < 2 A）。
- `solveCircuit`（节点法 MNA）是 Tab2 读数的唯一来源；Tab1 用同一组 `CFG` 常量与解析式（单回路）计算，二者在纯阻性回路下数值一致（Tab1 按理想电表，Tab2 计入 `AMM_R = 0.01 Ω` 的微小压降差异 < 0.1%）。

## 验收要点（QA）

- Tab2 打开无报错：`.esb-root` / `.esb-canvas` 存在、`BuilderPalette` 9 项、`InfoDock` 文本「操作说明」。
- 点滑变加入画布，四接线柱可点接线；把滑变接成「一上一下」时引擎给可变电阻读数，接「同上」时给短路告警。
- 三档 QA（桌面 1280×800、手机横屏 844×390、手机竖屏 390×844）中 Tab2 与改造前截图一致（只多了 Tab1 重写，不影响 Tab2 任何 DOM）。