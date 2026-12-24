# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# 싹보내 개발 규칙
- 제품: 50~60대 농가용 고객·상품·주문·송장 관리 반응형 웹앱. 요구사항은 docs/PRD.md가 기준이다.
- 스택: React 18 + Vite(JavaScript), react-router-dom v6, Firebase(Auth, Firestore, Hosting). Firebase Storage는 쓰지 않는다.
- 데이터는 Firestore에만 저장한다. localStorage에 업무 데이터(고객·상품·주문 등)를 저장하지 않는다. 입력 중인 폼 임시 저장만 sessionStorage를 허용한다.
- Firebase 설정값은 .env의 VITE_FIREBASE_* 로만 읽는다. 실제 키를 코드나 커밋에 넣지 않는다. .env는 .gitignore에 넣고 .env.example을 유지한다.
- Firebase 초기화는 src/firebase.js 한 곳에서만 하고 다른 파일은 여기서 import한다.
- 모든 데이터는 users/{uid} 아래에 저장하고, 로그인한 본인만 읽기·쓰기 한다(화면 보호 + Firestore 보안 규칙 둘 다).
- Firestore 읽기·쓰기는 src/data/ 의 함수로만 한다. 화면 컴포넌트에서 firebase/firestore를 직접 부르지 않는다.
- Firestore 요청이 실패하면 반드시 한국어 오류 메시지를 사용자에게 보여 준다(src/lib/firebaseErrors.js).
- UI: 본문 18px 이상, 버튼·체크 영역 최소 56px, 아이콘에는 한글 이름을 함께, 영어 용어 대신 쉬운 한국어, "~해요" 말투. 색·크기는 src/styles/tokens.css 변수만 쓴다.
- 반응형 구간: 모바일 0~767px, 태블릿 768~1279px, PC 1280px 이상.
- 날짜는 한국 시간(Asia/Seoul) 기준, 금액은 원 단위 정수.
- 작업 방식: 단계마다 먼저 계획을 짧게 말하고, 끝나면 바뀐 파일 목록과 직접 확인할 방법을 알려 준다. 요청하지 않은 기능은 만들지 않는다. 각 단계 끝에 git commit을 한다.

## 규칙을 읽는 법

- 위 규칙의 `src/`는 React 앱 폴더 기준이다. 실제 경로는 `app/src/`다(`app/src/firebase.js`, `app/src/data/`, `app/src/lib/firebaseErrors.js`, `app/src/styles/tokens.css`). `.env`와 `.env.example`도 `app/`에 있다.
- 위 규칙이 PRD와 다르면 위 규칙을 따른다. 예를 들어 PRD에는 "디자인 단계 localStorage → 배포 단계 Firestore", HTML 시안(`design/*.html`), TypeScript·CSS Modules 선택지가 있지만, 업무 데이터는 처음부터 Firestore에만 둔다.
- 화면의 모양은 Claude Design 시안(artifact `089daaa1-25c4-4245-931e-e1bcd925ad59`: 모바일 390, 태블릿 820, PC 1440)을 따른다. 시안에서는 주 버튼이 검정이다(PRD는 초록). 색은 tokens.css 변수로만 바꾼다.

## 현재 상태 (2026-12-22)

`app/`에 시안을 옮긴 React 앱이 있다. 16개 화면은 모두 있다. 설정 화면(S13 설정·회원등급·문자 템플릿, S16 택배사)과 고객 화면(S09 목록, S10 상세·등록·수정, 일괄 등록·백업 `/customers/bulk`), 상품 화면(S11 목록, S12 등록·수정), 주문 화면(S03 목록, S04 등록·수정, S05 상세, S15 복제, S06 카페24 가져오기), 송장 화면(S07 송장 파일 내보내기, S08 운송장번호 일괄 입력), 오늘 현황(S02 대시보드)이 Firestore에 연결됐다.

- **저장소:**
  - `data/repository.js`: 진짜 Firestore 계층이다. 로그인한 uid의 `users/{uid}/{customers|products|orders|grades|couriers}`만 다룬다.
    - 함수: `newId(col)`(저장 전 문서 번호), `listOnce(query)`, `get(col,id)`, `add(col,data)`(id 반환, createdAt·updatedAt 서버 시각), `update(col,id,patch)`(updatedAt), `remove(col,id)`, `subscribe(query,onData,onError)`, `count(query)`(서버에서 개수, 온라인 필요), `batchWrite([{type:'set'|'update'|'delete', col, id, data, inc}])`(update의 `inc:{필드:수}`는 increment, 500건씩 차례로 commit, 지우기는 맨 끝에), `getProfile`·`updateProfile(patch)`(merge)·`subscribeProfile`(users/{uid} 문서).
    - query는 `'orders'` 또는 `{col, where:[[f,op,v]], orderBy:[[f,'desc']], limit}`이다.
    - 로그인 전이면 요청하지 않고 code `unauthenticated` 오류를 낸다. 다섯 컬렉션 밖이면 `invalid-argument`다.
    - 오프라인이면 쓰기는 서버 응답을 기다리지 않는다. 나중에 거절되면 `ssakbonae:sync-error` 이벤트가 오고, `Feedback.jsx`가 토스트로 보여 준다.
  - `data/orderStore.js`: 주문 쓰기. `saveOrder({doc, prev, newCustomer, orders, customers})`는 주문 + 고객 누적값(totalAmount·orderCount는 `inc`로 차이만큼, lastOrderDate는 남은 주문에서 다시)을 writeBatch 한 번에, 새 고객 등록(ORD-09)도 같은 batch에. `alsoCustomer`는 주문과 별개로 같은 batch에 등록할 고객(복제 화면의 받는 사람, 누적값 0). `deleteOrders`·`patchOrders`는 되돌리기 함수를 돌려준다. 지운 고객은 건너뛴다.
  - `data/DataContext.jsx`: 로그인한 동안 5개 컬렉션과 `users/{uid}`를 구독해 `{orders, customers, products, grades, couriers, settings, loading, error, retry, actions}`를 준다. 주문 목록은 따로 `useOrderList`가 orderDate 범위 쿼리(`orderRangeQuery`)로 구독한다.
