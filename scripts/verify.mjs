// 커밋/푸시 전 자가검증. 실패하면 종료 코드 1 로 커밋을 막는 용도다.
//
//   node scripts/verify.mjs          빠른 검증(데이터/시크릿/위험 패턴/바이너리/도메인)
//   node scripts/verify.mjs --full   + 타입체크, 정적 빌드, npm audit
//
// 시크릿은 발견해도 값을 출력하지 않고 파일/줄만 보고한다.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const full = process.argv.includes('--full');
const failures = [];
const warnings = [];
const ok = (msg) => console.log(`  ✓ ${msg}`);
const fail = (msg) => { failures.push(msg); console.log(`  ✗ ${msg}`); };
const warn = (msg) => { warnings.push(msg); console.log(`  ⚠ ${msg}`); };

const SKIP_DIRS = new Set(['node_modules', 'dist', '.astro', '.git']);
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const allFiles = walk('.');
const textExt = /\.(astro|vue|ts|js|mjs|cjs|json|webmanifest|md|yml|yaml|html|css|txt|svg|py)$/i;
const textFiles = allFiles.filter((f) => textExt.test(f) && !f.endsWith('package-lock.json'));

// ---------- 1. 데이터 검증 ----------
console.log('[데이터]');
const STATUSES = new Set(['ok', 'dead', 'restricted', 'uncertain']);
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const dataDir = 'public/data';
const dataFiles = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json') && f !== 'index.json');
let audioTotal = 0;
let audioPlayable = 0;
const dataDomains = new Map();
let httpImages = 0;

function checkAudio(item, where) {
  audioTotal++;
  if (!STATUSES.has(item.status)) fail(`${where}: status 값 이상 (${item.status})`);
  if (item.status === 'ok') {
    audioPlayable++;
    if (!YT_ID.test(item.youtubeId || '')) fail(`${where}: ok인데 youtubeId 형식 이상 (${item.youtubeId})`);
  }
}
function scanUrls(value) {
  if (typeof value === 'string') {
    const m = value.match(/^(https?):\/\/([^/]+)/);
    if (m) {
      dataDomains.set(m[2], (dataDomains.get(m[2]) || 0) + 1);
      if (m[1] === 'http') httpImages++;
    }
  } else if (Array.isArray(value)) value.forEach(scanUrls);
  else if (value && typeof value === 'object') Object.values(value).forEach(scanUrls);
}

for (const f of dataFiles) {
  let items;
  try {
    items = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));
  } catch {
    fail(`${f}: JSON 파싱 실패`);
    continue;
  }
  if (!Array.isArray(items) || items.length === 0) {
    fail(`${f}: 비어 있거나 배열이 아님`);
    continue;
  }
  scanUrls(items);
  if (f === 'music.json' || f === 'classic.json') {
    const seen = new Set();
    for (const [i, m] of items.entries()) {
      if (!m.title || !(m.singer || m.composer)) fail(`${f}[${i}]: 제목/가수 누락`);
      checkAudio(m, `${f}[${i}] ${m.title}`);
      if (m.soundcloudStatus && !STATUSES.has(m.soundcloudStatus)) fail(`${f}[${i}]: soundcloudStatus 이상`);
      const key = `${m.singer || m.composer}|${m.title}|${m.youtubeId}`;
      if (seen.has(key)) fail(`${f}: 중복 항목 ${key}`);
      seen.add(key);
    }
  } else if (f === 'movie.json' || f === 'drama.json') {
    for (const w of items) {
      if (!w.title) fail(`${f}: 제목 없는 작품`);
      for (const s of w.soundList || []) checkAudio(s, `${f} ${w.title} OST`);
      const imgs = [w.screenshot, ...(w.scriptList || []).map((s) => s.screenshot)].filter(Boolean);
      for (const img of imgs) {
        if (img.startsWith('/') && !fs.existsSync(path.join('public', img))) {
          fail(`${f} ${w.title}: 로컬 이미지 없음 ${img}`);
        }
      }
    }
  } else if (f === 'photo.json') {
    for (const [i, p] of items.entries()) if (!p.value || !p.url) fail(`photo.json[${i}]: 이름/URL 누락`);
  } else {
    for (const [i, p] of items.entries()) if (!p.value) fail(`${f}[${i}]: value 누락`);
  }
}
ok(`데이터 파일 ${dataFiles.length}개, 오디오 항목 ${audioTotal}개 중 출제 가능(ok) ${audioPlayable}개`);

