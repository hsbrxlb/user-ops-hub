#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const root = process.env.PUBLIC_SITE_ROOT ? path.resolve(repoRoot, process.env.PUBLIC_SITE_ROOT) : repoRoot;
const errors = [];
const publicRoots = ['assets', 'data', 'preview', 'experiences', 'fakesite', 'skills'];
const rootExtensions = new Set(['.html', '.js', '.css']);
const textExtensions = new Set(['.html', '.js', '.mjs', '.css', '.json', '.txt', '.md']);
const forbidden = [
  /\/Users\//i,
  /file:\/\//i,
  /TEST-FACT/i,
  /fact_ids/i,
  /approved_claim/i,
  /request_sha256/i,
  /output_sha256/i,
  /api[_-]?key/i,
  /password/i,
  /cookie/i,
  /secret/i,
  /internal error/i,
  /traceback/i
];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });
}

const rootFiles = fs.readdirSync(root)
  .filter((name) => rootExtensions.has(path.extname(name)))
  .map((name) => path.join(root, name));
const teamLibrary = path.join(root, 'r/9ecde678195b2533/index.html');
let protectedPages = [];
if (fs.existsSync(teamLibrary)) {
  protectedPages = [teamLibrary];
  const library = fs.readFileSync(teamLibrary, 'utf8');
  for (const id of ['oedro-02', 'cozeware-01']) {
    if (!library.includes(`id="${id}"`)) errors.push(`团队素材库缺少旧直达锚点：${id}`);
  }
} else {
  errors.push('团队素材库固定入口缺失：r/9ecde678195b2533/index.html');
}
const publicFiles = [
  ...protectedPages,
  ...rootFiles,
  ...publicRoots.flatMap((name) => walk(path.join(root, name)))
];

for (const file of publicFiles) {
  if (path.extname(file).toLowerCase() === '.zip') errors.push('公开目录仍含 ZIP：' + path.relative(root, file));
}

const codeFiles = publicFiles.filter((file) => ['.html', '.js'].includes(path.extname(file)));
const detailTags = [];
for (const file of codeFiles) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/<details\b[^>]*>/gi)) {
    detailTags.push({ file, tag: match[0] });
    const intentionalHistory = /class="[^"]*evo-round/.test(match[0]);
    const demoFaq = path.relative(root, file) === 'fakesite/faq.html' && /class="(?:faq-question|faq-item)"/.test(match[0]);
    const mobileArticleToc = /^(?:fakesite|experiences\/oedro-guides(?:-before)?)\/[^/]+\.html$/.test(path.relative(root,file)) && /class="(?:mobile-toc|toc-mobile|sources)"/.test(match[0]);
    // The OEDRO site Blog/Guides demo keeps its built FAQ accordion as shipped.
    const guidesFaq = /^experiences\/oedro-guides(?:-before)?\/faq\.html$/.test(path.relative(root, file)) && /class="faq-item"/.test(match[0]);
    const draftControls = path.relative(root, file) === 'fakesite/editor.html' && /class="draft-(settings|tools)"/.test(match[0]);
    const emailImportFiles = path.relative(root, file) === 'email-templates.js' && match[0] === '<details class="email-files">';
    const emailPreviewSpec = /^email-templates(?:-cozeware)?\.html$/.test(path.relative(root, file))
      && match[0] === '<details class="email-preview-spec">';
    const analyticsDefinition = path.relative(root, file) === 'customer-analytics.js' && match[0] === '<details class="analytics-footnote">';
    const intentionalProductDetail = /class="[^"]*(?:product-detail|catalog-policy)/.test(match[0]);
    const competitorEvidence = path.relative(root, file) === 'competitor-experience.html' && match[0] === '<details class="evidence-details">';
    const unverifiedVoiceArchive = path.relative(root, file) === 'app.js' && match[0] === '<details class="voice-archived">';
    const loyaltyReference = /^loyalty(?:-cozeware)?\.html$/.test(path.relative(root, file))
      && /class="(?:loyalty-more|loyalty-rules)"/.test(match[0]);
    const revisedReference = /^(?:campaigns(?:-oedro|-cozeware)?|campaign-(?:oedro|cozeware)-r[1-4]|user-segments-oedro)\.html$/.test(path.relative(root, file))
      && /class="(?:camp-notes|camp-budget-extra|seg-data-note)"/.test(match[0]);
    // Sidebar groups fold sub-pages in the navigation, not page content.
    const merchandiseReference = path.relative(root, file) === 'merch-plan.html'
      && /^<details class="goods-(?:directory|rfq|placement)">$/.test(match[0]);
    const surveyAccordion = /^survey-(?:tonneau|order)\.html$/.test(path.relative(root, file))
      && match[0] === '<details class="sv-accordion">';
    const opsSecondaryDisclosure = (
      (path.relative(root, file) === 'daily-ops-board.html' && /class="dob-trend-disclosure"/.test(match[0]))
      || (path.relative(root, file) === 'daily-ops-board.js' && /class="dob-drawer"/.test(match[0]))
      || (path.relative(root, file) === 'daily-ops.html' && /class="dz-ex-fold"/.test(match[0]))
      || (path.relative(root, file) === 'discord-activity.html' && /class="da-method-fold"/.test(match[0]))
      || (path.relative(root, file) === 'oedro-fb-group.html' && /class="fbg-drawer"/.test(match[0]))
    );
    const sidebarTree = /^<details class="nav-children"/.test(match[0]);
    if (!guidesFaq && !merchandiseReference && !surveyAccordion && !opsSecondaryDisclosure && !sidebarTree && !revisedReference && !loyaltyReference && !competitorEvidence && !unverifiedVoiceArchive && !intentionalHistory && !demoFaq && !mobileArticleToc && !draftControls && !emailImportFiles && !emailPreviewSpec && !analyticsDefinition && !intentionalProductDetail && !/\bopen\b/i.test(match[0])) errors.push(path.relative(root, file) + ' 有正文details未默认展开：' + match[0]);
  }
  for (const match of source.matchAll(/<[^>]+aria-expanded="false"[^>]*>/gi)) {
    const sampleMenu = /^(?:fakesite|experiences\/oedro-guides(?:-before)?)\/[^/]+\.html$/.test(path.relative(root,file)) && /class="menu-(?:toggle|button)"/.test(match[0]);
    if (!sampleMenu && !/class="[^"]*menu-button/.test(match[0])) errors.push(path.relative(root, file) + ' 有正文aria-expanded=false：' + match[0]);
  }
}
if (!detailTags.length) errors.push('没有找到可验证的正文details');