- **화면에서 쓰는 도구:**
  - `lib/useProfile.js`: `useProfile()` → `{profile:{farmName, ownerPhone, address, fontScale, smsTemplates, lastCustomerBackupAt}, loading, error, retry}`(빈 칸은 기본값). 글씨 크기는 `applyFontScale()`이 html font-size를 바꾸고, `AppLayout`의 `FontScaleSync`가 로그인 동안 적용한다.
  - `components/SmsButton.jsx`: 휴대폰은 `sms:` 링크, PC는 "문자 내용 복사" 버튼(`lib/sms.js`의 `canOpenSms`·`sendSms`).
  - 조사는 `lib/format.js`의 `josa(word, '을/를')`로 붙인다.
  - `components/AddressField.jsx`: 주소 입력 공통 부품(`value={zipcode,address,addressDetail}`, `onChange(patch)`, `required`). [주소 검색]은 react-daum-postcode(모바일 전체 화면 레이어, 넓은 화면은 가운데 창), 우편번호·기본주소는 읽기 전용, 검색 뒤 상세주소로 커서, [상세주소 없음]은 '없음'을 넣는다. 주문 화면은 아직 `AddressSearch.jsx`의 `AddressFields`(같은 부품을 감싼 예전 이름)를 쓴다.
  - `lib/customers.js`: 고객 문서 만들기(`toCustomerDoc`: phoneDigits·searchText, 새 고객은 누적값 0), 검사, 같은 연락처 찾기, 검색(`matchCustomer`), 정렬, 등급 배지. 고객 화면 데이터는 `pages/customers/CustomerParts.jsx`의 `useCustomerData()`.
  - `lib/customerCsv.js`: 고객 파일(양식·올리기·백업이 같은 10개 열). 열 이름 별칭(`CUSTOMER_ALIASES`), 줄 검사 `parseCustomerRow`(앞자리 0 복구, 날짜 여러 모양, 없는 등급 → 기본 등급 경고), `classifyCustomerFile`(new/exist/error, 파일 안 중복은 아래 줄 오류), `importOps(rows, 'skip'|'overwrite')`(덮어쓰기는 파일에 값이 있는 칸만), `backupRows`. 화면은 400건씩 `batchWrite`하고 진행률을 보여 준다. 백업 날짜는 `users/{uid}.lastCustomerBackupAt`.
  - `lib/products.js`: 상품 가격 칸(`priceInput`, 0 이상 정수), 검사, 문서(`toProductDoc`: searchText), 검색(`matchProduct`: 상품명·규격, 띄어쓰기 무시), 정렬(판매중 먼저 가나다, 판매중지는 아래). 화면 부품은 `pages/products/ProductParts.jsx`(`useProductData`, 등록·수정 칸과 버튼을 주는 `useProductEditor`). PC는 `/products/:id`에서 표 + 오른쪽 수정 패널, 휴대폰·태블릿은 `/products/:id/edit`로 보낸다.
  - `lib/orders.js`: 주문 폼 검사 `validateOrderForm`, 문서 `toOrderDoc(form, customerId)`(받는 사람=주문자면 주문자 값, totalAmount 계산, searchText), `customerDeltas`·`lastOrderDateAfter`, `needsAddressCheck`(카페24 + 상세주소 "카페24 원본" → 노란 "주소 확인"), 배송비 `feeValue`(빈칸 = 0, 0 이상 정수)·`feeText`(0원 "무료배송", 아니면 "배송비 4,000원" — 목록 카드·PC 표·상세에 표시, 주문 폼은 0원이면 칸 옆 "무료배송"), `courierOptions`(기본 택배사 먼저). 주문 상태 버튼은 `features/orders/orderActions.js`(5초 되돌리기 + 한국어 오류 토스트).
  - `features/orders/cloneOrder.js`: 주문 복제(PRD 7-10). `makeCloneDraft(src)`(주문자·상품·배송비·총금액만 structuredClone, 나머지는 처음 값, 입금자명은 원본, `copiedFrom`), `cloneOrderDoc`, `validateCloneReceiver`, `saveOneClone`(saveOrder로 저장), `cancelClone`(deleteOrders). 화면은 `pages/orders/OrderClone.jsx`, [바꾸기]는 `/orders/new?copy=원본id`(일반 폼, 새 주문으로 저장). 상세의 원본 링크는 `OrderParts.jsx`의 `CopiedFrom`, 목록·표의 [복제]는 `CloneButton`.
  - `lib/cafe24Parser.js`: 카페24 파일(PRD 7-5 임시 양식). 양식이 바뀌면 `CAFE24_ALIASES`(싹보내 칸 → 열 이름 후보)만 고친다. `autoMap(headers, saved)`, `mappingComplete`·`mappingToSave`(못 고른 열은 `IGNORE`로 저장 → 다음엔 ②칸 맞추기를 건너뜀), `rowsToOrders`(주문번호로 묶기, 판매가×수량, totalAmount는 총 결제금액 한 번만·없으면 상품 합계+배송비, 배송비·총 결제금액은 숫자가 있는 첫 줄 값(배송비 칸이 없거나 비면 0원, '-'는 빈칸으로 봄), `ignoredKnownColumns`(예전에 '가져오지 않기'로 저장됐지만 지금 사전으로 알아보는 열 → ③에서 칸 다시 맞추기 안내, 저절로 바꾸지 않음), 주소가 한 칸이면 상세주소 "카페24 원본", 입금자명 없으면 주문자), `splitDuplicates`, `orderProblem`. 저장은 `orderStore.importCafe24Orders`(주문 200건 + 고객 쓰기 ≤ 400씩 batch, 입금완료·source cafe24, 주문자 연락처로 고객 연결·없으면 새 고객, 누적값). 예시 파일은 `app/public/samples/sample-cafe24-orders.csv`(화면 [예시 파일 받기]).
  - `lib/invoiceFormats.js`: 송장 양식(PRD 7-6). `INVOICE_FORMATS`(기본·CJ대한통운·우체국·한진·롯데·로젠, 택배사 양식은 실제 양식을 받기 전까지 기본과 같음 — TODO) 각각 `columns: [[제목, 키]]`, 키 → 값은 `COLUMN_VALUES`. 주소는 `joinAddress`(기본 + 공백 + 상세, '없음'·'카페24 원본' 제외), 상세주소 열이 따로 있는 양식은 `receiverAddressBase`·`receiverAddressDetail` 키. `invoiceCsv`(UTF-8 BOM), `invoiceFileName`(싹보내_송장_{양식}_YYYYMMDD), `formatForCourier`(기본 택배사로 처음 양식). 화면은 `pages/orders/ExportLabels.jsx`(받은 뒤 "발송완료로 바꿀까요?"는 `ConfirmDialog`의 `focusCancel`로 기본 아니요).
  - `lib/trackingFile.js`: 택배사가 돌려준 파일로 운송장 채우기(SHP-04). `TRACKING_FILE_ALIASES` + 열 이름 패턴, `matchTrackingRows(rows, unsent)` → `{matched, unmatched(줄·이유), missing}`. 받는분 연락처(앞자리 0 복구) + 이름(띄어쓰기 무시)으로 찾고, 같은 분 여러 주문은 차례로. 화면은 `pages/orders/TrackingBatch.jsx`(저장 = 발송완료, 5초 되돌리기, 저장 후 발송 안내 문자 목록).
  - `lib/stats.js`: 대시보드(PRD 7-8). `periodRange(period, today)`(오늘·월요일 시작 주·달, 한국 날짜), `prevRange`(어제·지난주·지난달 = 이번 기간 첫날의 하루 전이 든 기간), `periodText`, `summarize(orders)`(8개 수치 + 기간 안 구매금액 순 `topCustomers` TOP 10, 고객 id 또는 주문자 연락처로 묶음), `compare`·`deltaText`(DSH-07 "어제보다 +3건"), `dashboard(orders, period, today)`. 홈(`pages/Home.jsx`)은 `orderRangeQuery(이전 기간 첫날, 이번 기간 끝날)` 하나를 구독해 나눠 계산하고, 카드를 누르면 `/orders?period=&tab=`로 간다. 100만 원 넘는 금액은 `.stat .v.money.long`이 카드 폭에 맞춰 줄인다.
  - `lib/useCollection.js`: `useCollection(query)` → `{data, loading, error, fromCache, retry}`. 오류가 나면 `components/ErrorBanner.jsx`(빨간 띠 + [다시 불러오기])를 보여 준다.
  - 오류 점검: Firestore 오류를 받는 곳(`useCollection`·`useProfile`·`DataContext` onError, `useFirestoreAction`, `Feedback`의 sync-error·처리 안 된 Firebase 오류)은 모두 한국어로 보여 주고 `lib/authLost.js`의 `reportIfAuthLost(error)`를 부른다(unauthenticated·auth/user-token-expired 등 → AuthProvider가 토큰을 새로 받아 보고 안 되면 로그아웃).
  - 설정 > [오류 메시지 시험](`pages/settings/ErrorTester.jsx`, `data/devErrorProbe.js`): `import.meta.env.DEV`일 때만 lazy import라 배포 빌드에 없다. permission-denied는 남의 `users/` 문서를 실제로 읽고, unavailable·resource-exhausted는 `FirestoreError`를 만든다. 문서 id를 `__…__`로 쓰면 invalid-argument가 난다.
  - `lib/useFirestoreAction.js`: `run(task, {success})` → `{ok, result}`, 그리고 `busy`. `success`는 문구나 `(result) => 문구`. 성공·실패·오프라인 토스트를 띄우고 두 번 눌러도 한 번만 실행한다. 실패해도 입력값은 건드리지 않는다.
  - `components/OfflineBanner.jsx`(`AppLayout`에 있음): 끊기면 맨 위에 고정 띠를 띄운다. 띠 높이는 `--offline-h`로 알려 머리글을 아래로 민다.
