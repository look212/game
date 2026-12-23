<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const SERVER = 'wss://catchmind-room.jobong212.workers.dev/room/';

interface Player { id: number; name: string; score: number }
interface Stroke { points: [number, number][]; color: string; width: number; erase: boolean }

const name = ref('');
const code = ref('');
const joined = ref(false);
const error = ref('');
const players = ref<Player[]>([]);
const you = ref(0);
const phase = ref('waiting');
const round = ref(0);
const drawerId = ref<number | null>(null);
const word = ref('');
const wordLength = ref(0);
const endsAt = ref(0);
const now = ref(Date.now());
const guess = ref('');
const log = ref<{ kind: string; text: string }[]>([]);
const color = ref('#000000');
const width = ref(4);
const erasing = ref(false);
const canvas = ref<HTMLCanvasElement | null>(null);
let ws: WebSocket | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let drawing = false;
let currentPoints: [number, number][] = [];

const isDrawer = computed(() => you.value !== 0 && you.value === drawerId.value);
const drawerName = computed(() => players.value.find((p) => p.id === drawerId.value)?.name || '');
const secondsLeft = computed(() =>
  phase.value === 'drawing' && endsAt.value ? Math.max(0, Math.ceil((endsAt.value - now.value) / 1000)) : 0,
);

function makeCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code.value = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
function addLog(kind: string, text: string) {
  log.value = [...log.value.slice(-40), { kind, text }];
}
function send(obj: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
}
function join() {
  error.value = '';
  const room = code.value.trim().toUpperCase();
  if (!name.value.trim()) { error.value = '이름을 입력해주세요.'; return; }
  if (!/^[A-Z0-9]{4,8}$/.test(room)) { error.value = '방 코드는 영문·숫자 4자리 이상이에요. 새로 만들기를 눌러도 됩니다.'; return; }
  code.value = room;
  ws = new WebSocket(SERVER + room);
  ws.onopen = () => send({ type: 'join', name: name.value.trim() });
  ws.onmessage = (event) => onMessage(JSON.parse(event.data));
  ws.onclose = () => { if (joined.value) error.value = '연결이 끊겼어요. 새로고침해서 다시 들어와주세요.'; };
  ws.onerror = () => { error.value = '방에 연결하지 못했어요. 잠시 뒤 다시 해주세요.'; };
}
function onMessage(msg: any) {
  if (msg.type === 'joined') {
    joined.value = true;
    you.value = msg.you;
    (msg.strokes || []).forEach(drawStroke);
  } else if (msg.type === 'state') {
    phase.value = msg.phase;
    round.value = msg.round;
    drawerId.value = msg.drawerId;
    wordLength.value = msg.wordLength;
    endsAt.value = msg.endsAt;
    players.value = msg.players;
    word.value = msg.word || '';
  } else if (msg.type === 'stroke') {
    drawStroke(msg.stroke);
  } else if (msg.type === 'clear') {
    clearCanvas();
  } else if (msg.type === 'chat') {
    addLog('chat', `${msg.name}: ${msg.text}`);
  } else if (msg.type === 'system') {
    addLog('system', msg.text);
  } else if (msg.type === 'correct') {
    addLog('correct', `🎉 ${msg.name}님 정답! (${msg.word})`);
  } else if (msg.type === 'error') {
    error.value = msg.text;
  }
}
function ctx() {
  return canvas.value?.getContext('2d') || null;
}
function clearCanvas() {
  const c = canvas.value; const g = ctx();
  if (c && g) g.clearRect(0, 0, c.width, c.height);
}
function drawStroke(stroke: Stroke) {
  const c = canvas.value; const g = ctx();
  if (!c || !g || !stroke.points.length) return;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = stroke.width * (c.width / 360);
  g.strokeStyle = stroke.color;
  g.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
  g.beginPath();
  const [x0, y0] = stroke.points[0];
  g.moveTo(x0 * c.width, y0 * c.height);
  if (stroke.points.length === 1) g.lineTo(x0 * c.width + 0.1, y0 * c.height + 0.1);
  for (const [x, y] of stroke.points.slice(1)) g.lineTo(x * c.width, y * c.height);
  g.stroke();
  g.restore();
}
function pointerPos(event: PointerEvent): [number, number] {
  const rect = canvas.value!.getBoundingClientRect();
  return [
    Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  ];
}
function onDown(event: PointerEvent) {
  if (!isDrawer.value || phase.value !== 'drawing') return;
  drawing = true;
  currentPoints = [pointerPos(event)];
  canvas.value?.setPointerCapture(event.pointerId);
}
function onMove(event: PointerEvent) {
  if (!drawing) return;
  const point = pointerPos(event);
  const last = currentPoints[currentPoints.length - 1];
  drawStroke({ points: [last, point], color: color.value, width: erasing.value ? 18 : width.value, erase: erasing.value });
  currentPoints.push(point);
  if (currentPoints.length >= 12) flushStroke();
}
function onUp() {
  if (!drawing) return;
  drawing = false;
  flushStroke();
}
function flushStroke() {
  if (currentPoints.length < 2) { currentPoints = currentPoints.slice(-1); return; }
  send({ type: 'stroke', stroke: { points: currentPoints, color: color.value, width: erasing.value ? 18 : width.value, erase: erasing.value } });
  currentPoints = currentPoints.slice(-1);
}
function submitGuess() {
  const text = guess.value.trim();
  if (!text) return;
  send({ type: 'guess', text });
  guess.value = '';
}
async function shareRoom() {
  const url = `${location.origin}${location.pathname}?room=${code.value}`;
  try {
    if (navigator.share) await navigator.share({ title: '캐치마인드', text: `방 코드 ${code.value}로 들어와!`, url });
    else { await navigator.clipboard.writeText(url); addLog('system', '초대 링크를 복사했어요'); }
  } catch { /* 사용자가 취소함 */ }
}
onMounted(() => {
  const room = new URLSearchParams(location.search).get('room');
  if (room) code.value = room.toUpperCase();
  timer = setInterval(() => { now.value = Date.now(); }, 500);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
  ws?.close();
});
</script>

