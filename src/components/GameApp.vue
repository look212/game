<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import type { GameDef, Subject } from '../lib/games';

const props = defineProps<{ game: GameDef }>();

interface AudioRef { youtubeId: string; startSec?: number }
interface Question {
  answer: string;
  sub?: string;
  prompt?: string;
  image?: string;
  audios?: AudioRef[];
}

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const subject = ref<Subject | null>(props.game.subjects[0] ?? null);
const count = ref(10);
const mixNum = ref(2);
const participants = ref(4);
const liarMode = ref<'default' | 'spy' | 'fool'>('default');
const phase = ref<'setup' | 'playing' | 'result' | 'liar-reveal' | 'liar-vote'>('setup');
const loading = ref(false);
const error = ref('');
const questions = ref<Question[]>([]);
const index = ref(0);
const revealed = ref(false);
const score = ref(0);
const marked = ref<boolean[]>([]);
const shareMsg = ref('');
const brokenAudio = ref(false);
const brokenImage = ref(false);
const coverOn = ref(true); // 영상 가림막: 클릭하면 사라지고, 다시 가릴 수 있다

// 라이어 상태
const liarWord = ref('');
const foolWord = ref('');
const liarIdx = ref(0);
const spyIdx = ref(-1);
const revealIdx = ref(0);
const revealShown = ref(false);
const voted = ref<number | null>(null);

// 빙고 상태
const bingoCells = ref<number[]>([]);
const bingoMarked = ref<boolean[]>([]);

const current = computed(() => questions.value[index.value]);
const progress = computed(() =>
  questions.value.length ? Math.round(((index.value + (phase.value === 'result' ? 1 : 0)) / questions.value.length) * 100) : 0,
);
const bingoLines = computed(() => {
  const m = bingoMarked.value;
  if (m.length !== 25) return 0;
  let lines = 0;
  for (let r = 0; r < 5; r++) if ([0, 1, 2, 3, 4].every((c) => m[r * 5 + c])) lines++;
  for (let c = 0; c < 5; c++) if ([0, 1, 2, 3, 4].every((r) => m[r * 5 + c])) lines++;
  if ([0, 6, 12, 18, 24].every((i) => m[i])) lines++;
  if ([4, 8, 12, 16, 20].every((i) => m[i])) lines++;
  return lines;
});

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function getChosung(str: string): string {
  const cho = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  let out = '';
  for (const ch of str) {
    const code = ch.charCodeAt(0) - 44032;
    out += code > -1 && code < 11172 ? cho[Math.floor(code / 588)] : ch;
  }
  return out;
}
const hangulOnly = (s: string) => s.replace(/[^ㄱ-ㅎㅏ-ㅣ가-힣\s]/g, '').trim();

type Raw = Record<string, any>;
async function fetchData(file: string): Promise<Raw[]> {
  const res = await fetch(`${base}data/${file}`);
  if (!res.ok) throw new Error(`데이터를 불러오지 못했습니다 (${file})`);
  return res.json();
}

