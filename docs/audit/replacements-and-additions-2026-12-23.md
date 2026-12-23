# 죽은 곡 교체 + 최근 곡 추가 (2026-12-23)

검증 방법: 각 후보를 YouTube oEmbed로 조회해 살아 있음(임베드 가능)과 제목/채널 일치를 확인했다.
교체·추가 후 `npm run audit:videos` 재실행 결과: YouTube 고유 960개 전부 ok
(기존 정상 908 + 교체 12 + 추가 40). 남은 dead 23건은 전부 SoundCloud 보조 링크로,
재생은 YouTube라 게임에 영향이 없다.

## 죽은/제한 12건 교체 (전부 성공)

| 곡 | 기존 ID | 새 ID | 채널 | 비고 |
|---|---|---|---|---|
| 핑클 - 화이트 | azfvnow | p9edF8_pkJU | 핑클 - Topic | 공식 오디오 |
| SHINee - Ring Ding Dong | bm8oWRpQ5lM | roughtzsCDI | SMTOWN | 공식 MV, 기존 startSec 8 제거(새 영상 기준 불명) |
| 티아라 - Roly-Poly | sF2quESVb9Y | FwSDuCYsRKs | Dreamus Music | 공식 가사 영상(곡 바로 시작). 1theK 공식 MV는 12분 드라마 버전이라 제외. startSec 8 제거 |
| 티아라 - Lovey-Dovey | qZmNxCx01T8 | whL-2sa708A | 1theK (원더케이) | 공식 MV(in Tokyo), startSec 37 제거 |
| 지누션 - 말해줘 | aVHPoC2jdxQ | Jb4ClasNrrw | HANKOOK NORE | 공식 오디오를 찾지 못해 같은 곡(엄정화 피처링 명시) 비공식 가사 업로드 채택. 라이브 후보는 제외 |
| LE SSERAFIM - FEARLESS | 9NuiUBwVDwQ | 4vbDFu0PUew | HYBE LABELS | 공식 MV |
| 쇼팽 - 녹턴 | zql8G-4gE7 | aDcvD1cpweA | Maria João Pires - Topic | 원본이 어떤 녹턴인지 불명확해 가장 널리 알려진 Op.9 No.2로 가정 |
| 브람스 - 헝가리무곡 | HNmVe0Mmek | 7CLPiYHa2PE | RIAK OFFICIAL | 원본이 몇 번인지 불명확해 가장 유명한 No.5로 가정, 공식 오디오 |
| 범죄와의 전쟁 / 장기하와 얼굴들 - 풍문으로 들었소 | OLAK5uy_ny | KcjjTWn8AVQ | 장기하와 얼굴들 (Kiha & The Faces) | 공식 오디오 |
| 엑시트 / 이승환 - 슈퍼히어로 | opPFWdpCO8c | Uww7Gu6-OE4 | Lee Seung Hwan - Topic | 공식 오디오(엑시트 OST 버전 표기) |
| 첨밀밀 / 등려군 - 월량대표아적심 | 0cvGxLtifIk | IgvDMB5fR-8 | Teresa Teng - Topic | 공식 오디오 |
| 슈퍼맨 / John Williams - Theme from Superman | H73BnAwmG94 (restricted) | JpZTWhRdWVc | John Williams - Topic | 공식 오디오(Main Theme) |

## 최근 곡 40곡 추가 (연도별 10곡, 히트 연도 기준)

선정 근거: 2023~2024 멜론/써클 연간 차트 상위권, 2025 멜론 연간 차트와
KPop Demon Hunters OST 차트 기록, 2026 멜론 상반기 결산·연간 누적 상위권 보도.
전부 공식 채널/공식 오디오이며 startSec는 넣지 않았다(처음부터 재생).
주의: Ditto는 2022-12-19 공개·2023 연간 1위, Good Goodbye는 2025-10-15 공개·2026 역주행 히트라
히트 연도로 분류했다. (여자)아이들 '나는 아픈 건 딱 질색이니까'는 공식 MV가 없어
공식 LIVE CLIP을 썼다.

