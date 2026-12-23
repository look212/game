// 캐치마인드 실시간 방 서버 (Cloudflare Workers + Durable Objects)
// 방 코드별로 Durable Object 하나가 참가자, 술래, 주제어, 그림 획을 중계한다.
const WORDS = ["고양이", "개미", "개구리", "고슴도치", "거북이", "고래", "기린", "나비", "나무늘보", "너구리", "늑대", "다람쥐", "도마뱀", "돼지", "박쥐", "비둘기", "모기", "미어켓", "바퀴벌레", "병아리", "사자", "상어", "새우", "수달", "스컹크", "악어", "앵무새", "여우", "오리", "조개", "캥거루", "타조", "토끼", "파리", "팬더", "하이에나", "햄스터", "호랑이", "김치찌개", "된장찌개", "생선구이", "등갈비찜", "갈비탕", "갈비찜", "김치볶음밥", "호박죽", "단호박스프", "파스타", "피자", "햄버거", "샐러드", "두부조림", "생선조림", "스시", "짜장면", "짬뽕", "탕수육", "우육탕면", "추어탕", "장어탕", "감자탕", "뼈다귀해장국", "설렁탕", "곰탕", "만두", "수제비", "불고기", "잡채", "떡볶이", "비빔밥", "볶음밥", "간장게장", "청국장", "순두부", "삽겹살", "닭볶음탕", "제육볶음", "해물탕", "오므라이스", "계란말이", "육개장", "잔치국수", "막국수", "족발", "보쌈", "김밥", "라면", "우동", "돈가스", "낙지볶음", "팟타이", "카레", "마파두부", "류산슬", "깐풍기", "팔보채", "파전", "감자전", "소곱창구이", "야채곱창", "빠에야", "포케", "토스트", "쌀국수", "똠양꿍", "치킨", "핫도그", "스테이크", "책상", "모니터", "공책", "볼펜", "연필", "필통", "곽티슈", "물티슈", "마우스", "데스크매트", "요가매트", "폼롤러", "메트리스", "침대", "식탁", "의자", "책꽂이", "책장", "칫솔", "치약", "리모콘", "파우치", "바디로션", "바디워시", "샴푸", "린스", "트리트먼트", "시계", "반지", "목걸이", "귀걸이", "목도리", "치마", "원피스", "셔츠", "아이쉐도우", "마스카라", "립밤", "립스틱", "바디스크럽", "비누", "손세정제", "마스크", "디퓨저", "캔들", "접시", "숟가락", "젓가락", "도마", "병따개", "액자", "소파", "서랍", "양말", "통기타", "일렉기타", "베이스", "드럼", "섹소폰", "피아노", "사원증", "명함", "운동화", "구두", "슬리퍼", "감자깍기칼", "국자", "바가지", "수세미", "걸레", "행주", "팔찌", "머리띠", "머리끈", "머리핀", "거울", "꽃병", "부채", "이불", "물통", "텐트", "제습제", "수건", "냄비", "후라이팬", "옷걸이", "스테이플러", "펀치", "다이어리", "고무장갑", "락스", "보온병", "젖병", "뒤집개", "버너", "냄비받침", "빨래건조대", "줄넘기", "아령", "쓰레기통", "먼지털이", "핸드크림", "수분크림", "비닐봉투", "탈취제", "가글", "가방", "장갑", "모자", "기쁨", "분노", "슬픔", "즐거움", "사랑", "증오", "욕망", "감동", "그리움", "권태", "수치심", "실망", "애증", "억울", "원망", "박진감", "자괴감", "자신감", "죄책감", "질투", "집착", "짜증", "호기심", "불쾌", "상쾌", "행복", "불행", "희망", "절망", "두려움", "설렘", "걱정", "기대", "괘씸", "부끄러움", "혐오", "감사", "놀람", "뿌듯함", "짜릿함", "포근함", "흐뭇한", "흥분", "불만", "우울", "외로움", "뭉클", "창피", "울적함", "지루함", "신남", "다정", "끔찍", "부담", "궁금함", "청소기", "로봇청소기", "카메라", "선풍기", "다리미", "칫솔살균기", "세탁기", "건조기", "TV", "스피커", "태블릿 PC", "스마트워치", "노트북", "식기세척기", "라면포트", "멀티포트", "외장하드", "헤드셋", "이어폰", "E-북 리더", "빔프로젝터", "닌텐도", "냉장고", "커피머신", "인덕션", "에어컨", "전동칫솔", "비데", "체중계", "CCTV", "안마의자", "발마사지기", "족욕기", "보풀제거기", "음식물냉장고", "음식물처리기", "드라이기", "전동면도기", "턴테이블", "엠프", "해충퇴치기", "온풍기", "온수매트", "전기장판", "공기청정기", "오븐", "전자레인지", "밥솥", "에어프라이어", "믹서기", "토스터", "정수기", "전기그릴", "약탕기", "전기포트", "고데기"];
const ROUND_MS = 90000;
const ALLOWED_ORIGINS = ['https://noriquiz.com', 'https://www.noriquiz.com', 'https://look212.github.io', 'http://localhost:4321', 'http://127.0.0.1:4321'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/([A-Za-z0-9]{4,8})$/);
    if (!match) return new Response('not found', { status: 404 });
    const origin = request.headers.get('Origin') || '';
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return new Response('forbidden origin', { status: 403 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const id = env.ROOM.idFromName(match[1].toUpperCase());
    return env.ROOM.get(id).fetch(request);
  },
};

