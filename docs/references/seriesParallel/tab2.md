# seriesParallel「串并联电路规律」Tab2「自己动手」对标记录（2026-12-22）

## 结论：Tab2 保持原样（冻结）

- 电学篇 §5 的 Tab2 原则是「保 + 只做加法」：13 项初中电学的 Tab2 均为 `BuilderSVG` 自由搭建台（1800×1100 画布，1:1 实物器材），**已获老师肯定**，本次 seriesParallel 改造 **不改 Tab2 的交互、布局、器材、配色**，只在 catalog 的 description 中说明。
- 本次 Tab2 的 JSX 与改造前一致：`<BuilderSVG ref={builderRef} wireColor />` + `<InfoDock align="left" offset={{ left: 26, top: 26 }} hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。串联把两电阻首尾相接；并联让两电阻两端并在一起。轻点开关通断，双击电表看读数，双击器材或按 Delete 删除。" hintTitle="操作说明" />` + `<BuilderPalette side="right" items=[电池组, 蓄电池, 灯泡, 开关, 电阻, 滑变, 电流表, 安培表, 电压表] … />`；thumb 由 `TYPES[type].render(...)` 生成，与桌面/完整实验室同源。未传 `handsOn`（会与左上 InfoDock 气泡重叠）。
- 电学篇 §5 的 A1 实验任务卡 / A2 桌面全览 / A3 铭牌统一 / A4 导出，留待专门批次统一改共享 `BuilderSVG` / `BuilderPalette`（一处改、13 项受益），本项不做。

## 对标来源

- **NB（NOBOOK）「串联和并联 / 探究串、并联电路的电流（电压）规律」**：右侧器材栏（电池组、蓄电池、小灯泡、开关、电阻、滑动变阻器、电流表、电压表），点选或拖到桌面，点接线柱连线，轻点开关通断，双击电表读数。本 Tab2 的器件外形、接线柱位置与上述 1:1 实物口径一致（由 `electricSvgInstruments.js` 的 `TYPES` 提供）。
- **PhET「Circuit Construction Kit: DC」**：自由搭建、可拖动电池/电阻/开关/导线，合闸后即时读数；本 Tab2 取其「自由搭建 + 即时反馈」，不照搬 UI。
- **人教九年级全一册「第十五章～第十七章」**：实验器材为电池组（2 节干电池串联 E = 3.0 V、r = 0.1 Ω）、定值电阻（Tab2 器材栏提供 5 Ω；Tab1 演示用 R₁ = 10 Ω / R₂ = 15 Ω 两个定值电阻规格 `resistor10 / resistor15`）、单刀开关、导线；另备电流表（内阻 0.01 Ω、量程 0.6 A）、电压表（内阻 10 MΩ、量程 3 V）、滑动变阻器最大 10 Ω（`CFG.RHEO_MAX = 10`）、蓄电池、小灯泡、电动机（R = 4 Ω）、保险丝（0.5 A）等共用器材。
- 抖音向实验视频：右侧一列真实器材，拖到白板台面上连线，合闸读数跳出来；本 Tab2 以「整幅白板台面 + 右侧器材栏 + 左上操作说明 + 右下实验记录卡」对标。

## 五段式实验台对照（BuilderSVG 既有流程，未改）

| 段 | 内容 | 交互 / 状态 |
| --- | --- | --- |
| ① 选器材 | 右侧器材栏（9 项：电池组 / 蓄电池 / 灯泡 / 开关 / 电阻 / 滑变 / 电流表 / 安培表 / 电压表），缩略图为器材图纸 `TYPES.render()` 真实外形 | `BuilderPalette`，`onAdd` → `builderRef.current.add(type)`；`onDropAt` → `addAt(type, clientX, clientY)` |
| ② 摆器材 | 点在台面空白处落位、拖拽移动、Delete 或双击删除；画布 1800×1100 自由桌面 | `BuilderSVG` 内部状态 |
| ③ 连线 | 点接线柱拉导线，选导线颜色（红/火线 L 等）；默认红色 `#F44336` | `wireColor`，`onPickColor` |
| ④ 通断与读数 | 轻点开关通断，双击电表看读数；灯泡亮度随功率；保险丝 0.5 A；滑动变阻器 0–10 Ω；串联/并联接法由连线决定，引擎 `solveCircuit` 自动求解 | 引擎 `electricLab.js`（与 Tab1 同一份 CFG） |
| ⑤ 记录与重置 | 右下「实验记录」卡：合闸/断开开关时自动记一行（带当时电表读数），可清空；顶栏「重置」→ `builderRef.current.reset()` | `InfoDock` 左上「操作说明」折叠气泡；SceneShell `onReset` |

## 写实画法口径（保持原样）

- `BuilderSVG` 画布 1800×1100（viewBox 单位），白板台面带浅灰投影与柔和圆角；器材 SVG 由 `src/lab/scenes/electricSvgInstruments.js` 的 `TYPES[type].render(element, state)` 生成，Tab1/Tab2 共用同一套 `CFG`。
- 画布空白是正常的：初始状态就是「从右侧器材栏拖入电源和用电器，开始搭电路」（画布左下提示气泡），不是缺图。
- Tab2 的 `InfoDock align="left" offset={{left:26, top:26}}` 折叠为左上角小圆角按钮（图标 💡 + 首字「操」，`aria-label="操作说明"`），点击展开/收起。

## 物理口径（与 Tab1 同一份 CFG，engine/electricLab.js）

- CFG：`VS = {V: 3.0, r: 0.1}`、`AMM_FS = 0.6`、`AMM_FS_2 = 0.5`、`VOLT_FS = 3.0`、`AMM_R = 0.01`、`VOLT_R = 1e7`、`RHEO_MAX = 10`、`BULB_R = 5.0`、`BULB_RATED = 1.8`、`MOTOR_R = 4.0`、`FUSE_RATING = 0.5`、`MAINS_V = 220`。
- Tab2 用电池组 + 两只电阻（5 Ω）串联：`R = 10 Ω`，`I = E/(R+r) = 3.0/10.1 ≈ 0.297 A`；并联两只 5 Ω：`R = 2.5 Ω`，`U = E·R/(R+r) ≈ 2.885 V`。与 Tab1 的 10 Ω / 15 Ω 数据同口径（同一引擎、同一内阻 0.1 Ω、理想表假设）。

## 验收要点（QA）

- 桌面 1280×800、手机横屏 844×390、竖屏 390×844：切到 Tab2 后 9 个器材项齐全、`svg` 台面存在、左上「操作说明」气泡在（`aria-label="操作说明"`）、无横向溢出、无 console/page error；Tab2 与改造前截图一致（白板 + 右侧 9 项 + 左上操作说明 + 右下实验记录）。
- 本次改动的回归点：Tab1 四步在桌面、手机横屏、竖屏（整屏 rotate 90° 的 `force-landscape`）均能播放，侧栏 live 卡 / 画布读数 / 字幕与 CFG 一致，无溢出；画布点开关手动通断在第 ①②③ 步均生效（串联 on → 0.12 A / 1.20+1.79 V / 2.99 V；并联 on → 0.49 A / 0.295+0.197 A / 2.95 V；off → 全 0），第 ④ 步不接受点击。