// YouTube/SoundCloud 링크 전수 점검. oEmbed(키 불필요)로 살아있는지 확인하고,
// 결과를 public/data/*.json 의 status 필드에 반영한 뒤 죽은 항목 목록을 남긴다.
// 죽은 항목은 삭제하지 않는다. 게임은 status === 'ok' 인 항목만 출제한다.
//
// 사용법: node scripts/audit-videos.mjs [--limit N] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const dryRun = argv.includes('--dry-run');
const limitIdx = argv.indexOf('--limit');
const limit = limitIdx >= 0 ? Number(argv[limitIdx + 1]) : Infinity;
const CONCURRENCY = 5;

const dataDir = 'public/data';
const files = ['music.json', 'classic.json', 'movie.json', 'drama.json'];
const loaded = Object.fromEntries(
  files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'))]),
);

// 점검 대상 수집: {kind, id, apply(status)} — 같은 ID는 한 번만 요청한다.
const targets = new Map();
function addTarget(kind, id, apply) {
  if (!id) return;
  const key = `${kind}:${id}`;
  if (!targets.has(key)) targets.set(key, { kind, id, applies: [] });
  targets.get(key).applies.push(apply);
}
for (const m of loaded['music.json']) {
  addTarget('youtube', m.youtubeId, (s) => (m.status = s));
  if (m.soundcloudId) addTarget('soundcloud', m.soundcloudId, (s) => (m.soundcloudStatus = s));
}
for (const m of loaded['classic.json']) addTarget('youtube', m.youtubeId, (s) => (m.status = s));
for (const f of ['movie.json', 'drama.json']) {
  for (const w of loaded[f]) {
    for (const s of w.soundList || []) addTarget('youtube', s.youtubeId, (st) => (s.status = st));
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function checkOne({ kind, id }) {
  const url =
    kind === 'youtube'
      ? `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`
      : `https://soundcloud.com/oembed?url=${encodeURIComponent(`https://api.soundcloud.com/tracks/${id}`)}&format=json`;
  let last = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'game-site-link-audit/1.0' } });
      if (res.ok) return 'ok';
      last = res.status;
      if (res.status === 400 || res.status === 404) return 'dead';
      if (res.status === 401 || res.status === 403) return 'restricted';
    } catch (e) {
      last = e.name;
    }
    await sleep(1500 * (attempt + 1));
  }
  console.warn(`uncertain: ${kind} ${id} (last=${last})`);
  return 'uncertain';
}

const list = [...targets.values()].slice(0, limit);
console.log(`점검 대상: 고유 ${targets.size}개 중 ${list.length}개 (동시 ${CONCURRENCY})`);
const counts = {};
let done = 0;
const queue = [...list];
async function worker() {
  while (queue.length) {
    const t = queue.shift();
    const status = await checkOne(t);
    counts[`${t.kind}:${status}`] = (counts[`${t.kind}:${status}`] || 0) + 1;
    if (!dryRun) t.applies.forEach((fn) => fn(status));
    if (++done % 100 === 0) console.log(`${done}/${list.length}`, counts);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log('결과:', counts);

if (dryRun) {
  console.log('dry-run: 파일을 수정하지 않았습니다.');
  process.exit(0);
}
for (const f of files) {
  fs.writeFileSync(path.join(dataDir, f), JSON.stringify(loaded[f], null, 1) + '\n');
}

// 죽은 항목 목록
const dead = [];
for (const m of loaded['music.json']) {
  if (m.status !== 'ok') dead.push({ category: 'music', singer: m.singer, title: m.title, youtubeId: m.youtubeId, status: m.status });
  if (m.soundcloudId && m.soundcloudStatus !== 'ok')
    dead.push({ category: 'music(soundcloud)', singer: m.singer, title: m.title, soundcloudId: m.soundcloudId, status: m.soundcloudStatus });
}
for (const m of loaded['classic.json']) {
  if (m.status !== 'ok') dead.push({ category: 'classic', singer: m.composer, title: m.title, youtubeId: m.youtubeId, status: m.status });
}
for (const f of ['movie.json', 'drama.json']) {
  for (const w of loaded[f]) {
    for (const s of w.soundList || []) {
      if (s.status !== 'ok')
        dead.push({ category: f.replace('.json', ''), work: w.title, singer: s.singer, title: s.title, youtubeId: s.youtubeId, status: s.status });
    }
  }
}
fs.mkdirSync('docs/audit', { recursive: true });
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  'docs/audit/dead-videos.json',
  JSON.stringify({ checkedAt: today, counts, dead }, null, 2) + '\n',
);
const md = [
  `# 죽은 영상 목록 (${today} 점검)`,
  '',
  '아래 항목은 삭제하지 않고 데이터에 `status`로 표시해 게임 출제에서 제외한 상태입니다.',
  '교체할 영상을 찾으면 해당 JSON의 `youtubeId`를 바꾸고 `npm run audit:videos`를 다시 실행하세요.',
  '',
  '| 카테고리 | 작품/가수 | 곡명 | ID | 상태 |',
  '|---|---|---|---|---|',
  ...dead.map(
    (d) =>
      `| ${d.category} | ${d.work || d.singer || ''} | ${d.title || ''} | ${d.youtubeId || d.soundcloudId || ''} | ${d.status} |`,
  ),
  '',
].join('\n');
fs.writeFileSync('docs/audit/dead-videos.md', md);
console.log(`죽은 항목 ${dead.length}개를 docs/audit/dead-videos.md 에 남겼습니다.`);
