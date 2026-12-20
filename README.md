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
| `npm run build` | 배포용 파일을 `dist/`에 만들어요 |
| `npm run preview` | 만든 배포용 파일을 미리 열어 봐요 |
| `npm test` | 단위 테스트를 돌려요 |

## 지금 상태

- 화면 16개(모바일·태블릿·PC)는 디자인 시안대로 만들어져 있어요.
- Google 로그인과 Firestore 저장은 다음 단계에서 연결해요. 그 전까지 로그인은 시험용이고, 목록은 비어 있으며, 저장하면 "아직 저장소를 연결하지 않았어요" 안내가 떠요.