export class Room {
  constructor(state) {
    this.state = state;
    this.players = new Map(); // ws -> {id, name, score}
    this.nextId = 1;
    this.phase = 'waiting'; // waiting | drawing | revealed
    this.drawerId = null;
    this.word = '';
    this.round = 0;
    this.endsAt = 0;
    this.strokes = [];
  }
  async fetch() {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    server.addEventListener('message', (event) => this.onMessage(server, event));
    server.addEventListener('close', () => this.onClose(server));
    server.addEventListener('error', () => this.onClose(server));
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch {} }
  broadcast(obj) { for (const ws of this.players.keys()) this.send(ws, obj); }
  publicState() {
    return {
      type: 'state',
      phase: this.phase,
      round: this.round,
      drawerId: this.drawerId,
      wordLength: this.word ? this.word.length : 0,
      endsAt: this.endsAt,
      players: [...this.players.values()],
    };
  }
  sendState() {
    for (const [ws, player] of this.players) {
      const msg = this.publicState();
      msg.you = player.id;
      if (player.id === this.drawerId || this.phase === 'revealed') msg.word = this.word;
      this.send(ws, msg);
    }
  }
  system(text) { this.broadcast({ type: 'system', text }); }
  onClose(ws) {
    const player = this.players.get(ws);
    if (!player) return;
    this.players.delete(ws);
    this.system(player.name + '님이 나갔어요');
    if (player.id === this.drawerId && this.phase === 'drawing') this.reveal('술래가 나가서 라운드가 끝났어요');
    else this.sendState();
  }
  onMessage(ws, event) {
    if (typeof event.data !== 'string' || event.data.length > 20000) return;
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    const player = this.players.get(ws);
    if (msg.type === 'join') {
      if (player) return;
      const name = String(msg.name || '').trim().slice(0, 12) || '익명';
      if (this.players.size >= 12) { this.send(ws, { type: 'error', text: '방이 가득 찼어요' }); return; }
      const joined = { id: this.nextId++, name, score: 0 };
      this.players.set(ws, joined);
      this.send(ws, { type: 'joined', you: joined.id, strokes: this.strokes });
      this.system(name + '님이 들어왔어요');
      this.sendState();
      return;
    }
    if (!player) return;
    if (msg.type === 'start') {
      if (this.players.size < 2) { this.send(ws, { type: 'error', text: '2명 이상 모여야 시작할 수 있어요' }); return; }
      this.nextRound();
    } else if (msg.type === 'stroke') {
      if (player.id !== this.drawerId || this.phase !== 'drawing') return;
      const stroke = sanitizeStroke(msg.stroke);
      if (!stroke) return;
      this.strokes.push(stroke);
      if (this.strokes.length > 3000) this.strokes.shift();
      for (const other of this.players.keys()) if (other !== ws) this.send(other, { type: 'stroke', stroke });
    } else if (msg.type === 'clear') {
      if (player.id !== this.drawerId || this.phase !== 'drawing') return;
      this.strokes = [];
      this.broadcast({ type: 'clear' });
    } else if (msg.type === 'guess') {
      const text = String(msg.text || '').trim().slice(0, 40);
      if (!text) return;
      if (this.phase === 'drawing' && player.id !== this.drawerId && normalize(text) === normalize(this.word)) {
        player.score += 10;
        const drawer = [...this.players.values()].find((p) => p.id === this.drawerId);
        if (drawer) drawer.score += 5;
        this.broadcast({ type: 'correct', name: player.name, word: this.word });
        this.reveal(player.name + '님이 맞혔어요! 정답은 ' + this.word);
      } else {
        this.broadcast({ type: 'chat', name: player.name, text });
      }
    } else if (msg.type === 'skip') {
      if (player.id === this.drawerId && this.phase === 'drawing') this.reveal('술래가 넘겼어요. 정답은 ' + this.word);
    }
  }
  nextRound() {
    const list = [...this.players.values()];
    if (list.length < 2) { this.phase = 'waiting'; this.sendState(); return; }
    const current = list.findIndex((p) => p.id === this.drawerId);
    const drawer = list[(current + 1) % list.length];
    this.drawerId = drawer.id;
    this.word = WORDS[Math.floor(Math.random() * WORDS.length)];
    this.round += 1;
    this.phase = 'drawing';
    this.strokes = [];
    this.endsAt = Date.now() + ROUND_MS;
    this.state.storage.setAlarm(this.endsAt);
    this.broadcast({ type: 'clear' });
    this.system(this.round + '라운드, 술래는 ' + drawer.name + '님');
    this.sendState();
  }
  reveal(text) {
    this.phase = 'revealed';
    this.endsAt = 0;
    this.system(text);
    this.sendState();
  }
  async alarm() {
    if (this.phase === 'drawing' && Date.now() >= this.endsAt) {
      this.reveal('시간 끝! 정답은 ' + this.word);
    }
  }
}
function normalize(s) { return s.replace(/\s+/g, '').toLowerCase(); }
function sanitizeStroke(stroke) {
  if (!stroke || !Array.isArray(stroke.points)) return null;
  const points = stroke.points.slice(0, 200).map((p) => [
    Math.min(1, Math.max(0, Number(p[0]) || 0)),
    Math.min(1, Math.max(0, Number(p[1]) || 0)),
  ]);
  if (!points.length) return null;
  const color = /^#[0-9a-fA-F]{6}$/.test(stroke.color || '') ? stroke.color : '#000000';
  const width = Math.min(24, Math.max(1, Number(stroke.width) || 4));
  return { points, color, width, erase: !!stroke.erase };
}