- **로그인:** Google 로그인(Firebase Auth)이 된다.
  - `app/AuthProvider.jsx`: `useAuth()` → `{user:{uid,name,email,photoURL}, loading, signIn(mode), signOut, authError, setup, retrySetup}`. 로그인 화면은 `preferredSignInMode()`를 쓴다: 터치 휴대폰·태블릿이고 앱 주소가 `authDomain`과 같을 때(`canUseRedirect()`)만 redirect, 그 밖(PC, localhost 개발 서버 등)은 popup. 팝업이 막히면 redirect가 되는 주소에서만 redirect로 다시 한다.
  - 로그인 안전장치(`lib/authMode.js`): `VITE_AUTH_MODE=popup`이면 모든 기기에서 popup. redirect 전에 sessionStorage에 표시를 남기고, 돌아와서 `getRedirectResult`가 오류이거나 user가 없으면 그 탭은 다음부터 popup으로 하고 로그인 화면에 "로그인이 끝나지 않았어요"(`redirectFallback`)를 보여 준다. 팝업은 사용자가 눌러야 열리므로 자동으로 띄우지 않는다. sessionStorage가 막히면 실패 표시는 메모리에 둔다.
  - `app/ProtectedRoute.jsx`: 로그인 전이면 `/login?next=원래주소`로 보낸다.
  - 로그인 풀림: 이 탭에서 [로그아웃]을 누르지 않았는데 user가 null이 되면(다른 탭 로그아웃, 토큰 갱신 실패) `useAuth().sessionExpired`가 켜지고, 로그인 화면(`SessionExpiredNotice`)이 "로그인이 풀렸어요"를 보여 준다. 다시 로그인하면 꺼진다. `GuestOnly`는 로그인한 채 `/login`에 오면 `next`(없으면 `/`)로 보낸다.
  - 로그인하면 `data/userSetup.js`의 `ensureUserSetup()`이 `users/{uid}`가 없을 때만 writeBatch 한 번으로 문서·등급 2개(`g-basic` 일반회원 isDefault, `g-regular` 정회원)·택배사 5곳(`cr-cj` 등, CJ isDefault)을 만든다. 15초 안에 끝나지 않거나 실패하면 오류 화면과 [다시 시도]를 보여 준다.
  - 인앱 브라우저(`lib/inAppBrowser.js`)는 로그인 버튼 대신 안내와 [주소 복사]를 보여 준다.
  - 오류 문구는 `lib/firebaseErrors.js`의 `toKoreanMessage(error)`로 만든다(모르는 코드는 "(오류 코드: …)"를 붙인다). `popup-closed-by-user`는 알리지 않는다.
