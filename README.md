# 싹보내 (SsakBonae)

50~60대 농가가 고객·상품·주문·송장을 휴대폰 하나로 관리하는 반응형 웹앱이에요.
요구사항은 [docs/PRD.md](docs/PRD.md), 개발 규칙은 [CLAUDE.md](CLAUDE.md)에 있어요.

앱 코드는 `app/` 폴더에 있어요. 아래 명령은 모두 `app/` 폴더에서 실행해요.

## 1. 준비물

- [Node.js](https://nodejs.org/ko) 20 이상 (설치 후 터미널에서 `node -v`로 확인)
- Firebase 프로젝트 (Firebase 콘솔에서 웹 앱을 하나 등록해 두세요)

## 2. 설치

```bash
cd app
npm install
```

## 3. .env 만들기

Firebase 설정값은 코드에 쓰지 않고 `app/.env` 파일에만 넣어요. 이 파일은 git에 올라가지 않아요.

1. `app/.env.example`을 복사해 같은 폴더에 `.env`라는 이름으로 저장해요.
   - 맥·리눅스·Git Bash: `cp .env.example .env`
   - 윈도우 PowerShell: `Copy-Item .env.example .env`
2. [Firebase 콘솔](https://console.firebase.google.com) > 프로젝트 설정(톱니바퀴) > 일반 > **내 앱** > SDK 설정 및 구성에서 `firebaseConfig` 값을 찾아요.
3. `.env`의 빈칸을 아래처럼 채워요. 따옴표는 넣지 않아요.

   | .env 이름 | firebaseConfig 값 |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `VITE_FIREBASE_PROJECT_ID` | `projectId` |
   | `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `VITE_FIREBASE_APP_ID` | `appId` |

값이 하나라도 비어 있으면 앱을 열었을 때 "Firebase 설정값이 없어요" 화면과 함께 비어 있는 이름이 보여요.

## 4. 실행

```bash
npm run dev
```

- 이 컴퓨터에서: http://localhost:5173
- 같은 와이파이의 휴대폰에서: 터미널에 나오는 `Network:` 주소
- `.env`를 고쳤다면 `Ctrl + C`로 끄고 `npm run dev`로 다시 켜야 바뀐 값이 적용돼요.

## 5. 그 밖의 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run build` | 배포용 파일을 `app/dist/`에 만들어요 |
| `npm run preview` | 만든 배포용 파일을 미리 열어 봐요 (http://localhost:4173) |
| `npm test` | 단위 테스트를 돌려요 |
| `npm run test:rules` | Firestore 에뮬레이터로 보안 규칙을 시험해요 (Java 21 필요, 끝나면 `app/firestore-debug.log`는 지워도 돼요) |
| `npm run firebase:use` | `.env`의 프로젝트 ID로 저장소 맨 위에 `.firebaserc`를 만들어요 |

## 6. 배포 (Firebase Hosting)

배포 설정은 저장소 맨 위의 `firebase.json`에 있어요.

- 배포하는 폴더는 `app/dist`예요(`npm run build` 결과).
- 모든 주소를 `index.html`로 보내요. 그래서 `/orders/new` 같은 주소를 새로고침해도 화면이 떠요.
- 캐시 규칙:
  - 화면 주소·`index.html`·`sw.js`·`manifest.webmanifest`는 매번 새 버전을 확인해요(`no-cache`).
  - 이름에 해시가 붙은 `assets/`와 `workbox-*.js`는 1년 동안 저장해요.
  - 아이콘은 하루, 예시 파일은 한 시간 동안 저장해요.

### .firebaserc 만들기 (배포할 프로젝트 고르기)

`firebase deploy`는 저장소 맨 위의 `.firebaserc`에 적힌 프로젝트로 배포해요. 이 파일은 사람마다 다를 수 있어서 git에 올리지 않아요(`.gitignore`). 프로젝트 ID는 `app/.env`의 `VITE_FIREBASE_PROJECT_ID`와 꼭 같아야 해요. 다르면 앱은 A 프로젝트를 보는데 배포는 B 프로젝트로 가요.

```bash
cd app
npm run firebase:use     # .env의 VITE_FIREBASE_PROJECT_ID를 읽어 ../.firebaserc를 만들어요
```

손으로 만들려면 저장소 맨 위에 `.firebaserc`를 만들고 아래처럼 적어요. 프로젝트 ID 자리에는 `.env`의 `VITE_FIREBASE_PROJECT_ID` 값을 그대로 넣어요. 키(`apiKey` 등)는 넣지 않아요.

```json
{ "projects": { "default": "여기에-프로젝트-ID" } }
```

### 배포 체크리스트

처음 배포할 때 위에서부터 차례로 해요.

1. **Firebase 로그인**
   - `app/` 폴더에서 `npx firebase login`을 실행해요. 브라우저가 열리면 프로젝트 주인 Google 계정으로 로그인해요.
   - `npx firebase projects:list`에 내 프로젝트가 보이면 된 거예요.
2. **프로젝트 맞추기**
   - `npm run firebase:use`를 실행해요.
   - `npx firebase use`에 `.env`와 같은 프로젝트 ID가 나오는지 확인해요.
3. **규칙·색인 먼저 배포**
   - 화면보다 먼저 올려야, 새 화면이 쓰는 색인과 "본인만 읽기·쓰기" 규칙이 준비된 상태에서 사람들이 접속해요.
   - 명령은 `npx firebase deploy --only firestore:rules,firestore:indexes`예요.
   - 색인은 만드는 데 몇 분 걸려요. Firebase 콘솔 > Firestore > 색인에서 "사용 설정됨"이 될 때까지 기다려요.
4. **빌드하고 화면 배포**
   - `npm run build`를 한 다음 `npx firebase deploy --only hosting`을 실행해요.
   - 끝나면 `Hosting URL: https://프로젝트ID.web.app`이 나와요.
5. **Authentication > 승인된 도메인에 배포 주소 추가**
   - Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 `프로젝트ID.web.app`, `프로젝트ID.firebaseapp.com`, 쓸 도메인이 있는지 확인하고 없으면 추가해요.
   - 없으면 Google 로그인이 "승인되지 않은 도메인" 오류로 막혀요.
   - 휴대폰에서 로그인 창이 아니라 페이지 이동(redirect) 방식으로 로그인하려면, `.env`(와 GitHub Secrets)의 `VITE_FIREBASE_AUTH_DOMAIN`을 실제 배포 주소(예: `프로젝트ID.web.app`)로 맞춰야 해요.
6. **GitHub Secrets 등록 (자동 배포를 쓸 때)**
   - GitHub 저장소 > Settings > Secrets and variables > Actions > **New repository secret**에서 아래 7개를 하나씩 등록해요. 이름은 그대로, 값은 따옴표 없이 넣어요.

   | Secret 이름 | 값 |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` ~ `VITE_FIREBASE_APP_ID` (6개) | `app/.env`의 같은 이름 값 |
   | `FIREBASE_SERVICE_ACCOUNT` | 서비스 계정 키 JSON 파일 내용 전체 |

   - 서비스 계정 키 만드는 법:
     1. [Google Cloud 콘솔](https://console.cloud.google.com) > IAM 및 관리자 > 서비스 계정 > 서비스 계정 만들기로 계정을 만들어요(예: `github-deploy`).
     2. 아래 역할을 줘요.
        - Firebase Hosting 관리자 (`roles/firebasehosting.admin`)
        - Firebase Rules 관리자 (`roles/firebaserules.admin`)
        - Cloud Datastore 색인 관리자 (`roles/datastore.indexAdmin`)
        - API 키 뷰어 (`roles/serviceusage.apiKeysViewer`)
        - 서비스 사용량 소비자 (`roles/serviceusage.serviceUsageConsumer`)
        - 역할 이름이 화면에서 조금 다르게 보이면 괄호 안의 영문 ID로 검색해요.
     3. 그 계정 > 키 > 키 추가 > JSON으로 파일을 받아요.
     4. 받은 파일을 메모장으로 열어 전체를 복사해 Secret 값에 붙여 넣어요.
   - 받은 JSON 파일은 등록한 뒤 컴퓨터에서 지우고, 저장소에는 절대 넣지 않아요.
   - 등록하면 `main`에 push할 때마다 `.github/workflows/deploy.yml`이 아래 순서로 자동 실행돼요. 진행 상황은 GitHub의 Actions 탭에서 볼 수 있어요.
     1. 설치(`npm ci`)
     2. 단위 테스트
     3. 보안 규칙 시험
     4. 빌드
     5. 규칙·색인 배포
     6. 화면 배포
   - 비밀값이 하나라도 빠져 있으면 처음 단계에서 빠진 이름을 알려 주고 멈춰요.
7. **예산 알림 설정**
   - 무료 요금제(Spark)는 한도(하루 읽기 5만, 쓰기 2만, 저장 1GiB)를 넘으면 그날만 멈추고 돈이 나가지 않아요.
   - 종량제(Blaze)로 바꿨다면 꼭 예산 알림을 걸어요.
     1. [Google Cloud 콘솔](https://console.cloud.google.com) > 결제 > 예산 및 알림 > 예산 만들기로 가요.
     2. 이 프로젝트를 고르고, 금액(예: 월 1만 원)을 정해요.
     3. 50%·90%·100%에서 이메일 알림을 받게 해요.
   - 알림만 보내고 자동으로 멈추지는 않으니, 메일이 오면 Firebase 콘솔 > 사용량 및 결제를 확인해요.
8. **배포 뒤 확인**
   - 배포 주소를 휴대폰 크롬·사파리로 열어 Google 로그인 → 주문 등록 → 새로고침을 해 봐요.
   - 다른 Google 계정으로 로그인하면 내 데이터가 보이지 않아야 해요.

## 지금 상태

- 화면 16개(모바일·태블릿·PC)가 Google 로그인과 Firestore에 연결돼 있어요.
- 홈 화면에 추가(PWA), 전체 백업(.xlsx)이 돼요.
- 자세한 내용은 [CLAUDE.md](CLAUDE.md)의 "현재 상태"를 보세요.
