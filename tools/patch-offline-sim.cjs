// 一次性/可复跑补丁：离线 PhET 法拉第 sim 清理
// 1) 移除 splash 启动层（黑底 logo + 进度条），补全 sim 构造期调用的桩函数
// 2) 清空 yotta / GTM / GA4 埋点内联脚本（脚本 index 14）
// 3) 隐藏底部导航条（挂载点）与感应线圈屏橙色重置按钮
// 4) 删除 Cloudflare beacon 外链 <script>
// 每步替换后用 node --check 校验抽出脚本，防止括号残留导致黑屏回归。
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const htmlPath = path.join(root, 'public', 'phet', 'faradays-electromagnetic-lab.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const scripts = [...html.matchAll(/<script type="text\/javascript">([\s\S]*?)<\/script>/g)];
console.log('inline javascript scripts:', scripts.length);

// 抽出全部脚本到临时文件并做 node --check
function checkAll(label) {
  const re = /<script type="text\/javascript">([\s\S]*?)<\/script>/g;
  let m, idx = 0, bad = [];
  while ((m = re.exec(html))) {
    const tmp = path.join(root, 'tools', `_patch-s${idx}.js`);
    fs.writeFileSync(tmp, m[1]);
    try {
      execSync(`node --check "${tmp}"`, { stdio: 'pipe' });
    } catch (e) {
      bad.push(idx);
    }
    idx++;
  }
  if (bad.length) throw new Error(`[${label}] syntax error in scripts: ${bad.join(',')}`);
  console.log(`[${label}] all inline scripts pass node --check`);
}

checkAll('baseline');

// ---- 1) splash 脚本（index 3）整段替换为桩 ----
// 原始 index 3 是 splash 层脚本；它在 index 2 (PHET_SPLASH_DATA_URI) 之后。
const splashRe = /<script type="text\/javascript">!function\(\)\{const t="http:\/\/www\.w3\.org\/2000\/svg";[\s\S]*?window\.phetSplashScreen=\{dispose:function\(\)\{[^}]*\}\}\}\(\);<\/script>/;
if (!splashRe.test(html)) throw new Error('splash script block not matched');
const splashStub = `<script type="text/javascript">window.phetSplashScreen={dispose:function(){}};window.phetSplashScreenDownloadComplete=function(){};</script>`;
html = html.replace(splashRe, splashStub);
console.log('splash script -> stub');

// ---- 2) 清空 yotta / GTM / GA4 埋点脚本（按内联脚本索引定位）----
const reAll = /<script type="text\/javascript">([\s\S]*?)<\/script>/g;
const parts = [];
let last = 0, m, sIdx = 0;
const yottaIdx = scripts.findIndex((x) => /queryParameters\.yotta/.test(x[1]));
if (yottaIdx < 0) throw new Error('yotta telemetry script not found');
console.log('yotta telemetry script index:', yottaIdx);
while ((m = reAll.exec(html))) {
  parts.push(html.slice(last, m.index));
  if (sIdx === yottaIdx) {
    parts.push(`<script type="text/javascript"></script>`);
  } else {
    parts.push(m[0]);
  }
  last = m.index + m[0].length;
  sIdx++;
}
parts.push(html.slice(last));
html = parts.join('');
console.log('yotta/GTM/GA4 telemetry script -> empty');

// ---- 3a) 主 bundle：导航条构造后隐藏（不删挂载调用，避免内部节点树报错）----
const navCtorAnchor = 'this.navigationBar=new IP(this,O.Z.GENERAL_VIEW.createTandem("navigationBar"))';
if (!html.includes(navCtorAnchor)) throw new Error('navigationBar ctor anchor not found');
html = html.replace(navCtorAnchor, navCtorAnchor + ',this.navigationBar.visibleProperty&&this.navigationBar.visibleProperty.set(!1)');
console.log('navigationBar hidden');

// ---- 3b) 主 bundle：隐藏感应线圈重置按钮 ----
const resetAnchor = 'resetAllButton=new ci({listener:()=>{this.interruptSubtreeInput(),t.resetAll()},tandem:t.tandem.createTandem("resetAllButton")})';
if (!html.includes(resetAnchor)) throw new Error('resetAllButton anchor not found');
html = html.replace(resetAnchor, resetAnchor + ',this.resetAllButton.visibleProperty&&this.resetAllButton.visibleProperty.set(!1)');
console.log('resetAllButton hidden');

// ---- 4) 删除 Cloudflare beacon 外链 ----
html = html.replace(/<script type="module" src="https:\/\/static\.cloudflareinsights\.com[\s\S]*?<\/script>/, '');
console.log('cloudflare beacon removed');

checkAll('patched');

fs.writeFileSync(htmlPath, html);
console.log('written:', htmlPath, 'size:', html.length);