<template>
  <section aria-label="캐치마인드">
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div v-if="!joined" class="lobby">
      <label class="field-label" for="cm-name">이름</label>
      <input id="cm-name" v-model="name" class="text-input" maxlength="12" placeholder="예: 보화" />
      <label class="field-label" for="cm-code">방 코드</label>
      <div class="row">
        <input id="cm-code" v-model="code" class="text-input code" maxlength="8" placeholder="예: AB12" />
        <button type="button" class="ghost" @click="makeCode">새로 만들기</button>
      </div>
      <button type="button" class="primary" @click="join">방 들어가기</button>
      <p class="info">방을 만들 사람은 코드를 새로 만들고, 친구들은 그 코드를 입력하거나 초대 링크로 들어오면 돼요.</p>
    </div>

    <div v-else>
      <div class="row spread">
        <strong>방 코드 {{ code }}</strong>
        <button type="button" class="ghost small" @click="shareRoom">초대 링크 공유</button>
      </div>
      <div class="players">
        <span v-for="p in players" :key="p.id" class="player" :class="{ drawer: p.id === drawerId, me: p.id === you }">
          {{ p.id === drawerId ? '✏️ ' : '' }}{{ p.name }} {{ p.score }}점
        </span>
      </div>

      <p v-if="phase === 'waiting'" class="info">2명 이상 모이면 시작할 수 있어요. (지금 {{ players.length }}명)</p>
      <p v-else-if="phase === 'drawing' && isDrawer" class="word">주제어: <strong>{{ word }}</strong> · 남은 시간 {{ secondsLeft }}초</p>
      <p v-else-if="phase === 'drawing'" class="info">{{ drawerName }}님이 그리고 있어요. {{ wordLength }}글자 · 남은 시간 {{ secondsLeft }}초</p>
      <p v-else class="word">정답은 <strong>{{ word }}</strong>였어요</p>

      <canvas
        ref="canvas" width="720" height="540" class="board"
        :class="{ drawable: isDrawer && phase === 'drawing' }"
        @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
      ></canvas>

      <div v-if="isDrawer && phase === 'drawing'" class="tools">
        <button v-for="c in ['#000000', '#e03131', '#1971c2', '#2f9e44', '#f08c00']" :key="c" type="button"
          class="swatch" :style="{ background: c }" :class="{ active: color === c && !erasing }"
          :aria-label="`색상 ${c}`" @click="color = c; erasing = false"></button>
        <button type="button" class="ghost small" :class="{ active: erasing }" @click="erasing = !erasing">지우개</button>
        <button type="button" class="ghost small" @click="send({ type: 'clear' })">전부 지우기</button>
        <button type="button" class="ghost small" @click="send({ type: 'skip' })">넘기기</button>
      </div>

      <div class="row">
        <button v-if="phase !== 'drawing'" type="button" class="primary" :disabled="players.length < 2" @click="send({ type: 'start' })">
          {{ round === 0 ? '게임 시작하기' : '다음 라운드' }}
        </button>
      </div>

      <form v-if="!isDrawer || phase !== 'drawing'" class="row guess-row" @submit.prevent="submitGuess">
        <input v-model="guess" class="text-input" maxlength="40" placeholder="정답을 입력하세요" />
        <button type="submit" class="primary small">보내기</button>
      </form>

      <ul class="log">
        <li v-for="(entry, i) in log" :key="i" :class="entry.kind">{{ entry.text }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.field-label { display: block; font-weight: 700; margin: 16px 0 8px; }
.text-input {
  min-height: 44px; padding: 0 14px; font-size: 17px; width: 100%;
  border: 1px solid #ccc; border-radius: 22px; box-sizing: border-box;
}
.text-input.code { text-transform: uppercase; letter-spacing: 2px; }
.row { display: flex; gap: 10px; align-items: center; margin-top: 14px; }
.row.spread { justify-content: space-between; }
.primary {
  min-height: 44px; padding: 0 24px; border: 0; border-radius: 22px;
  background: #000; color: #fff; font-weight: 700; font-size: 17px; cursor: pointer;
}
.primary:disabled { background: #ccc; }
.primary.small { min-height: 44px; }
.ghost {
  min-height: 44px; padding: 0 18px; border: 0; border-radius: 22px;
  background: #f0f0f0; color: #000; font-weight: 700; cursor: pointer; white-space: nowrap;
}
.ghost.small { min-height: 38px; padding: 0 14px; font-size: 14px; }
.ghost.active { background: #000; color: #fff; }
.lobby .primary { margin-top: 20px; }
.info { color: #666; }
.error { color: #c92a2a; font-weight: 700; }
.players { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
.player { background: #f0f0f0; border-radius: 20px; padding: 7px 14px; font-size: 15px; }
.player.drawer { background: #000; color: #fff; }
.player.me { outline: 2px solid #000; outline-offset: 1px; }
.word { font-size: 19px; }
.board {
  width: 100%; aspect-ratio: 4 / 3; display: block;
  border: 1px solid #ccc; background: #fff; touch-action: none;
}
.board.drawable { cursor: crosshair; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
.swatch { width: 34px; height: 34px; border-radius: 50%; border: 2px solid #ddd; cursor: pointer; }
.swatch.active { border-color: #000; }
.guess-row .text-input { flex: 1; }
.log { list-style: none; padding: 0; margin: 18px 0 0; display: flex; flex-direction: column; gap: 6px; }
.log li { font-size: 15px; }
.log .system { color: #888; }
.log .correct { font-weight: 700; }
</style>