function toQuestions(sub: Subject, raw: Raw[]): Question[] {
  switch (sub.kind) {
    case 'music':
      return raw
        .filter((m) => m.status === 'ok')
        .map((m) => ({
          answer: `${m.singer} - ${m.title}`,
          audios: [{ youtubeId: m.youtubeId, startSec: m.startSec }],
        }));
    case 'classic':
      return raw
        .filter((m) => m.status === 'ok')
        .map((m) => ({
          answer: `${m.composer} - ${m.title}`,
          audios: [{ youtubeId: m.youtubeId }],
        }));
    case 'work-sound':
      return raw.flatMap((w) =>
        (w.soundList || [])
          .filter((s: Raw) => s.status === 'ok')
          .map((s: Raw) => ({
            answer: w.title,
            sub: `${s.singer} - ${s.title}`,
            audios: [{ youtubeId: s.youtubeId }],
          })),
      );
    case 'work-image':
      return raw.flatMap((w) => {
        const out: Question[] = [];
        if (w.screenshot && w.imageStatus === 'ok') out.push({ answer: w.title, image: w.screenshot });
        for (const s of w.scriptList || [])
          if (s.screenshot && s.imageStatus === 'ok') out.push({ answer: w.title, image: s.screenshot });
        return out;
      });
    case 'work-script':
      return raw.flatMap((w) =>
        (w.scriptList || []).map((s: Raw) => ({
          answer: w.title,
          sub: `“${s.script}”`,
          image: s.imageStatus === 'ok' ? s.screenshot : undefined,
          prompt: '이 장면의 대사는 무엇일까요?',
        })),
      );
    case 'photo':
      return raw.filter((p) => p.imageStatus === 'ok').map((p) => ({ answer: p.value, image: p.url }));
    case 'complete':
      return raw.map((p) => ({
        answer: p.value,
        prompt: p.masking || String(p.value).slice(0, 2),
      }));
    case 'chosung': {
      const words =
        sub.value === 'singer_chosung'
          ? [...new Set(raw.map((m) => m.singer))]
          : sub.value === 'music_chosung'
            ? raw.map((m) => m.title)
            : raw.map((m) => m.title || m.value);
      return [...new Set(words.map((w: string) => hangulOnly(w)).filter(Boolean))].map((w) => ({
        answer: w,
        prompt: getChosung(w),
      }));
    }
    case 'word': {
      const words =
        sub.value === 'singer'
          ? [...new Set(raw.map((m) => m.singer))]
          : sub.value === 'music'
            ? raw.map((m) => `${m.singer} - ${m.title}`)
            : raw.map((m) => m.title || m.value);
      return words.filter(Boolean).map((w: string) => ({ answer: w, prompt: w }));
    }
  }
}

async function start() {
  error.value = '';
  shareMsg.value = '';
  if (props.game.mode === 'bingo') {
    bingoCells.value = shuffle(Array.from({ length: 25 }, (_, i) => i + 1));
    bingoMarked.value = Array(25).fill(false);
    phase.value = 'playing';
    return;
  }
  if (!subject.value) return;
  loading.value = true;
  try {
    const raw = await fetchData(subject.value.file);
    if (props.game.mode === 'liar') {
      const words = toQuestions(subject.value, raw).map((q) => q.answer);
      const picked = shuffle(words);
      liarWord.value = picked[0];
      foolWord.value = picked[1] || picked[0];
      liarIdx.value = Math.floor(Math.random() * participants.value);
      do {
        spyIdx.value = Math.floor(Math.random() * participants.value);
      } while (spyIdx.value === liarIdx.value);
      revealIdx.value = 0;
      revealShown.value = false;
      voted.value = null;
      phase.value = 'liar-reveal';
      return;
    }
    let pool = toQuestions(subject.value, raw);
    if (props.game.mode === 'mix') {
      const songs = shuffle(
        raw.filter((m) => m.status === 'ok' && m.startSec !== undefined),
      );
      const groups: Question[] = [];
      for (let i = 0; i + mixNum.value <= songs.length && groups.length < count.value; i += mixNum.value) {
        const g = songs.slice(i, i + mixNum.value);
        groups.push({
          answer: g.map((m) => `${m.singer} - ${m.title}`).join(' / '),
          audios: g.map((m) => ({ youtubeId: m.youtubeId, startSec: m.startSec })),
        });
      }
      questions.value = groups;
    } else {
      questions.value = shuffle(pool).slice(0, Math.min(count.value, pool.length));
    }
    if (!questions.value.length) throw new Error('출제할 문제가 없습니다.');
    index.value = 0;
    score.value = 0;
    marked.value = [];
    revealed.value = false;
    coverOn.value = true;
    brokenAudio.value = false;
    brokenImage.value = false;
    phase.value = 'playing';
    await nextTick();
    setupPlayers();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '알 수 없는 오류가 발생했습니다.';
  } finally {
    loading.value = false;
  }
}

