# 퀴즈 게임 모음

노래 맞추기, 노래 믹스, 영화·드라마 맞추기, 인물 맞추기, 이어 말하기, 초성 게임,
스피드 게임, 라이어 게임, 절대음감, 빙고를 모은 정적 웹앱입니다.

2022년 Nuxt 2 버전(문제 데이터가 `dummy/data.ts` 한 파일에 하드코딩)을
2026년에 Astro(정적 생성) + Vue 아일랜드로 전면 재작성했습니다.
문제 데이터는 `public/data/*.json` 으로 분리되어 fetch로 불러오고,
죽은 YouTube/SoundCloud 링크는 `status` 필드로 표시해 출제에서 제외합니다.

## 개발

```bash
npm install
npm run dev        # 개발 서버
npm run build      # 정적 빌드 (dist/)
npm run check      # astro check + vue-tsc 타입체크
```

## 커밋/푸시 전 자가검증 (필수)

```bash
npm run verify        # 전체: 데이터/시크릿/위험 패턴/바이너리/도메인 + 타입체크 + 빌드 + npm audit
npm run verify:fast   # 빠른 검증만
```

- 검증이 실패하면 커밋/푸시하지 않습니다. 실패 항목을 고치거나, 못 고치면 이유와 위험도를 기록합니다.
- GitHub Actions(`.github/workflows/verify.yml`)가 push/PR마다 같은 검증을 실행합니다.
- 로컬 pre-push 훅을 강제하고 싶으면 `node scripts/install-hooks.mjs` 를 실행하세요(선택).

## 데이터 유지보수

```bash
npm run audit:videos                 # YouTube/SoundCloud 전수 점검, status 갱신, 죽은 목록 작성
node scripts/audit-videos.mjs --dry-run --limit 10   # 일부만 시험 점검
```

- 점검 결과와 죽은 항목: `docs/audit/dead-videos.md`
- 죽은 곡을 교체하려면 `public/data/music.json` 등에서 `youtubeId`를 바꾸고 다시 점검합니다.
- 레거시 데이터에서 다시 추출: `npm run extract -- --legacy <dummy/data.ts 경로> --youtube-audit docs/audit/youtube-audit.json --soundcloud-audit docs/audit/soundcloud-audit.json`

## 배포

정적 사이트라 Cloudflare Pages / GitHub Pages 어디에나 올릴 수 있습니다.
도메인이 정해지면 `astro.config.mjs`에 `site`(와 필요하면 `base`)를 설정하세요.
광고 코드는 넣지 않은 상태이며, `src/components/AdSlot.astro` 자리에 승인 후 직접 넣습니다.
