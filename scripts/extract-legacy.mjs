// 레거시 dummy/data.ts(순수 리터럴 배열)를 파싱해 public/data/*.json 으로 분리한다.
// eval/vm 을 쓰지 않는 작은 리터럴 파서라, 입력 파일에 코드가 섞여 있으면 실패한다.
// 사용법: node scripts/extract-legacy.mjs --legacy ../original/dummy/data.ts
//         [--youtube-audit docs/audit/youtube-audit.json]
//         [--soundcloud-audit docs/audit/soundcloud-audit.json] [--out public/data]
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const legacyPath = args.legacy;
if (!legacyPath) {
  console.error('필수 인자: --legacy <dummy/data.ts 경로>');
  process.exit(1);
}
const outDir = args.out || 'public/data';
const ytAudit = args['youtube-audit'] ? JSON.parse(fs.readFileSync(args['youtube-audit'], 'utf8')) : null;
const scAudit = args['soundcloud-audit'] ? JSON.parse(fs.readFileSync(args['soundcloud-audit'], 'utf8')) : null;

// ---------- 리터럴 파서 ----------
function parseLegacy(src) {
  const exportsMap = {};
  const re = /export const (\w+) =/g;
  let m;
  const starts = [];
  while ((m = re.exec(src))) starts.push({ name: m[1], index: re.lastIndex });
  for (const { name, index } of starts) {
    const p = { s: src, i: index };
    exportsMap[name] = parseValue(p);
  }
  return exportsMap;
}
function skip(p) {
  while (p.i < p.s.length && /[\s,]/.test(p.s[p.i]) && p.s[p.i] !== ',') p.i++;
  // 쉼표는 구조 파서가 처리하므로 공백/주석만 건너뛴다
  while (p.i < p.s.length && /\s/.test(p.s[p.i])) p.i++;
}
function parseValue(p) {
  skip(p);
  const c = p.s[p.i];
  if (c === '[') return parseArray(p);
  if (c === '{') return parseObject(p);
  if (c === "'" || c === '"' || c === '`') return parseString(p);
  const rest = p.s.slice(p.i);
  const num = rest.match(/^-?\d+(\.\d+)?/);
  if (num) { p.i += num[0].length; return Number(num[0]); }
  for (const [word, val] of [['true', true], ['false', false], ['null', null], ['undefined', null]]) {
    if (rest.startsWith(word)) { p.i += word.length; return val; }
  }
  throw new Error(`리터럴이 아닌 값을 만났습니다 (위치 ${p.i}): ${rest.slice(0, 40)}`);
}
function parseArray(p) {
  p.i++; const out = [];
  for (;;) {
    skip(p);
    if (p.s[p.i] === ']') { p.i++; return out; }
    if (p.s[p.i] === ',') { p.i++; continue; }
    out.push(parseValue(p));
  }
}
function parseObject(p) {
  p.i++; const out = {};
  for (;;) {
    skip(p);
    if (p.s[p.i] === '}') { p.i++; return out; }
    if (p.s[p.i] === ',') { p.i++; continue; }
    let key;
    if (p.s[p.i] === "'" || p.s[p.i] === '"') key = parseString(p);
    else {
      const km = p.s.slice(p.i).match(/^[A-Za-z_$][\w$]*/);
      if (!km) throw new Error(`객체 키 파싱 실패 (위치 ${p.i})`);
      key = km[0]; p.i += key.length;
    }
    skip(p);
    if (p.s[p.i] !== ':') throw new Error(`':' 없음 (위치 ${p.i})`);
    p.i++;
    out[key] = parseValue(p);
  }
}
function parseString(p) {
  const quote = p.s[p.i]; p.i++;
  let out = '';
  while (p.i < p.s.length) {
    const c = p.s[p.i++];
    if (c === quote) return out;
    if (c === '\\') {
      const e = p.s[p.i++];
      out += { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', '`': '`' }[e] ?? e;
    } else out += c;
  }
  throw new Error('닫히지 않은 문자열');
}

// ---------- 정규화 ----------
const ytStatus = (id) => ytAudit?.results?.[id]?.status || 'uncertain';
const scStatus = (id) => (id ? scAudit?.results?.[id]?.status || 'uncertain' : undefined);
const startSec = (v) => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = parseInt(String(v), 10);
  return Number.isFinite(n) ? n : undefined;
};
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function normalizeMusic(list) {
  const seen = new Set(); let deduped = 0;
  const items = [];
  for (const m of list) {
    const key = `${m.singer}|${m.music}|${m.youtube_id}`;
    if (seen.has(key)) { deduped++; continue; }
    seen.add(key);
    items.push(clean({
      singer: m.singer, title: m.music, youtubeId: m.youtube_id,
      startSec: startSec(m.start), soundcloudId: m.soundcloud_id,
      status: ytStatus(m.youtube_id), soundcloudStatus: scStatus(m.soundcloud_id),
    }));
  }
  return { items, deduped };
}
function normalizeClassic(list) {
  return list.map((m) => clean({
    composer: m.composer, title: m.value, youtubeId: m.youtube_id, status: ytStatus(m.youtube_id),
  }));
}
function normalizeWork(list) {
  // movie/drama: 스크린샷(로컬은 webp로 변환된 경로), 대사, OST
  return list.map((w) => clean({
    title: w.value,
    screenshot: w.screenshot ? rewriteLocalImage(w.screenshot) : undefined,
    scriptList: w.scriptList?.map((s) => ({ screenshot: rewriteLocalImage(s.screenshot), script: s.script })),
    soundList: w.soundList?.map((s) => clean({
      singer: s.singer, title: s.title, youtubeId: s.youtube_id, status: ytStatus(s.youtube_id),
    })),
  }));
}
function rewriteLocalImage(p) {
  if (!p || /^https?:\/\//.test(p)) return p;
  return '/' + p.replace(/\.png$/i, '.webp');
}

const legacy = parseLegacy(fs.readFileSync(legacyPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const music = normalizeMusic(legacy.musicList || []);
const files = {
  'proverb.json': legacy.proverbList,
  'idiom.json': legacy.idiomList,
  'four-letter-vocab.json': legacy.fourLetterVocabList,
  'photo.json': legacy.photoList,
  'animal.json': legacy.animalList,
  'movie.json': normalizeWork(legacy.movieList || []),
  'drama.json': normalizeWork(legacy.dramaList || []),
  'music.json': music.items,
  'stuff.json': legacy.stuffList,
  'emotion.json': legacy.emotionList,
  'appliance.json': legacy.applianceList,
  'classic.json': normalizeClassic(legacy.classicList || []),
  'food.json': legacy.foodList,
  'melody.json': legacy.melodyList,
  // hiddenList(개인 이름이 들어간 이스터에그)는 공개 사이트에서 제외한다.
};
const manifest = { generatedAt: new Date().toISOString().slice(0, 10), files: {} };
for (const [name, items] of Object.entries(files)) {
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(items, null, 1) + '\n');
  manifest.files[name] = items.length;
  console.log(name, items.length);
}
manifest.musicDeduped = music.deduped;
manifest.excluded = ['hiddenList'];
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('music deduped:', music.deduped);
