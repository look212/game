// 외부 이미지 URL 전수점검: 인물/영화/드라마 이미지 링크가 살아 있는지 확인한다.
// - http URL은 https로 바꿔서 되는지 먼저 확인하고, 되면 https로 교체한다.
// - 깨진 항목은 삭제하지 않고 imageStatus로 표시해 게임 출제에서만 제외한다.
// - 동시 5개, HEAD 우선(실패 시 범위 GET), 일시 오류는 1회 재시도.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

function load(file) {
  return JSON.parse(readFileSync(join(root, 'public/data', file), 'utf8'));
}
function save(file, data) {
  writeFileSync(join(root, 'public/data', file), JSON.stringify(data, null, 1) + '\n');
}

const files = { photo: load('photo.json'), movie: load('movie.json'), drama: load('drama.json') };
const entries = []; // {cat, label, obj, field}
for (const p of files.photo) entries.push({ cat: 'photo', label: p.value, obj: p, field: 'url' });
for (const cat of ['movie', 'drama']) {
  for (const w of files[cat]) {
    if (w.screenshot?.startsWith('http')) entries.push({ cat, label: w.title, obj: w, field: 'screenshot' });
    else if (w.screenshot) w.imageStatus = existsSync(join(root, 'public', w.screenshot)) ? 'ok' : 'dead';
    for (const s of w.scriptList || []) {
      if (s.screenshot?.startsWith('http')) entries.push({ cat, label: `${w.title} (장면)`, obj: s, field: 'screenshot' });
      else if (s.screenshot) s.imageStatus = existsSync(join(root, 'public', s.screenshot)) ? 'ok' : 'dead';
    }
  }
}

async function probe(url) {
  // 반환: {ok, status, contentType, magicOk}
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    let res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA } });
    if (res.status === 405 || res.status === 501 || (res.ok && !(res.headers.get('content-type') || '').startsWith('image/'))) {
      res = await fetch(url, {
        redirect: 'follow', signal: ctrl.signal,
        headers: { 'user-agent': UA, range: 'bytes=0-2047' },
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const magicOk =
          (buf[0] === 0xff && buf[1] === 0xd8) || // jpeg
          buf.subarray(0, 4).toString('latin1') === '\x89PNG' ||
          buf.subarray(0, 3).toString('latin1') === 'GIF' ||
          buf.subarray(0, 4).toString('latin1') === 'RIFF'; // webp
        return { ok: magicOk, status: res.status, contentType: res.headers.get('content-type') || '', magicOk };
      }
    }
    const ct = res.headers.get('content-type') || '';
    return { ok: res.ok && ct.startsWith('image/'), status: res.status, contentType: ct };
  } finally {
    clearTimeout(timer);
  }
}

async function check(url) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await probe(url);
      if (r.ok) return { state: 'ok', ...r };
      if (r.status === 404 || r.status === 410) return { state: 'dead', ...r };
      last = r;
      if (r.status < 500 && r.status !== 429) break; // 403 등 재시도 무의미
    } catch (e) {
      last = { status: 0, contentType: '', error: e.name === 'AbortError' ? 'timeout' : String(e.cause?.code || e.message) };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  // 403/비이미지 응답은 게임(무-referrer 임베드)에서도 깨질 가능성이 커 dead로,
  // 타임아웃/5xx는 일시 오류일 수 있어 unknown으로 구분한다. 둘 다 출제 제외.
  const state = last.status === 0 || last.status >= 500 || last.status === 429 ? 'unknown' : 'dead';
  return { state, ...last };
}

let done = 0;
const results = [];
const queue = [...entries];
async function worker() {
  while (queue.length) {
    const e = queue.shift();
    const original = e.obj[e.field];
    let url = original;
    let upgraded = false;
    let r;
    if (url.startsWith('http://')) {
      const httpsUrl = 'https://' + url.slice(7);
      r = await check(httpsUrl);
      if (r.state === 'ok') {
        url = httpsUrl;
        upgraded = true;
      } else {
        r = await check(url);
      }
    } else {
      r = await check(url);
    }
    e.obj[e.field] = url;
    e.obj.imageStatus = r.state;
    results.push({ cat: e.cat, label: e.label, url, original, upgraded, ...r });
    if (++done % 100 === 0) console.log(`${done}/${entries.length}`);
  }
}
await Promise.all(Array.from({ length: 5 }, worker));

save('photo.json', files.photo);
save('movie.json', files.movie);
save('drama.json', files.drama);

const summary = {};
for (const cat of ['photo', 'movie', 'drama']) {
  const list = results.filter((r) => r.cat === cat);
  summary[cat] = {
    total: list.length,
    ok: list.filter((r) => r.state === 'ok').length,
    dead: list.filter((r) => r.state === 'dead').length,
    unknown: list.filter((r) => r.state === 'unknown').length,
    httpsUpgraded: list.filter((r) => r.upgraded).length,
  };
}
const broken = results.filter((r) => r.state !== 'ok').sort((a, b) => a.cat.localeCompare(b.cat));
const today = new Date().toISOString().slice(0, 10);
const md = [
  `# 깨진 이미지 목록 (${today} 점검)`,
  '',
  '아래 항목은 삭제하지 않고 데이터에 `imageStatus`로 표시해 게임 출제에서 제외한 상태입니다.',
  '교체할 이미지를 찾으면 해당 JSON의 URL을 바꾸고 `npm run audit:images`를 다시 실행하세요.',
  '',
  '| 카테고리 | 전체 | 정상 | 깨짐(dead) | 불확실(unknown) | http→https 교체 |',
  '|---|---|---|---|---|---|',
  ...Object.entries(summary).map(([c, s]) => `| ${c} | ${s.total} | ${s.ok} | ${s.dead} | ${s.unknown} | ${s.httpsUpgraded} |`),
  '',
  '| 카테고리 | 항목 | URL | 상태 | HTTP |',
  '|---|---|---|---|---|',
  ...broken.map((r) => `| ${r.cat} | ${r.label} | ${r.url} | ${r.state} | ${r.status || r.error || ''} |`),
  '',
].join('\n');
writeFileSync(join(root, 'docs/audit/broken-images.md'), md);
writeFileSync(join(root, 'docs/audit/broken-images.json'), JSON.stringify({ date: today, summary, broken }, null, 1) + '\n');
console.log(JSON.stringify(summary, null, 1));
console.log(`깨진/불확실 ${broken.length}개를 docs/audit/broken-images.md 에 남겼습니다.`);
