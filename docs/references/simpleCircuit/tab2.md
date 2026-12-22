# simpleCircuit「简单电路」Tab2「自己动手」对标记录

## 结论：Tab2 保持原样（冻结）

- 电学篇 §5 的 Tab2 原则是「保 + 只做加法」：13 项初中电学的 Tab2 均为 `BuilderSVG` 自由搭建台（1800×1100 画布，1:1 实物器材），**已获老师肯定**，本次 simpleCircuit 改造 **不改 Tab2 的交互、布局、器材、配色**，只在 catalog 的 description 中说明。
- 本次 Tab2 的 JSX 与改造前逐字一致：`<BuilderSVG ref={builderRef} wireColor />` + `<InfoDock align="left" offset={{ left: 26, top: 26 }} hint="…" hintTitle="操作说明" />` + `<BuilderPalette side="right" items=[电池组, 蓄电池, 灯泡, 开关, 电阻, 滑变, 电流表, 安培表, 电压表] … />`；thumb 由 `TYPES[type].render(...)` 生成，与桌面/完整实验室同源。未传 `handsOn`（会与左上 InfoDock 气泡 `.hog-bubble` 重叠）。
- 电学篇 §5 的 A1 实验任务卡 / A2 桌面全览 / A3 铭牌统一 / A4 导出，留待专门批次统一改共享 `BuilderSVG` / `BuilderPalette`（一处改、13 项受益），本项不做。

## 对标来源

- **NB（NOBOOK）「简单电路 / 电路基本连接」**：右侧器材栏（电池组、蓄电池、小灯泡、开关、电阻、滑动变阻器、电流表、电压表），点选或拖到桌面，点接线柱连线，轻点开关通断，双击电表读数。本 Tab2 的器件外形、接线柱位置与上述 1:1 实物口径一致（由 `electricSvgInstruments.js` 的 `TYPES` 提供）。
- **PhET「Circuit Construction Kit」**：自由搭建、可拖动电池/灯泡/开关/导线，合闸灯泡发光、电流用动点表示；本 Tab2 取其「自由搭建 + 即时反馈」，不照搬 UI。
- **人教九年级「第十五章」**：器材口径为电池组（2 节干电池串联 E = 3.0 V、r = 0.1 Ω）、小灯泡（额定 3 V / 1.8 W，等效 R = 5.0 Ω）、单刀开关、导线；另备电流表（内阻 0.01 Ω、量程 0.6 A）、电压表（内阻 10 MΩ、量程 3 V）、定值电阻 5 Ω、滑动变阻器最大 10 Ω（`CFG.RHEO_MAX = 10`）、蓄电池、电动机（R = 4 Ω）、保险丝（0.5 A）等共用器材。
- 抖音向实验视频：右侧一列真实器材，拖到白板台面上连线，合闸灯亮、读数跳出来；本 Tab2 以「整幅白板台面 + 右侧器材栏 + 左上操作说明 + 右下实验记录卡」对标。

## 五段式实验台对照（BuilderSVG 既有流程，未改）

| 段 | 内容 | 交互 / 状态 |
| --- | --- | --- |
| ① 选器材 | 右侧器材栏（9 项：电池组 / 蓄电池 / 灯泡 / 开关 / 电阻 / 滑变 / 电流表 / 安培表 / 电压表），缩略图为器材图纸 `TYPES.render()` 真实外形 | `BuilderPalette`，`onAdd` → `builderRef.current.add(type)`；`onDropAt` → `addAt(type, clientX, clientY)` |
| ② 摆器材 | 点在台面空白处落位、拖拽移动、Delete 或双击删除；画布 1800×1100 自由桌面 | `BuilderSVG` 内部状态 |
| ③ 连线 | 点接线柱拉导线，选导线颜色（红/火线 L 等）；默认红色 | `wireColor`，`onPickColor` |
| ④ 通断与读数 | 轻点开关通断，双击电表看读数；灯泡亮度随功率；保险丝 0.5 A；滑动变阻器 0–10 Ω | 引擎 `electricLab.js`（与 Tab1 同一份 CFG） |
| ⑤ 记录与重置 | 右下「实验记录」卡：合闸/断开开关时自动记一行（带当时电表读数），可清空；顶栏「重置」→ `builderRef.current.reset()` | `InfoDock` 左上「操作说明」折叠气泡；SceneShell `onReset` |

## 写实画法口径（保持原样）

- `BuilderSVG` 画布 1800×1100（viewBox 单位），白板台面带浅灰投影与柔和圆角；器材 SVG 由 `src/lab/scenes/electricSvgInstruments.js` 的 `TYPES[type].render(element, state)` 生成，Tab1/Tab2 共用同一套 `CFG`。
- 画布空白是正常的：初始状态就是「从右侧器材栏拖入电源和用电器，开始搭电路」（画布左下提示气泡），不是缺图。
- Tab2 的 `InfoDock align="left" offset={{left:26, top:26}}` 折叠为左上角小圆角按钮「操作说明」，点击展开/收起。

## 物理口径（与 Tab1 同一份 CFG，engine/electricLab.js）

- CFG：`VS = {V: 3.0, r: 0.1}`、`BULB_R = 5.0`、`BULB_RATED = 1.8`、`RHEO_MAX = 10`、`AMM_R = 0.01`、`AMM_FS = 0.6`、`VOLT_R = 1e7`、`VOLT_FS = 3.0`、`MOTOR_R = 4.0`、`FUSE_RATING = 0.5`、`MAINS_V = 220`。
- 电池组 + 灯泡 + 开关串联闭合：I = 0.588 A → 0.59 A；U灯 = 2.94 V；灯泡亮度 = min(1, P/1.8) = 0.961 → 96%（正常发光）；短路（导线并接灯泡）I = 30 A。

## 验收要点（QA）

- 桌面 1280×800、手机横屏 844×390、竖屏 390×844：切到 Tab2 后 9 个器材项齐全、`svg` 台面存在、无横向溢出、无 console/page error；Tab2 与改造前截图一致（白板 + 右侧 9 项 + 左上「操作说明」）。
- 本次改动的回归点：Tab1 四步在桌面、手机横屏、竖屏（整屏旋转 90°）均能播放，drawer/live 卡数值与 CFG 一致，无溢出；画布点开关手动通断在第 ①～④ 步均生效，第 ④ 步手动断开退出短路。