// ---------- YouTube IFrame API ----------
let ytApiPromise: Promise<any> | null = null;
let players: any[] = [];
function loadYtApi(): Promise<any> {
  if ((window as any).YT?.Player) return Promise.resolve((window as any).YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve((window as any).YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}
async function setupPlayers() {
  destroyPlayers();
  if (!current.value?.audios?.length) return;
  const YT = await loadYtApi();
  players = current.value.audios.map((a, i) =>
    new YT.Player(`yt-player-${i}`, {
      host: 'https://www.youtube-nocookie.com',
      videoId: a.youtubeId,
      playerVars: { start: a.startSec || 0, rel: 0, playsinline: 1 },
      events: {
        onError: () => {
          brokenAudio.value = true;
        },
      },
    }),
  );
}
function destroyPlayers() {
  for (const p of players) {
    try {
      p.destroy?.();
    } catch {
      /* 이미 제거된 플레이어 */
    }
  }
  players = [];
}
onBeforeUnmount(destroyPlayers);

function playAll() {
  players.forEach((p) => p.playVideo?.());
}
function pauseAll() {
  players.forEach((p) => p.pauseVideo?.());
}
function stopAll() {
  players.forEach((p) => p.stopVideo?.());
}

async function mark(correct: boolean) {
  const prevMark = marked.value[index.value];
  if (prevMark === correct) {
    // 같은 판정을 다시 누르면 다음 문제로만 넘어간다.
  } else {
    if (prevMark === true) score.value--;
    marked.value[index.value] = correct;
    if (correct) score.value++;
  }
  if (index.value + 1 >= questions.value.length) {
    stopAll();
    phase.value = 'result';
    return;
  }
  index.value++;
  revealed.value = false;
  coverOn.value = true;
  brokenAudio.value = false;
    brokenImage.value = false;
  await nextTick();
  setupPlayers();
}
async function goToQuestion(nextIndex: number) {
  if (nextIndex < 0 || nextIndex >= questions.value.length) return;
  stopAll();
  index.value = nextIndex;
  revealed.value = marked.value[index.value] !== undefined;
  coverOn.value = !revealed.value;
  brokenAudio.value = false;
  brokenImage.value = false;
  await nextTick();
  setupPlayers();
}
function goPrev() {
  goToQuestion(index.value - 1);
}
function goNext() {
  goToQuestion(index.value + 1);
}
function skipBroken() {
  // 재생이 안 되는 문제는 점수에 넣지 않고 다음으로 넘긴다.
  marked.value[index.value] = false;
  if (index.value + 1 >= questions.value.length) {
    phase.value = 'result';
    return;
  }
  index.value++;
  revealed.value = false;
  coverOn.value = true;
  brokenAudio.value = false;
    brokenImage.value = false;
  nextTick().then(setupPlayers);
}

async function share() {
  const text =
    phase.value === 'result'
      ? `${props.game.title} ${questions.value.length}문제 중 ${score.value}개 맞혔어요!`
      : `${props.game.title} 같이 해요!`;
  const url = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: props.game.title, text, url });
      return;
    }
    throw new Error('no-share');
  } catch {
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      shareMsg.value = '링크가 복사됐어요.';
    } catch {
      shareMsg.value = url;
    }
  }
}

function liarRole(i: number): string {
  if (i === liarIdx.value) {
    return liarMode.value === 'fool'
      ? `일반 시민입니다. 제시어는 “${foolWord.value}”입니다.`
      : '라이어입니다. 제시어를 모른 채 대화에 섞이세요.';
  }
  if (liarMode.value === 'spy' && i === spyIdx.value) {
    return `스파이입니다. 제시어는 “${liarWord.value}”입니다. 라이어를 몰래 도와주세요.`;
  }
  return `일반 시민입니다. 제시어는 “${liarWord.value}”입니다.`;
}
function nextReveal() {
  revealShown.value = false;
  if (revealIdx.value + 1 >= participants.value) phase.value = 'liar-vote';
  else revealIdx.value++;
}
</script>

