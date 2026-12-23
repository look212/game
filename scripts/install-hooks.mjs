// 선택 사항: 로컬 pre-push 훅을 설치해 push 전에 자가검증을 강제한다.
// 강제 설치가 아니며, 원할 때만 `node scripts/install-hooks.mjs` 로 실행한다.
import fs from 'node:fs';
import path from 'node:path';

if (!fs.existsSync('.git')) {
  console.error('.git 폴더가 없습니다. 레포 루트에서 실행하세요.');
  process.exit(1);
}
const hookPath = path.join('.git', 'hooks', 'pre-push');
const hook = `#!/bin/sh
# push 전 자가검증 (scripts/install-hooks.mjs 로 설치됨)
echo "[pre-push] npm run verify 실행 중..."
npm run verify || {
  echo "[pre-push] 검증 실패. 고친 뒤 다시 push 하세요."
  exit 1
}
`;
if (fs.existsSync(hookPath)) {
  console.error(`이미 ${hookPath} 가 있습니다. 덮어쓰지 않았습니다.`);
  process.exit(1);
}
fs.writeFileSync(hookPath, hook, { mode: 0o755 });
console.log(`설치 완료: ${hookPath}`);