const appPath = path.join(root, 'app.js');
if (fs.existsSync(appPath)) {
  const app = fs.readFileSync(appPath, 'utf8');
  for (const forbiddenControl of ['data-research-tab', 'role="tabpanel"', 'data-stage=']) {
    if (app.includes(forbiddenControl)) errors.push('app.js 仍含正文隐藏控件：' + forbiddenControl);
  }
  if (/searchInput|searchStatus|page-search|search-empty|event\.key === ['"]\/['"]/.test(app)) {
    errors.push('app.js 仍含侧栏页内搜索逻辑');
  }
}

for (const file of publicFiles.filter((item) => textExtensions.has(path.extname(item)))) {
  const relative = path.relative(root, file);
  if (/^experiences\/flipbooks\/assets\/index-[^/]+\.js$/.test(relative)) continue;
  const rawSource = fs.readFileSync(file, 'utf8');
  // This URL parser property rejects credential-bearing URLs; it is not a stored secret.
  // Keep all remaining forbidden-content checks active for this module.
  const source = relative === 'fakesite/admin/model.mjs' ? rawSource.replace(/url\.password/g,'url.credentialField') : rawSource;
  if (/^data\/(?:products\/|cozeware-products\/|product-library\/)/.test(relative)) continue;
  forbidden.forEach((pattern) => {
    if (pattern.test(source)) errors.push(relative + ' 含有公开禁止内容：' + pattern);
  });
}

for (const file of publicFiles.filter((item) => path.extname(item) === '.html')) {
  const source = fs.readFileSync(file, 'utf8');
  // Guard against truncated/blank Hub shell pages (e.g. nav rebuild accidentally stripping <main>)
  if (path.dirname(file) === root && /id="nav-list"/.test(source)) {
    const mainMatch = source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch) {
      errors.push(path.relative(root, file) + ' 缺少 <main> 正文容器（疑似被导航脚本误删变空白页）');
    }
  }
  if (/sidebar-search|page-search|search-status|搜索本页内容|按 \/ 搜索/.test(source)) {
    errors.push(path.relative(root, file) + ' 仍含侧栏页内搜索');
  }
  for (const match of source.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = match[1];
    if (/\.zip(?:$|[?#])/i.test(target)) errors.push(path.relative(root, file) + ' 仍含 ZIP 下载');
    if (/^(?:https:|data:|#|mailto:|tel:|javascript:)/.test(target)) continue;
    const clean = target.split('#')[0].split('?')[0];
    if (!clean) continue;
    const resolved = path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(resolved)) errors.push(path.relative(root, file) + ' 有断链：' + target);
  }
}

const skillsDirectory = path.join(root, 'skills');
const skillsIndex = path.join(skillsDirectory, 'index.json');
if (!fs.existsSync(skillsIndex)) {
  errors.push('可复用Skills缺少 skills/index.json');
} else {
  const { skills } = JSON.parse(fs.readFileSync(skillsIndex, 'utf8'));
  const markdownFiles = fs.readdirSync(skillsDirectory).filter((name) => name.endsWith('.md'));
  const expected = [];
  for (const skill of skills) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill.name)) {
      errors.push('技能索引存在无效文件名');
      continue;
    }
    const name = skill.name + '.md';
    expected.push(name);
    if (!markdownFiles.includes(name) || fs.statSync(path.join(skillsDirectory, name)).size !== skill.bytes) {
      errors.push('技能文件缺失或大小不一致：' + name);
    }
  }
  if (expected.sort().join('\n') !== markdownFiles.sort().join('\n')) errors.push('技能索引与公开 Markdown 文件不一致');
}

if (fs.existsSync(path.join(root, 'data/product-library/latest-manifest.json'))) {
  const validation = require('node:child_process').spawnSync(process.execPath, [path.join(repoRoot, 'scripts/check-product-library.js')], {env: {...process.env, PUBLIC_SITE_ROOT: root}, encoding: 'utf8'});
  if (validation.status !== 0) errors.push('Product export boundary failed: ' + validation.stderr);
}

const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'content.json'), 'utf8'));
for (const item of data.nav || []) {
  if (item.reserved === true && !item.file) continue;
  if (typeof item.file !== 'string' || !item.file) {
    errors.push('导航目标未配置：' + item.id);
    continue;
  }
  const pathname = item.file.split(/[?#]/)[0];
  if (!fs.existsSync(path.join(root, pathname))) errors.push('导航目标不存在：' + item.file);
}

if (errors.length) {
  console.error('公开页面检查失败');
  errors.forEach((error) => console.error('- ' + error));
  process.exitCode = 1;
} else {
  console.log('公开页面检查通过（' + detailTags.length + ' 个details，正文与评审内容默认展开）');
}