- **Firebase:** `app/src/firebase.js`가 `.env`의 `VITE_FIREBASE_*` 6개로 초기화하고 `app`, `auth`, `googleProvider`, `db`(persistentLocalCache + 여러 탭)를 내보낸다. 값이 비면 `firebaseConfigError`를 내보내고, `app/App.jsx`가 안내 화면을 보여 준다.
- **설치만 하고 아직 안 쓰는 패키지:** `dayjs`(날짜는 아직 `lib/format.js`가 직접 계산), `react-daum-postcode`(주소 검색은 아직 `components/AddressSearch.jsx`가 스크립트를 직접 불러옴).
- **Firebase 설정 파일(저장소 맨 위):** `firestore.rules`, `firestore.indexes.json`, `firebase.json`(hosting은 `app/dist`, 모든 주소 → `/index.html` rewrite, 에뮬레이터 firestore 8080). 규칙은 2026-12-22에 실제 프로젝트에 배포했다(남의 `users/` 문서 읽기 거부 확인). 호스팅은 아직 배포하지 않았다.
  - 캐시 헤더는 순서대로 덮어쓴다: `**` no-cache(화면 주소·index.html·sw.js·manifest) → `/assets/**`·`/workbox-*.js` 1년 immutable → png·ico 하루 → `/samples/**` 한 시간.
  - 윈도우의 Hosting 에뮬레이터(superstatic의 glob-slasher가 `/`를 `\`로 바꿈)는 사용자 헤더를 하나도 붙이지 않는다. rewrite는 되니 헤더는 배포 뒤 `curl -I`로 확인한다.
  - `.firebaserc`는 git에 올리지 않는다(`.gitignore`). `app/`에서 `npm run firebase:use`(`scripts/write-firebaserc.mjs`)가 `.env`의 `VITE_FIREBASE_PROJECT_ID`로 만든다.
  - 규칙 검사: 고객은 이름(빈칸만 X)과 `phoneDigits`, 주문은 `receiverZip` 숫자 5자리·`receiverAddress`·`receiverAddressDetail`(빈칸만 X)·`shipStatus`(unsent|sent)·정수 `totalAmount` ≥ 0·`shippingFee`(있으면 정수 ≥ 0, 없는 예전 주문은 허용). update도 고친 뒤 문서 전체를 검사한다. 앱 검사(`validateOrderForm`, 카페24 `orderProblem`·`REQUIRED_FIELDS`의 receiverZip)도 같게 맞춘다.
- **홈 화면에 추가(PWA):** `vite.config.js`의 `VitePWA`(이름·짧은 이름 싹보내, theme #15803D, background #F7F6F1, standalone, registerType 'prompt').
  - 서비스 워커는 앱 파일만 미리 저장한다(`runtimeCaching: []`, googleapis 요청은 캐시하지 않음 — Firestore는 자체 오프라인 저장을 씀). `samples/`는 빼고, 주소창 이동은 `index.html`로. manifest·아이콘이 두 번 들어가지 않게 `includeManifestIcons: false`, globPatterns에 webmanifest 없음(17개).
  - 새 버전: `components/UpdatePrompt.jsx`가 `virtual:pwa-register/react`로 "새 버전이 있어요 [새로고침]" 토스트(`duration: null`, 안 닫힘)를 띄우고 한 시간마다 확인한다. 개발 서버에서는 서비스 워커가 없으니 `npm run build` + `npm run preview`로 확인한다.
  - 아이콘: `node scripts/make-icons.mjs`(sharp)가 `image/log/ssakbonae-logo-1.png`(세로 로고, `docs/brand/logo-vertical.png`는 없음)에서 상자 심벌을 잘라 `public/`에 pwa-192·512·maskable-512, apple-touch-icon 180, favicon.ico(32)·favicon-48을 만든다. 원본은 건드리지 않는다.
  - 빌드는 `manualChunks`(xlsx·firestore·firebase·react·vendor)로 나눠 경고 없이 끝나야 한다.
- **전체 백업:** 설정 > 데이터 백업 `lib/fullBackup.js` → `싹보내_전체백업_YYYYMMDD.xlsx`(시트 고객·상품·주문, 고객 시트는 `customerCsv`의 10개 열). 받으면 `lastCustomerBackupAt`도 오늘로.
- **접근성(2026-12-22 점검):** 360·820·1440px(그리고 320px, 200% 확대에 해당하는 640·720px, 글씨 156%)에서 모든 화면에 가로 스크롤 없음, 누르는 곳 56px 이상, 글자 대비 4.5:1 이상, 아이콘만 있는 버튼 없음, 라벨 연결됨.
  - 발송·입금·기본 택배사 색(`--color-ship`·`--color-paid`·`--color-accent`)은 시안 색을 흰 글자 대비 4.5:1이 되게 조금 어둡게 했다.
  - `.btn`은 글자가 줄을 바꿀 수 있고(`white-space: normal`), `.row-btns`·`.ocard-tgs`·홈 숫자 카드는 글씨가 커지면 아래 줄로 내려간다. 홈 영수증 카드는 좁아지면(`@container` 17rem) 꾸밈 띠를 숨긴다.
  - 창(`BottomSheet`·`ConfirmDialog`·모바일 주소 검색)은 `lib/useFocusTrap.js`로 열리면 안쪽으로 포커스, Tab은 창 안에서만, 닫히면 연 버튼으로 돌아간다. 창 위에 창이 열리면 맨 위 창만 Tab을 맡는다(모듈 안 `stack`). 주문 등록은 마우스 없이 Tab·Enter로 끝까지 된다(주소 검색 → 상세주소로 커서, 수량 [덜기]·[더하기]).

- 배송비 기본값은 0원(무료배송, `data/defaults.js`의 `defaultShippingFee`). 수정에서 배송비를 바꾸면 총금액이 다시 계산되고 고객 누적액은 `customerDeltas`로 차이만큼 바뀐다.

## 명령어 (`app/`에서 실행)

- `npm install`: `xlsx`는 npm이 아니라 SheetJS CDN tarball에서 받는다.
- `npm run dev`: Vite 개발 서버, 5173 포트. 설치·.env 만드는 법은 `README.md`. `host: true`라서 같은 와이파이의 휴대폰으로도 열린다. `.env`를 바꾸면 서버를 다시 켜야 한다.
- `npm run build`, `npm run preview`
- `npm run firebase:use`: `.env`의 프로젝트 ID로 저장소 맨 위 `.firebaserc`를 만든다(배포 전).
- `npm test`: Vitest. 테스트 하나만 돌리려면 `npx vitest run -t "주문번호로 묶고"`.
  - `src/lib/lib.test.js`: 카페24 파싱, 송장 CSV, 연락처, 날짜, 집계, 문자, 배송조회
  - `src/lib/format.test.js`: format.js, toKoreanMessage, josa
  - `src/lib/sms.test.js`: 치환어 채우기, PC 복사, 택배사 주소 검사
  - `src/lib/customers.test.js`: 고객 문서, 검사, 검색, 정렬
  - `src/lib/orders.test.js`: 주문 문서·검사, 고객 누적값 변화, 기간 쿼리
  - `src/features/orders/cloneOrder.test.js`: 복제 초안 깊은 복사·처음 값·받는 사람 검사
  - `src/lib/cafe24Parser.test.js`: 카페24 파일 → 주문(묶기·금액·날짜·연락처·주소·입금자명), 칸 연결 저장, 중복
  - `src/lib/invoiceFormats.test.js`: 송장 CSV(BOM·이스케이프·주소 합치기·연락처·파일 이름), 택배사 파일 맞추기
  - `src/lib/stats.test.js`: 기간(월요일·해 넘는 주·월말·윤년·이전 기간), 합계, TOP 10 정렬, 증감 문장
  - `src/lib/products.test.js`: 상품 가격 칸, 검사, 검색, 정렬
  - `src/lib/customerCsv.test.js`: 고객 파일 검사·덮어쓰기·백업, EUC-KR CSV·.xlsx 읽기
  - `tests/`(`firestore.rules.test.js` 규칙 24개, `repository.test.js`)는 에뮬레이터가 없으면 건너뛴다.
- `npm run test:rules`: Firestore 에뮬레이터를 켜서 `tests/`(보안 규칙 + repository.js)를 돌린다. 데모 프로젝트 `demo-ssakbonae`를 쓰고, 두 파일은 차례로 돈다.
  - 개발 의존성: `vite-plugin-pwa`, `sharp`(아이콘 만들기). `firebase-tools@^14`를 쓴다(최신 16은 Java 25 이상이 필요하고, 이 PC는 Java 21이다). 끝나면 `app/firestore-debug.log`가 남으니 지운다.

## 앱 구조 (`app/src`)

- 폴더: `app/`(App, routes, AuthProvider, ProtectedRoute), `pages/`(화면), `components/`(공통 부품), `layouts/`, `features/`(화면 밖 기능: `orders/`의 목록 필터·동작 훅), `data/`(저장소), `lib/`(순수 함수, `useBreakpoint`), `styles/`.
- `app/routes.jsx`: `createBrowserRouter`를 쓴다. 각 라우트 옆 주석과 각 화면 파일 첫 줄에 화면 ID(S01~S17, S17은 404)가 있다. 주소: `/orders/import-cafe24`, `/orders/export-invoice`, `/orders/tracking-input`, `/settings/grades`, `/settings/templates`, `/settings/couriers`. 라우트 `handle` 값:
  - `tab`: 모바일 하단 탭
  - `nav`: 태블릿·PC 메뉴
  - `form`: 모바일 탭바를 숨긴다
  - `split`: 태블릿·PC에서 화면이 스크롤을 직접 관리한다(목록|상세, 표+오른쪽 패널)
  - `fab`: 모바일 떠 있는 버튼. 없으면 "+ 주문", `{to, label}`이면 그 버튼, `false`면 숨김
- `layouts/AppLayout.jsx`: `useBreakpoint()`(`lib/useBreakpoint.js`, 48em·80em = 768px·1280px)로 `MobileLayout`(아래 탭 5개 + 떠 있는 버튼) / `TabletLayout`(레일 96px) / `DesktopLayout`(사이드바 240px + 위 검색줄) 중 하나를 고른다. 지금 메뉴는 초록 + 굵기 800, 나머지는 회색 600.
- `components/Page.jsx`: 모든 화면이 `<Page title back actions footer narrow>`를 쓴다. 모바일은 고정 머리글·고정 바닥 버튼, 태블릿·PC는 제목줄 버튼을 그린다. 글씨 크기는 `AppLayout`의 `FontScaleSync`가 html font-size로 적용한다.
- 문자 템플릿 키는 PRD 7-1대로 `shipped`·`payment`·`thanks`다. `{농가명}`은 `fillTemplate(tpl, order, courier, settings.farm)`이 채운다.
- `data/DataContext.jsx`의 `actions`: 주문 저장(`saveOrder`), 복제(`saveClone`·`cancelClone`), 상태 변경(`setShipped`·`setPaid`·`saveTracking`·`patchOrders`, 운송장 저장 → 발송완료), `deleteOrders`. 상태 변경·삭제는 5초 되돌리기용 `undo` 함수를 돌려준다.
- `components/ConfirmDialog.jsx`: [확인] true, [취소] false, 바깥 누르기·Esc null.
- 문자 템플릿의 치환어 바로 뒤 조사(로/으로, 을/를, 은/는, 과/와)는 `lib/sms.js`의 `fill`이 채운 말에 맞춘다.
- 공통 부품(`components/`): `Button`(primary·secondary·danger·dangerLine·quiet), `TextField`·`Field`, `SearchBar`, `Toggle`·`ShipToggle`·`PayToggle`, `StatusBadge`·`ShipBadge`·`PayBadge`, `BottomSheet`(모바일 시트, 넓은 화면은 가운데 창)·`Modal`, `ConfirmDialog`, `EmptyState`, `Spinner`. `ui.jsx`는 이들을 다시 내보내고 `Select`·`Checkbox`·`Money`·`NoMatch`·`CallSmsButtons`·`Steps`·`Section`을 둔다.
- 알림: `components/Toast.jsx`의 `ToastProvider` + `useToast()` → `success/error/info(msg, {action:{label,onClick}})`. 기본 3초, 되돌리기가 있으면 5초, error는 6초 + [닫기], error는 `role="alert"` 나머지는 `role="status"`. `components/Feedback.jsx`의 `useFeedback()`은 그 위에 `showToast(msg, {undo, ok})`, `saved()`, `await confirm({...})`를 준다.
- 스타일:
  - `styles/tokens.css`: PRD 4-4 토큰 + 시안 전용 값. 주 버튼 검정은 `--color-action`, `--color-accent`만 시안 값.
  - `styles/global.css`: Pretendard 글꼴(CDN), 본문 18px
  - `styles/components.css`: `.btn`, `.tg`, `.ocard`, `.slip`, `.fsec` 등 시안과 같은 이름의 클래스
  - CSS에는 색을 직접 쓰지 않는다(모두 `tokens.css` 변수). 크기는 rem(1~3px 테두리만 px), 화면 구간 미디어쿼리는 em.
  - `styles/layouts.css`
- 주문 목록 필터는 주소창 쿼리(`q`, `period`, `tab`, `from`, `to`, `sort`, `dir`)에 둔다.

## PRD에서 가져온 구현 규칙

- **데이터 모델(PRD §7-1):**
  - `users/{uid}` 문서: 설정(농가 정보, 문자 템플릿, `cafe24Mapping`, 기본값)
  - 하위 컬렉션: `customers`, `products`, `orders`, `grades`, `couriers`
  - 필드 이름은 PRD를 따른다. 예외: 주문의 입금자명 `payerName`은 시안에서 추가했다.
- **보안 규칙(§7-2):** 본인만 읽고 쓴다. 고객은 이름과 `phoneDigits`(`^0[0-9]{8,10}$`)를, 주문은 `shipStatus`와 정수 `totalAmount`를 검사한다.
  - 색인: orders(orderDate 내림차순), (shipStatus, orderDate), (paid, orderDate), (cafe24OrderNo)
- **로그인(§7-3):**
  - 모바일·태블릿은 `signInWithRedirect`, PC는 `signInWithPopup`. 단 redirect는 앱 주소 = `authDomain`일 때만 된다(크롬이 남의 주소 저장소를 막음). localhost에서는 늘 popup이고, 배포하면 `VITE_FIREBASE_AUTH_DOMAIN`을 배포 주소로 맞춰야 휴대폰 redirect가 된다(Firebase redirect 모범 사례). 로그인 유지는 getAuth() 기본값(indexedDB, LOCAL)을 쓴다. `setPersistence(browserLocalPersistence)`로 바꾸면 다른 탭 로그아웃이 전해지지 않아서 뺐다.
  - 카카오톡 같은 인앱 브라우저는 "크롬이나 사파리로 열어 주세요" 안내를 띄운다.
  - 첫 로그인 때 `users/{uid}` 문서, 기본 등급 2개(일반회원, 정회원), 기본 택배사 5곳을 만든다.
- **오프라인(§7-9):** Firestore `persistentLocalCache`를 쓴다. 날짜는 `lib/format.js`의 `todayKST()`·`toKSTDate()`, 금액은 `formatWon()`, 연락처는 `formatPhone()`·`onlyDigits()`, 검색 문자열은 `makeSearchText(...)`를 쓴다. 입력 중인 주문 폼만 `sessionStorage`에 저장한다.
- **검색(§7-4):** `onSnapshot`으로 구독해 메모리에 두고, 300ms 뒤 브라우저에서 거른다. 연락처는 숫자만 비교한다(`phoneDigits.includes()`). 각 문서에 `searchText`를 미리 만들어 둔다.
- **주문:**
  - 상품 정보 `items[] = {productId, name, spec, price, qty}`는 주문할 때 복사한다. 상품을 고쳐도 지난 주문은 바뀌지 않는다.
  - 고객 누적값(`totalAmount`, `orderCount`, `lastOrderDate`)은 주문 저장·수정·삭제와 같은 `writeBatch`에서 함께 고친다(`data/orderStore.js`). 복제도 같은 함수를 쓰고, 카페24 가져오기(`importCafe24Orders`)도 같은 batch에서 고친다.
- **날짜:** `orderDate`는 한국 시간 `YYYY-MM-DD` 문자열로, 일·주·월 범위 조회에 쓴다. `orderedAt`은 정렬용 Timestamp다. 주는 월요일에 시작한다. `createdAt`과 `updatedAt`은 `serverTimestamp()`로 쓴다.
- **주문 복제(§7-10):** 주문자와 상품만 `structuredClone`으로 복사한다. 상태·입금·택배사는 처음 값으로 되돌리고 `copiedFrom`을 남긴다. 원본 주문은 바꾸지 않는다.
- **카페24 가져오기(§7-5):**
  - 파일로만 가져온다(.xlsx/.csv). UTF-8이 아니면 EUC-KR로 읽는다.
  - 열 이름은 `CAFE24_ALIASES`로 맞추고, 사용자가 직접 연결한 열은 `cafe24Mapping`에 저장한다.
  - `주문번호`로 묶어 주문 1건을 만든다. 총 결제금액은 한 번만 세고, 줄 금액은 판매가 × 수량이다.
  - 이미 있는 `cafe24OrderNo`는 건너뛰고, 기본값은 입금완료다. 저장은 `writeBatch` 500건 단위로 한다.
  - 샘플 파일: `app/public/samples/sample-cafe24-orders.csv`(UTF-8 BOM, 테스트도 이 파일을 읽음). `design/data/`에도 원본이 있다.
- **송장 파일(§7-6):** UTF-8 BOM을 붙이고, 쉼표·따옴표·줄바꿈이 있는 값만 큰따옴표로 감싼다. 연락처는 `010-1234-5678` 모양이다. 택배사별 열 순서는 `lib/invoiceFormats.js`에 있고, .xlsx로도 받을 수 있다.
- **택배사(§7-7):** 사용자가 고치는 데이터다. `trackingUrl`에 `{운송장번호}` 자리가 있고, 없으면 홈페이지를 열고 번호를 복사한다. 주문에 쓰인 택배사는 지우지 않고 `active: false`로 숨긴다. 주문에는 `courierName`도 저장한다.
- **문자·전화:** 기본 앱 링크만 쓴다. `sms:`(아이폰 `&body=`, 그 밖 `?body=`)와 `tel:`. PC에서는 문자 내용을 복사한다. 운송장번호를 저장하면 `shipStatus: 'sent'`와 `shippedAt`을 기록한다.
- **50~60대 화면 규칙(§4):**
  - 대시보드 숫자는 32px(PC 40px)이다. 버튼 사이는 12px 이상, 대비는 4.5:1 이상(핵심 숫자 7:1)이다.
  - 라벨은 입력칸 위에 두고 placeholder를 라벨 대신 쓰지 않는다. 숫자 칸은 `inputmode="numeric"`이다.
  - 삭제는 확인 창을 띄운다. 상태를 바꾸면 5초 "되돌리기" 토스트, 저장하면 "저장했어요" 토스트와 진동을 준다.
  - 상태는 색과 글자를 함께 보여 준다: 미발송, 발송완료 ✓, 미입금, 입금 ✓.
  - 금액은 `toLocaleString('ko-KR')` + "원"으로 다 쓴다. 만 원 단위로 줄이지 않는다.
  - 오류 문구에는 원인과 해결 방법을 함께 쓴다.

## 배포 (PRD §8-2)

- Firestore 리전은 `asia-northeast3`이다. `.env`에 `VITE_FIREBASE_*`를 넣고 `VITE_STORAGE=firestore`로 둔다.
- `firebase deploy --only firestore:rules,firestore:indexes`를 먼저 하고, `npm run build`, `firebase deploy --only hosting` 순서로 한다. 체크리스트와 명령은 `README.md` "6. 배포".
- 자동 배포: `.github/workflows/deploy.yml`(main push·손으로 실행). 비밀값 검사 → `npm ci` → `npm test` → `npm run test:rules`(Java 21) → `npm run build` → `google-github-actions/auth`(Secret `FIREBASE_SERVICE_ACCOUNT`) → 규칙·색인 → 호스팅. 프로젝트는 `--project $VITE_FIREBASE_PROJECT_ID`로 고른다. `VITE_FIREBASE_*` 6개도 Secrets에서만 읽는다.
- Authentication의 승인된 도메인에 배포 주소를 추가한다.
- Vercel(README "7. Vercel 배포"): `app/vercel.json`(Root Directory `app`). rewrite 순서는 `/__/auth/:path*`·`/__/firebase/:path*`(로그인 도우미가 읽는 init.json) → `https://YOUR_PROJECT_ID.firebaseapp.com/…`(두 곳, 사용자가 프로젝트 ID로 바꿈), 그다음 모든 주소 → `/index.html`. Vercel에서는 `VITE_FIREBASE_AUTH_DOMAIN`을 Vercel 도메인으로 넣는다(코드 변경 없음). 규칙·색인은 `npm run deploy:rules`로 따로. GitHub Actions는 저장소 Variable `DEPLOY_TARGET=vercel`이면 Firebase Hosting 배포만 건너뛴다.

## 열린 질문 (PRD §8-5)

실제 카페24 주문 양식, 택배사 송장 업로드 양식, 배송비 정책은 농가 주인에게 아직 받지 못했다. 그때까지는 PRD의 임시 양식을 쓰고, 별칭 사전과 택배사 양식은 고치기 쉽게 둔다.