<template>
  <section class="game-box" aria-label="게임 실행 영역">
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <!-- 설정 -->
    <div v-if="phase === 'setup'">
      <div v-if="game.subjects.length > 1" class="field">
        <span class="field-label">주제</span>
        <div class="chip-row">
          <button
            v-for="s in game.subjects"
            :key="s.value"
            type="button"
            class="chip"
            :class="{ active: subject?.value === s.value }"
            @click="subject = s"
          >
            {{ s.label }}
          </button>
        </div>
      </div>

      <div v-if="game.mode === 'mix'" class="field">
        <span class="field-label">섞을 곡 수</span>
        <div class="chip-row">
          <button v-for="n in [2, 3, 4, 5]" :key="n" type="button" class="chip" :class="{ active: mixNum === n }" @click="mixNum = n">
            {{ n }}곡
          </button>
        </div>
      </div>

      <div v-if="game.mode === 'liar'" class="field">
        <span class="field-label">모드</span>
        <div class="chip-row">
          <button type="button" class="chip" :class="{ active: liarMode === 'default' }" @click="liarMode = 'default'">기본</button>
          <button type="button" class="chip" :class="{ active: liarMode === 'spy' }" @click="liarMode = 'spy'">스파이</button>
          <button type="button" class="chip" :class="{ active: liarMode === 'fool' }" @click="liarMode = 'fool'">바보</button>
        </div>
        <label class="field-label" for="participants">참여 인원</label>
        <input id="participants" v-model.number="participants" type="number" min="3" max="12" class="num-input" />
      </div>

      <div v-if="game.mode === 'quiz' || game.mode === 'mix'" class="field">
        <span class="field-label">문제 수</span>
        <div class="chip-row">
          <button v-for="n in [5, 10, 20, 30]" :key="n" type="button" class="chip" :class="{ active: count === n }" @click="count = n">
            {{ n }}개
          </button>
        </div>
      </div>

      <button type="button" class="primary" :disabled="loading" @click="start">
        {{ loading ? '불러오는 중…' : '게임 시작하기' }}
      </button>
    </div>

    <!-- 빙고 -->
    <div v-else-if="game.mode === 'bingo' && phase === 'playing'">
      <p class="info">완성한 줄: <strong>{{ bingoLines }}줄</strong></p>
      <div class="bingo-grid">
        <button
          v-for="(n, i) in bingoCells"
          :key="i"
          type="button"
          class="bingo-cell"
          :class="{ marked: bingoMarked[i] }"
          @click="bingoMarked[i] = !bingoMarked[i]"
        >
          {{ n }}
        </button>
      </div>
      <div class="btn-row">
        <button type="button" class="primary" @click="start">새 판 만들기</button>
        <button type="button" class="ghost" @click="share">공유하기</button>
      </div>
      <p v-if="shareMsg" class="share-msg">{{ shareMsg }}</p>
    </div>

    <!-- 라이어 역할 확인 -->
    <div v-else-if="phase === 'liar-reveal'">
      <p class="info">{{ revealIdx + 1 }}번 참가자 차례입니다. 다른 사람이 보지 않을 때 확인하세요.</p>
      <div v-if="!revealShown" class="cover" @click="revealShown = true">
        <span>{{ revealIdx + 1 }}</span>
        <p>눌러서 내 역할 확인하기</p>
      </div>
      <div v-else>
        <p class="role">{{ liarRole(revealIdx) }}</p>
        <button type="button" class="primary" @click="nextReveal">
          {{ revealIdx + 1 >= participants ? '확인 완료, 토론 시작' : '확인 완료, 다음 사람에게 넘기기' }}
        </button>
      </div>
    </div>

    <!-- 라이어 투표/결과 -->
    <div v-else-if="phase === 'liar-vote'">
      <p class="info">토론이 끝나면 라이어로 의심되는 사람을 고르세요.</p>
      <div class="chip-row">
        <button
          v-for="i in participants"
          :key="i"
          type="button"
          class="chip"
          :class="{ active: voted === i - 1 }"
          @click="voted = i - 1"
        >
          {{ i }}번
        </button>
      </div>
      <div v-if="voted !== null" class="result-box">
        <p v-if="voted === liarIdx">정답입니다! {{ liarIdx + 1 }}번이 {{ liarMode === 'fool' ? '바보' : '라이어' }}였어요.</p>
        <p v-else>아쉽네요. {{ liarMode === 'fool' ? '바보' : '라이어' }}는 {{ liarIdx + 1 }}번이었습니다.</p>
        <p>제시어는 “{{ liarWord }}”<span v-if="liarMode === 'fool'">, 바보의 제시어는 “{{ foolWord }}”</span>였습니다.</p>
        <div class="btn-row">
          <button type="button" class="primary" @click="start">한 판 더</button>
          <button type="button" class="ghost" @click="phase = 'setup'">설정으로</button>
        </div>
      </div>
    </div>

    <!-- 퀴즈 진행 -->
    <div v-else-if="phase === 'playing' && current">
      <div class="progress-wrap" aria-hidden="true"><div class="progress" :style="{ width: progress + '%' }"></div></div>
      <p class="info">
        {{ subject?.label }} · {{ index + 1 }} / {{ questions.length }}문제 · 맞힌 개수 {{ score }}
      </p>
      <div class="nav-row">
        <button type="button" class="chip" :disabled="index === 0" @click="goPrev">← 이전 문제</button>
        <button
          type="button"
          class="chip"
          :disabled="index + 1 >= questions.length"
          @click="goNext"
        >
          다음 문제 →
        </button>
      </div>

      <img
        v-if="current.image"
        :src="current.image"
        alt="문제 이미지"
        class="question-image"
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="brokenImage = true"
      />
      <p v-if="current.image && brokenImage" class="error">
        이 이미지는 불러올 수 없어요.
        <button type="button" class="chip" @click="skipBroken">건너뛰기</button>
      </p>
      <p v-if="current.prompt" class="prompt">{{ current.prompt }}</p>

      <div v-if="current.audios?.length" class="audio-area">
        <div class="controls">
          <button type="button" class="chip" @click="playAll">▶ 재생</button>
          <button type="button" class="chip" @click="pauseAll">⏸ 일시정지</button>
          <button type="button" class="chip" @click="stopAll">⏹ 정지</button>
        </div>
        <button
          v-if="coverOn && !revealed"
          type="button"
          class="video-cover"
          @click="coverOn = false"
        >
          <span class="video-cover-num">{{ index + 1 }}</span>
          클릭하여 확인해주세요
        </button>
        <div v-else class="cover-toggle-row">
          <button type="button" class="chip" @click="coverOn = true">영상 다시 가리기</button>
        </div>
        <div :class="{ 'players-hidden': coverOn && !revealed }">
          <div v-for="(a, i) in current.audios" :key="`${index}-${i}`" class="player-wrap">
            <div :id="`yt-player-${i}`"></div>
          </div>
        </div>
        <p v-if="brokenAudio" class="error">
          이 영상은 재생할 수 없어요.
          <button type="button" class="chip" @click="skipBroken">건너뛰기</button>
        </p>
      </div>

      <div v-if="!revealed" class="btn-row">
        <button type="button" class="primary" @click="revealed = true">정답 보기</button>
      </div>
      <div v-else class="result-box">
        <p class="answer">{{ current.answer }}</p>
        <p v-if="current.sub" class="sub">{{ current.sub }}</p>
        <div class="btn-row">
          <button type="button" class="primary" @click="mark(true)">맞혔어요</button>
          <button type="button" class="ghost" @click="mark(false)">틀렸어요</button>
        </div>
      </div>
    </div>

    <!-- 결과 -->
    <div v-else-if="phase === 'result'">
      <p class="answer">{{ questions.length }}문제 중 {{ score }}개 맞혔어요!</p>
      <div class="btn-row">
        <button type="button" class="primary" @click="start">이어서 한 판 더</button>
        <button type="button" class="ghost" @click="share">결과 공유하기</button>
        <button type="button" class="ghost" @click="phase = 'setup'">설정으로</button>
      </div>
      <p v-if="shareMsg" class="share-msg">{{ shareMsg }}</p>
    </div>
  </section>
