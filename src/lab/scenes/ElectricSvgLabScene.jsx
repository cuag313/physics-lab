/**
 * ElectricSvgLabScene — 电学虚拟实验室（SVG 仪器 · 可看内部结构）
 *
 * 物理逻辑移植自 D:\仿真物理（dp）\物理电学虚拟实验室.html
 * （节点法电导矩阵 + 列主元高斯消元，见 engine/electricLab.js），
 * 仪器用 SVG 矢量图表示，并保留「内部结构」剖视透视：
 *   .casing 外壳 → 剖视时变透明，.inner 内部构造 + .plabel 标注显现。
 *
 * 交互（与源实验一致）：
 *   元件库拖入桌面 / 拖动元件（导线跟随）/ 点接线柱连线（虚线预览）
 *   单击开关通断 / 拖变阻器橙色滑片调阻 / 双击电表显示读数（表针同步偏转）
 *   单击导线选中删除 / Delete 删元件 · 导线 / 示例电路 / 清空桌面
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { solveCircuit, circuitStatus, CFG, readDigits, fmtRead } from '../engine/electricLab.js'
import { TYPES, RHEO_TRACK, figURL, rheostatMode } from './electricSvgInstruments.js'
import { wireCurve, curveD, curveMid, wireLayers, wrapLayers } from '../render/wireSvg.js'
import { createLabRenderer } from '../lab3d/three-render.js'
import { renderIcon, SOLID_TYPES } from '../lab3d/solidEquipment.js'
import { isCompactUI, useCompactUI } from '../utils/compactUI.js'
import { mapClientToCanvas } from '../utils/pointerPos.js'
import CircuitDiagram, { diagramFromCircuit } from './CircuitDiagram.jsx'
import CircuitLibrary from './CircuitLibrary.jsx'
import CircuitEditor from './CircuitEditor.jsx'
import nbCircuits from './nbCircuits.json'
import extraCircuits from './extraCircuits.json'

const CW = 1800, CH = 1100
// 自建电路（如「练习使用电流表」）排在 NB 提取电路前面，便于在库里一眼看到
const ALL_CIRCUITS = [...extraCircuits.circuits, ...nbCircuits.circuits]

/* =======================  样式（移植自源实验，限定在 .esvg-root 内）  ======================= */
const CSS = `
.esvg-root{position:absolute;inset:0;display:flex;flex-direction:column;
  font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif;
  background:#eef2f7;color:#1f2937;overflow:hidden;user-select:none;-webkit-user-select:none}
.esvg-root *{box-sizing:border-box;margin:0;padding:0}
.esvg-topbar{min-height:44px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;
  flex-wrap:nowrap;gap:8px;padding:7px 14px;background:linear-gradient(180deg,#1e293b,#0f172a);color:#e2e8f0;
  box-shadow:0 2px 10px rgba(15,23,42,.28);z-index:30}
.esvg-tools{display:flex;align-items:center;justify-content:center;gap:8px;margin:0;flex-wrap:nowrap}
@media(max-width:980px){.esvg-tools{gap:5px}.esvg-tools .btn{padding:0 8px;font-size:10.5px}}
/* 场景右上角的“更多”气泡：第二行菜单压缩成一行后，低频操作折叠到这里 */
.esvg-more-wrap{position:absolute;top:52px;right:14px;z-index:60}
.esvg-more-btn{display:flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:15px;
  border:1px solid rgba(148,163,184,.4);background:rgba(15,23,42,.82);color:#cbd5e1;
  font:inherit;font-size:11.5px;cursor:pointer;box-shadow:0 3px 12px rgba(15,23,42,.22);backdrop-filter:blur(6px)}
.esvg-more-btn:hover,.esvg-more-btn.on{background:#1d4ed8;border-color:#60a5fa;color:#fff}
.esvg-more-pop{position:absolute;top:calc(100% + 8px);right:0;width:216px;padding:10px;
  background:rgba(15,23,42,.97);border:1px solid rgba(148,163,184,.35);border-radius:12px;
  box-shadow:0 16px 36px rgba(2,6,23,.45);backdrop-filter:blur(10px)}
.esvg-more-title{font-size:10px;color:#94a3b8;letter-spacing:.6px;margin:2px 2px 7px}
.esvg-more-wire{display:flex;align-items:center;gap:8px;padding:2px 2px 4px}
.esvg-more-wire span{font-size:11.5px;color:#cbd5e1}
.esvg-more-dot{width:18px;height:18px;min-width:18px;min-height:18px;flex:0 0 18px;box-sizing:border-box;
  border-radius:50%;padding:0;cursor:pointer}
.esvg-more-sep{height:1px;background:rgba(148,163,184,.2);margin:7px 2px}
.esvg-more-item{display:flex;align-items:center;gap:8px;width:100%;padding:8px 9px;border:0;border-radius:8px;
  background:transparent;color:#e2e8f0;font:inherit;font-size:12.5px;text-align:left;cursor:pointer}
.esvg-more-item:hover{background:rgba(56,189,248,.16)}
.esvg-more-item.on{background:rgba(56,189,248,.22);color:#e0f2fe}
.esvg-root .btn{border:1px solid rgba(148,163,184,.35);background:rgba(148,163,184,.12);color:#e2e8f0;
  padding:6px 12px;font-size:12.5px;border-radius:8px;cursor:pointer;transition:.18s;font-family:inherit}
.esvg-root .btn:hover{background:rgba(148,163,184,.28);border-color:rgba(148,163,184,.6)}
.esvg-root .btn.on{background:linear-gradient(180deg,#38bdf8,#0ea5e9);border-color:#38bdf8;color:#04263a;font-weight:600}
.esvg-root .btn:disabled{opacity:.34;cursor:not-allowed}
/* 撤销/重做：只放图标，省出横向空间给七个功能钮 */
.esvg-root .btn.undo,.esvg-root .btn.redo{width:32px;padding:0;font-size:15px;line-height:1;text-align:center}
@media(max-width:980px){.esvg-root .btn.undo,.esvg-root .btn.redo{width:26px;font-size:13px}}
.esvg-body{flex:1;display:flex;min-height:0}
.esvg-palette{width:172px;flex:0 0 172px;background:#fff;border-right:1px solid #dbe3ec;
  padding:11px 9px;overflow-y:auto}
.esvg-ptitle{font-size:12px;color:#64748b;letter-spacing:1px;margin-bottom:9px;text-align:center}
.esvg-pgroup{font-size:10.5px;color:#94a3b8;letter-spacing:.5px;margin:10px 2px 6px;
  padding-top:8px;border-top:1px dashed #e2e8f0}
.esvg-pgroup:first-child{border-top:none;padding-top:0}
.esvg-pitem{display:flex;align-items:center;gap:7px;padding:7px 8px;margin-bottom:7px;
  background:#f8fafc;border:1px solid #dbe3ec;border-radius:10px;cursor:grab;transition:.15s;
  font-size:12px;color:#334155}
.esvg-pitem:hover{background:#eff6ff;border-color:#93c5fd;box-shadow:0 2px 8px rgba(37,99,235,.12)}
.esvg-pitem svg{width:42px;height:26px;flex:0 0 42px}
/* 3D 模式下的元件库：收窄成竖排小牌，图标做等轴透视 + 投影。
   一来 2D SVG 图标不再是平板贴纸的观感，二来给 3D 画布腾出横向空间。 */
.esvg-palette.is3d{width:98px;flex:0 0 98px;padding:9px 6px;
  background:linear-gradient(#f6f9fd,#e9f0f9)}
.esvg-palette.is3d .esvg-pitem{flex-direction:column;gap:3px;padding:6px 4px;margin-bottom:6px;
  border-radius:9px;background:linear-gradient(#ffffff,#eff4fa);
  box-shadow:0 3px 6px rgba(15,23,42,.10),inset 0 1px 0 #fff}
.esvg-palette.is3d .esvg-pitem > span:first-child{display:flex;align-items:flex-end;
  justify-content:center;height:34px;
  transform:perspective(180px) rotateX(26deg);transform-origin:50% 100%;
  filter:drop-shadow(0 4px 3px rgba(15,23,42,.22))}
.esvg-palette.is3d .esvg-pitem svg{width:52px;height:32px}
/* 3D 模式：元件库图标直接用实体渲染出的透明底贴图 */
.esvg-palette.is3d .esvg-pitem > span:first-child img{width:58px;height:44px;object-fit:contain;
  transform:none;filter:drop-shadow(0 3px 3px rgba(15,23,42,.18))}
.esvg-palette.is3d .esvg-pitem > span:first-child:has(img){transform:none}
.esvg-palette.is3d .esvg-pitem > span:last-child{font-size:10.5px;line-height:1.2;text-align:center}
.esvg-palette.is3d .esvg-ptip{font-size:10px;line-height:1.5}
/* 手机档元件库：48 项排成一列要滚 10 屏，学生根本翻不完。
   改成双列小牌，一屏露出约 11 项；点一下就放进桌面（见 onPaletteUp）。 */
.esvg-palette.compact{width:150px;flex:0 0 150px;padding:8px 6px}
.esvg-palette.compact .esvg-ptitle{font-size:11px;margin-bottom:7px}
.esvg-palette.compact .esvg-pgroup{font-size:10px;margin:7px 2px 5px;padding-top:6px}
.esvg-palette.compact.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;
  align-content:start;align-items:stretch}
.esvg-palette.compact.grid .esvg-ptitle,
.esvg-palette.compact.grid .esvg-pgroup,
.esvg-palette.compact.grid .esvg-ptip{grid-column:1 / -1;margin:0}
.esvg-palette.compact.grid .esvg-ptitle{margin-bottom:2px}
.esvg-palette.compact.grid .esvg-pgroup{margin-top:4px;margin-bottom:0}
.esvg-palette.compact.grid .esvg-pitem{flex-direction:column;gap:1px;padding:4px 2px;margin:0;
  border-radius:8px;font-size:9.5px;line-height:1.15;text-align:center;cursor:pointer}
.esvg-palette.compact.grid .esvg-pitem svg{width:32px;height:19px;flex:0 0 auto}
.esvg-palette.compact.grid .esvg-pitem > span:last-child{display:block;white-space:normal;
  word-break:break-all;overflow:hidden;max-height:2.4em}
.esvg-ptip{margin-top:12px;font-size:10.5px;color:#94a3b8;text-align:center;line-height:1.6;
  border-top:1px dashed #e2e8f0;padding-top:9px}
.esvg-stage{flex:1;position:relative;overflow:auto;padding:12px;background:#eef2f7}
/* 自适应视图：整组缩放后不再需要滚动（滚动条会白吃掉几十像素） */
.esvg-stage.fit{overflow:hidden}
.esvg-canvas{position:relative;width:1800px;height:1100px;border-radius:14px;
  background:linear-gradient(#fbfcfe,#fbfcfe),
    repeating-linear-gradient(0deg,transparent 0 39px,#e7edf5 39px 40px),
    repeating-linear-gradient(90deg,transparent 0 39px,#e7edf5 39px 40px);
  box-shadow:inset 0 0 0 1px #dbe3ec,0 10px 30px rgba(15,23,42,.07)}
/* 3D 实验台容器（替换 2D 画布区域；同一位置二选一显示） */
.esvg-lab3d{position:absolute;inset:12px;border-radius:14px;overflow:hidden;
  background:#e8eef6;box-shadow:inset 0 0 0 1px #dbe3ec,0 10px 30px rgba(15,23,42,.07)}
.esvg-lab3d canvas{display:block;width:100%;height:100%}
/* 3D 读数浮层：双击电表后贴在画面右上，直接给数字（对标"双击查看读数"） */
.esvg-3d-readout{position:absolute;top:24px;right:24px;z-index:20;min-width:168px;
  display:flex;flex-direction:column;gap:5px;padding:9px 11px;border-radius:10px;
  background:rgba(15,23,42,.84);border:1px solid rgba(148,163,184,.35);
  box-shadow:0 8px 20px rgba(2,6,23,.4);backdrop-filter:blur(4px);
  font-size:13px;color:#e2e8f0;pointer-events:none}
.esvg-3d-readout .row{display:flex;justify-content:space-between;gap:12px}
.esvg-3d-readout .name{color:#94a3b8}
.esvg-3d-readout .val{font-weight:600;font-variant-numeric:tabular-nums}
.esvg-3d-readout .hint{margin-top:2px;font-size:11px;color:#64748b;text-align:right}
/* 手机 2D 读数面板：让开右上角「⋯ 更多」和顶栏，字号固定 12px 不随电路缩放 */
.esvg-readout-panel{top:56px;right:10px;min-width:0;max-width:196px;padding:7px 9px;font-size:12px;z-index:26}
.esvg-readout-panel .val{font-size:12px}
/* 选中器材后的操作条：读数 / 拆开看内部（比双击更可发现） */
.esvg-3d-actions{position:absolute;right:24px;bottom:24px;z-index:21;display:flex;gap:8px}
.esvg-3d-actions button{padding:7px 12px;border-radius:8px;border:1px solid rgba(148,163,184,.45);
  background:rgba(15,23,42,.86);color:#e2e8f0;font-size:12.5px;cursor:pointer;
  box-shadow:0 6px 16px rgba(2,6,23,.35)}
.esvg-3d-actions button:hover{background:rgba(30,41,59,.95);border-color:#64748b}
/* 导线层压在器材底板之上：这些器材都是平放的板/台，真导线是摆在板面上、绕到柱脚的，
   若把线画在器材后面，线就会被板子"切断"，看着像从底座里穿过去。
   （仪表这类立起来的件会压住经过的线，但本场景里它们都摆在导线之外，不影响） */
.esvg-wirelayer{position:absolute;inset:0;pointer-events:none;z-index:3}
/* 转子层：挂在每台电动机自己的 div 里（viewBox 与卡片一致），所以坐标天然对齐；
   压住卡片本体，但整块不接收事件，柱脚照样能点。 */
.esvg-rotor{position:absolute;inset:0;pointer-events:none;overflow:visible}
/* 端头层：裸铜丝绕柱这件事要压在导线之上，否则导线把铜丝盖一半，就看不出"绕在柱子上"。 */
.esvg-wiretop{position:absolute;inset:0;pointer-events:none;z-index:6}
.esvg-partlayer{position:absolute;inset:0;z-index:2;pointer-events:none}
.esvg-comp{position:absolute;cursor:grab;touch-action:none;pointer-events:auto}
.esvg-comp:active{cursor:grabbing}
/* ── 自适应视图（把整副电路缩进可视区）──
   只缩「导线层 + 器材层 + 端头层」，canvas 本身的 1800×1100 尺寸不变，
   所以 canvasPoint 拿到的仍是世界坐标，接线/拖拽不用另做换算。 */
.esvg-canvas[data-fit="1"] .esvg-wirelayer,
.esvg-canvas[data-fit="1"] .esvg-partlayer,
.esvg-canvas[data-fit="1"] .esvg-wiretop{
  transform:translate(var(--ftx,0px),var(--fty,0px)) scale(var(--fk,1));
  transform-origin:0 0}
/* 滑动变阻器滑片的加粗热区：按 1/k 反向放大，缩到 0.55× 时手指也压得住 */
.esvg-sliderhit{position:absolute;z-index:4;background:transparent;border-radius:8px;
  cursor:ew-resize;touch-action:none}
.esvg-comp svg{display:block;overflow:visible}
.esvg-comp.selected .boxhl{opacity:1}
.esvg-comp .boxhl{position:absolute;inset:-6px;border:2px dashed #2563eb;border-radius:12px;
  opacity:0;pointer-events:none;transition:opacity .15s}
.esvg-comp:hover .boxhl{opacity:.45}
.esvg-term{position:absolute;width:20px;height:20px;border-radius:50%;
  background:transparent;border:2px solid transparent;
  cursor:crosshair;z-index:5;transition:transform .12s,box-shadow .12s,border-color .12s}
.esvg-term:hover{transform:scale(1.35);box-shadow:0 0 0 5px rgba(37,99,235,.22);border-color:#2563eb}
.esvg-term span{display:none}
.esvg-term.active{border-color:#f59e0b;
  box-shadow:0 0 0 7px rgba(245,158,11,.25);transform:scale(1.3)}
.esvg-wire-preview{fill:none;stroke:#f59e0b;stroke-width:3.6;stroke-linecap:round;opacity:0.9}
.esvg-delbtn{position:absolute;width:26px;height:26px;border-radius:50%;z-index:12;
  background:#e11d48;color:#fff;border:2px solid #fff;font-size:14px;font-weight:700;
  display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 10px rgba(225,29,72,.45);
  line-height:1;font-family:inherit}
.esvg-delbtn:hover{background:#be123c;transform:scale(1.1)}
.esvg-readout{position:absolute;left:50%;top:-36px;transform:translateX(-50%);
  background:#0f172a;color:#4ade80;font-family:ui-monospace,Consolas,monospace;font-size:13px;
  padding:4px 9px;border-radius:7px;white-space:nowrap;border:1px solid #334155;
  transition:opacity .15s;pointer-events:none;z-index:9;font-weight:600}
.esvg-readout::after{content:"";position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);
  border:6px solid transparent;border-top-color:#0f172a;border-bottom:0}
/* 双量程电表的量程小牌：点一下在 0.6A/3A（3V/15V）之间切换，等效于把线改接到另一个量程柱 */
.esvg-range{position:absolute;right:-10px;top:-10px;z-index:10;padding:2px 7px;border-radius:6px;
  border:1px solid #0ea5e9;background:rgba(224,242,254,.96);color:#075985;font-size:10.5px;font-weight:700;
  font-family:inherit;cursor:pointer;line-height:1.5;box-shadow:0 2px 6px rgba(14,165,233,.25)}
.esvg-range:hover{background:#bae6fd}
.esvg-range::after{content:" ⇄";font-weight:400}
.esvg-ghost{position:fixed;z-index:999;pointer-events:none;padding:8px 14px;border-radius:10px;
  background:rgba(37,99,235,.92);color:#fff;font-size:13px;box-shadow:0 8px 22px rgba(37,99,235,.4);
  transform:translate(-50%,-50%)}
.esvg-statusbar{flex:0 0 32px;display:flex;align-items:center;gap:14px;padding:0 14px;
  background:#0f172a;color:#94a3b8;font-size:12px;overflow:hidden;white-space:nowrap}
.esvg-statusbar .ok{color:#4ade80;font-weight:600}
.esvg-statusbar .warn{color:#fbbf24;font-weight:600}
.esvg-statusbar .bad{color:#fb7185;font-weight:600}
.esvg-statusbar .sep{color:#334155}
.esvg-canvas .casing{transition:opacity .25s}
/* 内部结构层里的虚线/色块只是剖视标注（统一用 #2563eb/#1d4ed8 描边或填充）。
   底图都有透明区（器材下方的柔和投影、板下缘之外），不剖视时这些标注会从那片透明区透出来，
   看着像器材边上多出一条淡色圆角条/蓝虚线。这里按颜色把它们关掉，真正的内部零件（暗色实体）不受影响。 */
.esvg-canvas:not(.dissect) .inner [stroke="#2563eb"],
.esvg-canvas:not(.dissect) .inner [stroke="#1d4ed8"],
.esvg-canvas:not(.dissect) .inner [fill="#2563eb"],
.esvg-canvas:not(.dissect) .ann{display:none}
/* 剖视标注文字：9.5px 压在实物照片上看不清，放大到 12px 并加白晕，
   压在深色元器件上也读得出来；白晕用 paint-order 垫在字的下面，不遮笔画。 */
.esvg-canvas .plabel{opacity:0;transition:opacity .25s;font-size:12px;fill:#1d4ed8;
  font-weight:700;text-anchor:middle;pointer-events:none;
  stroke:#fff;stroke-width:2.6px;paint-order:stroke;stroke-linejoin:round}
.esvg-canvas.dissect .casing{opacity:.13}
.esvg-canvas.dissect .plabel{opacity:1}
.esvg-canvas.dissect .comp{filter:drop-shadow(0 0 6px rgba(37,99,235,.25))}
.esvg-modal{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:200;display:grid;
  place-items:center;padding:20px;backdrop-filter:blur(3px)}
.esvg-card{background:#fff;border-radius:16px;max-width:620px;width:100%;max-height:80vh;overflow:auto;
  padding:22px 24px;box-shadow:0 24px 60px rgba(15,23,42,.35)}
.esvg-card h2{font-size:16px;margin-bottom:12px;color:#0f172a}
.esvg-card ul{margin:0 0 12px 18px;line-height:1.8;font-size:13px;color:#334155}
.esvg-card b{color:#1d4ed8}
.esvg-card .close{float:right;border:none;background:#eef2f7;width:28px;height:28px;border-radius:50%;
  cursor:pointer;font-size:14px;color:#475569;font-family:inherit}
/* ══════════ 电路沙盒：NB 徽标 / 电路图库 / 右下角电路图 ══════════ */
.esvg-nbbadge{font-size:10.5px;letter-spacing:.5px;color:#7dd3fc;border:1px solid rgba(56,189,248,.45);
  background:rgba(56,189,248,.12);padding:2px 7px;border-radius:999px;white-space:nowrap}
.esvg-root .btn.primary{background:linear-gradient(180deg,#fbbf24,#f59e0b);border-color:#fbbf24;color:#3b2402;
  font-weight:700;box-shadow:0 0 14px rgba(251,191,36,.35)}
.esvg-root .btn.primary:hover{background:linear-gradient(180deg,#fcd34d,#fbbf24)}
.esvg-body{position:relative}
.csx-peek{position:absolute;right:14px;bottom:12px;width:330px;z-index:26;background:#fff;
  border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;
  box-shadow:0 18px 44px rgba(15,23,42,.22),0 2px 8px rgba(15,23,42,.08)}
.csx-peek.nb{border-color:#93c5fd;box-shadow:0 18px 44px rgba(37,99,235,.18),0 2px 8px rgba(15,23,42,.08)}
/* 只留标题栏：挡住器材时点「—」，小窗缩成一条，随时再展开 */
.csx-peek.min{width:224px}
.csx-peek.min .csx-peek-body,.csx-peek.min .csx-peek-foot{display:none}
.csx-peek.min .csx-peek-sub{max-width:120px}
.csx-peek-head{display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding:8px 10px 7px;background:linear-gradient(180deg,#f8fafc,#eef2f7);border-bottom:1px solid #e2e8f0}
.csx-peek-head b{font-size:12.5px;color:#0f172a;letter-spacing:.5px}
.csx-peek-sub{display:block;margin-top:1px;font-size:10.5px;color:#64748b;max-width:230px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.csx-peek.nb .csx-peek-sub{color:#2563eb;font-weight:600}
.csx-peek-ops{display:flex;gap:5px}
.csx-peek-ops button{border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:7px;
  font-size:11px;padding:3px 8px;cursor:pointer;font-family:inherit}
.csx-peek-ops button:hover{background:#eff6ff;border-color:#93c5fd;color:#1d4ed8}
.csx-peek-body{background:#fff;padding:4px 8px 2px}
.csx-peek-body svg{display:block;width:100%;height:auto}
.csx-peek-foot{padding:5px 10px 7px;font-size:10.5px;color:#94a3b8;line-height:1.45;border-top:1px dashed #e2e8f0}
.csx-diagram-empty{display:grid;place-items:center;background:#fff;color:#94a3b8;font-size:12px;
  border:1px dashed #cbd5e1;border-radius:10px}
/* ── 手机紧凑界面（强制横屏 844×390 / 真横屏 844×390）：
      电路图小窗缩成一张窄卡、说明文字不占地方，状态条压扁一行 ── */
.esvg-root.compact .csx-peek{right:8px;bottom:8px;width:min(60%,252px);border-radius:10px}
.esvg-root.compact .csx-peek-head{padding:5px 8px 4px}
.esvg-root.compact .csx-peek-head b{font-size:11px}
.esvg-root.compact .csx-peek-sub{font-size:9.5px;max-width:140px}
.esvg-root.compact .csx-peek-ops button{font-size:10px;padding:2px 6px}
.esvg-root.compact .csx-peek-body{padding:2px 5px 0}
.esvg-root.compact .csx-peek-foot{display:none}
.esvg-root.compact .esvg-statusbar{flex:0 0 24px;gap:8px;padding:0 8px;font-size:10px}

.csx-lib-overlay{position:fixed;inset:0;z-index:280;background:rgba(15,23,42,.64);
  display:grid;place-items:center;padding:20px;backdrop-filter:blur(5px)}
.csx-lib{width:min(1260px,97vw);height:min(900px,92vh);display:flex;flex-direction:column;
  background:#f4f7fb;border-radius:18px;overflow:hidden;box-shadow:0 30px 80px rgba(2,6,23,.5)}
.csx-lib-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;
  padding:16px 20px 13px;background:linear-gradient(135deg,#0f172a,#1e3a5f 70%,#1d4ed8);color:#e2e8f0}
.csx-lib-head h3{font-size:17px;letter-spacing:.5px;display:flex;align-items:center;gap:9px}
.csx-lib-head p{margin-top:5px;font-size:12px;color:#b6c6dc;line-height:1.5}
.csx-lib-tag{font-size:10.5px;font-weight:600;color:#7dd3fc;border:1px solid rgba(125,211,252,.5);
  background:rgba(56,189,248,.14);padding:2px 8px;border-radius:999px;letter-spacing:.5px}
.csx-lib-close{border:none;background:rgba(255,255,255,.12);color:#e2e8f0;width:32px;height:32px;
  border-radius:50%;font-size:18px;cursor:pointer;line-height:1;font-family:inherit}
.csx-lib-close:hover{background:rgba(255,255,255,.24)}
.csx-lib-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;
  padding:11px 20px;background:#fff;border-bottom:1px solid #e2e8f0;flex-wrap:wrap}
.csx-lib-tabs{display:flex;gap:6px;flex-wrap:wrap}
.csx-lib-tab{border:1px solid #dbe3ec;background:#f8fafc;color:#475569;font-size:12px;
  padding:6px 11px;border-radius:999px;cursor:pointer;font-family:inherit;transition:.15s}
.csx-lib-tab:hover{border-color:#93c5fd;color:#1d4ed8;background:#eff6ff}
.csx-lib-tab.on{background:linear-gradient(180deg,#38bdf8,#0ea5e9);border-color:#38bdf8;color:#04263a;font-weight:700}
.csx-lib-search{width:230px;border:1px solid #dbe3ec;background:#f8fafc;border-radius:10px;
  padding:7px 11px;font-size:12px;color:#334155;outline:none;font-family:inherit}
.csx-lib-search:focus{border-color:#60a5fa;background:#fff;box-shadow:0 0 0 3px rgba(96,165,250,.18)}
.csx-lib-grid{flex:1;overflow:auto;padding:16px 20px 20px;display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:max-content;align-items:start;
  gap:16px;align-content:start}
@media(max-width:1000px){.csx-lib-grid{grid-template-columns:1fr}}
.csx-lib-card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;
  display:grid;grid-template-columns:216px minmax(0,1fr);align-items:stretch;transition:.16s}
.csx-lib-card:hover{border-color:#93c5fd;box-shadow:0 12px 26px rgba(37,99,235,.14);transform:translateY(-2px)}
.csx-lib-card.active{border-color:#f59e0b;box-shadow:0 0 0 2px rgba(245,158,11,.35)}
.csx-lib-thumb{position:relative;border:none;padding:10px;background:#fff;cursor:pointer;
  display:flex;align-items:center;justify-content:center;width:100%;border-right:1px solid #eef2f7}
.csx-lib-thumb svg{display:block;width:100%;height:auto}
.csx-lib-build{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.94);
  background:linear-gradient(180deg,#fbbf24,#f59e0b);color:#3b2402;font-size:12.5px;font-weight:800;
  padding:8px 15px;border-radius:999px;box-shadow:0 10px 24px rgba(245,158,11,.45);
  opacity:0;transition:.18s;white-space:nowrap;pointer-events:none}
.csx-lib-thumb:hover .csx-lib-build{opacity:1;transform:translate(-50%,-50%) scale(1)}
.csx-lib-thumb:hover{background:#f8fbff}
.csx-lib-meta{padding:12px 14px 12px;display:flex;flex-direction:column;gap:7px;flex:1;min-width:0}
.csx-lib-title{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.csx-lib-title b{font-size:14px;color:#0f172a}
.csx-lib-lv{font-size:10px;color:#0369a1;background:#e0f2fe;border-radius:999px;padding:1px 6px}
.csx-lib-lv.senior{color:#7c3aed;background:#ede9fe}
.csx-lib-now{font-size:10px;color:#92400e;background:#fef3c7;border-radius:999px;padding:1px 6px;font-weight:700}
.csx-lib-meta p{font-size:11.5px;color:#64748b;line-height:1.6;min-height:36px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.csx-lib-foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding-top:8px;border-top:1px dashed #eef2f7;font-size:10.5px;color:#94a3b8}
.csx-lib-btn{border:none;background:#eff6ff;color:#1d4ed8;font-size:11.5px;font-weight:700;
  padding:5px 10px;border-radius:8px;cursor:pointer;font-family:inherit;white-space:nowrap}
.csx-lib-btn:hover{background:#dbeafe}
.csx-lib-none{grid-column:1/-1;text-align:center;color:#94a3b8;font-size:13px;padding:60px 0}
.csx-lib-footbar{display:flex;justify-content:space-between;gap:12px;padding:9px 20px;
  background:#fff;border-top:1px solid #e2e8f0;font-size:10.5px;color:#94a3b8}
`

