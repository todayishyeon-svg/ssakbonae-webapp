// app/.env의 VITE_FIREBASE_PROJECT_ID를 읽어 저장소 맨 위에 .firebaserc를 만든다 (firebase deploy가 고를 프로젝트).
// 사용: app/ 폴더에서  npm run firebase:use
// .firebaserc에는 프로젝트 ID만 들어가고 키는 들어가지 않는다. 사람마다 다를 수 있어 git에는 올리지 않는다(.gitignore).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(appDir, '.env');
const rcPath = resolve(appDir, '..', '.firebaserc');

if (!existsSync(envPath)) {
  console.error('app/.env 파일이 없어요. README "3. .env 만들기"를 먼저 해 주세요.');
  process.exit(1);
}

const line = readFileSync(envPath, 'utf8')
  .split(/\r?\n/)
  .find((l) => /^\s*VITE_FIREBASE_PROJECT_ID\s*=/.test(l));
const projectId = (line || '').split('=').slice(1).join('=').replace(/\s+#.*$/, '').trim().replace(/^['"]|['"]$/g, ''); // 뒤에 붙은 # 메모는 뺀다

if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
  console.error('app/.env의 VITE_FIREBASE_PROJECT_ID가 비어 있거나 프로젝트 ID 모양이 아니에요. Firebase 콘솔 > 프로젝트 설정에서 "프로젝트 ID"를 확인해 주세요.');
  process.exit(1);
}

writeFileSync(rcPath, `${JSON.stringify({ projects: { default: projectId } }, null, 2)}\n`);
console.log(`.firebaserc를 만들었어요: 기본 프로젝트 = ${projectId}`);