</template>

<style scoped>
.game-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 20px;
  margin: 20px 0;
}
.field { margin-bottom: 16px; }
.field-label { display: block; font-weight: 700; margin-bottom: 8px; }
.chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 15px;
  cursor: pointer;
}
.chip:disabled { opacity: 0.4; cursor: default; }
.nav-row { display: flex; justify-content: space-between; gap: 8px; margin: 4px 0 14px; }
.chip.active { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
.primary {
  background: var(--accent);
  color: #fff;
  border: 0;
  border-radius: 12px;
  padding: 12px 20px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.primary:disabled { opacity: 0.6; }
.ghost {
  background: transparent;
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 18px;
  font-size: 16px;
  cursor: pointer;
}
.btn-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.num-input {
  width: 90px; padding: 9px 12px; border: 1px solid var(--border);
  border-radius: 10px; background: var(--bg); color: var(--text); font-size: 16px;
}
.info { color: var(--muted); margin: 8px 0 14px; }
.progress-wrap { height: 8px; background: var(--border); border-radius: 999px; overflow: hidden; }
.progress { height: 100%; background: var(--accent); transition: width 0.25s; }
.prompt { font-size: clamp(26px, 7vw, 42px); font-weight: 800; text-align: center; margin: 28px 0; word-break: keep-all; }
.question-image { width: 100%; max-height: 420px; object-fit: contain; border-radius: 12px; background: #0002; }
.controls { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.player-wrap { width: 100%; aspect-ratio: 16 / 9; margin-bottom: 10px; }
.player-wrap :deep(iframe) { width: 100%; height: 100%; border: 0; border-radius: 12px; }
.video-cover {
  width: 100%; aspect-ratio: 16 / 9; margin-bottom: 10px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  background: var(--border); color: var(--text); border: 0; border-radius: 12px;
  font-size: clamp(18px, 5vw, 26px); font-weight: 700; cursor: pointer;
}
.video-cover-num { font-size: clamp(40px, 12vw, 64px); font-weight: 800; }
.cover-toggle-row { display: flex; justify-content: flex-end; margin-bottom: 8px; }
.players-hidden { position: absolute; left: -9999px; width: 320px; height: 180px; overflow: hidden; }
.answer { font-size: clamp(20px, 5.5vw, 28px); font-weight: 800; text-align: center; margin: 18px 0 6px; word-break: keep-all; }
.sub { text-align: center; color: var(--muted); margin: 0 0 8px; }
.error { color: #dc2626; }
.share-msg { color: var(--muted); word-break: break-all; }
.cover {
  text-align: center; padding: 44px 16px; border: 2px dashed var(--border);
  border-radius: 16px; cursor: pointer;
}
.cover span { font-size: 44px; font-weight: 800; }
.role { font-size: 20px; font-weight: 700; text-align: center; margin: 28px 0; word-break: keep-all; }
.bingo-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; max-width: 420px; margin: 0 auto; }
.bingo-cell {
  aspect-ratio: 1; font-size: 20px; font-weight: 700; border-radius: 12px;
  border: 1px solid var(--border); background: var(--bg); color: var(--text); cursor: pointer;
}
.bingo-cell.marked { background: var(--accent); color: #fff; }
</style>
