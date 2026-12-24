# coulombLaw（库仑定律探究）· Tab2 开工体检记录

- 项目 key：`coulombLaw`（catalog 名称「库仑定律探究」，高二 ★★★，tags：库仑定律 / 点电荷 / 控制变量 / 悬线偏角法）
- 体检日期：2026-12-24
- 体检范围：Tab2「🔧 自己动手」（**自绘 Canvas 三阶段：① 组装装置 ② 测量取点 ③ 作图验证**，不是 `BuilderSVG`）
- 结论状态：**Tab2 原样保留（只做加法），阶段与交互一处未改**。本项 Tab1 整文件重写时曾误删 Tab2 复用的旧绘制助手（`drawStageBack` / `drawBench` / `drawRuler` / `drawForces` / `drawToast` / 9 参 `arrow` / 旧 `drawRig`），导致「自己动手」页 `drawStageBack is not defined` 全白；已按「原样搬运 + 只改名」恢复，并以 `scripts/qa-elec-coulomb.cjs` 三档实测通过（画布 1280×715 / 844×332 / 844×326，`ERRORS: none`）。
- 共享件改动：**无**。`BuilderSVG.jsx` / `electricSvgInstruments.js` / `electricLab.js` 一行未动。

---

## 0. Tab2 结构（自绘 Canvas，与本项目其他电学项的 BuilderSVG 不同）

| 阶段 | 入口函数 | 做什么 |
| --- | --- | --- |
| ① 组装装置 | `renderDiyAssemble` + `drawDiyGhosts` / `drawDiyStand` / `drawDiySphereA` / `drawDiyBallB` / `drawDiyRuler` / `drawDiyIcon` / `drawDiyPalette` | 右侧器材栏 4 件（底座支架 / 带电球 A / 点电荷 B / 刻度尺），左键拖到虚位吸附，右键取回；四件齐了「开始测量」才亮 |
| ② 测量取点 | `renderDiyMeasure` + `drawDiyPanel` | 面板给 r 滑块（10~36 cm）+ 记录按钮，最多记 4 组 (r, θ)；画布中央画装配好的装置与实时偏角 |
| ③ 作图验证 | `drawDiyGraph` | 以 1/r² 为横轴做**过原点最小二乘**拟合，画数据点 + 拟合线 + 结论 |

- 复用底层：`diyGeom(W, H)` 给出组装区坐标；`diyInstall(type)` / `startDiyMeasure()` / `diyRebuild()` 三个状态机入口；指针判位靠画布缓存的 `canvas._R`（`getPos` 换算）。
- 与本项 Tab1 共用同一个 `canvasRef`，靠 `tab === 1 ? <div flex><canvas/><aside/></div> : <canvas data-role="diy-canvas"/>` 条件挂载 —— **这是重写时最容易踩坑的一处**：两套渲染循环必须各自处理 `k = min(1, h/560)`（Tab2）与 `ecLayout` 变换（Tab1）。

---

## 1. 体检 6 条

| # | 检查项 | 结果 |
| --- | --- | --- |
| 1 | 四件器材齐全、名称与实物一致 | ✅ 底座支架（立杆 + 横杆，立在台面右侧）/ 带电球 A（大球，电荷分布在球表面）/ 点电荷 B（小球 + 绝缘细线，挂横杆上）/ 刻度尺（量两球心距 r） |
| 2 | 四件齐了才能测量 | ✅ 计数 `0/4 → 4/4`，未齐时「还差 4 件：①②③④」提示 + 「四件齐了才能开始测量」 |
| 3 | 右栏器材可拖可右键取回 | ✅ 拖拽吸附虚位、右键回栏，QA 切页后 `data-role="diy-canvas"` 存在且尺寸正常 |
| 4 | 测量段读数与模型一致 | ✅ 读数走 `coulombInfo(s)`（与 Tab1 同一套 k / m / Q / q / r 口径），r 滑块 10~36 cm 连续 |
| 5 | 作图段横轴用 1/r²、过原点拟合 | ✅ 过原点最小二乘 `F = k'·(1/r²)`，数据点 4 组，结论行给斜率与「过原点 ⇒ F ∝ 1/r²」 |
| 6 | 三档无溢出、无 console 报错 | ✅ `qa-elec-coulomb.cjs d|ml|mp`：`overflow: ok`、`ERRORS: none` |

---

## 2. 本项对 Tab2 的唯一动作：恢复被误删的旧助手

重写 Tab1 时删掉了旧的浅色主题绘制助手，但 Tab2 的 `renderDiyAssemble` / `renderDiyMeasure` 仍在调用它们。恢复清单（**原文搬运，只改名**）：

| 旧助手 | 处理 |
| --- | --- |
| `drawStageBack(ctx, G)` | 原样恢复（舞台渐变底 + 圆角描边） |
| `drawBench(ctx, G)` | 原样恢复（台面 + 前沿厚度） |
| `drawRuler(ctx, G, s, info, gm)` | 原样恢复（虚线标尺 + `r = … cm` 药丸） |
| `drawForces(ctx, G, s, info, gm)` | 原样恢复（mg / T / F / F′ 四箭头 + θ 弧） |
| `drawToast(ctx, W, H, s)` | 原样恢复（底部提示条） |
| `arrow(ctx, x0,y0,x1,y1,color,width,label,labelColor,labelSize)` | 原样恢复（**9 参带白底标签版**，与 Tab1 新版 7 参箭头不同名） |
| `drawRig(ctx, G, s, info, gm, opt)` | **改名 `drawRigLegacy`**，避免与 Tab1 新的 `drawRig(ctx, LG, ui)` 撞名；Tab2 调用点同步改 |

- Tab1 新箭头改名 `vecArrow`（7 参、无标签），两套箭头互不干扰。
- 教训（已并入电学篇 §10 第 39 条）：**整文件重写含「复用旧画法」的项目时，先把旧助手整段切出来留档，再动手写新 Tab1**；`oxlint` 对「Tab2 分支里调用已删函数」只在运行时报 `ReferenceError`，静态检查查不出。

---

## 3. 三档实测（`node scripts/qa-elec-coulomb.cjs d|ml|mp`）

| 档位 | 画布 | Tab2 切页 | 溢出 | 报错 |
| --- | --- | --- | --- | --- |
| desk 1280×800 | 1280×715 | ✅ | ok | none |
| m-land 844×390 | 844×332 | ✅ | ok | none |
| m-port 390×844 | 844×326（force-landscape） | ✅ | ok | none |

- Tab2 页 `侧栏仍在=false`（正确：Tab2 是整幅自绘画布，不挂 `scene-side`）。
- 遗留：Tab2 的「测量段」只给 r 滑块、没有 q 滑块（q 固定在 6 nC），要改需动 `drawDiyPanel` 的记录逻辑，本项按「Tab2 冻结」不动，记入 §5 加法清单。