// 게임 코드가 status로 거르는지 확인
const gameApp = fs.readFileSync('src/components/GameApp.vue', 'utf8');
if (/status === 'ok'/.test(gameApp)) ok('게임이 status=ok 항목만 출제함');
else fail('게임 코드에서 status 필터를 찾지 못함');
if (/imageStatus === 'ok'/.test(gameApp)) ok('게임이 imageStatus=ok 이미지만 출제함');
else fail('게임 코드에서 imageStatus 필터를 찾지 못함');

// PWA 구성 확인
try {
  const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
  const sizes = (manifest.icons || []).map((i) => i.sizes);
  if (manifest.name && manifest.display === 'standalone' && sizes.includes('192x192') && sizes.includes('512x512'))
    ok('PWA manifest (이름/standalone/아이콘 192·512)');
  else fail('PWA manifest 항목 누락');
  for (const icon of manifest.icons || []) {
    if (!fs.existsSync('public/' + icon.src)) fail(`PWA 아이콘 파일 없음: ${icon.src}`);
  }
} catch { fail('PWA manifest를 읽을 수 없음'); }
if (fs.existsSync('public/sw.js') && /CACHE_VERSION/.test(fs.readFileSync('public/sw.js', 'utf8')))
  ok('서비스워커 존재 (캐시 버전 관리)');
else fail('서비스워커(public/sw.js) 없음');

// ---------- 2. 시크릿 스캔 ----------
console.log('[시크릿]');
const secretPatterns = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bsk-[A-Za-z0-9]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /(api[_-]?key|access[_-]?token|client[_-]?secret|password|passwd)\s*[:=]\s*['"][^'"]{8,}['"]/i,
];
let secretHits = 0;
for (const f of textFiles) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (secretPatterns.some((re) => re.test(line))) {
      secretHits++;
      fail(`시크릿 의심 패턴: ${f}:${i + 1} (값은 출력하지 않음)`);
    }
  });
}
const envFiles = allFiles.filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example'));
if (envFiles.length) fail(`.env 파일이 레포에 있음: ${envFiles.join(', ')}`);
if (!secretHits && !envFiles.length) ok('시크릿 패턴/.env 없음');