/* =======================  SVG 渐变（移植自源实验）  ======================= */
const SVG_DEFS = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="es-g-zinc" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#e6ebf1"/><stop offset=".35" stop-color="#c3ccd6"/>
  <stop offset=".6" stop-color="#9da9b6"/><stop offset="1" stop-color="#7d8a99"/></linearGradient>
<linearGradient id="es-g-steel" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#f1f5f9"/><stop offset=".4" stop-color="#cbd5e1"/>
  <stop offset=".7" stop-color="#94a3b8"/><stop offset="1" stop-color="#64748b"/></linearGradient>
<linearGradient id="es-g-gold" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#f6d98a"/><stop offset=".45" stop-color="#d9a93a"/>
  <stop offset="1" stop-color="#a2761c"/></linearGradient>
<linearGradient id="es-g-ceramic" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#f7f3e8"/><stop offset=".5" stop-color="#e8e1cf"/>
  <stop offset="1" stop-color="#cfc6ad"/></linearGradient>
<radialGradient id="es-g-glass" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/>
  <stop offset=".55" stop-color="#dceaf8" stop-opacity=".55"/>
  <stop offset="1" stop-color="#b6cfe6" stop-opacity=".42"/></radialGradient>
<radialGradient id="es-g-glow" cx=".5" cy=".5" r=".5">
  <stop offset="0" stop-color="#fffde0" stop-opacity=".95"/>
  <stop offset=".45" stop-color="#fde68a" stop-opacity=".72"/>
  <stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></radialGradient>
