export interface Subject {
  value: string;
  label: string;
  /** public/data 아래 JSON 파일명 */
  file: string;
  /** 데이터 해석 방식 */
  kind: 'music' | 'classic' | 'work-sound' | 'work-image' | 'work-script' | 'photo' | 'complete' | 'word' | 'chosung';
}

export interface GameDef {
  slug: string;
  title: string;
  emoji: string;
  summary: string;
  intro: string[];
  howTo: string[];
  mode: 'quiz' | 'mix' | 'liar' | 'bingo' | 'catchmind';
  subjects: Subject[];
}

const word = (value: string, label: string, file: string): Subject => ({ value, label, file, kind: 'word' });

export const games: GameDef[] = [
  {
    slug: 'music',
    title: '노래 맞추기',
    emoji: '🎵',
    summary: '전주와 후렴만 듣고 가수와 곡명을 맞히는 대표 게임',
    intro: [
      '노래 맞추기는 짧게 들려주는 구간만으로 가수와 곡명을 떠올리는 게임입니다. 가요는 2000년대부터 최근 곡까지 폭넓게 들어 있고, 클래식은 누구나 한 번쯤 들어본 유명 선율 위주로 골랐습니다.',
      '혼자 기록을 재며 해도 좋고, 여럿이 모였을 때 팀을 나눠 먼저 외치는 쪽이 점수를 가져가는 방식으로 해도 재미있습니다. 재생 구간은 곡마다 후렴 등 알아듣기 쉬운 부분부터 시작하도록 맞춰 두었습니다.',
    ],
    howTo: ['주제(가요/클래식)와 문제 수를 고릅니다.', '재생 버튼을 눌러 노래를 듣습니다.', '영상은 가림막으로 가려져 있습니다. 가림막을 클릭하면 영상이 보이고, "영상 다시 가리기"를 누르면 다시 가려집니다.',  '정답 보기를 눌러 가수·곡명을 확인하고, 맞혔는지 스스로 표시합니다.'],
    mode: 'quiz',
    subjects: [
      { value: 'music', label: '가요', file: 'music.json', kind: 'music' },
      { value: 'classic', label: '클래식', file: 'classic.json', kind: 'classic' },
    ],
  },
  {
    slug: 'mix',
    title: '노래 믹스 퀴즈',
    emoji: '🎧',
    summary: '여러 곡을 동시에 재생해 전부 맞히는 고난도 게임',
    intro: [
      '노래 믹스 퀴즈는 두 곡에서 다섯 곡까지 동시에 재생하고, 섞여 들리는 곡들을 모두 맞히는 게임입니다. 귀를 기울여 한 곡씩 분리해 듣는 재미가 있어 노래 맞추기에 익숙해진 뒤 도전하기 좋습니다.',
      '처음에는 2곡 믹스부터 시작해 보세요. 곡 수가 늘어날수록 후렴이 겹치는 순간을 잡아내는 것이 관건입니다.',
    ],
    howTo: ['섞을 곡 수와 문제 수를 고릅니다.', '동시에 재생되는 노래들을 듣습니다.', '영상은 가림막으로 가려져 있습니다. 가림막을 클릭하면 영상이 보이고, "영상 다시 가리기"를 누르면 다시 가려집니다.',  '정답 보기에서 곡 목록을 확인하고 맞힌 개수를 표시합니다.'],
    mode: 'mix',
    subjects: [{ value: 'mix', label: '가요 믹스', file: 'music.json', kind: 'music' }],
  },
  {
    slug: 'movie',
    title: '영화 맞추기',
    emoji: '🎬',
    summary: '스틸컷, 명대사, OST로 영화 제목 맞히기',
    intro: [
      '영화 맞추기는 장면 사진이나 명대사, OST 중 하나로 영화 제목을 맞히는 게임입니다. 국내외 화제작부터 오래 사랑받는 작품까지 들어 있어, 영화 좋아하는 사람끼리 모였을 때 특히 반응이 좋습니다.',
      '대사 맞히기는 대사만 보고 제목을 떠올려야 해서 난도가 높고, OST 맞히기는 노래 맞추기와 영화 지식을 함께 쓰는 재미가 있습니다.',
    ],
    howTo: ['문제 유형(대사/제목/OST)과 문제 수를 고릅니다.', '사진·대사를 보거나 OST를 듣습니다.', '영상은 가림막으로 가려져 있습니다. 가림막을 클릭하면 영상이 보이고, "영상 다시 가리기"를 누르면 다시 가려집니다.',  '정답 보기에서 제목을 확인합니다.'],
    mode: 'quiz',
    subjects: [
      { value: 'movie_script', label: '스샷 보고 대사 맞추기', file: 'movie.json', kind: 'work-script' },
      { value: 'movie', label: '스샷 보고 제목 맞추기', file: 'movie.json', kind: 'work-image' },
      { value: 'movie_sound', label: 'OST 듣고 제목 맞추기', file: 'movie.json', kind: 'work-sound' },
    ],
  },
  {
    slug: 'drama',
    title: '드라마 맞추기',
    emoji: '📺',
    summary: '장면 사진과 OST로 드라마 제목 맞히기',
    intro: [
      '드라마 맞추기는 장면 사진이나 OST를 보고 드라마 제목을 맞히는 게임입니다. 방영 당시 화제가 됐던 작품들이 많아, 사진 한 장으로 그 시절 이야기가 이어지곤 합니다.',
      'OST 유형은 가수와 곡명까지 함께 맞히면 보너스 점수를 주는 식으로 규칙을 바꿔 가며 놀 수 있습니다.',
    ],
    howTo: ['문제 유형(제목/OST)과 문제 수를 고릅니다.', '사진을 보거나 OST를 듣습니다.', '영상은 가림막으로 가려져 있습니다. 가림막을 클릭하면 영상이 보이고, "영상 다시 가리기"를 누르면 다시 가려집니다.',  '정답 보기에서 제목을 확인합니다.'],
    mode: 'quiz',
    subjects: [
      { value: 'drama_title', label: '스샷 보고 제목 맞추기', file: 'drama.json', kind: 'work-image' },
      { value: 'drama_sound', label: 'OST 듣고 제목 맞추기', file: 'drama.json', kind: 'work-sound' },
    ],
  },
  {
    slug: 'photo',
    title: '인물 맞추기',
    emoji: '🖼️',
    summary: '사진을 보고 인물 이름 맞히기',
    intro: [
      '인물 맞추기는 사진을 보고 이름이 누구인지 맞히는 게임입니다. 배우, 가수, 운동선수 등 익숙한 얼굴이 많아 세대를 가리지 않고 함께할 수 있습니다.',
      '이름이 입안에서 맴돌 때는 소속 그룹이나 대표작 같은 힌트를 서로 주고받는 규칙을 정해 보세요.',
    ],
    howTo: ['문제 수를 고릅니다.', '사진을 보고 이름을 말합니다.', '정답 보기에서 이름을 확인합니다.'],
    mode: 'quiz',
    subjects: [{ value: 'photo', label: '인물', file: 'photo.json', kind: 'photo' }],
  },
  {
    slug: 'complete',
    title: '이어 말하기',
    emoji: '💬',
    summary: '속담·사자성어·네 글자 단어의 뒷부분 완성하기',
    intro: [
      '이어 말하기는 앞부분만 보고 속담이나 사자성어, 네 글자 단어를 완성하는 게임입니다. 카운트다운에 맞춰 빠르게 이어 말하면 순발력 게임이 됩니다.',
      '같은 제시어가 다시 나오면 이전과 다른 답을 말해야 한다는 규칙을 더하면 난도가 확 올라갑니다.',
    ],
    howTo: ['주제와 문제 수를 고릅니다.', '제시어를 보고 뒷부분을 완성해 말합니다.', '정답 보기에서 전체 문장을 확인합니다.'],
    mode: 'quiz',
    subjects: [
      { value: 'proverb', label: '속담', file: 'proverb.json', kind: 'complete' },
      { value: 'idiom', label: '사자성어', file: 'idiom.json', kind: 'complete' },
      { value: 'fourLetterVocab', label: '4글자 단어', file: 'four-letter-vocab.json', kind: 'complete' },
    ],
  },
  {
    slug: 'chosung',
    title: '초성 게임',
    emoji: '🔤',
    summary: '초성만 보고 드라마·영화·가수·노래·속담 맞히기',
    intro: [
      '초성 게임은 제목의 초성만 보고 원래 단어를 맞히는 게임입니다. ㄱㅅ 같은 짧은 초성일수록 후보가 많아 의외의 답이 나옵니다.',
      '주제를 드라마, 영화, 가수, 노래, 속담 중에서 골라 모인 사람들의 취향에 맞출 수 있습니다.',
    ],
    howTo: ['주제와 문제 수를 고릅니다.', '초성을 보고 단어를 떠올립니다.', '정답 보기에서 원래 단어를 확인합니다.'],
    mode: 'quiz',
    subjects: [
      { value: 'drama_chosung', label: '드라마', file: 'drama.json', kind: 'chosung' },
      { value: 'movie_chosung', label: '영화', file: 'movie.json', kind: 'chosung' },
      { value: 'singer_chosung', label: '가수', file: 'music.json', kind: 'chosung' },
      { value: 'music_chosung', label: '노래', file: 'music.json', kind: 'chosung' },
      { value: 'proverb_chosung', label: '속담', file: 'proverb.json', kind: 'chosung' },
    ],
  },
  {
    slug: 'speed',
    title: '스피드 게임',
    emoji: '⏱️',
    summary: '제시어를 설명하고 제한 시간 안에 많이 맞히기',
    intro: [
      '스피드 게임은 한 사람이 제시어를 설명하고 나머지가 맞히는 팀 게임입니다. 속담부터 음식, 감정까지 주제가 다양해 설명 방식에 따라 웃음이 터집니다.',
      '제한 시간을 정해 두고 팀별로 맞힌 개수를 세면 승부가 분명해집니다. 제시어 자체를 말하거나 초성을 알려주는 것은 금지로 정해 두세요.',
    ],
    howTo: ['주제와 문제 수를 고릅니다.', '설명하는 사람만 제시어를 보고 몸짓·말로 설명합니다.', '맞히면 다음 문제로 넘기고, 끝나면 맞힌 개수를 셉니다.'],
    mode: 'quiz',
    subjects: [
      word('proverb', '속담', 'proverb.json'),
      word('idiom', '사자성어', 'idiom.json'),
      word('animal', '동물', 'animal.json'),
      word('movie', '영화', 'movie.json'),
      word('drama', '드라마', 'drama.json'),
      word('singer', '가수', 'music.json'),
      word('music', '노래', 'music.json'),
      word('stuff', '물건', 'stuff.json'),
      word('emotion', '감정', 'emotion.json'),
      word('food', '음식', 'food.json'),
    ],
  },
  {
    slug: 'liar',
    title: '라이어 게임',
    emoji: '🕵️',
    summary: '제시어를 모르는 라이어를 찾아내는 심리 게임',
    intro: [
      '라이어 게임은 한 명만 제시어를 모른 채 대화에 섞여 있고, 나머지가 누가 라이어인지 찾아내는 게임입니다. 기본 모드 외에도 제시어를 아는 스파이가 섞이는 모드, 다른 제시어를 받는 바보 모드가 있습니다.',
      '휴대폰 하나를 돌려가며 각자 자기 역할만 확인하면 됩니다. 제시어를 너무 구체적으로 말하면 라이어가 눈치채고, 너무 모호하면 라이어로 몰리기 쉬운 것이 재미입니다.',
    ],
    howTo: ['주제, 모드, 인원수를 고릅니다.', '휴대폰을 돌리며 각자 역할과 제시어를 확인합니다.', '한 바퀴씩 설명한 뒤 라이어로 의심되는 사람을 지목합니다.'],
    mode: 'liar',
    subjects: [
      word('animal', '동물', 'animal.json'),
      word('music', '노래', 'music.json'),
      word('movie', '영화', 'movie.json'),
      word('drama', '드라마', 'drama.json'),
      word('stuff', '물건', 'stuff.json'),
      word('photo', '인물', 'photo.json'),
      word('appliance', '전자제품', 'appliance.json'),
      word('food', '음식', 'food.json'),
    ],
  },
  {
    slug: 'melody',
    title: '절대음감',
    emoji: '🎤',
    summary: '제시어를 음 높이를 바꿔가며 가장 빨리 발음하기',
    intro: [
      '절대음감은 제시어를 일정한 규칙에 따라 음 높이를 바꿔가며 발음하는 게임입니다. 예를 들어 "모나리자"를 한 음절씩 높여 가며 빠르게 반복하는 식입니다.',
      '발음이 꼬이는 순간이 웃음 포인트라, 잘하는 사람보다 틀리는 사람이 더 주목받는 게임입니다.',
    ],
    howTo: ['문제 수를 고릅니다.', '제시어를 음 높이를 바꿔가며 빠르게 발음합니다.', '가장 빨리 정확히 해낸 팀이 이깁니다.'],
    mode: 'quiz',
    subjects: [word('melody', '제시어', 'melody.json')],
  },
  {
    slug: 'bingo',
    title: '빙고',
    emoji: '🎲',
    summary: '1부터 25까지 숫자로 만드는 빙고판',
    intro: [
      '빙고는 1부터 25까지의 숫자가 무작위로 배치된 판에서, 불리는 숫자를 지워 가로·세로·대각선 한 줄을 먼저 완성하는 게임입니다.',
      '각자 자기 휴대폰에서 판을 만들면 종이와 펜 없이 바로 시작할 수 있습니다.',
    ],
    howTo: ['참여 인원을 고르면 사람마다 다른 빙고판이 만들어집니다. 각자 자기 휴대폰에서 1명으로 시작해도 됩니다.', '"숫자 뽑기"를 누르면 숫자가 하나씩 나오고 모든 판에 자동으로 표시됩니다. 사회자가 부르는 숫자를 직접 눌러 표시해도 됩니다.', '가로·세로·대각선 한 줄이 완성되면 빙고를 외칩니다.'],
    mode: 'bingo',
    subjects: [],
  },
  {
    slug: 'catchmind',
    title: '캐치마인드',
    emoji: '🎨',
    summary: '술래가 그림을 그리면 실시간으로 보고 맞히는 게임',
    intro: [
      '캐치마인드는 술래 한 명이 주제어를 그림으로 표현하고, 나머지 사람들이 그 그림을 실시간으로 보면서 정답을 맞히는 게임입니다.',
      '방 코드를 만들어 친구들에게 공유하면 각자 자기 휴대폰으로 들어와 함께 플레이할 수 있습니다.',
    ],
    howTo: [
      '방 코드를 새로 만들어 친구들에게 공유하거나, 초대 링크를 보내세요.',
      '2명 이상 모이면 게임을 시작합니다. 술래에게만 주제어가 보입니다.',
      '술래가 그림을 그리면 모두의 화면에 실시간으로 나타납니다.',
      '정답을 입력하면 자동으로 판정되고, 맞힌 사람과 술래에게 점수가 갑니다. 라운드마다 술래가 바뀝니다.',
    ],
    mode: 'catchmind',
    subjects: [],
  },
];

export const siteTitle = '퀴즈 게임 모음';
export const siteDescription =
  '노래 맞추기, 영화·드라마 맞추기, 초성 게임, 라이어 게임까지. 설치 없이 브라우저에서 바로 즐기는 모임용 퀴즈 게임 모음입니다.';