// ---------- 3. 위험 코드 패턴 ----------
console.log('[위험 코드]');
const danger = [
  [/\beval\s*\(/, 'eval 사용'],
  [/new Function\s*\(/, 'new Function 사용'],
  [/document\.write\s*\(/, 'document.write 사용'],
  [/v-html/, 'v-html 사용(외부 데이터 주입 위험)'],
  [/\.innerHTML\s*=/, 'innerHTML 직접 대입'],
  [/insertAdjacentHTML/, 'insertAdjacentHTML 사용'],
];
let dangerHits = 0;
for (const f of textFiles.filter((f) => f.startsWith('src/') || f.startsWith('scripts/'))) {
  if (f.endsWith('scripts/verify.mjs')) continue; // 이 파일은 패턴 문자열 자체를 포함
  const src = fs.readFileSync(f, 'utf8');
  for (const [re, label] of danger) {
    if (re.test(src)) { dangerHits++; fail(`${f}: ${label}`); }
  }
  // 난독화 의심: 아주 긴 base64 블롭
  const blob = src.match(/[A-Za-z0-9+/=]{2000,}/);
  if (blob) { dangerHits++; fail(`${f}: 긴 base64 블롭 의심 (${blob[0].length}자)`); }
  // 동적 외부 스크립트: 허용 도메인(YouTube) 외
  for (const m of src.matchAll(/\.src\s*=\s*['"](https?:\/\/[^'"]+)['"]/g)) {
    const host = new URL(m[1]).hostname;
    if (!['www.youtube.com'].includes(host)) { dangerHits++; fail(`${f}: 허용되지 않은 외부 스크립트 ${host}`); }
  }
}
if (!dangerHits) ok('위험 패턴 없음 (외부 스크립트는 YouTube IFrame API만)');

// 의존성 설치 스크립트
try {
  const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
  const withInstall = Object.entries(lock.packages || {})
    .filter(([, v]) => v.hasInstallScript)
    .map(([k]) => k.replace('node_modules/', ''));
  // fsevents: macOS 파일 감시용 선택 의존성으로 알려진 항목이라 허용한다.
  const unknown = withInstall.filter((n) => n !== 'fsevents');
  if (unknown.length) warn(`설치 스크립트가 있는 의존성: ${unknown.join(', ')}`);
  else ok(`설치 스크립트 있는 의존성 없음${withInstall.length ? ' (fsevents 제외)' : ''}`);
} catch {
  fail('package-lock.json 없음 또는 파싱 실패');
}

// ---------- 4. 바이너리/큰 파일 ----------
console.log('[파일]');
const imageExt = /\.(webp|png|jpe?g|gif|svg|ico)$/i;
let bigFiles = 0;
for (const f of allFiles) {
  const size = fs.statSync(f).size;
  const isExec = (fs.statSync(f).mode & 0o111) !== 0 && !f.startsWith('scripts/');
  if (isExec && !textExt.test(f)) fail(`실행 파일 의심: ${f}`);
  if (size > 2 * 1024 * 1024) { bigFiles++; fail(`2MB 초과 파일: ${f} (${(size / 1e6).toFixed(1)}MB)`); }
  if (!textExt.test(f) && !imageExt.test(f) && f !== 'package-lock.json' && !f.endsWith('.gitignore')) {
    warn(`알 수 없는 바이너리/파일: ${f}`);
  }
}
if (!bigFiles) ok('2MB 초과 파일 없음');

// ---------- 5. 외부 도메인 ----------
console.log('[외부 도메인]');
const codeAllowlist = new Set([
  'www.youtube.com', 'www.youtube-nocookie.com', 'soundcloud.com', 'api.soundcloud.com',
  'github.com', 'docs.astro.build', 'astro.build', 'catchmind-room.jobong212.workers.dev', 'pagead2.googlesyndication.com',
]);
const codeDomains = new Set();
for (const f of textFiles.filter((f) => f.startsWith('src/'))) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/https?:\/\/([A-Za-z0-9.-]+)/g)) codeDomains.add(m[1]);
}
const notAllowed = [...codeDomains].filter((d) => !codeAllowlist.has(d));
if (notAllowed.length) fail(`코드에서 허용 목록 밖 도메인: ${notAllowed.join(', ')}`);
else ok(`코드 외부 도메인 허용 목록 내 (${[...codeDomains].join(', ') || '없음'})`);
warn(
  `데이터 이미지 외부 도메인 ${dataDomains.size}곳, http 이미지 ${httpImages}개 — 핫링크/저작권/깨짐 위험은 docs/audit 참고`,
);

// ---------- 6. 전체 검증 ----------
if (full) {
  console.log('[타입체크/빌드/audit]');
  for (const [label, cmd, cmdArgs] of [
    ['타입체크', 'npm', ['run', 'check']],
    ['정적 빌드', 'npm', ['run', 'build']],
  ]) {
    const r = spawnSync(cmd, cmdArgs, { stdio: 'inherit' });
    if (r.status === 0) ok(`${label} 성공`);
    else fail(`${label} 실패 (exit ${r.status})`);
  }
  const audit = spawnSync('npm', ['audit', '--json'], { encoding: 'utf8' });
  try {
    const report = JSON.parse(audit.stdout);
    const v = report.metadata?.vulnerabilities || {};
    console.log(`  npm audit: critical ${v.critical || 0}, high ${v.high || 0}, moderate ${v.moderate || 0}, low ${v.low || 0}`);
    if ((v.critical || 0) > 0) fail('npm audit critical 취약점 있음 — 조치 후 커밋');
    else if ((v.high || 0) > 0) warn('npm audit high 취약점 있음 — 목록 확인 필요');
    else ok('npm audit critical/high 없음');
  } catch {
    warn('npm audit 결과를 읽지 못함(네트워크 등) — 수동 확인 필요');
  }
}

console.log('');
console.log(`검증 결과: 실패 ${failures.length}건, 경고 ${warnings.length}건`);
if (failures.length) {
  console.log('실패 항목을 고치기 전에는 커밋/푸시하지 마세요.');
  process.exit(1);
}
console.log('검증 통과');