<linearGradient id="es-g-wood" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#5a6b7b"/><stop offset="1" stop-color="#33414f"/></linearGradient>
</defs></svg>`

/* =======================  元件库小图标（真实器材图 / 高还原 SVG）  ======================= */
const miniResistor = (b1, b2) => `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <path d="M2 13 H8 M34 13 H40" stroke="#b87333" stroke-width="2.4" stroke-linecap="round"/>
  <rect x="7" y="7" width="28" height="12" rx="5" fill="#e8dcc0" stroke="#b7a888"/>
  <rect x="12" y="7" width="3.4" height="12" fill="${b1}"/><rect x="16.5" y="7" width="3.4" height="12" fill="${b2}"/>
  <rect x="24" y="7" width="3.4" height="12" fill="#c9a227"/><rect x="28.5" y="7" width="3.4" height="12" fill="#c9a227"/>
</svg>`
const PALETTE_ICONS = {
  battery: `<img src="${figURL('battery_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  accumulator: `<img src="${figURL('accumulator_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  bulb: `<img src="${figURL('bulb_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  switch: (() => {
    // 开关已改为矢量绘制（不再用被掏空的 switch_c.png 照片），器件栏缩略图也直接用矢量件
    const s = TYPES.switch.render({ id: 'pal-switch', closed: false, showRead: false })
    return s.replace('width="176" height="110"', 'width="42" height="26"')
  })(),
  ammeter: `<img src="${figURL('ammeter6_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  ammeterA: `<img src="${figURL('ammeterA_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  voltmeter: `<img src="${figURL('voltmeter2_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  rheostat: `<img src="${figURL('rheostat_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  resistor5: miniResistor('#0f7a3d', '#1b1b1b'),
  resistor10: miniResistor('#7a4a12', '#1b1b1b'),
  resistor15: miniResistor('#7a4a12', '#0f7a3d'),
  switch2: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <rect x="6" y="18" width="30" height="6" rx="2.5" fill="#2b2e33"/>
  <rect x="9" y="8" width="4" height="11" rx="1.5" fill="#3a3f46"/><rect x="29" y="8" width="4" height="11" rx="1.5" fill="#3a3f46"/>
  <rect x="20" y="15" width="22" height="4" rx="2" fill="#cbd5e1" stroke="#8d96a1" transform="rotate(-38 21 17)"/>
  <circle cx="21" cy="18" r="2.6" fill="#8d96a1"/>
</svg>`,
  motor: `<img src="${figURL('motor_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  diode: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <path d="M4 20 H13 M29 20 H38" stroke="#d98a3d" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M15 20 V12 A6 7 0 0 1 27 12 V20 Z" fill="#e8763a" stroke="#c25a12"/>
  <rect x="13" y="18" width="16" height="4" rx="1.5" fill="#9aa3ad"/>
</svg>`,
  fuse: `<img src="${figURL('fuse_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  testPencil: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <path d="M2 13 L8 9 V17 Z" fill="#cbd5e1" stroke="#8d96a1"/>
  <rect x="7" y="7.5" width="26" height="11" rx="5.5" fill="rgba(214,232,246,0.7)" stroke="#a9bccc"/>
  <rect x="11" y="10.5" width="9" height="5" rx="2.5" fill="#ff8c42"/>
  <rect x="32" y="7.5" width="8" height="11" rx="3" fill="#cbd5e1" stroke="#8d96a1"/>
</svg>`,
  electroscope: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <circle cx="21" cy="5" r="3.4" fill="#c9a227"/>
  <rect x="20" y="8" width="2" height="8" fill="#c9a227"/>
  <path d="M20 16 L16 22 M22 16 L26 22" stroke="#c9a227" stroke-width="1.8" stroke-linecap="round"/>
  <rect x="11" y="12" width="20" height="12" rx="3" fill="rgba(214,232,246,0.55)" stroke="#a9bccc"/>
</svg>`,
  mains: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <rect x="8" y="3" width="26" height="17" rx="3" fill="#f2ede3" stroke="#c9c0ab"/>
  <path d="M13 12 q3 -5 6 0 q3 5 6 0 q3 -5 6 0" fill="none" stroke="#c25a12" stroke-width="1.6"/>
  <rect x="12" y="20" width="6" height="4" rx="2" fill="#1c1f24"/><rect x="24" y="20" width="6" height="4" rx="2" fill="#c0392b"/>
</svg>`,
  resBox: `<img src="${figURL('resbox_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  multimeter: `<img src="${figURL('multimeter_c.png')}" alt="" style="width:42px;height:42px;object-fit:contain"/>`,
  relay: `
<svg viewBox="0 0 42 26" style="width:42px;height:26px">
  <rect x="22" y="10" width="8" height="10" rx="1.5" fill="#5b6570"/>
  <ellipse cx="26" cy="12" rx="6" ry="2" fill="none" stroke="#c87533" stroke-width="1.4"/>
  <ellipse cx="26" cy="15" rx="6" ry="2" fill="none" stroke="#c87533" stroke-width="1.4"/>
  <ellipse cx="26" cy="18" rx="6" ry="2" fill="none" stroke="#c87533" stroke-width="1.4"/>
  <rect x="6" y="7" width="24" height="3.2" rx="1.6" fill="#cbd5e1" stroke="#8d96a1" transform="rotate(-6 18 8.6)"/>
  <rect x="6" y="17" width="28" height="5" rx="2.5" fill="#2b2e33"/>
</svg>`,
}

/** 元件库兜底缩略图：直接复用器材自己的 SVG，CSS 统一缩到 42×26。
 *  新增器材时不再需要手工补一张 PNG，元件库也不会出现“只有文字没有图标”的空项。 */
const paletteFallback = (type) => {
  const t = TYPES[type]
  if (!t || typeof t.render !== 'function') return ''
  try {
    let svg = t.render({ id: `pal-${type}`, showRead: false, closed: false, voltage: 3 })
    // 器材 render 有的没写 viewBox，直接塞进 42×26 的格子会被裁掉左上角；
    // 补一个和器材原始坐标一致的 viewBox，CSS 等比缩放后整件器材都能看见。
    if (svg && !svg.includes('viewBox')) {
      svg = svg.replace('<svg', `<svg viewBox="0 0 ${t.w || 160} ${t.h || 120}"`)
    }
    // 家电类 render 的图形常集中在画布下方，等比 contain 会缩成一个小点；
    // 用 slice 把 42×26 的格子填满，图标才看得清。
    if (svg && !/^\s*<svg[^>]*preserveAspectRatio=/.test(svg)) {
      svg = svg.replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"')
    }
    return svg
  } catch {
    return ''
  }
}

/* 元件库分组（按教学批次展示） */
const PALETTE_GROUPS = [
  {
    title: '电源与开关',
    keys: ['battery', 'accumulator', 'mains', 'acSource', 'switch', 'switch2', 'wallSwitch', 'breaker'],
  },
  {
    title: '灯泡与电阻',
    keys: ['bulb', 'bulb6', 'resistor5', 'resistor10', 'resistor15', 'rheostat', 'resBox', 'jouleTube', 'jouleSet', 'heater', 'kettle', 'riceCooker', 'washer'],
  },
  {
    title: '电表与测量',
    keys: ['ammeterA', 'ammeter', 'voltmeter', 'galvanometer', 'multimeter', 'energyMeter', 'testPencil', 'electroscope'],
  },
  {
    title: '磁与电磁',
    keys: ['barMagnet', 'horseshoeMagnet', 'compass', 'magnetRack', 'magnetRail', 'inductionRig', 'smallCoil', 'largeCoil', 'solenoid', 'electromagnet', 'ostersBoard', 'conductorRod', 'electricBell'],
  },
  {
    title: '电动机与生活用电',
    keys: ['motor', 'diode', 'fuse', 'relay', 'socket2', 'socket3'],
  },
]

/* =======================  小电动机转子层（rAF 自转）  =======================
 * 为什么不在器材字符串里挂动画：器材层是每 250ms 用 dangerouslySetInnerHTML 重建的字符串，
 * 字符串里的 SMIL / CSS 动画每次都被重建回起始帧 —— 看起来就是"根本没转、换向器一直贴着电刷"。
 * （同 BuilderSVG.jsx 中 MotionLayer 头注释的结论。）
 * 所以转子和卡片拆成两个东西：卡片（认购 hideRotor）不再画转子，这里自己跑 rAF 只重渲染自己。
 * 关键：这一层挂在**每台电动机自己的 div 里**，viewBox 0 0 200 212 和卡片完全一致，
 * 所以不用再关心场景的缩放/平移，坐标天然对齐（早先放在场景大 SVG 里就会错位）。
 * 每帧把「线圈 + 两条引线 + 换向器」各自绕**自己的圆心**转同一个角度
 * （完全照 NB 的 `luna.rotation += t; lunb.rotation = luna.rotation`），不做水平缩放。
 * 换向器外径恒定 → 转起来环的外沿始终压在两侧碳刷上，永远不会脱开；
 * 半周后红蓝两片在电刷下互换 = 换向。
 */
function MotorSpin({ cid, I }) {
  const phase = useRef(0)
  const [, setTick] = useState(0)
  const live = Math.abs(I) > 0.02
  useEffect(() => {
    if (!live) return undefined
    let raf = 0
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      /* 转速 ∝ 电功率（和卡片上的转速标度一致：1.9 + 2.2·min(1.4, |I|) rad/s） */
      const w = 1.9 + 2.2 * Math.min(1.4, Math.abs(I))
      phase.current += dt * w * (I < 0 ? -1 : 1)
      setTick((n) => n + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [live, I])

  const t = TYPES.motor
  if (!t.rotorBody) return null
  const deg = (phase.current * 180) / Math.PI
  return (
    <div className="esvg-rotor">
      <svg viewBox={`0 0 ${t.w} ${t.h}`} width="100%" height="100%">
        {/* 线圈绕自己圆心、换向器绕自己圆心，**同一个角度**（NB: luna/lunb 共用 rotation）。
            换向器外径恒定，所以转起来环的外沿始终压在两侧碳刷上，不会缩进脱开。 */}
        <g dangerouslySetInnerHTML={{ __html: t.rotorBody(cid, deg) }} />
        {/* 碳刷压在换向器前面（不随转子转） */}
        <g dangerouslySetInnerHTML={{ __html: t.brushBody() }} />
      </svg>
    </div>
  )
}

/* =======================  连续软电线（贝塞尔电缆）  =======================
 * 曾经的 Verlet 粒子链靠重力松弛定形：会坠成圆底袋，还得画成点状才看得出松紧——不像真导线。
 * 现在一根三次贝塞尔：从接线柱先横向出线（像导线从柱脚拔出那样先离开器材），再横过去落到另一柱；
 * 控制点只有水平伸展 + 纵向小幅抖动（由 wire id 稳定决定），所以不下垂、每根又都不一样。
 * 外观沿用 render/wire.js：落影 → 外皮 → 本色 → 上偏高光 → 两端护套。
 */
const TERM_DROP = 7        // 锚点下移：接在柱帽正下方的柱身处
const WIRE_W = 4.6

/** 接线锚点：接线柱帽正下方（导线真正夹持处） */
function termAnchor(c, tid) {
  const t = (TYPES[c.type] && TYPES[c.type].terminals.find((x) => x.id === tid)) || null
  return t ? { x: c.x + t.x, y: c.y + t.y + TERM_DROP } : null
}

/** 出线方向：接线柱在器材左半 → 向左拔出，右半 → 向右 */
function wireOut(c, tid) {
  const t = (TYPES[c.type] && TYPES[c.type].terminals.find((x) => x.id === tid)) || null
  if (!t) return 1
  return t.x < (TYPES[c.type].w || 0) / 2 ? -1 : 1
}

/** 一根导线的曲线（p1/p2 为柱脚锚点） */
function wireGeom(c1, tid1, c2, tid2, seed) {
  const p1 = termAnchor(c1, tid1)
  const p2 = termAnchor(c2, tid2)
  if (!p1 || !p2) return null
  const cur = wireCurve(p1, p2, wireOut(c1, tid1), wireOut(c2, tid2), seed)
  return { p1, p2, cur, mid: curveMid(cur) }
}

/** 导线可选色 */
const WIRE_COLORS = [
  { key: 'red', label: '红', hex: '#e53935' },
  { key: 'green', label: '绿', hex: '#2e9e44' },
  { key: 'black', label: '黑', hex: '#1c1f24' },
]

const keyOf = (cid, tid) => cid + ':' + tid

/** 3D 读数浮层里的表名 */
const METER_NAME = {
  ammeter: '灵敏电流计',
  ammeterA: '电流表',
  voltmeter: '电压表',
  energyMeter: '电能表',
  multimeter: '多用电表',
}

/* 历史栈只留最近 40 步：学生做错一步能退回来就够了，存太多会吃内存 */
const HIST_MAX = 40
const snapEq = (a, b) => !!a && !!b
  && a.comps.length === b.comps.length && a.wires.length === b.wires.length
  && JSON.stringify(a) === JSON.stringify(b)

export default function ElectricSvgLabScene() {
  const [comps, setComps] = useState([])
  const [wires, setWires] = useState([])
  const [selected, setSelected] = useState(null)   // {kind:'comp'|'wire', id}
  const [pending, setPending] = useState(null)     // {cid, tid}
  const [dissect, setDissect] = useState(false)
  const [readAll, setReadAll] = useState(false)   // 顶部"🔢 读数"：所有电表读数常显（不依赖双击）
  const [helpOpen, setHelpOpen] = useState(false)
  const [ghost, setGhost] = useState(null)         // {type, x, y}
  const [toast, setToast] = useState('就绪')
  const [wireColor, setWireColor] = useState(WIRE_COLORS[0].hex)
  const [view3d, setView3d] = useState(false)  // false=平面画布，true=3D 实验台（交互验收通过前默认 2D）
  const [icon3d, setIcon3d] = useState({})     // 3D 模式下的元件库图标（实体渲染出的 dataURL）
  const [libOpen, setLibOpen] = useState(false)   // 电路图库弹窗
  const [editorOpen, setEditorOpen] = useState(false) // 电路图编辑器
  const [peekOpen, setPeekOpen] = useState(() => !isCompactUI())  // 右下角“电路图”对照小窗（手机上默认收起，别压住场景）
  const [peekMin, setPeekMin] = useState(false) // 电路图小窗只留标题栏：器材被它挡住时一键让开
  /* 手机（844×390）画布很小：所有浮层卡都按紧凑尺寸渲染，免得把器材挡住 */
  const compact = useCompactUI()
  const [moreOpen, setMoreOpen] = useState(false) // 场景右上角“更多”气泡
  const [presetKey, setPresetKey] = useState(null) // 当前一键搭建的电路（对应 nbCircuits.json）
  const [handDiagram, setHandDiagram] = useState(null) // 手画电路图（编辑器生成时保留，供右下角对照/导出）
  const [topoDirty, setTopoDirty] = useState(true) // 搭建后是否改过拓扑（改过就显示自动电路图）
  const uidRef = useRef(1)
  const dragRef = useRef(null)
  const lastUpRef = useRef(null)
  const compsRef = useRef([])
  const wiresRef = useRef([])
  const solvedRef = useRef(null)        // 最新求解结果（rAF 读电流/功率）
  const meterKwhRef = useRef({})        // 电能表 id → 累计电量（kW·h）
  const meterAccRef = useRef(0)         // 计数器刷新节流（秒）
  const [meterTick, setMeterTick] = useState(0) // 每秒触发一次重渲染，刷新计数器读数
  void meterTick
  const jouleHeatRef = useRef({})       // U 形管 id → { q1, q2 } 累计焦耳热（J）
  const jouleAccRef = useRef(0)         // 液柱刷新节流（秒）
  const [jouleTick, setJouleTick] = useState(0) // 0.25s 触发一次重渲染，刷新液柱高度
  void jouleTick
  const previewPathRef = useRef(null)
  const previewTipRef = useRef(null)    // 拉线时的鼠标点
  const canvasRef = useRef(null)
  const paletteRef = useRef(null)   // 左侧元件库（手机旋转态自己接管滚动）
  const stageRef = useRef(null)
  const lab3dRef = useRef(null)          // 3D 实验台容器（view3d 时挂载）
  const labApiRef = useRef(null)         // createLabRenderer 实例
  const handlersRef = useRef({})         // 3D 回调转发目标（始终持有最新闭包）
  compsRef.current = comps
  wiresRef.current = wires
  const fitRef = useRef({ k: 1, tx: 0, ty: 0 })
  const paletteTapRef = useRef(null)
  const histRef = useRef({ past: [], future: [] })
  const heldRef = useRef(null)
  const prevSnapRef = useRef(null)
  const skipHistRef = useRef(false)
  const dragEndRef = useRef(0)
  const [fitK, setFitK] = useState(1)     // 只有 k 变化才重渲染（接线柱热区要按 1/k 放大）
  const [histTick, setHistTick] = useState(0)
  void histTick

  /* ── 撤销 / 重做 ─────────────────────────────────────────────────
     不往每个 setComps 里埋 pushHist（漏一处就断链），改成用一次 effect 盯住
     comps/wires 的变化：变化前的快照进 past，松手/重渲染后自动清空 future。
     拖动过程中（dragRef 有值）每帧都在改坐标，先攒一手，松手时只记一条。 */
  const snapNow = () => ({
    comps: compsRef.current.map((c) => ({ ...c })),
    wires: wiresRef.current.map((w) => ({ ...w })),
  })
  const remember = useCallback((snap) => {
    if (!snap) return
    const h = histRef.current
    if (h.past.length && snapEq(h.past[h.past.length - 1], snap)) return
    h.past.push(snap)
    if (h.past.length > HIST_MAX) h.past.shift()
    h.future.length = 0
    setHistTick((n) => n + 1)
  }, [])

  useEffect(() => {
    const cur = { comps, wires }
    const prev = prevSnapRef.current
    prevSnapRef.current = cur
    if (!prev || view3d) return
    // 撤销/重做自己造成的状态变化不算「新的一步」，否则一次撤销会把 redo 栈清空
    if (skipHistRef.current) { skipHistRef.current = false; return }
    if (dragRef.current) {
      if (!heldRef.current) heldRef.current = prev
      return
    }
    // 首次自动挂示例电路不算一步（撤销不该把桌面清成空白）
    if (!prev.comps.length && !prev.wires.length) return
    remember(prev)
  }, [comps, wires, view3d, remember])

  const undo = useCallback(() => {
    const h = histRef.current
    if (!h.past.length) { setToast('已经是第一步了，没有可撤销的操作'); return }
    const snap = h.past.pop()
    h.future.push(snapNow())
    skipHistRef.current = true
    setComps(snap.comps)
    setWires(snap.wires)
    setSelected(null)
    setPending(null)
    previewTipRef.current = null
    if (previewPathRef.current) previewPathRef.current.setAttribute('d', '')
    setHistTick((n) => n + 1)
    setToast('已撤销上一步（Ctrl+Z 可连退）')
  }, [])

  const redo = useCallback(() => {
    const h = histRef.current
    if (!h.future.length) { setToast('没有可重做的操作'); return }
    const snap = h.future.pop()
    h.past.push(snapNow())
    skipHistRef.current = true
    setComps(snap.comps)
    setWires(snap.wires)
    setSelected(null)
    setPending(null)
    previewTipRef.current = null
    if (previewPathRef.current) previewPathRef.current.setAttribute('d', '')
    setHistTick((n) => n + 1)
    setToast('已重做')
  }, [])

  /* ── 自适应视图：整副电路始终完整落在可视区里 ──────────────────
     元件是按世界坐标（1800×1100）绝对定位的，stage 只露出左上角一块：
     桌面 1108×682 还能看到示例，手机 672×290 里 5 件器材有 4 件在屏外，
     学生只能靠「⤢ 全览」把整页缩小，缩完接线柱只剩 11px 点不中。
     这里直接给「器材层 + 导线层」加 translate+scale（k ≤ 1，只缩不放）：
       · 整组居中，导线绕行留 30px 边；
       · 器材层里各元件的 DOM 偏移仍是世界 px，canvasPoint 拿到的
         依旧是世界坐标，接线/拖拽的换算完全不受影响；
       · 热区（接线柱、滑片）另按 1/k 反向放大，屏幕上始终 ≥30px。 */
  const applyFit = useCallback((k, tx, ty) => {
    const el = canvasRef.current
    const st = stageRef.current
    fitRef.current = { k, tx, ty }
    // 只要整组居中就不需要滚动：canvas 依旧是 1800×1100，但可视区里永远只有整副电路
    if (st) st.classList.add('fit')
    if (!el) return
    el.style.setProperty('--fk', k.toFixed(4))
    el.style.setProperty('--ftx', `${tx.toFixed(1)}px`)
    el.style.setProperty('--fty', `${ty.toFixed(1)}px`)
    el.dataset.fit = '1'
    setFitK((prevK) => (Math.abs(prevK - k) > 0.02 ? k : prevK))
  }, [])

  const computeFit = useCallback(() => {
    if (view3d) return
    const st = stageRef.current
    if (!st || st.clientWidth < 40) return
    const cs = compsRef.current
    if (!cs.length) { applyFit(1, 0, 0); return }
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
    for (const c of cs) {
      const t = TYPES[c.type]
      if (!t) continue
      x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y)
      x1 = Math.max(x1, c.x + t.w); y1 = Math.max(y1, c.y + t.h)
    }
    if (!Number.isFinite(x0)) { applyFit(1, 0, 0); return }
    const PAD = 30 // 导线从柱脚绕出来还要走一段，留出富余
    x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD
    const W = Math.max(80, st.clientWidth - 24)
    const H = Math.max(80, st.clientHeight - 24)
    const bw = Math.max(80, x1 - x0)
    const bh = Math.max(80, y1 - y0)
    let k = Math.max(0.3, Math.min(1, W / bw, H / bh))
    const cx = W / 2 - k * ((x0 + x1) / 2)
    const cy = H / 2 - k * ((y0 + y1) / 2)
    applyFit(k, cx, cy)
  }, [applyFit, view3d])

  /* 舞台尺寸变了（切 Tab、转屏、全览复位）要重算 */
  useEffect(() => {
    computeFit()
    const st = stageRef.current
    if (!st || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => { if (!dragRef.current) computeFit() })
    ro.observe(st)
    return () => ro.disconnect()
  }, [computeFit])

  /* 器材增删/换电路后重算（拖动中不动，免得跟手指抢画面） */
  useEffect(() => {
    if (view3d) return undefined
    const id = setTimeout(() => {
      if (dragRef.current) return
      // 拖动造成的变化不重排：器材拖动时被钳在可视区内，整组始终看得见，
      // 这时候再缩放一次只会让器材从手指底下"缩回去"。
      if (performance.now() - dragEndRef.current < 800) return
      computeFit()
    }, 90)
    return () => clearTimeout(id)
  }, [comps, wires.length, view3d, computeFit])

  /* 右上角“更多”气泡：点外面 / Esc 收起，避免它一直压着画布 */
  useEffect(() => {
    if (!moreOpen) return undefined
    const onPointer = (e) => {
      if (!e.target.closest || !e.target.closest('.esvg-more-wrap')) setMoreOpen(false)
    }
    const onKey = (e) => { if (e.key === 'Escape') setMoreOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  /* ── 求解（comps/wires 变化即重算） ── */
  const solved = useMemo(() => solveCircuit(comps, wires), [comps, wires])
  const statusParts = useMemo(() => circuitStatus(comps, wires, solved), [comps, wires, solved])
  solvedRef.current = solved

  /* ── 保险丝过流熔断 → 持久写回元件状态（双击换新才恢复） ── */
  useEffect(() => {
    const blownIds = []
    for (const c of comps) {
      if (c.type === 'fuse' && !c.blown && solved[c.id] && solved[c.id]._blown) blownIds.push(c.id)
    }
    if (!blownIds.length) return
    const set = new Set(blownIds)
    setComps((cs) => cs.map((x) => (set.has(x.id) ? { ...x, blown: true } : x)))
  }, [solved, comps])

  /* ── 错误接法实时检测（solve 后）── */
  const warnings = useMemo(() => {
    const out = []
    for (const c of comps) {
      if (c.type !== 'rheostat') continue
      const wired = new Set()
      for (const w of wires) {
        if (w.a.startsWith(c.id + ':')) wired.add(w.a.split(':')[1])
        if (w.b.startsWith(c.id + ':')) wired.add(w.b.split(':')[1])
      }
      const mode = rheostatMode(wired)
      if (mode === 'short') out.push({ tone: 'bad', text: '滑动变阻器接了两个上柱：接入电阻 0，等于导线（短路）' })
      if (mode === 'full-wire') out.push({ tone: 'warn', text: '滑动变阻器接了两个下柱：接入全部电阻，滑片不起作用' })
    }
    const d = solved.diagnostics || {}
    if (d.ammeterParallel) out.push({ tone: 'bad', text: '电流表必须串联' })
    if (d.voltmeterSeries) out.push({ tone: 'bad', text: '电压表必须并联' })
    for (const x of solved._va || []) {
      // 电压表内阻 10 MΩ，分流误差常在 0.001% 量级；这种“几乎为 0”的提示只会挤占状态栏
      if (Math.abs(x.errorPct) < 0.02) continue
      out.push({
        tone: 'warn',
        text: x.mode === 'internal'
          ? `内接法：R测偏大 ${x.errorPct.toFixed(2)}%（含电流表内阻）`
          : `外接法：R测偏小 ${Math.abs(x.errorPct).toFixed(3)}%（电压表分流）`,
      })
    }
    if (d.short) out.push({ tone: 'bad', text: '短路！请立即断开电源' })
    return out
  }, [comps, wires, solved])

  /* 导线颜色：永远是用户选的那一种。真实电线不会因为电流大小改颜色，
     电流的大小由电流表读数 / 灯泡亮度 / 状态栏表达，别往线上去涂。 */
  const wireStroke = (w) => w.color || '#475569'

  const _nextId = () => uidRef.current++
  const T = (c) => TYPES[c.type]
  const _termPos = (c, tid) => {
    const t = T(c).terminals.find((x) => x.id === tid)
    return t ? { x: c.x + t.x, y: c.y + t.y } : null
  }

  /* ── 元件增删 ── */
  const addComp = useCallback((type, x, y) => {
    const t = TYPES[type]
    const c = {
      id: uidRef.current++, type,
      x: Math.max(0, Math.min(CW - t.w, Math.round(x))),
      y: Math.max(0, Math.min(CH - t.h, Math.round(y))),
      closed: false, showRead: false, f: 0.4, rmax: CFG.RHEO_MAX,
    }
    if (type === 'switch2') c.pos = 0
    if (type === 'resBox') c.dials = [0, 0, 0, 0]
    if (type === 'multimeter') c.mode = 'V'
    setComps((cs) => cs.concat(c))
    setTopoDirty(true)
    return c
  }, [])

  /* 找一个不压现有器材的空位：从当前视野中心往外一圈圈试，找不到就落中心。
     手机/平板上元件库改成「点一下就放」后，落点不能总压在第一件器材上。 */
  const freeSpot = useCallback((type) => {
    const t = TYPES[type]
    if (!t) return { x: 100, y: 100 }
    const { k, tx, ty } = fitRef.current
    const st = stageRef.current
    const W = st && st.clientWidth > 40 ? st.clientWidth - 24 : 1108
    const H = st && st.clientHeight > 40 ? st.clientHeight - 24 : 682
    const cx = (W / 2 - tx) / (k || 1)
    const cy = (H / 2 - ty) / (k || 1)
    // 当前可视区的世界范围：新器材优先放进来，别一放就把整盘缩小
    const vx0 = (0 - tx) / (k || 1) + 8
    const vx1 = (W - tx) / (k || 1) - 8
    const vy0 = (0 - ty) / (k || 1) + 8
    const vy1 = (H - ty) / (k || 1) - 8
    const others = compsRef.current
    const clash = (x, y) => {
      if (x < 10 || y < 10 || x + t.w > CW - 10 || y + t.h > CH - 10) return true
      return others.some((c) => {
        const ct = TYPES[c.type] || { w: 110, h: 80 }
        return Math.abs(c.x + ct.w / 2 - (x + t.w / 2)) < (ct.w + t.w) / 2 + 16
          && Math.abs(c.y + ct.h / 2 - (y + t.h / 2)) < (ct.h + t.h) / 2 + 16
      })
    }
    const fitsView = (x, y) => x >= vx0 && y >= vy0 && x + t.w <= vx1 && y + t.h <= vy1
    const cand = [[cx, cy]]
    for (let r = 1; r <= 14; r += 1) {
      for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        cand.push([cx + ux * r * 120, cy + uy * r * 96])
      }
    }
    const ok = (pt) => !clash(pt[0] - t.w / 2, pt[1] - t.h / 2)
    const hitP = cand.find((pt) => ok(pt) && fitsView(pt[0] - t.w / 2, pt[1] - t.h / 2))
      || cand.find(ok) || [cx, cy]
    return { x: hitP[0] - t.w / 2, y: hitP[1] - t.h / 2 }
  }, [])

  const addCompByTap = useCallback((type) => {
    const t = TYPES[type]
    if (!t) return
    const p = freeSpot(type)
    const c = addComp(type, p.x, p.y)
    setSelected({ kind: 'comp', id: c.id })
    setToast(`已放入${t.label} —— 按住可拖动摆位，点接线柱连线`)
  }, [addComp, freeSpot])

  /* 当前可视区对应的世界坐标范围：拖动只能在这个范围里走，
     器材永远跟着手指跑，也不会被拖到画面外面（stage 已经 overflow:hidden）。 */
  const viewRect = useCallback(() => {
    const st = stageRef.current
    const { k, tx, ty } = fitRef.current
    const kk = k || 1
    const W = st && st.clientWidth > 40 ? st.clientWidth - 24 : 1108
    const H = st && st.clientHeight > 40 ? st.clientHeight - 24 : 682
    return {
      x0: (0 - tx) / kk + 6,
      y0: (0 - ty) / kk + 6,
      x1: (W - tx) / kk - 6,
      y1: (H - ty) / kk - 6,
    }
  }, [])

  const addWire = useCallback((ta, tb, color) => {
    if (ta.cid === tb.cid && ta.tid === tb.tid) return
    const a = keyOf(ta.cid, ta.tid), b = keyOf(tb.cid, tb.tid)
    setWires((ws) => {
      if (ws.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return ws
      return ws.concat({ id: uidRef.current++, a, b, color: color || wireColor })
    })
    setTopoDirty(true)
  }, [wireColor])

  // 3D 回调转发：渲染器只在挂载时捕获一次回调，经此转发保证永远拿到最新闭包
  handlersRef.current = { addWire }

  const removeComp = useCallback((id) => {
    setComps((cs) => cs.filter((c) => c.id !== id))
    setWires((ws) => ws.filter((w) => !w.a.startsWith(id + ':') && !w.b.startsWith(id + ':')))
    setSelected((s) => (s && s.kind === 'comp' && s.id === id ? null : s))
    setTopoDirty(true)
  }, [])

  const clearAll = useCallback(() => {
    setComps([]); setWires([]); setSelected(null); setPending(null); stopPreview()
    setPresetKey(null); setTopoDirty(true)
    setHandDiagram(null)
    setToast('桌面已清空 —— 从左侧拖入元件重新开始')
  }, [])

  /* ── 示例电路（与源实验一致） ── */
  const loadDemo = useCallback(() => {
    const ids = {}
    const mk = (type, x, y, extra = {}) => {

      const c = {
        id: uidRef.current++, type, x, y,
        closed: false, showRead: false, f: 0.4, rmax: CFG.RHEO_MAX, ...extra,
      }
      ids[type] = c.id
      return c
    }
    const list = [
      mk('battery', 170, 540),
      mk('rheostat', 400, 492, { f: 0.15 }),
      mk('bulb', 600, 130),
      mk('ammeter', 330, 134),
      mk('switch', 150, 360, { closed: false }),
    ]
    const w = (ca, ta, cb, tb) => ({ id: uidRef.current++, a: keyOf(ca, ta), b: keyOf(cb, tb), color: WIRE_COLORS[0].hex })
    setComps(list)
    setWires([
      w(ids.battery, 'p', ids.rheostat, 'bl'),
      w(ids.rheostat, 'tr', ids.bulb, 'b'),
      w(ids.bulb, 'a', ids.ammeter, 'pos'),
      w(ids.ammeter, 'neg', ids.switch, 'b'),
      w(ids.switch, 'a', ids.battery, 'n'),
    ])
    setSelected(null); setPending(null); stopPreview()
    setPresetKey(null); setTopoDirty(true)
    setHandDiagram(null)
    setToast('示例电路已就绪 —— 单击开关闭合电路，拖动变阻器滑片调亮度 🎛')
  }, [])

  // 首次进入自动载入示例电路
  useEffect(() => { loadDemo() }, [loadDemo])

  /* ── 一键搭建：NB 电路图 → 桌面实物电路 ──
     电路数据由 nbCircuits.json 提供（从 D:\NB物理实验 的 .nbres 解密、筛选、换算坐标而来）。
     item.flip 表示这只电路的电池极性需要反过来，才能让多数指针表正偏。 */
  const buildPreset = useCallback((item) => {
    if (!item || !item.parts || !item.parts.length) return
    const ids = item.parts.map(() => uidRef.current++)
    const bi = item.parts.findIndex((p) => p.type === 'battery')
    const list = item.parts.map((p, i) => {
      const t = TYPES[p.type]
      const w = t ? t.w : 150
      const h = t ? t.h : 100
      return {
        id: ids[i], type: p.type,
        x: Math.max(0, Math.min(CW - w, Math.round(p.x))),
        y: Math.max(0, Math.min(CH - h, Math.round(p.y))),
        closed: false, showRead: false, f: 0.4, rmax: CFG.RHEO_MAX,
        ...p.props,
      }
    })
    const mapTerm = (pi, tid) => {
      if (!item.flip || pi !== bi) return tid
      return tid === 'n' ? 'p' : tid === 'p' ? 'n' : tid
    }
    const ws = item.wires.map(([a, ta, b, tb]) => ({
      id: uidRef.current++,
      a: keyOf(ids[a], mapTerm(a, ta)),
      b: keyOf(ids[b], mapTerm(b, tb)),
      color: WIRE_COLORS[0].hex,
    }))
    setComps(list)
    setWires(ws)
    setSelected(null); setPending(null); stopPreview()
    setPresetKey(item.key); setTopoDirty(false); setLibOpen(false)
    setHandDiagram(null)
    setToast(`⚡ 已一键搭建「${item.name}」 —— ${item.desc}`)
  }, [])

  /* ── 手画原理图 → 实物电路 ──
     CircuitEditor 输出「器材 + 端子级连接」，这里只负责分配全局 id 并落到桌面。 */
  const buildSchematic = useCallback((out) => {
    if (!out || !out.comps.length) return
    const ids = out.comps.map(() => uidRef.current++)
    const list = out.comps.map((p, i) => ({
      ...p,
      id: ids[i],
      x: Math.max(0, Math.min(CW - (TYPES[p.type]?.w || 150), Math.round(p.x))),
      y: Math.max(0, Math.min(CH - (TYPES[p.type]?.h || 120), Math.round(p.y))),
    }))
    const ws = out.wires.map((w) => ({
      id: uidRef.current++,
      a: keyOf(ids[w.a - 1], w.ta),
      b: keyOf(ids[w.b - 1], w.tb),
      color: WIRE_COLORS[0].hex,
    }))
    setComps(list)
    setWires(ws)
    setSelected(null); setPending(null); stopPreview()
    setPresetKey(null); setHandDiagram(out.diagram || null); setTopoDirty(false); setEditorOpen(false)
    setToast(`✏️ 已按手画电路图生成实物接线 —— ${list.length} 件器材、${ws.length} 根导线，可继续拖动改线`)
  }, [])

  /* ── 右下角电路图：刚搭建时用 NB 原图，动过拓扑后自动生成 ── */
  const activeItem = useMemo(
    () => ALL_CIRCUITS.find((c) => c.key === presetKey) || null,
    [presetKey],
  )
  const peekDiagram = useMemo(() => {
    if (!topoDirty) {
      if (activeItem) return activeItem.diagram
      if (handDiagram) return handDiagram
    }
    if (!comps.length) return null
    return diagramFromCircuit(comps, wires)
  }, [topoDirty, activeItem, handDiagram, comps, wires])

  const exportDiagram = () => {
    const svg = document.querySelector('#csx-peek svg')
    if (!svg) { setToast('当前还没有可导出的电路图'); return }
    const clone = svg.cloneNode(true)
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    const blob = new Blob([clone.outerHTML], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeItem && !topoDirty ? activeItem.name : '电路图'}.svg`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 800)
    setToast('电路图已导出为 SVG')
  }

  /* ── 交互：拖拽 / 连线 ── */
  /* 强制横屏时 #root 整体旋转 90°，rect 是旋转后的包围盒，clientX - rect.left 会算错。
     mapClientToCanvas 里做了逆变换，两种姿态都能拿到正确的画布坐标。
     但逆变换只处理了旋转、没处理缩放：手机点「⤢ 全览」或双指捏合后，
     canvas 的 rect 是缩放后的尺寸，手指走 100px 器材只跟着走 79px。
     这里再按 rect/offset 的比值把缩放除回去（1:1 时 s≈1，桌面完全不受影响）。 */
  const canvasPoint = (e) => {
    const el = canvasRef.current
    const p = mapClientToCanvas(el, e.clientX, e.clientY)
    if (!el) return p
    const rect = el.getBoundingClientRect()
    const forced = typeof document !== 'undefined'
      && document.documentElement.classList.contains('force-landscape')
    // 强制横屏时 rect 是旋转包围盒：它的「高」才对应画布宽度
    const mz = forced
      ? rect.height / (el.offsetWidth || 1)
      : rect.width / (el.offsetWidth || 1)
    const ext = (Number.isFinite(mz) && mz > 0.05 ? mz : 1)
    const { k, tx, ty } = fitRef.current
    // 画布内坐标 = ext × (平移 + k × 世界坐标) → 反解回世界坐标。
    // 只对缩放做除法是不够的：自适应视图还有整组居中的平移，漏掉平移就会
    // 点接线柱点空、从元件库放下的器材跑到别处。
    return {
      x: (p.x / ext - tx) / (k || 1),
      y: (p.y / ext - ty) / (k || 1),
    }
  }

  // 元件库拖出
  /* 手机强制横屏时整页被 rotate(90deg)：元件库这一列在屏幕上变成一排，
     手指"横向滑"才是顺着列表方向。原生滚动在旋转容器里不可靠，这里自己判轴：
     先按住不动 → 横向滑 = 滚列表，纵向拖 = 把器材拖进画布。
     非强制横屏（1200×540、平板、手机未旋转）时元件库保持原生滚动，
     手指拖不动器材 → 用「点一下就放进桌面」兜住（见 onPaletteUp）。 */
  const paletteRotated = () => compact && typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape')

  const onPaletteDown = (e, type) => {
    // 手机/平板未强制横屏：元件库要能原生上下滑（48 项约 10 屏高），
    // 所以不能吃 pointerdown。改成「点一下 = 放进桌面」，滑动时位移超阈值就不放。
    if (compact && !paletteRotated()) {
      paletteTapRef.current = { type, x: e.clientX, y: e.clientY }
      window.addEventListener('pointerup', onPaletteUp, { once: true })
      return
    }
    e.preventDefault()
    if (paletteRotated()) {
      dragRef.current = {
        kind: 'pending', type,
        sx: e.clientX, sy: e.clientY,
        top0: paletteRef.current?.scrollTop || 0,
      }
      setGhost(null)
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      return
    }
    setGhost({ type, x: e.clientX, y: e.clientY })
    dragRef.current = { kind: 'new', type }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const onPaletteUp = (e) => {
    const d = paletteTapRef.current
    paletteTapRef.current = null
    if (!d || !e) return
    // 手指在列表上滑了一段 = 只是想翻元件库，不要误放器材
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return
    addCompByTap(d.type)
  }

  // 接线柱：点击连线（pending → 点另一柱连通，再点同柱取消）
  const stopPreview = () => {
    previewTipRef.current = null
    if (previewPathRef.current) previewPathRef.current.setAttribute('d', '')
  }
  const onTermDown = (e, c, tid) => {
    e.preventDefault()
    e.stopPropagation()
    if (pending && !(pending.cid === c.id && pending.tid === tid)) {
      addWire(pending, { cid: c.id, tid }, wireColor)
      setPending(null); stopPreview()
      return
    }
    if (pending && pending.cid === c.id && pending.tid === tid) {
      setPending(null); stopPreview()
      return
    }
    setPending({ cid: c.id, tid })
    const p1 = termAnchor(c, tid)
    if (p1) previewTipRef.current = { from: { cid: c.id, tid }, tip: { x: p1.x + wireOut(c, tid) * 20, y: p1.y - 60 } }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // 元件本体按下（拖动 / 滑片 / 开关）
  // 注意：这里不 preventDefault，否则 Chromium 会吞掉后续 dblclick（双击读电表）
  const onCompDown = (e, c) => {
    if (e.target.closest('.esvg-term')) return
    // 电阻箱拨盘：点击进位（0~9 循环），不触发拖动
    const dial = e.target.closest('[data-role="dial"]')
    if (c.type === 'resBox' && dial) {
      const i = +dial.dataset.i
      setComps((cs) => cs.map((x) => {
        if (x.id !== c.id) return x
        const dials = (Array.isArray(x.dials) ? x.dials : [0, 0, 0, 0]).slice()
        dials[i] = ((dials[i] | 0) + 1) % 10
        return { ...x, dials }
      }))
      e.stopPropagation()
      return
    }
    const slider = e.target.closest('.slider-handle, [data-role="slider"]')
    if (c.type === 'rheostat' && slider) {
      dragRef.current = { kind: 'slider', compId: c.id, startF: c.f ?? 0.4 }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      return
    }
    const p0 = canvasPoint(e)
    dragRef.current = {
      kind: 'move', compId: c.id,
      offx: p0.x - c.x,
      offy: p0.y - c.y,
      sx: e.clientX, sy: e.clientY, moved: false,
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const onMove = (e) => {
    const d = dragRef.current
    if (d && d.kind === 'pending') {
      const dx = e.clientX - d.sx
      const dy = e.clientY - d.sy
      if (Math.hypot(dx, dy) < 7) return
      if (Math.abs(dx) >= Math.abs(dy)) {
        // 顺着元件库方向滑 → 滚列表（旋转后内容纵向 = 屏幕横向）
        d.kind = 'scroll'
        if (paletteRef.current) paletteRef.current.scrollTop = d.top0 - dx
        return
      }
      // 朝画布方向拖 → 转成真正的拖出
      d.kind = 'new'
      setGhost({ type: d.type, x: e.clientX, y: e.clientY })
      return
    }
    if (d && d.kind === 'scroll') {
      if (paletteRef.current) paletteRef.current.scrollTop = d.top0 - (e.clientX - d.sx)
      return
    }
    if (d && d.kind === 'new') {
      setGhost((g) => (g ? { ...g, x: e.clientX, y: e.clientY } : g))
      return
    }
    if (d && d.kind === 'move') {
      const p = canvasPoint(e)
      const v = viewRect()
      setComps((cs) => cs.map((c) => {
        if (c.id !== d.compId) return c
        const t = T(c)
        // 只准在「当前看得见的范围」里拖：以前钳到 1800×1100 整张画布，
        // 器材会被拖出可视区、松手后整盘又跳一下。可视钳位后手指到哪它到哪。
        const maxX = Math.max(v.x0, v.x1 - t.w)
        const maxY = Math.max(v.y0, v.y1 - t.h)
        return {
          ...c,
          x: Math.max(v.x0, Math.min(maxX, p.x - d.offx)),
          y: Math.max(v.y0, Math.min(maxY, p.y - d.offy)),
        }
      }))
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) d.moved = true
      return
    }
    if (d && d.kind === 'slider') {
      const p = canvasPoint(e)
      setComps((cs) => cs.map((c) => {
        if (c.id !== d.compId) return c
        const f = (p.x - c.x - RHEO_TRACK.x0) / (RHEO_TRACK.x1 - RHEO_TRACK.x0)
        return { ...c, f: Math.max(0, Math.min(1, f)) }
      }))
      return
    }
    if (pending && !d) {
      const pt = canvasPoint(e)
      const st = previewTipRef.current
      if (st) {
        st.tip = pt
        const c = compsRef.current.find((x) => x.id === st.from.cid)
        const p1 = c ? termAnchor(c, st.from.tid) : null
        if (p1 && previewPathRef.current) {
          previewPathRef.current.setAttribute('d', curveD(wireCurve(p1, pt, wireOut(c, st.from.tid), p1.x < pt.x ? -1 : 1, 7)))
        }
      }
    }
  }

  /* ── 轻点语义（2D 画布与 3D 实验台共用同一份实现） ──
     开关=通断；单刀双掷=换掷；电表/保险丝/多用电表=双击切换；其余=选中/取消 */
  const tapComp = useCallback((c, isDouble) => {
    if (!c) return
    if (c.type === 'switch') {
      setComps((cs) => cs.map((x) => (x.id === c.id ? { ...x, closed: !x.closed } : x)))
      setSelected({ kind: 'comp', id: c.id })
    } else if (c.type === 'switch2') {
      // 单刀双掷：轻点刀闸切换掷点
      setComps((cs) => cs.map((x) => (x.id === c.id ? { ...x, pos: (x.pos ?? 0) === 1 ? 0 : 1 } : x)))
      setSelected({ kind: 'comp', id: c.id })
    } else if (c.type === 'multimeter' && isDouble) {
      const next = { V: 'A', A: 'Ω', 'Ω': 'V' }
      setComps((cs) => cs.map((x) => {
        if (x.id !== c.id) return x
        const cur = x.mode === 'A' || x.mode === 'Ω' ? x.mode : 'V'
        return { ...x, mode: next[cur] }
      }))
      setToast('多用电表档位已切换')
    } else if (c.type === 'fuse' && isDouble) {
      setComps((cs) => cs.map((x) => (x.id === c.id ? { ...x, blown: false } : x)))
      setToast('保险丝已换新')
    } else if (T(c) && T(c).meter && isDouble) {
      setComps((cs) => cs.map((x) => (x.id === c.id ? { ...x, showRead: !x.showRead } : x)))
    } else {
      setSelected((s) => (s && s.kind === 'comp' && s.id === c.id ? null : { kind: 'comp', id: c.id }))
    }
  }, [])

  /* 双量程电表：当前接在哪根量程柱上（full=3A/15V，mid=0.6A/3V） */
  const rangeTapOf = useCallback((c) => {
    const has = (tid) => wiresRef.current.some((w) => w.a === `${c.id}:${tid}` || w.b === `${c.id}:${tid}`)
    if (c.type === 'ammeterA') return has('full') ? 'full' : 'mid'
    if (c.type === 'voltmeter') return has('full') ? 'full' : 'mid'
    return null
  }, [])

  /* 点量程小牌 = 把线从当前量程柱整体挪到另一根（0.6A ⇄ 3A / 3V ⇄ 15V） */
  const toggleRange = useCallback((c) => {
    const cur = rangeTapOf(c)
    if (!cur) return
    const to = cur === 'full' ? 'mid' : 'full'
    setWires((ws) => {
      const out = ws.map((w) => {
        if (w.a === `${c.id}:${cur}`) return { ...w, a: `${c.id}:${to}` }
        if (w.b === `${c.id}:${cur}`) return { ...w, b: `${c.id}:${to}` }
        return w
      })
      const seen = new Set()
      return out.filter((w) => {
        const k = [w.a, w.b].sort().join('|')
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
    })
    setTopoDirty(true)
    const label = c.type === 'ammeterA' ? (to === 'full' ? '3A' : '0.6A') : (to === 'full' ? '15V' : '3V')
    setToast(`${c.type === 'ammeterA' ? '电流表' : '电压表'}量程已切到 ${label}`)
  }, [rangeTapOf])

  const onUp = (e) => {    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    const d = dragRef.current
    dragRef.current = null
    // 拖动期间攒下的「拖之前」快照，松手时才进历史栈（一次拖动 = 一步撤销）
    if (heldRef.current) { remember(heldRef.current); heldRef.current = null }

    if (d && d.kind === 'scroll') { setGhost(null); return }
    if (d && d.kind === 'pending') {
      setGhost(null)
      // 强制横屏时元件库用自判轴接管滚动：原地轻点没动 → 当成「点一下放进桌面」
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) <= 7) addCompByTap(d.type)
      return
    }
    if (d && d.kind === 'new') {
      const sr = stageRef.current.getBoundingClientRect()
      if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
        const t = TYPES[d.type]
        // 3D 台面：射线换算到 2D 画布坐标（clientToCanvasXY）；平面画布：直接取画布坐标
        const p = labApiRef.current
          ? labApiRef.current.clientToCanvasXY(e.clientX, e.clientY)
          : (canvasRef.current ? canvasPoint(e) : null)
        if (p) addComp(d.type, p.x - t.w / 2, p.y - t.h / 2)
      }
      setGhost(null)
      return
    }
    if (d && d.kind === 'move') {
      if (!d.moved) {
        const c = compsRef.current.find((x) => x.id === d.compId)
        const now = performance.now()
        const last = lastUpRef.current
        const isDouble = !!(last && now - last.t < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 28)
        lastUpRef.current = { t: now, x: e.clientX, y: e.clientY }
        tapComp(c, isDouble)
      } else {
        dragEndRef.current = performance.now()
      }
      return
    }
    // 拉线未点接线柱则丢弃预览（保留 pending，等待下次点击接线柱）
  }

  /* ── 键盘删除 ── */
  useEffect(() => {
    const kd = (e) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      if (!selected) return
      e.preventDefault()
      if (selected.kind === 'comp') { removeComp(selected.id); setSelected(null) }
      else { setWires((ws) => ws.filter((w) => w.id !== selected.id)); setSelected(null) }
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [selected, removeComp])

  /* ── 键盘撤销 / 重做：Ctrl(⌘)+Z 退一步，Ctrl+Shift+Z 或 Ctrl+Y 再进 ── */
  useEffect(() => {
    const kd = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const key = (e.key || '').toLowerCase()
      if (key === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo(); else undo()
      } else if (key === 'y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [undo, redo])

  /* ── 3D 元件库图标：进 3D 时把 6 类核心器材离屏渲染成透明底贴图 ── */
  useEffect(() => {
    if (!view3d || Object.keys(icon3d).length) return undefined
    let alive = true
    const map = {}
    for (const type of SOLID_TYPES) {
      const t = TYPES[type]
      if (!t) continue
      try {
        map[type] = renderIcon(type, { w: t.w, h: t.h, terminals: t.terminals, fs: t.fs })
      } catch (e) {
        console.warn('[lab3d] 图标渲染失败：', type, e)
      }
    }
    if (alive) setIcon3d(map)
    return () => { alive = false }
  }, [view3d, icon3d])

  /* ── 3D 实验台：挂载 / 卸载（createLabRenderer 只在切入 3D 时创建一次） ── */
  useEffect(() => {
    if (!view3d) return undefined
    const container = lab3dRef.current
    if (!container) return undefined
    let api
    try {
      api = createLabRenderer(container, {
        TYPES,
        CW,
        CH,
        bulbRated: CFG.BULB_RATED,
        wireColor: WIRE_COLORS[0].hex,
        // 器材拖动：回写 2D 坐标（与平面画布共享同一份 comps 状态，req 8）
        onCompMove: (id, x, y) => setComps((cs) => cs.map((c) => {
          if (c.id !== id) return c
          const t = TYPES[c.type]
          return {
            ...c,
            x: Math.max(-10, Math.min(CW - t.w + 10, Math.round(x))),
            y: Math.max(-10, Math.min(CH - t.h + 10, Math.round(y))),
          }
        })),
        // Shift 拖动：绕竖直 Y 自转（存 c.rot，2D 渲染忽略该字段）
        onCompRotate: (id, rot) => setComps((cs) => cs.map((c) => (c.id === id ? { ...c, rot } : c))),
        // 选中联动：3D OutlinePass ↔ 2D selected
        onSelect: (sel) => setSelected(sel),
        // 接线完成：'cid:tid' 键与场景 wires 键格式完全一致（req 6 保留接线语义）
        onWireConnect: (a, b) => {
          const [ca, ta] = a.split(':')
          const [cb, tb] = b.split(':')
          handlersRef.current.addWire({ cid: +ca, tid: ta }, { cid: +cb, tid: tb })
        },
        onWireDelete: (id) => setWires((ws) => ws.filter((w) => w.id !== id)),
        // 选中器材后按 Delete/Backspace：删掉这件器材和挂在上面的导线
        onDeleteComp: (id) => {
          setComps((cs) => cs.filter((c) => c.id !== id))
          setWires((ws) => ws.filter((w) => !w.a.startsWith(id + ':') && !w.b.startsWith(id + ':')))
          setSelected(null)
          setToast('已删除选中的器材')
        },
        // 轻点开关 → 通断（复用 2D 同一份 tapComp）
        onSwitch: (id) => {
          const c = compsRef.current.find((x) => x.id === id)
          if (c) tapComp(c, false)
        },
        // 拖滑片 → 连续更新 f（只改状态，几何重建交给 stateKey 分层）
        onSlider: (id, f) => setComps((cs) => cs.map((c) => (c.id === id ? { ...c, f } : c))),
        // 双击表盘 → 切换读数（复用 2D 同一份 tapComp）
        onMeterRead: (id) => {
          const c = compsRef.current.find((x) => x.id === id)
          if (c) tapComp(c, true)
        },
        // 双击非表器材 → 已单独拆开该件（3D 内部已切好剖视，这里只给一条反馈）
        onDissectComp: () => setToast('已拆开这件器材，再双击可还原'),
        // 滑变电阻丝轨道（与 2D RHEO_TRACK 同一常量）
        rheoTrack: RHEO_TRACK,
        // 滑变当前接法 → 3D 贴图的「有效电阻丝高亮」（与 2D 的 dynOf 同一定义）
        rheoModeOf: (id) => {
          const wired = new Set()
          for (const w of wiresRef.current) {
            if (w.a.startsWith(id + ':')) wired.add(w.a.split(':')[1])
            if (w.b.startsWith(id + ':')) wired.add(w.b.split(':')[1])
          }
          return rheostatMode(wired)
        },
      })
    } catch (err) {
      // WebGL 不可用等初始化失败：回退平面画布，不阻断实验
      console.warn('[lab3d] 初始化失败，回退平面画布：', err)
      setToast('3D 实验台初始化失败（WebGL 不可用），已回退平面画布')
      setView3d(false)
      return undefined
    }
    labApiRef.current = api
    return () => {
      api.dispose()
      labApiRef.current = null
    }
  }, [view3d])

  /* ── comps/wires/solved → 3D 同步（求解输出驱动指针角度与灯泡亮度，req 8） ── */
  useEffect(() => {
    if (!labApiRef.current) return
    labApiRef.current.sync({ comps, wires, solved })
  }, [comps, wires, solved, view3d])

  /* ── 剖视联动：dissect → X-ray（外壳半透明 + 显示 inner，再次点击恢复，req 7） ── */
  useEffect(() => {
    labApiRef.current?.setXray(dissect)
  }, [dissect, view3d])

  /* ── 导线颜色联动：色块改动要同步给 3D（否则 3D 里新建的线永远是初始红色） ── */
  useEffect(() => {
    labApiRef.current?.setWireColor?.(wireColor)
  }, [wireColor, view3d])

  /* ── 选中联动：selected → OutlinePass 高亮轮廓（req 10） ── */
  useEffect(() => {
    labApiRef.current?.setSelection(selected)
  }, [selected, view3d])

  /* ── 逐帧计量（电能表 / 焦耳管）：导线几何已是静态贝塞尔，不再逐帧松弛 ── */
  useEffect(() => {
    let raf
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const cs = compsRef.current

      // ── 电能表计量：按负载总功率积分；转盘由 SVG 自转，计数器每秒刷一次 ──
      const sv = solvedRef.current
      if (sv) {
        const meters = cs.filter((x) => x.type === 'energyMeter')
        if (meters.length) {
          let pTot = 0
          for (const k in sv) {
            if (k === 'diagnostics') continue
            if (k[0] === '_') continue // _wireI / _va 等非元件字段
            pTot += sv[k]?._P || 0
          }
          const km = meterKwhRef.current
          let moved = false
          for (const m of meters) {
            if (km[m.id] === undefined) km[m.id] = Number(m.kwh0) || 0
            const I = Math.abs(sv[m.id]?._I || 0)
            if (I > 1e-4) {
              km[m.id] += (pTot * dt) / 3.6e6 // W·s → kW·h
              moved = true
            }
          }
          meterAccRef.current += dt
          if (moved && meterAccRef.current >= 1) {
            meterAccRef.current = 0
            setMeterTick((t) => t + 1)
          }
        }

        // ── 焦耳定律 U 形管：按 Q = I²Rt 逐侧积分，液柱高度由热量换算 ──
        const tubes = cs.filter((x) => x.type === 'jouleTube')
        if (tubes.length) {
          const qj = jouleHeatRef.current
          let heating = false
          for (const t of tubes) {
            if (!qj[t.id]) qj[t.id] = { q1: 0, q2: 0 }
            const rec = qj[t.id]
            const I = Math.abs(sv[t.id]?._I || 0)
            if (I > 1e-4) {
              rec.q1 += I * I * CFG.JOULE_R1 * dt
              rec.q2 += I * I * CFG.JOULE_R2 * dt
              heating = true
            }
          }
          jouleAccRef.current += dt
          // 0.25s 刷一次，肉眼看是连续上升，又不必每帧重排 SVG
          if (heating && jouleAccRef.current >= 0.25) {
            jouleAccRef.current = 0
            setJouleTick((n) => n + 1)
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  /* ── 渲染 ── */
  const dynOf = (c) => {
    const o = solved[c.id] || {}
    if (c.type === 'bulb') {
      const p = o._P || 0
      const rated = Number(c.ratedP) > 0 ? Number(c.ratedP) : CFG.BULB_RATED
      // bright 按额定功率归一（钳到 1）；over 单独给，用于「刺眼白 + 闪烁」过载警示
      return { bright: p > 0 ? Math.min(1, p / rated) : 0, over: p > rated * 1.02 }
    }
    if (c.type === 'ammeter') return { frac: (o._I || 0) / (o._fs || CFG.AMM_FS_2) } // 中心零位：带符号，正反都能偏
    if (c.type === 'ammeterA') return { frac: Math.abs(o._I || 0) / (o._fs || CFG.AMM_FS) }
    if (c.type === 'voltmeter') return { frac: Math.abs(o._V || 0) / (o._fs || CFG.VOLT_FS) }
    if (c.type === 'rheostat') {
      // 有效电阻丝高亮：按实际接入的两个接线柱判定 mode
      const wired = new Set()
      for (const w of wires) {
        if (w.a.startsWith(c.id + ':')) wired.add(w.a.split(':')[1])
        if (w.b.startsWith(c.id + ':')) wired.add(w.b.split(':')[1])
      }
      // live：开关合上、线圈里真流过电流时才着色（未接线 / 断路时 _I≈0）
      return { mode: rheostatMode(wired), live: Math.abs(o._I || 0) > 1e-3 }
    }
    if (c.type === 'motor') {
      const Im = o._I || 0
      /* 转子永远交给 <MotorSpin>（rAF 真转，静止时就停在上一角度）；卡片只画定子/电刷立柱/底座。
         这样启停不会"跳一下"（不会从已转角度跳回 0°），也不会出现两份转子。 */
      return { I: Im, hideRotor: true }
    }
    if (c.type === 'diode') return { on: !!o._on, rev: !o._on && (o._Vd || 0) < -0.3 }
    if (c.type === 'fuse') return { blown: !!o._blown, I: o._I || 0 }
    if (c.type === 'testPencil') return { glow: !!o._glow }
    if (c.type === 'electroscope') return { angle: Math.max(0, Math.min(1, (o._V || 0) / 8)) }
    if (c.type === 'relay') return { pulled: !!o._pulled }
    if (c.type === 'energyMeter') {
      const kwh = meterKwhRef.current[c.id] ?? (Number(c.kwh0) || 0)
      return { kwh, I: o._I || 0 }
    }
    if (c.type === 'jouleTube') {
      const rec = jouleHeatRef.current[c.id] || { q1: 0, q2: 0 }
      // 液柱高度是热量的线性标度：Q 到 JOULE_Q_FULL 时液柱升到满刻度
      const h1 = Math.min(1, rec.q1 / CFG.JOULE_Q_FULL)
      const h2 = Math.min(1, rec.q2 / CFG.JOULE_Q_FULL)
      return { h1, h2, q1: rec.q1, q2: rec.q2, I: o._I || 0 }
    }
    if (c.type === 'multimeter') {
      const mode = c.mode === 'A' || c.mode === 'Ω' ? c.mode : 'V'
      return { value: mode === 'A' ? o._I : mode === 'Ω' ? o._R : o._V }
    }
    return {}
  }
  const readoutOf = (c) => {
    const o = solved[c.id] || {}
    /* 读数按“估读到最小分度的下一位”给位数：0.6A/3A 电流表与 3V 电压表两位小数，
       15V 档一位小数。写 0.587 A 是把表读不出来的第三位也报出来了。 */
    const fmt = (v, digits = 2) => fmtRead(v, digits)
    if (c.type === 'ammeter' || c.type === 'ammeterA') {
      return { text: `I = ${fmt(o._I || 0, readDigits('A', o._fs))} A${o._rev ? ' 接反' : ''}`, color: o._over || o._rev ? '#fb7185' : '#4ade80' }
    }
    if (c.type === 'voltmeter') {
      return { text: `U = ${fmt(o._V || 0, readDigits('V', o._fs))} V${o._rev ? ' 接反' : ''}`, color: o._over || o._rev ? '#fb7185' : '#4ade80' }
    }
    if (c.type === 'resistor5' || c.type === 'resistor10' || c.type === 'resistor15') {
      // 只有接了电压表 + 电流表（伏安法成立）才有测量值；否则不显示
      const va = (solved._va || []).find((x) => x.id === c.id)
      if (!va) return null
      return {
        text: `R测 ${va.measured.toFixed(1)}Ω · 真 ${va.trueR}Ω`,
        color: va.mode === 'internal' ? '#fbbf24' : '#4ade80',
      }
    }
    if (c.type === 'resBox') {
      return { text: `R = ${(o._R ?? 0).toFixed(1)} Ω`, color: '#4ade80' }
    }
    if (c.type === 'battery' || c.type === 'accumulator' || c.type === 'mains') {
      // 端电压 = E − I·r；短路时端电压塌到 0，全部电动势都降在内阻上
      const emf = o._emf ?? (c.type === 'mains' ? CFG.MAINS_V : c.type === 'accumulator' ? CFG.ACC_V : CFG.VS.V)
      const u = o._V ?? emf
      const drop = Math.max(0, emf - u)
      const danger = u < emf * 0.15 && Math.abs(o._I || 0) > 0.3
      return {
        text: `${danger ? '⚠ 短路 · ' : ''}U端 ${u.toFixed(2)}V · 内阻降 ${drop.toFixed(2)}V`,
        color: danger ? '#fb7185' : drop > 0.05 ? '#fbbf24' : '#93c5fd',
      }
    }
    return null
  }

  const compById = (id) => comps.find((c) => c.id === id)

  /* 读数清单：3D 浮层与手机 2D 面板共用一份，省得两处口径不一致 */
  const readoutList = comps
    .filter((c) => T(c) && T(c).meter && (c.showRead || readAll))
    .map((c) => {
      const ro = readoutOf(c)
      return ro ? { id: c.id, name: METER_NAME[c.type] || '电表', ...ro } : null
    })
    .filter(Boolean)

  /* 热区按 1/k 反向放大：整副电路缩到 0.55× 时，接线柱在屏幕上仍要有 30px，
     否则手机上一根手指压三根柱子，点半天接不上线。1:1 时这些值等于原来的 20px。 */
  const hitK = fitK || 1
  const termHS = Math.max(20, Math.min(72, 30 / hitK))
  const termTol = Math.max(14, termHS / 2)
  const sliderHW = Math.max(18, Math.min(64, 34 / hitK))
  const sliderHH = Math.max(24, Math.min(64, 36 / hitK))

  /* 端头：裸铜丝绕在柱脚的接线柱上（外皮到柱子前就结束，铜丝扣在柱脚上）。
     单独一层画在器材之上，否则整圈会被器材照片盖掉，看着像线悬在器材旁边。 */
  const wrapAt = (p, W, k) => (
    <g key={k} transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}>
      {/* 柱脚上的落影：只铺在绕线下面一点点，别整块涂黑 */}
      <ellipse cy={(W.ry * 0.9).toFixed(2)} rx={(W.rx + 0.7).toFixed(2)} ry={(W.ry * 0.55).toFixed(2)}
        fill="rgba(15,23,42,0.24)" />
      {/* 裸铜丝盘在柱脚上（螺旋，能看出往上绕的方向） */}
      <path d={W.d} fill="none" stroke={W.metalDark} strokeWidth={(W.sw + 0.8).toFixed(2)}
        strokeLinecap="round" opacity="0.9" />
      <path d={W.d} fill="none" stroke={W.metal} strokeWidth={W.sw.toFixed(2)} strokeLinecap="round" />
      <path d={W.dHi} fill="none" stroke={W.metalHi} strokeWidth={Math.max(0.5, W.sw * 0.42).toFixed(2)}
        strokeLinecap="round" opacity="0.8" />
      {/* 柱脚外侧拧出来的线头 */}
      <path d={W.tail} fill="none" stroke={W.metal} strokeWidth={(W.sw * 0.9).toFixed(2)} strokeLinecap="round" />
    </g>
  )

  return (
    <div className={`esvg-root${compact ? ' compact' : ''}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div dangerouslySetInnerHTML={{ __html: SVG_DEFS }} />

      <header className="esvg-topbar">
        <div className="esvg-tools">
          <button type="button" className="btn undo" disabled={!histRef.current.past.length}
            onClick={undo} title="撤销上一步（Ctrl+Z）">↩</button>
          <button type="button" className="btn redo" disabled={!histRef.current.future.length}
            onClick={redo} title="重做（Ctrl+Shift+Z）">↪</button>
          <button type="button" className="btn primary" onClick={() => setLibOpen(true)} title="从 NB 电路图库选一张，一键搭到桌面">
            📚 电路图库
          </button>
          <button type="button" className="btn" onClick={() => setEditorOpen(true)} title="手画标准电路图，按拓扑一键生成实物接线">
            ✏️ 画电路图
          </button>
          <button type="button" className={`btn${peekOpen ? ' on' : ''}`} onClick={() => setPeekOpen((v) => !v)}
            title="显示/隐藏右下角的电路原理图">
            🧭 电路图
          </button>
          <button type="button" className={`btn${view3d ? '' : ' on'}`} onClick={() => setView3d(false)} title="切回 2D 平面画布">📐 平面画布</button>
          <button type="button" className={`btn${view3d ? ' on' : ''}`} onClick={() => setView3d(true)} title="可旋转 3D 实验台">🧊 3D 实验台</button>
          <button type="button" className={`btn${readAll ? ' on' : ''}`} onClick={() => setReadAll((v) => !v)} title="把每只电表的读数直接以数字显示">
            {readAll ? '🔢 读数（开）' : '🔢 读数'}
          </button>
          <button type="button" className={`btn${dissect ? ' on' : ''}`} onClick={() => setDissect((d) => !d)}>
            {dissect ? '🔍 内部结构（开）' : '🔍 内部结构'}
          </button>
        </div>
      </header>

      {/* 第二行菜单已压成一行；低频操作折叠进场景右上角的“更多”气泡 */}
      <div className="esvg-more-wrap">
        <button
          type="button"
          className={`esvg-more-btn${moreOpen ? ' on' : ''}`}
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          title="更多操作"
        >
          ⋯ 更多
        </button>
        {moreOpen && (
          <div className="esvg-more-pop" role="menu">
            <div className="esvg-more-title">导线颜色</div>
            <div className="esvg-more-wire">
              <span>导线</span>
              {WIRE_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  title={`${c.label}色导线`}
                  className="esvg-more-dot"
                  onClick={() => {
                    setWireColor(c.hex)
                    labApiRef.current?.setWireColor(c.hex)
                    setWires((ws) => {
                      if (selected && selected.kind === 'wire') {
                        return ws.map((w) => (w.id === selected.id ? { ...w, color: c.hex } : w))
                      }
                      if (!ws.length) return ws
                      setToast(`导线已统一为${c.label}色`)
                      return ws.map((w) => ({ ...w, color: c.hex }))
                    })
                  }}
                  style={{
                    background: c.hex,
                    border: wireColor === c.hex ? '2px solid #fff' : '2px solid rgba(255,255,255,0.25)',
                  }}
                />
              ))}
            </div>
            <div className="esvg-more-sep" />
            <button type="button" className="esvg-more-item" onClick={() => { setMoreOpen(false); loadDemo() }}>
              🧪 示例电路
            </button>
            <button type="button" className="esvg-more-item" onClick={() => { setMoreOpen(false); clearAll() }}>
              🗑 清空桌面
            </button>
            <div className="esvg-more-sep" />
            <button type="button" className="esvg-more-item" onClick={() => { setMoreOpen(false); setHelpOpen(true) }}>
              ❓ 操作说明
            </button>
          </div>
        )}
      </div>

      <div className="esvg-body">
        <aside className={`esvg-palette${view3d ? ' is3d' : ''}${compact && !view3d ? ' compact grid' : ''}`} ref={paletteRef}
          style={paletteRotated() ? { touchAction: 'none' } : undefined}>
          <div className="esvg-ptitle">元 件 库</div>
          {PALETTE_GROUPS.map((g) => (
            <div key={g.title}>
              <div className="esvg-pgroup">{g.title}</div>
              {g.keys.filter((type) => TYPES[type]).map((type) => (
                <div
                  key={type}
                  className="esvg-pitem"
                  onPointerDown={(e) => onPaletteDown(e, type)}
                  title={compact ? `点一下放入桌面：${TYPES[type].label}` : `按住拖到桌面：${TYPES[type].label}`}
                >
                  <span
                    dangerouslySetInnerHTML={{
                      __html:
                        view3d && icon3d[type]
                          ? `<img src="${icon3d[type]}" alt="">`
                          : PALETTE_ICONS[type] || paletteFallback(type),
                    }}
                  />
                  <span>{TYPES[type].label}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="esvg-ptip">
            {compact ? '点一下元件即放入桌面' : '按住元件拖到桌面'}<br />
            点击接线柱 → 再点另一个<br />
            即可自动连线<br />
            双击电表显示读数<br />
            双击开关/表切换档位<br />
            点击电阻箱拨盘换挡
          </div>
        </aside>

        <main className="esvg-stage" ref={stageRef}>
          {view3d ? (
            /* 3D 实验台容器：替换 2D 画布区域（同一位置二选一显示） */
            <>
              <div className="esvg-lab3d" ref={lab3dRef} />
              {(() => {
                // 3D 读数字幕：只显示"双击开过读数"的表，直接给数字，不依赖看指针
                const list = readoutList
                if (!list.length) return null
                return (
                  <div className="esvg-3d-readout">
                    {list.map((r) => (
                      <div className="row" key={r.id}>
                        <span className="name">{r.name}</span>
                        <span className="val" style={{ color: r.color }}>{r.text}</span>
                      </div>
                    ))}
                    <div className="hint">双击电表可单独开/关</div>
                  </div>
                )
              })()}
              {(() => {
                // 选中某件器材 → 浮出操作条（读数 / 拆开看内部），比双击更可发现
                const c = selected && selected.kind === 'comp' ? comps.find((x) => x.id === selected.id) : null
                if (!c) return null
                const isMeter = !!(T(c) && T(c).meter)
                return (
                  <div className="esvg-3d-actions">
                    {isMeter && (
                      <button
                        type="button"
                        onClick={() => setComps((cs) => cs.map((x) => (x.id === c.id ? { ...x, showRead: !x.showRead } : x)))}
                      >{c.showRead ? '隐藏读数' : '显示读数'}</button>
                    )}
                    <button
                      type="button"
                      onClick={() => labApiRef.current?.toggleXrayComp?.(c.id)}
                    >拆开 / 合上</button>
                  </div>
                )
              })()}
            </>
          ) : (
          <div className={`esvg-canvas${dissect ? ' dissect' : ''}`} ref={canvasRef}
            /* 接线柱优先命中：导线层的"点击热区"（18px 透明描边）在 z-index 上压着元件层，
               导线从接线柱上经过时会把点接线柱的点击吃掉 —— 用户点了半天接不上（读数一直是"未通电"）。
               所以在捕获阶段先按坐标判定：落在任一接线柱 14px 内就直接当点接线柱，不再往下传。 */
            onPointerDownCapture={(e) => {
              if (view3d) return
              // 已经按在接线柱自己的热区上（.esvg-term）→ 交给它自己的 onPointerDown，别重复处理
              if (e.target.closest && e.target.closest('.esvg-term')) return
              const p = canvasPoint(e)
              let best = null
              let bd = Infinity
              for (const c of comps) {
                const t = T(c)
                if (!t || !t.terminals) continue
                for (const tm of t.terminals) {
                  const d = Math.hypot(p.x - (c.x + tm.x), p.y - (c.y + tm.y))
                  if (d < bd) { bd = d; best = { c, tid: tm.id } }
                }
              }
              if (!best || bd > termTol) return
              e.preventDefault()
              e.stopPropagation()
              onTermDown(e, best.c, best.tid)
            }}>
            {/* 导线层（连续电缆：落影/外皮/本色/上偏高光 + 两端护套） */}
            <svg className="esvg-wirelayer" width={CW} height={CH}>
              {wires.map((w) => {
                const c1 = compById(+w.a.split(':')[0])
                const c2 = compById(+w.b.split(':')[0])
                if (!c1 || !c2) return null
                const g = wireGeom(c1, w.a.split(':')[1], c2, w.b.split(':')[1], w.id * 977 + 13)
                if (!g) return null
                const sel = selected && selected.kind === 'wire' && selected.id === w.id
                const color = wireStroke(w)
                const L = wireLayers(g.cur, color, WIRE_W)
                const B = wrapLayers(color, WIRE_W)
                return (
                  <g key={w.id}>
                    <path d={L.dShadow} fill="none" stroke="rgba(15,23,42,0.20)" strokeWidth={L.w + 1.5} strokeLinecap="round" />
                    {sel && (
                      <path d={L.d} fill="none" stroke="rgba(225,29,72,0.45)" strokeWidth={L.w + 4} strokeLinecap="round" />
                    )}
                    <path d={L.d} fill="none" stroke={L.casing} strokeWidth={L.w + 1.9} strokeLinecap="round" />
                    <path d={L.d} fill="none" stroke={L.core} strokeWidth={L.w} strokeLinecap="round" />
                    <path d={L.dSheen} fill="none" stroke={L.sheen} strokeWidth={Math.max(1, L.w * 0.32)}
                      strokeLinecap="round" opacity="0.6" />
                    {wrapAt(g.p1, B, 'b1')}
                    {wrapAt(g.p2, B, 'b2')}
                    {/* 命中区压在最上层 */}
                    <path d={L.d} fill="none" stroke="transparent" strokeWidth={18} strokeLinecap="round"
                      style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                      onClick={() => setSelected({ kind: 'wire', id: w.id })} />
                    {sel && (
                      <g>
                        <circle cx={g.mid.x} cy={g.mid.y} r="9" fill="#e11d48" opacity="0.95" />
                        <text x={g.mid.x} y={g.mid.y + 4} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">✕</text>
                        <circle
                          cx={g.mid.x} cy={g.mid.y} r="14" fill="transparent"
                          style={{ pointerEvents: 'fill', cursor: 'pointer' }}
                          onClick={() => { setWires((ws) => ws.filter((x) => x.id !== w.id)); setSelected(null) }}
                        />
                      </g>
                    )}
                  </g>
                )
              })}
              {pending && (
                <path ref={previewPathRef} className="esvg-wire-preview" />
              )}
            </svg>

            {/* 元件层 */}
            <div className="esvg-partlayer">
              {comps.map((c) => {
                const t = T(c)
                const dyn = dynOf(c)
                const ro = readoutOf(c)
                const isSel = selected && selected.kind === 'comp' && selected.id === c.id
                return (
                  <div
                    key={c.id}
                    data-type={c.type}
                    data-id={c.id}
                    className={`esvg-comp${isSel ? ' selected' : ''}`}
                    style={{ left: c.x, top: c.y, width: t.w, height: t.h }}
                    onPointerDown={(e) => onCompDown(e, c)}
                  >
                    <div className="boxhl" />
                    <div dangerouslySetInnerHTML={{ __html: t.render(c, dyn) }} />
                    {c.type === 'motor' && <MotorSpin cid={`esmm${c.id}`} I={dyn.I} />}
                    {t.terminals.map((tm) => (
                      <div
                        key={tm.id}
                        className={`esvg-term${pending && pending.cid === c.id && pending.tid === tm.id ? ' active' : ''}`}
                        title={tm.name}
                        style={{ left: tm.x - termHS / 2, top: tm.y - termHS / 2, width: termHS, height: termHS }}
                        onPointerDown={(e) => onTermDown(e, c, tm.id)}
                      >
                        <span>{tm.label || ''}</span>
                      </div>
                    ))}
                    {/* 滑动变阻器滑片：SVG 里的滑片只有 17×28 世界px，整副电路缩到 0.55× 时
                        屏幕上只剩 9px，手指根本按不住 —— 这里叠一块随 k 反向放大的透明热区。 */}
                    {c.type === 'rheostat' && (() => {
                      const xw = RHEO_TRACK.x0 + (c.f ?? 0.4) * (RHEO_TRACK.x1 - RHEO_TRACK.x0)
                      return (
                        <div
                          className="esvg-sliderhit"
                          data-role="slider"
                          title="拖动滑片改变接入电阻"
                          style={{
                            left: xw - sliderHW / 2,
                            top: 14 - sliderHH / 2,
                            width: sliderHW,
                            height: sliderHH,
                          }}
                          onPointerDown={(e) => onCompDown(e, c)}
                        />
                      )
                    })()}
                    {t.meter && ro && (compact ? c.showRead : (c.showRead || readAll)) && (
                      <div
                        className="esvg-readout"
                        style={{
                          opacity: 1,
                          color: ro.color,
                          /* 整副电路被缩到 0.5× 时，读数牌子也跟着缩成一半会看不清；
                             这里按 1/k 顶回去，最多放到 1.9×，保证手机上仍能读 */
                          transform: `translateX(-50%) scale(${Math.min(1.9, Math.max(1, 1 / hitK)).toFixed(3)})`,
                          transformOrigin: '50% 100%',
                        }}
                      >{ro.text}</div>
                    )}
                    {(c.type === 'ammeterA' || c.type === 'voltmeter') && (() => {
                      const tap = rangeTapOf(c)
                      const isA = c.type === 'ammeterA'
                      const txt = isA ? (tap === 'full' ? '3A' : '0.6A') : (tap === 'full' ? '15V' : '3V')
                      return (
                        <button
                          type="button"
                          className="esvg-range"
                          title={`当前 ${txt} 量程，点击切到 ${isA ? (tap === 'full' ? '0.6A' : '3A') : (tap === 'full' ? '3V' : '15V')}`}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); toggleRange(c) }}
                          /* 量程小牌是可点的：跟着 1/k 顶回去，手机上才有一个手指能按的大小 */
                          style={{
                            transform: `scale(${Math.min(2.2, Math.max(1, 1 / hitK)).toFixed(3)})`,
                            transformOrigin: '100% 0',
                          }}
                        >{txt}</button>
                      )
                    })()}
                  </div>
                )
              })}
            </div>

            {/* 端头层：导线本体已经整体压在器材之上（见 .esvg-wirelayer），这一层只剩一件事——
                让"裸铜丝绕在柱脚上"始终画在所有导线的最上面，不被相邻那根线的外皮盖掉。 */}
            <svg className="esvg-wiretop" width={CW} height={CH}>
              {wires.map((w) => {
                const c1 = compById(+w.a.split(':')[0])
                const c2 = compById(+w.b.split(':')[0])
                if (!c1 || !c2) return null
                const g = wireGeom(c1, w.a.split(':')[1], c2, w.b.split(':')[1], w.id * 977 + 13)
                if (!g) return null
                const color = wireStroke(w)
                const B = wrapLayers(color, WIRE_W)
                return (
                  <g key={w.id}>
                    {wrapAt(g.p1, B, 'b1')}
                    {wrapAt(g.p2, B, 'b2')}
                  </g>
                )
              })}
            </svg>
          </div>
          )}
        </main>

        {peekOpen && (
          <section className={`csx-peek${peekMin ? ' min' : ''}${!topoDirty && activeItem ? ' nb' : ''}`} id="csx-peek" aria-label="电路图">
            <header className="csx-peek-head">
              <div>
                <b>电路图</b>
                <span className="csx-peek-sub">
                  {!topoDirty && activeItem ? `NB 原图 · ${activeItem.name}`
                    : !topoDirty && handDiagram ? '手画电路图 · 按图接线'
                      : '当前电路 · 自动生成'}
                </span>
              </div>
              <div className="csx-peek-ops">
                <button type="button" onClick={() => setPeekMin((v) => !v)}
                  title={peekMin ? '展开电路图' : '只留标题栏，别挡住器材'}>{peekMin ? '▢' : '—'}</button>
                <button type="button" onClick={exportDiagram} title="导出当前电路图（SVG）">导出</button>
                <button type="button" onClick={() => setPeekOpen(false)} title="收起">×</button>
              </div>
            </header>
            <div className="csx-peek-body">
              <CircuitDiagram data={peekDiagram} width={310} height={180} title="当前电路图" />
            </div>
            <footer className="csx-peek-foot">
              {!topoDirty && activeItem
                ? '这是 NB 的原始电路图；改动接线后会自动切换为当前电路'
                : !topoDirty && handDiagram
                  ? '这是你手画的电路图；改动接线后自动切换为当前电路'
                  : '改过接线后自动重绘；点「📚 电路图库」可换一张 NB 原图'}
            </footer>
          </section>
        )}
        {/* 手机 2D：读数不贴在表上（电路缩到 0.5× 时贴着的牌子看不清），
            改成画布右上角一块固定字号的面板，和 3D 那套读数一致 */}
        {!view3d && compact && readoutList.length > 0 && (
          <div className="esvg-3d-readout esvg-readout-panel">
            {readoutList.map((r) => (
              <div className="row" key={r.id}>
                <span className="name">{r.name}</span>
                <span className="val" style={{ color: r.color }}>{r.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="esvg-statusbar">
        {statusParts.map((p, i) => (
          <span key={i}>
            {i > 0 && <span className="sep"> │ </span>}
            <span className={p.tone || ''}>{p.text}</span>
            {p.tone2 && (() => {
              const [tone, txt] = p.tone2.split(':')
              return <> <span className={tone}>{txt}</span></>
            })()}
          </span>
        ))}
        {warnings.map((p, i) => (
          <span key={`w${i}`}>
            <span className="sep"> │ </span>
            <span className={p.tone}>{p.text}</span>
          </span>
        ))}
        {toast && !statusParts.length && !warnings.length && <span>{toast}</span>}
      </footer>

      {ghost && (
        <div className="esvg-ghost" style={{ left: ghost.x, top: ghost.y }}>{TYPES[ghost.type].label}</div>
      )}

      {helpOpen && (
        <div className="esvg-modal" onClick={(e) => { if (e.target === e.currentTarget) setHelpOpen(false) }}>
          <div className="esvg-card">
            <button type="button" className="close" onClick={() => setHelpOpen(false)}>✕</button>
            <h2>操作说明</h2>
            <ul>
              <li><b>一键搭建</b>：点顶部「📚 电路图库」→ 选一张 NB 电路图 → 整张电路自动搭到桌面。</li>
              <li><b>手画电路图</b>：点「✏️ 画电路图」→ 左侧点符号、点画布放置，用「连线」连两个接线柱 → 「生成实物接线」，按拓扑自动摆放器材并接好线。</li>
              <li><b>电流表量程</b>：电流表有 − / 0.6A / 3A 三个柱；把电路里的线从 3A 柱改接到 0.6A 柱（或反过来）即换量程，读数按所接柱自动换算。</li>
              <li><b>电路图对照</b>：右下角小窗显示当前电路的原理图；刚搭建时是 NB 原图，改线后自动重绘，可导出 SVG。</li>
              <li><b>自由搭建</b>：从左侧「元件库」取器材放入桌面（电脑按住拖入，手机／平板点一下即放入），按下面的方法连线，随时从零搭自己的电路。</li>
            </ul>
            <ul>
              <li><b>添加元件</b>：电脑按住左侧「元件库」的元件拖到桌面松手；手机／平板点一下元件即放入桌面空白处（元件太多时可先滑动元件库）。</li>
              <li><b>撤销／重做</b>：工具栏左上「↩ 撤销 / ↪ 重做」，或按 Ctrl+Z 撤销、Ctrl+Shift+Z（Ctrl+Y）重做，可连退到第一步。</li>
              <li><b>移动元件</b>：按住元件本体拖动（导线会自动跟随）。</li>
              <li><b>连线</b>：点击一个接线柱（变黄），再点击另一个接线柱，自动生成导线。</li>
              <li><b>删线</b>：单击导线选中，点红色「✕」；或选中后按 Delete 键。</li>
              <li><b>删元件</b>：单击元件选中（虚线框），按 Delete 键。</li>
              <li><b>闭合开关</b>：单击开关即可闭合／断开，灯泡随电路通断而亮灭。</li>
              <li><b>调亮度</b>：拖动滑动变阻器上的橙色滑片，改变接入电阻，观察灯泡亮度变化。</li>
              <li><b>读电表</b>：双击电流表／电压表／电阻箱，显示或隐藏读数（红表针会同步偏转）。</li>
              <li><b>单刀双掷</b>：轻点开关，刀闸在掷点 A / B 之间切换。</li>
              <li><b>多用电表</b>：双击切换电压 / 电流 / 欧姆档，表盘 LCD 显示读数。</li>
              <li><b>保险丝</b>：电流超过额定值时熔丝中间熔断、电路断路；双击保险丝换新。</li>
              <li><b>电阻箱</b>：点击拨盘（×1k / ×100 / ×10 / ×1）进位，读数实时变化。</li>
              <li><b>连线（3D）</b>：点一根接线柱拉出导线，再点另一根即连上（也可以按住拖到柱上松手）；落在空白处不会取消，点同一根柱 / 右键 / Esc 放弃。导线可单击选中后换色，Delete 删线重连。</li>
              <li><b>找线</b>：3D 里导线按「射线到线段的最近距离」放宽了拾取容差，细线也点得中。</li>
              <li><b>看内部</b>：点顶部「内部结构」，剖视显示各元件内部构造（碳棒、锌筒、灯丝、线圈、电阻丝…）。</li>
              <li><b>单件剖开（3D）</b>：双击某件器材只剖开这一件；或选中后点右下「拆开 / 合上」。</li>
              <li><b>数字读数（3D）</b>：点顶部「🔢 读数」，所有电表的实时数值直接列在画面右上。</li>
            </ul>
            <ul>
              <li>电池组 3V（内阻 0.1Ω） · 蓄电池 12V · 小灯泡 5Ω（额定 3V / 1.8W） · 家庭电源 220V</li>
              <li>定值电阻 5Ω / 10Ω / 15Ω（色环标识） · 小电动机线圈 4Ω · 二极管导通压降 2V</li>
              <li>电流表内阻 0.01Ω（0.6A / 3A 双量程） · 电压表内阻 10MΩ（3V / 15V 双量程）</li>
              <li>滑动变阻器最大阻值 10Ω，接线采用「一上一下」原则。</li>
              <li>保险丝额定熔断电流 0.5A · 测电笔氖管起辉电压 30V · 继电器吸合电流 50mA。</li>
            </ul>
          </div>
        </div>
      )}

      <CircuitLibrary
        open={libOpen}
        onClose={() => setLibOpen(false)}
        circuits={ALL_CIRCUITS}
        onBuild={buildPreset}
        activeKey={presetKey}
      />

      <CircuitEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onBuild={buildSchematic}
      />
    </div>
  )
}