| 연도 | 가수 | 곡 | youtubeId | 채널 |
|---|---|---|---|---|
| 2023 | NewJeans (뉴진스) | Ditto | pSUydWEqKwE | HYBE LABELS |
| 2023 | NewJeans (뉴진스) | OMG | _ZAgIHmHLdc | HYBE LABELS |
| 2023 | NewJeans (뉴진스) | Super Shy | ArmDp-zijuc | HYBE LABELS |
| 2023 | IVE (아이브) | I AM | 6ZUIwj3FgUY | STARSHIP |
| 2023 | IVE (아이브) | Kitsch | pG6iaOMV46I | STARSHIP |
| 2023 | (여자)아이들 | 퀸카 (Queencard) | 7HDeem-JaSY | i-dle (아이들) |
| 2023 | aespa (에스파) | Spicy | Os_heh8vPfs | SMTOWN |
| 2023 | 박재정 | 헤어지자 말해요 | yFlxYHjHYAw | 1theK (원더케이) |
| 2023 | AKMU (악뮤) | Love Lee | EIz09kLzN9k | AKMU |
| 2023 | 부석순 | 파이팅 해야지 | mBXBOLG06Wc | HYBE LABELS |
| 2024 | aespa (에스파) | Supernova | phuiiNCxRMg | SMTOWN |
| 2024 | TWS (투어스) | 첫 만남은 계획대로 되지 않아 | hVAc1Vf2ITU | HYBE LABELS |
| 2024 | (여자)아이들 | 나는 아픈 건 딱 질색이니까 | ATK7gAaZTOM | i-dle (아이들) |
| 2024 | 아이유 | Love wins all | JleoAppaxi0 | 이지금 [IU Official] |
| 2024 | ILLIT (아일릿) | Magnetic | Vk5-c_v4gMU | HYBE LABELS |
| 2024 | 비비 | 밤양갱 | smdmEhkIRVc | BIBI |
| 2024 | QWER | 고민중독 | phsDrsw-tzc | 1theK (원더케이) |
| 2024 | NewJeans (뉴진스) | How Sweet | Q3K0TOvTOno | HYBE LABELS |
| 2024 | ROSÉ, Bruno Mars | APT. | ekr2nIex040 | ROSÉ |
| 2024 | DAY6 (데이식스) | HAPPY | l-H4QHLC-Uc | DAY6 - Topic |
| 2025 | HUNTR/X | Golden | yebNIHKAC4A | Sony Pictures Animation |
| 2025 | Saja Boys | Soda Pop | hAyPTJFgFEs | Netflix K-Content |
| 2025 | IVE (아이브) | REBEL HEART | g36q0ZLvygQ | STARSHIP |
| 2025 | JENNIE | like JENNIE | JSFG-IE8n_c | JennieRubyJaneVEVO |
| 2025 | BLACKPINK | 뛰어 (JUMP) | CgCVZdcKcqY | BLACKPINK |
| 2025 | ALLDAY PROJECT | FAMOUS | VjvzYjU1mY0 | THEBLACKLABEL |
| 2025 | BOYNEXTDOOR | 오늘만 I LOVE YOU | B4mLKcVIERs | HYBE LABELS |
| 2025 | 10CM | 너에게 닿기를 | Ry1RrIVyl1M | 1theK (원더케이) |
| 2025 | aespa (에스파) | Dirty Work | M2WTUoy4y6E | SMTOWN |
| 2025 | G-DRAGON | TOO BAD | o9DhvbqYzns | OfficialGDRAGON |
| 2026 | 화사 | Good Goodbye | Qe8fa4b5xNU | HWASA |
| 2026 | KiiiKiii | 404 (New Era) | zhHB4dZTChw | STARSHIP |
| 2026 | IVE (아이브) | BANG BANG | 9qkpcLK422o | STARSHIP |
| 2026 | BTS (방탄소년단) | SWIM | b4iVv91Z6lY | HYBE LABELS |
| 2026 | AKMU (악뮤) | 기쁨, 슬픔, 아름다운 마음 | SNn_H_Q2moo | AKMU |
| 2026 | AKMU (악뮤) | 소문의 낙원 | D54StAZFUrc | AKMU |
| 2026 | CORTIS (코르티스) | REDRED | U6BDbXIah-Y | HYBE LABELS |
| 2026 | I.O.I | 갑자기 | Jxgbfc89hNI | STONE MUSIC |
| 2026 | Hearts2Hearts | RUDE! | F7sGJVUrkjQ | SMTOWN |
| 2026 | 소연 | 퇴사할게여 | 7mDDM0eBWR0 | i-dle (아이들) |

music.json: 650 → 690곡. data/index.json 개수 동기화 완료.
카테고리 소개 글에는 곡 수 표기가 없어 수정할 곳이 없었다.
