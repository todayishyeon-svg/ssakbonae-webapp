# 싹보내 (SsakBonae) PRD

2026년 12월 19일 · @현

## 1. 제품 개요

싹보내는 50\~60대 생산농가가 고객·상품·주문·송장을 휴대폰 하나로 관리하는 반응형 웹앱이다. 1차 목표는 "오늘 들어온 주문을 송장 CSV까지 5분 안에 끝내기"다.

| 항목 | 내용 |
| --- | --- |
| 프로그램명 | 싹보내 (SsakBonae) — 얄로 고객관리 프로그램 |
| 한 줄 카피 | 오늘 들어온 주문, 송장까지 한 번에 싹! |
| 주 사용자 | 직거래·카페24 쇼핑몰을 함께 운영하는 50\~60대 농가 주인 1명 |
| 사용 기기 | 휴대폰(주 사용, 밭·창고에서) > PC(송장 출력, 엑셀 작업) > 태블릿(포장장) |
| 형태 | 반응형 웹앱(PWA), 홈 화면에 아이콘 추가 가능 |

### 해결하려는 문제

- 전화·문자·쇼핑몰로 흩어진 주문을 수첩과 엑셀에 옮겨 적느라 저녁 시간을 쓴다.
- 택배사 송장 양식에 맞춰 주소를 다시 입력하다 오타로 반송이 생긴다.
- 누가 입금했는지, 누가 아직 안 받았는지 한눈에 보이지 않는다.
- 단골 고객이 누구인지 감으로만 안다.

### 성공 지표

| 지표 | 목표 |
| --- | --- |
| 주문 1건 등록 시간 | 기존 고객 기준 30초 이내 |
| 하루 주문 20건 송장 CSV 생성 | 3분 이내 |
| 첫 사용 후 도움 없이 주문 등록 성공 | 50\~60대 테스트 사용자 5명 중 4명 |
| 새로고침·재접속 후 데이터 유실 | 0건 |

## 2. 핵심 결정사항과 범위

서버 없이 Firebase(인증 + Firestore + Hosting)만으로 운영하는 구조로 확정했다. 아래 세 가지 결정이 이를 가능하게 한다.

| 결정 항목 | 확정 내용 | 기술적 영향 |
| --- | --- | --- |
| 카페24 주문 가져오기 | 카페24 관리자에서 내려받은 주문 엑셀/CSV를 업로드 | 브라우저에서 SheetJS로 파싱. 카페24 API·OAuth·백엔드 불필요 |
| 문자 발송 | 휴대폰 기본 문자앱 호출(`sms:` 링크) | 발송 비용 0원, 문자 서비스 계약 불필요. 한 번에 1명씩 발송 |
| 사용자 수 | 농가 주인 1명(구글 계정 1개) | 데이터는 `users/{uid}` 아래에 저장, 본인만 읽고 쓰는 단순한 보안 규칙 |
| 저장소 | 디자인 단계 localStorage → 배포 단계 Firestore | 저장소 어댑터로 감싸 화면 코드는 그대로 두고 교체 |
| 데이터 종류 | 글(텍스트·숫자·날짜)만, 사진 없음 | Firebase Storage 미사용, 무료 요금제(Spark) 범위 내 운영 |

### 이번 버전에 포함

- 구글 로그인·로그아웃
- 고객, 회원등급, 상품, 주문 등록·수정·삭제·검색
- 주문 상태(미발송/발송완료)·입금 여부 체크, 여러 건 선택 후 일괄 변경
- 카페24 주문 엑셀 업로드
- 선택 주문 송장 CSV 내보내기
- 택배사 + 운송장번호 입력, 배송조회 링크, 발송 안내 문자
- 대시보드(일·주·월 집계, 우수고객)
- 새로고침·오프라인에서도 데이터 유지

### 이번 버전에서 제외 (다음 단계 후보)

- 카페24 API 자동 연동
- 문자 일괄 발송(솔라피·알리고 등 유료 서비스)
- 가족·직원 공동 사용(다중 계정)
- 택배사 API를 통한 운송장 자동 발번
- 상품·주문 사진 첨부

## 3. 기능 요구사항

기능은 9개 모듈, 59개 요구사항으로 나뉜다. 우선순위 P0는 첫 배포에 반드시 들어가고, P1은 첫 배포 직후 2주 안에 추가한다.

### 3-1. 로그인 (AUTH)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| AUTH-01 | 구글 계정으로 로그인 (Firebase Auth, 모바일은 redirect 방식, PC는 popup 방식) | P0 |
| AUTH-02 | 로그아웃 (확인 창 후 로그아웃) | P0 |
| AUTH-03 | 로그인 상태 유지 (브라우저를 닫았다 열어도 유지) | P0 |
| AUTH-04 | 로그인하지 않으면 모든 화면 접근 차단, 로그인 화면으로 이동 | P0 |

### 3-2. 고객 관리 (CUS)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| CUS-01 | 고객 등록: 이름(필수), 연락처(필수), 주소(우편번호 검색), 상세주소, 메모, 회원등급, 등록일(자동, 수정 가능) | P0 |
| CUS-02 | 고객 수정·삭제 (삭제 시 확인 창, 주문 이력이 있으면 경고) | P0 |
| CUS-03 | 검색: 이름·연락처·주소를 하나의 검색창에서 통합 검색, 연락처는 숫자만 입력해도 검색 | P0 |
| CUS-04 | 전화걸기 버튼 (`tel:` 링크) | P0 |
| CUS-05 | 문자보내기 버튼 (`sms:` 링크, 인사말 템플릿 자동 입력) | P0 |
| CUS-06 | 등급 필터(전체·일반회원·정회원), 정렬(이름순·최근 등록순·누적 구매액순) | P1 |
| CUS-07 | 고객 상세에서 해당 고객의 주문 이력과 누적 구매액 표시 | P1 |
| CUS-08 | 연락처 중복 등록 경고 | P0 |

### 3-3. 회원등급 관리 (GRD)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| GRD-01 | 기본 등급 2개(일반회원, 정회원) 자동 생성 | P0 |
| GRD-02 | 등급 등록·이름 수정·삭제 (설정 화면) | P0 |
| GRD-03 | 사용 중인 등급 삭제 시 해당 고객을 다른 등급으로 옮기도록 안내 | P0 |
| GRD-04 | 등급별 색상 뱃지 지정 | P1 |

### 3-4. 상품 관리 (PRD)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| PRD-01 | 상품 등록: 상품명(필수), 규격(예: 5kg, 10kg 특), 가격(원) | P0 |
| PRD-02 | 상품 수정·삭제 (지난 주문의 금액은 바뀌지 않음) | P0 |
| PRD-03 | 검색: 상품명·규격 | P0 |
| PRD-04 | 판매중/판매중지 표시 (판매중지는 주문 등록 목록에서 숨김) | P1 |

### 3-5. 주문 관리 (ORD)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| ORD-01 | 주문 등록: 주문날짜, 주문자(고객 검색 선택 또는 새로 입력), 주문자 연락처, 받는사람·연락처·주소("주문자와 같음" 체크), 상품 여러 개 + 수량, 배송비, 총금액 자동 계산, 배송 메모 | P0 |
| ORD-02 | 주문 수정·삭제 | P0 |
| ORD-03 | 검색: 주문자, 주문자 연락처, 받는사람, 받는사람 연락처, 주문날짜(오늘·이번 주·이번 달·직접 선택) | P0 |
| ORD-04 | 주문상태 체크: 미발송 ↔ 발송완료 (목록에서 한 번 탭으로 전환) | P0 |
| ORD-05 | 입금여부 체크: 미입금 ↔ 입금완료 (목록에서 한 번 탭으로 전환) | P0 |
| ORD-06 | 상태 탭 필터: 전체 / 미발송 / 발송완료 / 미입금 (각 건수 표시) | P0 |
| ORD-07 | 여러 건 선택(체크박스, 전체선택) 후 일괄 발송완료·입금완료·삭제·송장 CSV | P0 |
| ORD-08 | 주문 출처 표시: 직접입력 / 카페24 | P0 |
| ORD-09 | 새 주문자를 입력하면 고객으로 자동 등록할지 물어봄 | P1 |
| ORD-10 | 주문 복제: 주문자 정보·주문상품 정보는 그대로 가져오고 받는사람 정보만 새로 입력 (7-10) | P0 |
| ORD-11 | 연속 복제: "저장하고 다음 받는사람" 버튼으로 같은 주문자·상품의 주문을 쉬지 않고 이어서 등록 | P0 |
| ORD-13 | 복제로 만든 주문에 원본 주문 표시, 원본 주문은 바뀌지 않음 | P0 |

### 3-6. 카페24 주문 가져오기 (C24)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| C24-01 | 카페24 관리자 > 주문관리에서 내려받은 엑셀(.xlsx) 또는 CSV 업로드 | P0 |
| C24-02 | 열 이름 자동 인식(주문번호, 주문일, 주문자명, 주문자 휴대전화, 수령인, 수령인 휴대전화, 주소, 상품명, 옵션, 수량, 결제금액, 배송메시지) | P0 |
| C24-03 | 인식 못 한 열은 사용자가 드롭다운으로 직접 연결, 연결 설정은 저장해 다음부터 자동 적용 | P0 |
| C24-04 | 미리보기 화면에서 가져올 주문 확인 후 저장 | P0 |
| C24-05 | 카페24 주문번호 기준 중복 주문 자동 제외 | P0 |
| C24-06 | 카페24 주문은 기본으로 입금완료 처리 (쇼핑몰 결제 완료 건) | P0 |

### 3-7. 송장 출력·배송조회·문자 (SHP)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| SHP-01 | 선택한 주문을 송장 CSV로 내보내기 (UTF-8 BOM, 엑셀에서 한글 깨짐 없음) | P0 |
| SHP-02 | 택배사별 CSV 양식 선택: 기본 양식, CJ대한통운, 우체국, 한진, 롯데, 로젠 | P0 |
| SHP-03 | 주문별 택배사 선택 + 운송장번호 입력 (숫자만, 자릿수 검사) | P0 |
| SHP-04 | 택배사가 매긴 운송장번호 CSV를 다시 업로드해 일괄 입력 | P1 |
| SHP-05 | 배송조회 버튼: 택배사 조회 페이지를 운송장번호와 함께 새 창으로 열기 | P0 |
| SHP-06 | 운송장번호 입력 시 자동으로 발송완료 처리 | P0 |
| SHP-07 | 발송 안내 문자: 주문자에게 택배사·운송장번호·조회 링크가 담긴 문자를 기본 문자앱으로 열기 | P0 |
| SHP-08 | 문자 템플릿(발송 안내, 입금 안내, 감사 인사) 설정 화면에서 수정 | P1 |

### 3-8. 대시보드 (DSH)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| DSH-01 | 일·주·월 전환 탭 (주는 월요일 시작, 한국 시간 기준) | P0 |
| DSH-02 | 주문 건수, 총 판매금액 | P0 |
| DSH-03 | 미발송 건수, 발송완료 건수 | P0 |
| DSH-04 | 미입금 총금액(건수), 입금 총금액(건수) | P0 |
| DSH-05 | 우수고객 TOP 10: 기간 내 총 구매금액 순, 이름·구매 건수·금액·등급 | P0 |
| DSH-06 | 카드를 누르면 해당 조건으로 필터된 주문 목록으로 이동 | P0 |
| DSH-07 | 이전 기간 대비 증감 표시 (예: 어제보다 +3건) | P1 |

### 3-9. 택배사 관리 (CRR)

| ID | 요구사항 | 우선순위 |
| --- | --- | --- |
| CRR-01 | 택배사 등록: 택배사명(필수), 홈페이지 주소(필수), 배송조회 주소(선택, 운송장번호 자리에 `{운송장번호}`) | P0 |
| CRR-02 | 택배사 수정·삭제 (이미 주문에 쓰인 택배사는 삭제 대신 "사용 안 함"으로 숨김) | P0 |
| CRR-03 | 기본 택배사 5곳(CJ대한통운, 우체국택배, 한진택배, 롯데택배, 로젠택배) 첫 로그인 때 자동 등록 | P0 |
| CRR-04 | 자주 쓰는 택배사 1곳을 기본값으로 지정, 주문·운송장 입력 화면에서 먼저 선택됨 | P0 |
| CRR-05 | 주문별 운송장번호로 해당 택배사 홈페이지에서 조회: 배송조회 주소가 있으면 번호가 들어간 조회 페이지를, 없으면 홈페이지를 열고 운송장번호를 복사해 둠 | P0 |
| CRR-06 | 택배사 목록 순서 바꾸기 | P1 |

# PART A. UI/UX 화면 디자인

## 4. 디자인 원칙, 브랜드, 디자인 토큰

디자인 기준은 "돋보기 없이 읽고, 장갑 낀 손으로도 누를 수 있게"다. 본문 18px, 버튼 높이 56px, 한 화면에 핵심 행동 1개를 지킨다.

### 4-1. 50\~60대를 위한 디자인 원칙

1. **큰 글씨와 높은 대비**: 본문 18px 이상, 숫자 강조 28\~40px. 글자와 배경 대비 4.5:1 이상(WCAG AA), 핵심 숫자는 7:1.
2. **큰 터치 영역**: 버튼·체크 영역 최소 56×56px, 버튼 사이 간격 12px 이상. 작은 아이콘만 있는 버튼 금지.
3. **아이콘 + 글자 함께**: 모든 아이콘 옆에 한글 이름(예: 📞 아이콘이 아니라 "전화" 글자 포함). 영어 용어 금지(CSV → "송장 파일", Dashboard → "오늘 현황").
4. **한 화면 한 가지 일**: 입력 폼은 한 열, 단계가 많으면 나눠서. 스크롤은 세로만.
5. **되돌릴 수 있게**: 삭제는 항상 확인 창, 상태 변경 후 5초간 "되돌리기" 토스트.
6. **결과를 눈으로 확인**: 저장하면 "저장했어요" 토스트와 진동(지원 기기), 상태는 색 + 글자로 함께 표시(색맹 대응).
7. **입력 줄이기**: 고객 검색 후 선택, 최근 상품 상단 고정, 날짜 기본값 오늘, 숫자 키패드 자동 표시(`inputmode="numeric"`).
8. **익숙한 말투**: “\~해요” 체, 오류 문구는 원인과 해결 방법을 함께("연락처는 숫자 10\~11자리로 넣어 주세요").

### 4-2. 브랜드와 로고

- **콘셉트**: 농가에서 바로 보내는 신선함 + 일을 "싹" 정리해 주는 든든한 도우미. 키워드는 신선함, 정직함, 손쉬움.
- **로고 구성**: 확정된 로고는 2종이다. ① 워드마크형: 진한 남색 둥근 고딕 "싹보내", '싹'의 ㅏ 옆에 초록 새싹 잎 하나. ② 세로형: 남색 테두리의 초록 택배 상자에서 새싹과 바코드 송장이 올라오는 심벌 + 소개 문구 + 워드마크 + 카피.
- **참고 이미지**: 앱 상단·로그인 화면에는 워드마크형, 앱 아이콘·스플래시에는 세로형의 상자 심벌만 잘라 쓴다. 북커버 이미지는 4-5의 프롬프트로 만든다.

### 4-3. 제미나이(Gemini) 로고 생성 프롬프트

제미나이에 북커버 이미지를 함께 첨부하고 아래 프롬프트를 그대로 붙여 넣는다.

```text
첨부한 북커버 이미지의 색감과 분위기를 참고해서, 농가 주문·송장 관리 앱 "싹보내"의 로고를 만들어 줘.

- 심벌: 갈색 택배 상자 위로 연두색 새싹 잎 2장이 돋아난 모양. 오른쪽 잎은 체크 표시(✓)처럼 휘어지게.
- 워드마크: 한글 "싹보내", 둥글고 두꺼운 고딕체, 심벌 오른쪽에 배치.
- 색상: 메인 초록 #2E7D32, 연두 #8BC34A, 상자 갈색 #A1887F, 배경 흰색.
- 스타일: 플랫 벡터, 그라데이션·그림자 없음, 굵은 선, 작게 줄여도 알아볼 수 있게 단순하게.
- 결과물 3종: (1) 가로형 로고 1600×600, (2) 심벌만 정사각형 앱 아이콘 1024×1024 (모서리 여백 10%), (3) 흰색 단색 버전.
- 50~60대 농가 사용자가 친근하게 느끼는 따뜻하고 믿음직한 느낌.
```

생성 후 필요한 파일: `logo-horizontal.png`, `icon-192.png`, `icon-512.png`(PWA 아이콘), `icon-maskable-512.png`, `favicon.ico`, `apple-touch-icon.png`(180×180).

### 4-4. 디자인 토큰

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--color-primary` | #15803D | 주요 버튼, 선택된 탭 (흰 글씨 대비 5:1 이상) |
| `--color-primary-dark` | #166534 | 눌림 상태 |
| `--color-leaf` | #22B455 | 로고 새싹, 아이콘·그림 포인트 (글자 배경으로는 쓰지 않음) |
| `--color-primary-light` | #E8F7EE | 선택 행 배경, 카드 강조 |
| `--color-navy` | #1E293B | 로고 워드마크, 헤더, 제목 |
| `--color-navy-line` | #1E3A8A | 로고 상자 테두리, 링크·발송완료 |
| `--color-accent` | #F97316 | 로고 상자 옆면 주황, 미발송·주의 배지(검정 글씨) |
| `--color-danger` | #C62828 | 삭제, 미입금 |
| `--color-text` | #1E293B | 본문 (로고 남색과 같음) |
| `--color-text-sub` | #475569 | 보조 글씨 |
| `--color-bg` | #F7F6F1 | 화면 배경 (로고 배경의 미색) |
| `--color-surface` | #FFFFFF | 카드, 입력창 |
| `--color-border` | #CBD5E1 | 입력창 테두리(2px) |
| `--font-family` | Pretendard, “Noto Sans KR”, sans-serif | 전체 |
| `--fs-body` | 18px (태블릿·PC 19px) | 본문, 입력값 |
| `--fs-label` | 16px | 입력 라벨, 표 머리글 |
| `--fs-title` | 24px | 화면 제목 |
| `--fs-number` | 32px (PC 40px) | 대시보드 숫자 |
| `--radius` | 12px | 카드, 버튼, 입력창 |
| `--touch-min` | 56px | 버튼·체크 영역 최소 크기 |
| `--space` | 8px 단위 (8/16/24/32) | 여백 |

상태 배지는 색과 글자를 함께 쓴다: 미발송(노랑 배경 + "미발송"), 발송완료(파랑 + "발송완료 ✓"), 미입금(빨강 테두리 + "미입금"), 입금완료(초록 + "입금 ✓").

### 4-5. 제미나이(Gemini) 북커버 이미지 생성 프롬프트

확정 로고 2장을 제미나이에 함께 첨부하고 아래 프롬프트를 붙여 넣는다. 제미나이는 한글 글자를 틀리게 그릴 때가 많으므로, 글자 없는 버전(B)을 먼저 받아 로고·문구는 직접 올리는 방법을 권한다.

```text
첨부한 "싹보내" 로고 2장(워드마크, 상자 심벌)의 색·선·분위기를 그대로 이어서,
모바일 앱 스토어와 소개 자료에 쓸 세로형 북커버 이미지를 만들어 줘.

[크기] 세로 1600×2560px (5:8), 위아래 8% 안전 여백

[장면]
- 이른 아침, 잘 정돈된 밭과 비닐하우스가 멀리 보이는 시골 들판. 하늘은 아주 옅은 미색에서 연한 초록으로.
- 가운데 아래쪽에 로고와 같은 초록 택배 상자(남색 굵은 테두리, 오른쪽 옆면 주황)가 열려 있고,
  상자에서 새싹 두 잎과 바코드가 찍힌 흰 송장이 위로 올라온다.
- 상자 옆에 사과·배추·고구마가 담긴 작은 바구니, 상자 뒤로 택배 상자 2~3개가 가지런히 쌓여 있다.
- 송장에서 이어지는 점선 길이 화면 위쪽으로 부드럽게 휘어 올라가 "한 번에 싹 보내는" 느낌을 준다.

[글자 영역] 화면 위쪽 35%는 그림을 비워 두고 미색 배경만 남겨, 제목을 올릴 자리로 쓴다.

[스타일]
- 로고와 같은 플랫 벡터 일러스트, 굵고 둥근 남색 외곽선, 그라데이션·그림자 최소화.
- 색: 남색 #1E293B, 진남색 선 #1E3A8A, 초록 #22B455, 진초록 #15803D, 주황 #F97316, 배경 미색 #F7F6F1.
- 50~60대 농가가 보기에 따뜻하고 믿음직한 느낌. 사람 얼굴은 넣지 않는다.

[버전 A: 글자 포함]
위쪽 빈 영역에 아래 글자를 정확히 이 철자로, 둥근 고딕체로 넣어 줘.
  1줄(작게, 남색): 농가 고객·주문·송장 관리 프로그램
  2줄(가장 크게, 남색, '싹'의 ㅏ 옆에 초록 잎): 싹보내
  3줄(중간, 진초록): 오늘 들어온 주문, 송장까지 한 번에 싹!
  맨 아래(작게, 회색): 얄로 고객관리 프로그램

[버전 B: 글자 없음]
버전 A와 같은 그림에서 글자를 모두 빼고, 위쪽 35%는 빈 미색 배경으로 남겨 줘.
```

- 받은 뒤 확인할 것: 한글 철자("싹보내", "송장까지"), 로고 상자 모양·색이 원본과 같은지, 위쪽 글자 영역이 비어 있는지.
- 버전 B를 쓰는 경우 피그마·캔바에서 워드마크 원본(PNG)과 문구를 올려 완성한다.
- 앱 스토어 가로 배너(1024×500)가 필요하면 같은 프롬프트의 \[크기\]만 "가로 1024×500, 왼쪽 45%를 글자 영역"으로 바꾼다.

## 5. 화면 구조와 반응형 화면 명세

화면은 16개이며, 모바일·태블릿·PC 세 구간을 각각 별도 디자인 페이지로 만든다. 같은 데이터와 기능을 쓰되 구간마다 배치만 바꾼다.

### 5-1. 반응형 구간과 별도 디자인 페이지

| 구간 | 폭 | 디자인 페이지 파일 | 내비게이션 | 목록 표시 | 기준 기기 |
| --- | --- | --- | --- | --- | --- |
| 모바일 | 0\~767px | `design/mobile.html` | 하단 탭바 5개(홈·주문·고객·상품·더보기) + 오른쪽 아래 “+ 주문” 큰 버튼 | 카드 목록(한 줄에 1건) | 갤럭시 S24 360×780, 아이폰 15 393×852 |
| 태블릿 | 768\~1279px | `design/tablet.html` | 왼쪽 레일(아이콘+글자, 폭 96px) | 2단: 왼쪽 목록 / 오른쪽 상세(마스터-디테일) | 갤럭시 탭 S9 800×1280, 아이패드 820×1180 |
| PC | 1280px 이상 | `design/desktop.html` | 왼쪽 사이드바(폭 240px, 로고+메뉴) + 상단 검색 | 표(테이블), 행 선택 체크박스, 상세는 오른쪽 패널 | 1920×1080, 1366×768 |

디자인 단계에서는 세 페이지가 같은 `js/store.js`(localStorage)를 공유한다. 한 페이지에서 등록한 주문이 다른 구간 페이지에도 그대로 보여 세 구간을 비교 검토할 수 있다. 개발 단계에서는 하나의 React 앱으로 합치고 CSS 미디어쿼리와 `useBreakpoint()` 훅으로 구간별 레이아웃 컴포넌트를 바꿔 끼운다.

### 5-2. 화면 목록 (정보 구조)

| ID | 화면 | 메뉴 위치 | 주요 요구사항 |
| --- | --- | --- | --- |
| S01 | 로그인 | 진입 | AUTH-01\~04 |
| S02 | 오늘 현황(대시보드) | 홈 | DSH-01\~07 |
| S03 | 주문 목록 | 주문 | ORD-03\~08, SHP-05 |
| S04 | 주문 등록·수정 | 주문 > + 주문 | ORD-01, 02, 09, 10 |
| S05 | 주문 상세 | 주문 > 항목 | ORD-04, 05, SHP-03, 05, 07 |
| S06 | 카페24 주문 가져오기 | 주문 > 가져오기 | C24-01\~06 |
| S07 | 송장 파일 내보내기 | 주문 > 선택 > 송장 | SHP-01, 02 |
| S08 | 운송장번호 일괄 입력 | 주문 > 운송장 입력 | SHP-03, 04, 06 |
| S09 | 고객 목록 | 고객 | CUS-03\~06 |
| S10 | 고객 등록·수정·상세 | 고객 > 항목 | CUS-01, 02, 07, 08 |
| S11 | 상품 목록 | 상품 | PRD-03, 04 |
| S12 | 상품 등록·수정 | 상품 > + 상품 | PRD-01, 02 |
| S13 | 설정 | 더보기 | GRD-01\~04, SHP-08, 택배사 기본값, 데이터 백업 |
| S14 | 내 정보·로그아웃 | 더보기 | AUTH-02 |
| S15 | 주문 복제 (빠른 대량 등록) | 주문 목록·주문 상세 > 복제 | ORD-10, 11, 13 |
| S16 | 택배사 관리 | 더보기 > 설정 > 택배사 관리 | CRR-01\~06 |

### 5-3. 화면별 상세 명세

**S01 로그인**

- 화면 가운데 로고(가로형), 카피 "오늘 들어온 주문, 송장까지 한 번에 싹!"
- “Google 계정으로 시작하기” 버튼 하나(높이 60px, 화면 폭 꽉 채움). 구글 브랜드 가이드의 버튼 모양을 따른다.
- 아래 작은 안내: "처음이면 자동으로 가입돼요. 내 정보는 나만 볼 수 있어요."
- PC·태블릿: 왼쪽 절반은 브랜드 일러스트 영역, 오른쪽 절반에 로그인 카드.

**S02 오늘 현황 (대시보드)**

- 상단: "오늘 · 이번 주 · 이번 달" 세그먼트 탭(높이 52px). 아래에 기간 표시(예: 12월 15일(월) \~ 12월 21일(일)).
- 숫자 카드 6개: 주문 건수, 총 판매금액, 미발송, 발송완료, 미입금 금액(건수), 입금 금액(건수). 카드를 누르면 S03으로 필터 적용 이동.
- 미발송·미입금 카드는 0보다 크면 노랑·빨강 테두리로 강조하고 "보내야 할 주문 5건" 같은 문장을 함께 표시.
- 우수고객 TOP 10: 순위, 이름, 등급 배지, 구매 건수, 구매 금액. 이름을 누르면 S10.
- 모바일: 카드 2열 × 3행 → 우수고객 목록. 태블릿: 카드 3열 × 2행 → 우수고객. PC: 카드 6개 한 줄 → 아래 왼쪽 우수고객 표, 오른쪽 "지금 할 일"(미발송·미입금 주문 바로가기).

**S03 주문 목록**

- 상단 검색창 하나: 주문자·받는사람 이름, 연락처를 모두 찾는다. 옆에 날짜 버튼(오늘/이번 주/이번 달/직접 선택).
- 상태 탭: 전체(32) · 미발송(5) · 발송완료(27) · 미입금(3).
- 모바일 카드 한 장: 1줄 주문자 → 받는사람, 2줄 상품 요약("사과 5kg × 2 외 1"), 3줄 금액 + 주문일, 4줄 큰 토글 버튼 2개 \[미발송 ⇄ 발송완료\] \[미입금 ⇄ 입금\]. 카드 왼쪽 체크박스(56px 영역).
- 선택 모드: 체크하면 하단에 고정 바가 올라온다 — “3건 선택 | 발송완료 | 입금완료 | 송장 파일 | 삭제”.
- PC 표 열: 선택, 주문일, 주문자, 연락처, 받는사람, 상품, 금액, 입금, 발송, 택배·운송장, 출처(직접/카페24). 열 머리글 클릭으로 정렬.
- 상단 오른쪽 버튼: “+ 주문 등록”, "카페24 가져오기", "운송장 입력".

**S04 주문 등록·수정**

- 위에서 아래로 4개 묶음: ① 주문자 ② 받는 사람 ③ 상품 ④ 금액·입금.
- ① 주문자: 이름·연락처를 치면 기존 고객이 바로 아래 목록으로 뜬다. 고르면 연락처·주소 자동 입력. 없으면 새로 입력.
- ② "주문자와 같아요" 큰 체크(기본 켜짐). 끄면 받는사람 이름·연락처·주소(주소 검색 버튼)·배송메모 입력.
- ③ 상품: "상품 추가" → 상품 목록 바텀시트에서 선택, 수량은 \[−\] 숫자 \[+\] 버튼(각 56px). 줄마다 소계.
- ④ 배송비 입력, 총금액 크게 표시(32px), 입금 여부 토글, 주문날짜(기본 오늘).
- 하단 고정 "저장하기" 버튼(폭 꽉 채움). 필수 항목이 비면 해당 칸으로 스크롤하고 빨간 안내.
- 태블릿·PC: ①② 왼쪽 열, ③④ 오른쪽 열의 2단.

**S05 주문 상세**

- 주문 정보 요약, 상태 토글 2개, 받는사람에게 \[전화\] \[문자\] 버튼.
- 배송 영역: 택배사 선택(드롭다운, 최근 쓴 택배사 기본), 운송장번호 입력(숫자 키패드) → 저장하면 발송완료로 바뀜.
- 운송장번호가 있으면 \[배송조회\] \[발송 안내 문자 보내기\] 버튼 노출.
- 아래 \[수정\] \[주문 복제\] \[삭제\].

**S06 카페24 주문 가져오기 (3단계 마법사)**

1. 파일 고르기: 큰 점선 상자 "카페24에서 받은 주문 엑셀 파일을 여기에 놓거나 눌러서 고르세요". 아래에 카페24 관리자에서 파일 받는 방법 그림 안내(펼치기).
2. 칸 맞추기: 자동 인식 결과를 "카페24 칸 → 싹보내 칸" 두 줄 목록으로 표시. 못 찾은 칸만 노랑 표시 + 드롭다운. 지난번 설정이 있으면 이 단계 건너뜀.
3. 확인하고 저장: "새 주문 12건, 이미 있는 주문 3건(건너뜀)" 요약과 미리보기 목록 → “12건 가져오기” 버튼.

**S07 송장 파일 내보내기**

- 선택된 주문 수 표시, 택배사 양식 선택(라디오 버튼 큰 카드: 기본 / CJ대한통운 / 우체국 / 한진 / 롯데 / 로젠).
- 보내는 사람 정보(농가명·연락처·주소)는 설정값 자동 사용, 수정 가능.
- "송장 파일 받기" → `싹보내_송장_CJ대한통운_20261219.csv` 다운로드. 완료 후 "내보낸 주문을 발송완료로 바꿀까요?" 확인(기본 아니요).

**S08 운송장번호 일괄 입력**

- 미발송 주문만 목록으로, 줄마다 택배사 + 운송장번호 입력칸. 엔터를 치면 다음 줄로.
- "택배사 파일 올리기": 택배사가 돌려준 엑셀에서 받는사람 연락처·이름으로 주문을 찾아 자동 채움(P1).
- 저장 후 "발송 안내 문자 보내기" 목록: 한 줄씩 \[문자\] 버튼(기본 문자앱이라 1명씩).

**S15 주문 복제 (빠른 대량 등록)**

- 들어오는 곳: 주문 목록 카드·행의 \[복제\] 버튼, 주문 상세의 \[주문 복제\] 버튼. 복제는 원본 1건 기준이다.
- 위쪽 "그대로 가져온 정보" 회색 카드(읽기 전용): 주문자 이름·연락처, 상품 줄(상품명·규격·수량·금액), 배송비, 총금액. 카드 오른쪽 작은 \[바꾸기\] 링크를 누를 때만 일반 주문 수정 폼으로 바뀐다.
- 아래 입력 칸은 받는사람 정보뿐: 이름, 연락처, 주소(우편번호 검색), 상세주소, 배송메모. \[고객 목록에서 고르기\], \[최근 받는사람 10명\] 버튼으로 손 입력을 줄인다.
- 받는사람은 한 명씩 입력한다. 버튼은 \[저장하고 다음 받는사람\](주 버튼) / \[저장하고 끝내기\] 두 개.
- &#91;저장하고 다음 받는사람\]을 누르면 주문 1건이 저장되고, 받는사람 칸만 비워진 채 커서가 이름 칸으로 돌아간다. 위에 "같은 주문으로 3건째 등록했어요" 숫자와 방금 등록한 받는사람 목록이 쌓인다(각 줄 \[취소\]로 방금 저장한 건 삭제).
- 새 주문의 기본값: 주문날짜 오늘, 미발송, 미입금(입금 토글로 변경, 다음 받는사람에도 같은 값 유지), 택배사·운송장번호 빈칸, 출처 "직접입력(복제)".
- 모바일·태블릿·PC 모두 같은 한 명씩 흐름이며, PC·태블릿은 왼쪽에 원본 카드, 오른쪽에 입력 칸과 등록 목록을 둔 2단이다.

**S16 택배사 관리**

- 목록 카드: 택배사명, 홈페이지 주소, "조회 주소 있음/없음" 배지, 기본 택배사 표시(★). 각 카드에 \[수정\] \[삭제\].
- 등록·수정 칸: 택배사명(필수), 홈페이지 주소(필수, https://로 시작), 배송조회 주소(선택). 배송조회 주소 칸 아래 안내: "운송장번호가 들어갈 자리에 {운송장번호}라고 적어 주세요."
- &#91;조회 시험\] 버튼: 예시 번호를 넣어 조회 페이지를 새 창으로 열어 주소가 맞는지 확인한다.
- 주문에 쓰인 택배사를 삭제하면 "이 택배사로 보낸 주문이 12건 있어요. 목록에서만 숨길까요?"로 안내하고 숨김 처리한다.

**S09 고객 목록 · S10 고객 상세**

- 목록 카드: 이름 + 등급 배지, 연락처, 주소 첫 줄, 오른쪽에 \[전화\] \[문자\] 원형 버튼(각 56px).
- 검색창 하나로 이름·연락처·주소 검색, 등급 필터 칩.
- 상세: 기본 정보, 메모, 누적 구매액·구매 횟수·최근 주문일, 주문 이력 목록, \[이 고객으로 주문 등록\] 버튼.
- PC: 표(이름, 등급, 연락처, 주소, 등록일, 누적 구매액) + 오른쪽 상세 패널.

**S11 상품 목록 · S12 상품 등록**

- 카드: 상품명, 규격, 가격(크게). 판매중지는 회색 + "판매중지" 글자.
- 등록은 3칸(상품명, 규격, 가격)만. 가격은 숫자 키패드, 입력 중 천 단위 쉼표.

**S13 설정 · S14 내 정보**

- 농가 정보(송장 보내는 사람): 농가명, 대표 연락처, 주소.
- 회원등급 관리: 목록 + 추가/이름 수정/삭제.
- 문자 템플릿: 발송 안내, 입금 안내, 감사 인사. `{주문자}`, `{택배사}`, `{운송장번호}`, `{조회링크}`, `{금액}` 치환어 버튼.
- 택배사 기본값, 글씨 크기(보통/크게/아주 크게).
- 데이터 백업: 전체 데이터를 엑셀로 받기.
- 내 정보: 구글 계정 이름·이메일, \[로그아웃\] 버튼(빨강 테두리, 확인 창).

### 5-4. 공통 컴포넌트

| 컴포넌트 | 규격 |
| --- | --- |
| 기본 버튼 | 높이 56px, 글자 18px 굵게, 초록 배경 흰 글씨 |
| 보조 버튼 | 높이 56px, 흰 배경 초록 테두리 2px |
| 상태 토글 | 높이 48px 알약 모양, 누르면 상태 전환 + 5초 되돌리기 토스트 |
| 입력창 | 높이 56px, 테두리 2px, 라벨은 항상 위에 표시(placeholder로 라벨 대신 금지) |
| 검색창 | 높이 56px, 왼쪽 돋보기, 오른쪽 지우기(×) 버튼 |
| 바텀시트(모바일) / 모달(PC) | 선택 목록, 확인 창 |
| 토스트 | 화면 아래 가운데, 3초, 18px |
| 빈 화면 | 그림 + "아직 주문이 없어요" + 다음 행동 버튼 |

### 5-5. 디자인 산출물

- `design/mobile.html`, `design/tablet.html`, `design/desktop.html`: 16개 화면을 한 페이지 안에서 탭으로 전환하는 클릭 가능한 시안.
- `design/css/tokens.css`(4-4 토큰), `design/css/components.css`, `design/js/store.js`(localStorage), `design/js/sample-data.js`(고객 20명·상품 8개·주문 60건 샘플).
- 샘플 데이터는 "샘플 넣기 / 모두 지우기" 버튼으로 관리.

# PART B. 코딩

## 6. 기술 아키텍처와 프로젝트 구조

싹보내는 React 단일 페이지 앱 + Firebase(Auth·Firestore·Hosting)로 만들고 별도 서버는 두지 않는다. 화면은 저장소 어댑터만 부르므로, 디자인 단계의 localStorage를 배포 단계에서 Firestore로 바꿔도 화면 코드는 그대로다.

*Diagram: 화면은 저장소 어댑터만 바꿔 localStorage에서 Firestore로 옮겨 간다 (싹보내 시스템 구조 · 브라우저 + Firebase, 별도 서버 없음)*

화면은 어댑터를 통해서만 데이터에 접근하고, 엑셀·CSV는 브라우저 안에서 처리하며, 전화·문자는 휴대폰 기본 앱에 넘긴다.

### 6-1. 기술 스택

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 디자인 시안 | HTML5 + CSS + 순수 JavaScript, localStorage | 빌드 없이 파일만 열어 확인, 세 구간 페이지 빠르게 수정 |
| 앱 프레임워크 | React 18 + Vite + TypeScript(선택) | 화면이 14개라 컴포넌트 재사용 효과가 큼 |
| 라우팅 | React Router 6 | 주소창 경로로 화면 이동, 뒤로가기 지원 |
| 스타일 | CSS Modules + `tokens.css`(CSS 변수) | 디자인 시안의 CSS를 그대로 이어서 사용 |
| 상태·데이터 | 저장소 어댑터 + React Context, 실시간 구독(`onSnapshot`) | 다른 기기에서 바꾼 내용이 바로 반영 |
| 인증 | Firebase Authentication (Google) | 요구사항, 비밀번호 관리 부담 없음 |
| DB | Cloud Firestore + 오프라인 저장(`persistentLocalCache`) | 새로고침·전파 약한 밭에서도 데이터 유지 |
| 엑셀·CSV | SheetJS(`xlsx`) | .xlsx·.csv 읽기, 한글 인코딩(EUC-KR) 처리 |
| 주소 검색 | 카카오(다음) 우편번호 서비스 | 무료, API 키 불필요 |
| 날짜 | dayjs + timezone(Asia/Seoul) | 일·주·월 경계 계산 |
| PWA | vite-plugin-pwa | 홈 화면 아이콘, 앱처럼 전체 화면 |
| Python | 관리용 스크립트(firebase-admin, pandas) | localStorage 백업 JSON → Firestore 이전, 정기 백업, 택배사 양식 검증 |
| 배포 | Firebase Hosting + GitHub Actions | `main`에 올리면 자동 배포 |

### 6-2. 폴더 구조

```text
ssakbonae/
├─ design/                  # PART A 디자인 시안 (localStorage)
│  ├─ mobile.html
│  ├─ tablet.html
│  ├─ desktop.html
│  ├─ css/tokens.css, components.css
│  └─ js/store.js, sample-data.js, app.js
├─ app/                     # PART B React 앱
│  ├─ public/icons/          # 제미나이로 만든 로고·아이콘
│  ├─ src/
│  │  ├─ main.jsx, App.jsx, routes.jsx
│  │  ├─ firebase.js           # 초기화, 오프라인 저장 설정
│  │  ├─ data/
│  │  │  ├─ repository.js      # 어댑터 선택 (VITE_STORAGE=local|firestore)
│  │  │  ├─ localAdapter.js
│  │  │  └─ firestoreAdapter.js
│  │  ├─ features/
│  │  │  ├─ auth/ dashboard/ orders/ customers/ products/ settings/
│  │  │  └─ cafe24Import/ shipping/
│  │  ├─ lib/  csv.js, cafe24Parser.js, couriers.js, sms.js, stats.js, phone.js
│  │  ├─ components/           # Button, Toggle, SearchBar, BottomSheet, Toast...
│  │  ├─ layouts/  MobileLayout, TabletLayout, DesktopLayout
│  │  └─ styles/  tokens.css, global.css
│  ├─ firestore.rules
│  ├─ firestore.indexes.json
│  └─ firebase.json
└─ scripts/                 # Python 관리 스크립트
   ├─ migrate_local_to_firestore.py
   ├─ backup_firestore.py
   └─ requirements.txt
```

### 6-3. 저장소 어댑터 (localStorage → Firestore 교체)

두 어댑터는 같은 함수 6개를 갖는다. 환경 변수 `VITE_STORAGE` 하나로 어느 쪽을 쓸지 고른다.

```javascript
// data/repository.js
import * as local from './localAdapter';
import * as remote from './firestoreAdapter';
const impl = import.meta.env.VITE_STORAGE === 'firestore' ? remote : local;

// collection: 'customers' | 'products' | 'orders' | 'grades' | 'settings'
export const repo = {
  list:      (col, query) => impl.list(col, query),
  get:       (col, id) => impl.get(col, id),
  add:       (col, data) => impl.add(col, data),
  update:    (col, id, patch) => impl.update(col, id, patch),
  remove:    (col, id) => impl.remove(col, id),
  subscribe: (col, query, cb) => impl.subscribe(col, query, cb), // 해제 함수 반환
};
```

```javascript
// data/localAdapter.js — 디자인 단계
const KEY = (col) => `ssakbonae:v1:${col}`;
const read = (col) => JSON.parse(localStorage.getItem(KEY(col)) || '[]');
const write = (col, rows) => {
  localStorage.setItem(KEY(col), JSON.stringify(rows));
  window.dispatchEvent(new CustomEvent('ssak:change', { detail: col }));
};
export async function add(col, data) {
  const now = new Date().toISOString();
  const row = { id: crypto.randomUUID(), ...data, createdAt: now, updatedAt: now };
  write(col, [...read(col), row]);
  return row;
}
// list/get/update/remove 동일 패턴, subscribe는 'ssak:change'와 'storage' 이벤트 구독
```

```javascript
// firebase.js — 배포 단계, 새로고침·오프라인에서도 데이터 유지
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager } from 'firebase/firestore';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const google = new GoogleAuthProvider();
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentSingleTabManager() }),
});
```

- localStorage 키에는 버전(`v1`)을 붙여 나중에 구조가 바뀌면 변환 코드를 넣는다.
- localStorage 용량은 약 5MB로 주문 약 1만 건 수준이다. 디자인·테스트용으로만 쓰고 실제 운영은 Firestore로 한다.
- 디자인 단계에서 쌓인 데이터는 설정 > 백업(JSON) → `scripts/migrate_local_to_firestore.py`로 내 계정에 옮긴다.

## 7. 데이터 모델, 보안 규칙, 기능별 구현

모든 데이터는 `users/{uid}` 아래 6개 하위 컬렉션에 글(문자·숫자·날짜)로만 저장한다. 농가 한 곳의 데이터는 많아야 고객 수천 명, 주문 연 수만 건이라 검색·집계는 브라우저에서 처리한다.

### 7-1. Firestore 컬렉션 구조

| 경로 | 주요 필드 | 비고 |
| --- | --- | --- |
| `users/{uid}` | farmName, ownerPhone, address, defaultCourier, fontScale, smsTemplates{shipped, payment, thanks}, cafe24Mapping{}, createdAt | 설정·보내는 사람 정보 |
| `users/{uid}/grades/{gradeId}` | name, color, order, isDefault | 기본값 일반회원·정회원 |
| `users/{uid}/customers/{id}` | name, phone, phoneDigits, zipcode, address, addressDetail, memo, gradeId, registeredAt, totalAmount, orderCount, lastOrderDate, searchText | phoneDigits = 숫자만, searchText = 이름+연락처+주소 소문자 |
| `users/{uid}/products/{id}` | name, spec, price, active, searchText | 가격은 원 단위 정수 |
| `users/{uid}/orders/{id}` | orderDate(YYYY-MM-DD), orderedAt(Timestamp), source(manual / cafe24), cafe24OrderNo, customerId, buyerName, buyerPhone, receiverName, receiverPhone, receiverZip, receiverAddress, deliveryMemo, items\[\], shippingFee, totalAmount, shipStatus(unsent / sent), paid(bool), paidAt, courierId, courierName, trackingNo, copiedFrom, shippedAt, searchText | items\[\] = {productId, name, spec, price, qty} 주문 당시 값 복사 |
| users/{uid}/couriers/{id} | name, homepageUrl, trackingUrl, isDefault, active, order | trackingUrl에 {운송장번호} 자리 표시. 첫 로그인 때 기본 5곳 등록 |

- 주문의 상품 정보는 주문 시점 값을 복사해 저장한다. 상품 가격을 바꿔도 지난 주문 금액은 바뀌지 않는다(PRD-02).
- 고객의 누적 구매액(totalAmount, orderCount)은 주문 저장·삭제 때 `writeBatch`로 함께 갱신한다.
- 날짜는 한국 시간 기준 문자열 `orderDate`로 일·주·월 범위 조회를 하고, `orderedAt`은 정렬용으로 쓴다.
- 등록일·수정일(createdAt, updatedAt)은 `serverTimestamp()`로 기록한다.

### 7-2. Firestore 보안 규칙

로그인한 본인만 자기 데이터를 읽고 쓴다. 필수 필드와 값 범위도 규칙에서 한 번 더 검사한다.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function isOwner(uid) { return request.auth != null && request.auth.uid == uid; }

    match /users/{uid} {
      allow read, write: if isOwner(uid);

      match /customers/{id} {
        allow read, delete: if isOwner(uid);
        allow create, update: if isOwner(uid)
          && request.resource.data.name is string
          && request.resource.data.name.size() > 0
          && request.resource.data.phoneDigits.matches('^0[0-9]{8,10}$');
      }
      match /orders/{id} {
        allow read, delete: if isOwner(uid);
        allow create, update: if isOwner(uid)
          && request.resource.data.shipStatus in ['unsent', 'sent']
          && request.resource.data.totalAmount is int
          && request.resource.data.totalAmount >= 0;
      }
      match /{col}/{id} {
        allow read, write: if isOwner(uid) && col in ['products', 'grades', 'couriers'];
      }
    }
  }
}
```

색인(`firestore.indexes.json`): orders(orderDate 내림차순), orders(shipStatus, orderDate), orders(paid, orderDate), orders(cafe24OrderNo).

### 7-3. 로그인

- `signInWithRedirect`(모바일·태블릿) / `signInWithPopup`(PC). 인앱 브라우저(카카오톡 등)에서는 구글 로그인이 막히므로 "크롬이나 사파리로 열어 주세요" 안내와 주소 복사 버튼을 띄운다.
- `onAuthStateChanged`로 로그인 상태를 감시하고, 첫 로그인 때 `users/{uid}` 문서와 기본 등급 2개를 만든다.
- `setPersistence(browserLocalPersistence)`로 재접속 시 로그인 유지.

### 7-4. 검색

- 화면 진입 시 해당 컬렉션을 `onSnapshot`으로 구독해 메모리에 두고, 입력할 때마다 300ms 지연 후 브라우저에서 거른다.
- 연락처 검색은 입력에서 숫자만 뽑아 `phoneDigits.includes()`로 비교한다(“1234”만 쳐도 찾음).
- 한글 초성 검색("ㄱㅁㅅ" → 김민수)은 P1로 `es-hangul` 라이브러리를 쓴다.
- 주문이 5만 건을 넘으면 최근 1년만 구독하고, 그 이전은 날짜를 지정해 서버 조회로 바꾼다.

### 7-5. 카페24 주문 엑셀 가져오기

1. `xlsx` 라이브러리로 파일을 읽는다. CSV는 첫 바이트를 보고 UTF-8, 아니면 EUC-KR(`codepage: 949`)로 읽는다.
2. 첫 줄의 열 이름을 별칭 사전으로 연결한다. 카페24 관리자에서 내려받기 양식을 바꿀 수 있어 열 이름이 달라질 수 있으므로, 못 찾은 열은 사용자가 직접 고르고 그 연결을 `users/{uid}.cafe24Mapping`에 저장한다.
3. 카페24 엑셀은 상품 1개당 1줄이므로 `주문번호`로 묶어 주문 1건(items 여러 개)으로 합친다.
4. 이미 있는 `cafe24OrderNo`는 건너뛰고, 새 주문만 `writeBatch`(500건 단위)로 저장한다. 주문자 연락처로 고객을 찾아 연결하고, 없으면 새 고객으로 만든다.

```javascript
// lib/cafe24Parser.js — 열 이름 별칭 사전 (실제 파일로 검증 후 보완)
export const CAFE24_ALIASES = {
  cafe24OrderNo: ['주문번호'],
  orderedAt:     ['주문일시', '주문일'],
  buyerName:     ['주문자명', '주문자'],
  buyerPhone:    ['주문자 휴대전화', '주문자 휴대폰', '주문자 연락처'],
  receiverName:  ['수령인', '수령자명', '받는사람'],
  receiverPhone: ['수령인 휴대전화', '수령인 휴대폰', '수령인 연락처'],
  receiverZip:   ['수령인 우편번호', '우편번호'],
  receiverAddress: ['수령인 주소(전체)', '수령인 주소', '배송지 주소'],
  productName:   ['상품명'],
  option:        ['상품옵션', '옵션'],
  qty:           ['수량'],
  amount:        ['총 결제금액', '결제금액', '실결제금액'],
  deliveryMemo:  ['배송메시지', '배송 메시지'],
};
```

- 실제 카페24 양식을 받기 전까지는 아래 임시 양식으로 개발·테스트한다. 실제 파일을 받으면 별칭 사전과 이 샘플만 고친다.

**임시 카페24 주문 양식** (`design/data/sample-cafe24-orders.csv`, UTF-8). 상품 1개당 1줄이고 같은 주문번호는 주문 1건으로 합쳐진다. 이름·연락처·주소는 모두 가짜다.

```csv
주문번호,주문일시,주문자명,주문자 휴대전화,수령인,수령인 휴대전화,수령인 우편번호,수령인 주소(전체),상품명,상품옵션,수량,판매가,배송비,총 결제금액,결제수단,배송메시지
20261219-0000101,2026-12-19 08:12:33,김테스트,010-0000-1001,김테스트,010-0000-1001,06236,서울특별시 강남구 테헤란로 100 101동 1001호,부사 사과,5kg 특품,1,35000,0,35000,신용카드,문 앞에 놓아 주세요
20261219-0000102,2026-12-19 09:40:05,이샘플,010-0000-1002,박받음,010-0000-2002,48058,부산광역시 해운대구 센텀중앙로 50 1203호,부사 사과,10kg 상품,1,59000,0,81000,무통장입금,선물용 포장 부탁드려요
20261219-0000102,2026-12-19 09:40:05,이샘플,010-0000-1002,박받음,010-0000-2002,48058,부산광역시 해운대구 센텀중앙로 50 1203호,배추 김치,3kg,1,22000,0,81000,무통장입금,선물용 포장 부탁드려요
20261219-0000103,2026-12-19 13:05:47,최예시,010-0000-1003,최예시,010-0000-1003,63309,제주특별자치도 제주시 첨단로 1 2층,꿀 고구마,5kg,2,25000,4000,54000,카카오페이,
```

- 같은 주문번호의 두 번째 줄부터는 총 결제금액이 반복되므로 한 번만 세고, 상품 금액은 판매가 × 수량으로 계산한다.
- 제주·도서산간 추가 배송비, 빈 배송메시지, 여러 상품 주문을 모두 시험할 수 있게 4줄을 넣었다. 테스트용으로 50줄짜리 파일도 `sample-data.js`가 만들어 준다.

### 7-6. 송장 CSV 내보내기

- 선택된 주문을 택배사 양식 정의(`lib/couriers.js`)에 따라 열 순서대로 만든다. 파일 앞에 BOM(`\uFEFF`)을 붙여 엑셀에서 한글이 깨지지 않게 한다.
- 값에 쉼표·따옴표·줄바꿈이 있으면 큰따옴표로 감싼다. 연락처는 `010-1234-5678` 형식으로 통일한다.
- 택배사 업로드 프로그램이 EUC-KR이나 .xlsx만 받는 경우를 대비해 "엑셀(.xlsx)로 받기" 버튼도 둔다.
- 각 택배사 양식은 계약 영업소에서 받은 실제 업로드 양식으로 열을 맞춘다. 설정에서 열 순서를 바꿀 수 있는 "내 양식"도 지원한다.

| 기본 양식 열 순서 |
| --- |
| 받는분 이름, 받는분 전화, 받는분 우편번호, 받는분 주소, 품목명, 수량, 배송메시지, 보내는분 이름, 보내는분 전화, 보내는분 주소, 주문번호 |

### 7-7. 배송조회와 발송 안내 문자

택배사는 사용자가 S16에서 직접 등록·수정·삭제한다. 아래 5곳은 첫 로그인 때 넣는 기본 등록값이며, 택배사가 주소를 바꿀 수 있어 배포 전에 확인한다. 표의 {번호}는 앱에서 {운송장번호}로 저장한다.

| 코드 | 택배사 | 조회 주소 형식 |
| --- | --- | --- |
| cj | CJ대한통운 | `https://trace.cjlogistics.com/next/tracking.html?wblNo={번호}` |
| epost | 우체국택배 | `https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1={번호}` |
| hanjin | 한진택배 | `https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2={번호}` |
| lotte | 롯데택배 | `https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo={번호}` |
| logen | 로젠택배 | `https://www.ilogen.com/web/personal/trace/{번호}` |

운송장번호 조회는 주문에 저장된 `courierId`로 택배사를 찾아 연다. 배송조회 주소가 없는 택배사는 홈페이지를 열고 번호를 복사해 둔다.

```javascript
// lib/tracking.js
const SLOT = '{운송장번호}';
export function trackingLink(courier, trackingNo) {
  const no = String(trackingNo).replace(/\D/g, '');
  if (courier.trackingUrl && courier.trackingUrl.includes(SLOT)) {
    return { url: courier.trackingUrl.replace(SLOT, encodeURIComponent(no)), needsCopy: false };
  }
  return { url: courier.homepageUrl, needsCopy: true };
}
export async function openTracking(courier, trackingNo, toast) {
  const { url, needsCopy } = trackingLink(courier, trackingNo);
  window.open(url, '_blank', 'noopener'); // 팝업 차단을 피하려고 누른 즉시 열기
  if (needsCopy) {
    await navigator.clipboard.writeText(trackingNo);
    toast('운송장번호를 복사했어요. 택배사 홈페이지 조회칸에 붙여넣어 주세요.');
  }
}
```

- 택배사 저장 전 검사: 홈페이지·조회 주소는 `https://`로 시작, 조회 주소에는 `{운송장번호}`가 한 번 들어가야 한다.
- 발송 안내 문자의 `{조회링크}`는 `trackingLink()`가 돌려준 주소를 쓴다.
- 주문에는 courierId와 함께 택배사명(courierName)도 저장해, 택배사를 숨긴 뒤에도 주문에는 이름이 남는다.

```javascript
// lib/sms.js — 기본 문자앱 열기 (안드로이드 '?body=', 아이폰 '&body=')
export function openSms(phone, body) {
  const to = phone.replace(/[^0-9]/g, '');
  const sep = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? '&' : '?';
  window.location.href = `sms:${to}${sep}body=${encodeURIComponent(body)}`;
}
export const fill = (tpl, v) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
// 기본 템플릿: "{주문자}님, {농가명}입니다. 주문하신 상품을 {택배사}로 보냈어요.
//              운송장번호 {운송장번호} / 배송조회 {조회링크}"
```

- PC에서는 문자앱이 없으므로 \[문자\] 버튼이 "문자 내용 복사"로 바뀌고 연락처와 함께 복사된다.
- 운송장번호를 저장하면 `shipStatus: 'sent'`, `shippedAt` 기록(SHP-06).
- 전화걸기는 `tel:` 링크(`<a href="tel:01012345678">`).

### 7-8. 대시보드 집계

- 기간: 오늘 = 오늘 날짜, 이번 주 = 월요일\~일요일, 이번 달 = 1일\~말일 (dayjs, Asia/Seoul).
- 해당 기간 `orderDate` 범위의 주문을 구독해 브라우저에서 한 번에 계산한다.

```javascript
// lib/stats.js
export function summarize(orders) {
  const s = { count: 0, sales: 0, unsent: 0, sent: 0, unpaidAmt: 0, unpaidCnt: 0, paidAmt: 0, paidCnt: 0 };
  const byCustomer = new Map();
  for (const o of orders) {
    s.count += 1; s.sales += o.totalAmount;
    o.shipStatus === 'sent' ? s.sent++ : s.unsent++;
    if (o.paid) { s.paidAmt += o.totalAmount; s.paidCnt++; }
    else { s.unpaidAmt += o.totalAmount; s.unpaidCnt++; }
    const key = o.customerId || o.buyerPhone.replace(/\D/g, '');
    const c = byCustomer.get(key) || { name: o.buyerName, count: 0, amount: 0 };
    c.count += 1; c.amount += o.totalAmount; byCustomer.set(key, c);
  }
  s.topCustomers = [...byCustomer.values()].sort((a, b) => b.amount - a.amount).slice(0, 10);
  return s;
}
```

- 숫자는 `toLocaleString('ko-KR')` + "원", 100만 원 이상은 “1,234,000원”처럼 전체 표기(만 단위 줄임 금지, 오해 방지).
- 이전 기간 대비 증감(DSH-07)은 같은 함수에 이전 기간 주문을 넣어 차이를 낸다.

### 7-9. 새로고침·오프라인에서 데이터 유지

| 단계 | 방식 | 결과 |
| --- | --- | --- |
| 디자인 | 저장할 때마다 localStorage에 즉시 기록 | 새로고침해도 유지, 같은 브라우저 안에서만 |
| 배포 | Firestore `persistentLocalCache` | 새로고침·전파 끊김에도 유지, 연결되면 자동 동기화, 다른 기기에서도 같은 데이터 |
| 공통 | 입력 중인 주문 폼은 `sessionStorage`에 임시 저장 | 실수로 새로고침해도 입력 내용 복구 |

### 7-10. 주문 복제 (빠른 대량 등록)

복제는 원본 주문에서 주문자·주문상품 정보만 복사한 초안을 만들고, 받는사람을 한 명씩 입력해 저장할 때마다 주문 1건을 만든다. 원본 주문은 읽기만 하고 바꾸지 않는다.

| 구분 | 필드 | 처리 |
| --- | --- | --- |
| 그대로 복사 | customerId, buyerName, buyerPhone, items\[\], shippingFee, totalAmount | 원본 값을 깊은 복사(`structuredClone`) |
| 새로 입력 | receiverName, receiverPhone, receiverZip, receiverAddress, deliveryMemo | 빈칸으로 시작, 이름·연락처·주소 필수 |
| 새 값으로 초기화 | orderDate(오늘), shipStatus(unsent), paid(false), courierId·courierName·trackingNo(빈값), source(manual), cafe24OrderNo(없음) | 화면에서 입금 여부만 일괄 변경 가능 |
| 추가 | copiedFrom(원본 주문 id) | 상세에 “○○ 주문에서 복제” 표시 |

```javascript
// features/orders/cloneOrder.js
import { writeBatch, doc, collection, increment, serverTimestamp } from 'firebase/firestore';
const KEEP = ['customerId', 'buyerName', 'buyerPhone', 'items', 'shippingFee', 'totalAmount'];

export function makeCloneDraft(src) {
  const kept = Object.fromEntries(KEEP.map((k) => [k, structuredClone(src[k] ?? null)]));
  return {
    ...kept,
    receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', deliveryMemo: '',
    orderDate: todayKST(), shipStatus: 'unsent', paid: false,
    courierId: null, courierName: '', trackingNo: '',
    source: 'manual', copiedFrom: src.id,
  };
}

// [저장하고 다음 받는사람] 한 번 = 주문 1건 저장. 반환한 id로 [취소] 가능
export async function saveOneClone(db, uid, draft, receiver, paid) {
  const order = { ...draft, ...receiver, paid };
  const ref = doc(collection(db, 'users', uid, 'orders'));
  const batch = writeBatch(db);
  batch.set(ref, { ...order, searchText: makeSearchText(order),
                   createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  if (draft.customerId) {                       // 주문자 누적 구매액·횟수 함께 갱신
    batch.update(doc(db, 'users', uid, 'customers', draft.customerId), {
      totalAmount: increment(draft.totalAmount), orderCount: increment(1),
      lastOrderDate: draft.orderDate,
    });
  }
  await batch.commit();
  return ref.id;
}
```

- 초안(draft)은 복제 화면에 머무는 동안 메모리에 두고, 입력 중인 받는사람은 `sessionStorage`에 임시 저장해 새로고침해도 복구한다.
- 저장 전 검사: 받는사람 이름·주소 필수, 연락처는 숫자만 남겨 9\~11자리. 바로 전에 같은 연락처로 저장했으면 "방금 같은 분께 등록했어요. 한 번 더 등록할까요?" 확인.
- 받는사람을 고객으로도 저장할지는 체크박스(기본 꺼짐)로 고른다.
- &#91;취소\]는 해당 주문을 삭제하고 주문자 누적 구매액·횟수를 같은 만큼 되돌린다.
- 디자인 단계(localStorage)에서는 같은 흐름을 `repo.add()`로 처리한다.

테스트: 복제 후 원본 주문이 그대로인지, 새 주문의 상품을 고쳐도 원본 상품이 바뀌지 않는지, 10명 연속 입력 후 주문 10건·고객 누적 구매액이 맞는지, \[취소\] 후 숫자가 되돌아가는지 확인한다.

## 8. 개발 순서, 배포, 테스트, 리스크

디자인 시안부터 배포까지 약 8주를 잡는다. 각 단계는 농가 주인이 직접 써 보고 통과해야 다음으로 넘어간다.

### 8-1. 개발 순서

1. **1\~2주차 · 디자인 시안(PART A)**: 제미나이 로고 생성, `tokens.css`, 모바일·태블릿·PC 페이지 3개(localStorage). 통과 기준: 농가 주인이 휴대폰으로 주문 1건을 도움 없이 등록.
2. **3주차 · React 뼈대**: Vite 프로젝트, 라우팅, 구간별 레이아웃, 공통 컴포넌트, localStorage 어댑터.
3. **4주차 · 고객·등급·상품**: CUS, GRD, PRD P0 전부. 전화·문자 링크.
4. **5주차 · 주문**: ORD P0(주문 복제·받는사람 연속 등록 포함), 상태·입금 토글, 여러 건 선택, 택배사 관리.
5. **6주차 · 송장·카페24·대시보드**: 송장 CSV, 운송장 입력·배송조회·발송 문자, 카페24 엑셀 가져오기, 대시보드.
6. **7주차 · Firebase 전환**: 구글 로그인, Firestore 어댑터, 보안 규칙·색인, 오프라인 저장, Python 이전 스크립트.
7. **8주차 · 테스트와 배포**: 실제 기기 테스트, 농가 주인 1주 시범 사용, Firebase Hosting 배포, PWA 홈 화면 추가 안내.
8. **배포 후 2주 · P1**: 고객 주문 이력, 택배사 파일로 운송장 일괄 입력, 문자 템플릿 편집, 증감 표시, 초성 검색.

### 8-2. 배포 절차

1. Firebase 콘솔에서 프로젝트 생성 → Authentication에서 Google 사용 설정 → Firestore 생성(서울 리전 `asia-northeast3`).
2. 웹 앱 등록 후 설정값을 `.env`(`VITE_FIREBASE_*`)에 넣고 `VITE_STORAGE=firestore`.
3. `firebase deploy --only firestore:rules,firestore:indexes`로 규칙·색인 먼저 배포.
4. `npm run build` → `firebase deploy --only hosting`. 이후에는 GitHub Actions가 `main` 병합 시 자동 배포.
5. Authentication > 승인된 도메인에 배포 주소(예: `ssakbonae.web.app`)와 사용할 도메인을 추가.
6. 무료 요금제 한도(하루 읽기 5만, 쓰기 2만, 저장 1GiB) 안에서 충분히 운영되나, 예산 알림을 설정해 둔다.

### 8-3. 테스트 체크리스트

- [ ] 갤럭시(삼성 인터넷, 크롬)·아이폰(사파리)에서 구글 로그인, 카카오톡 인앱 브라우저 안내 표시
- [ ] 새로고침·브라우저 재시작·비행기 모드에서 주문 등록 후 데이터 유지, 연결 후 동기화
- [ ] 다른 구글 계정으로 로그인하면 내 데이터가 보이지 않음(보안 규칙 에뮬레이터 테스트 포함)
- [ ] 실제 카페24 엑셀(.xlsx, EUC-KR CSV)로 가져오기, 같은 파일 두 번 올리면 중복 0건
- [ ] 송장 CSV를 엑셀로 열어 한글·연락처 앞자리 0 유지, 택배사 업로드 프로그램에 실제 등록
- [ ] 택배사 5곳 배송조회 링크 열림
- [ ] 안드로이드·아이폰에서 문자앱이 받는사람·내용이 채워진 채로 열림
- [ ] 대시보드 일·주·월 숫자가 수기 계산과 일치(월요일·월말 경계 포함)
- [ ] 글씨 200% 확대·시스템 글씨 크게 설정에서 화면이 깨지지 않음
- [ ] 50\~60대 사용자 5명 사용성 테스트: 주문 등록 → 송장 파일 → 운송장 입력 → 문자

### 8-4. 리스크와 대응

| 리스크 | 영향 | 대응 |
| --- | --- | --- |
| 카페24 엑셀 열 이름이 양식마다 다름 | 가져오기 실패 | 별칭 사전 + 수동 연결 저장, 실제 파일로 검증 |
| 택배사별 업로드 양식·인코딩 차이 | 송장 등록 실패 | 택배사 양식 정의를 설정에서 수정 가능, .xlsx 내보내기 병행 |
| 배송조회 주소 변경 | 조회 링크 오류 | 주소를 `couriers.js` 대신 설정 > 택배사 관리(S16)에서 사용자가 직접 수정, \[조회 시험\] 버튼으로 확인 |
| 인앱 브라우저에서 구글 로그인 차단 | 로그인 불가 | 인앱 감지 후 외부 브라우저 열기 안내 |
| 문자앱 1명씩 발송의 번거로움 | 하루 수십 건이면 시간 소요 | 목록에서 연속 발송 흐름, 발송 완료 표시. 수요가 커지면 유료 문자 서비스 검토 |
| 고객 개인정보 보관 | 유출 시 법적 책임 | 본인 전용 보안 규칙, HTTPS, 로그아웃 안내, 개인정보 처리 안내문 마련 |

### 8-5. 열린 질문

- [ ] 제미나이로 만든 북커버 이미지 확정 (4-5)
- [ ] 실제 카페24 주문 엑셀 양식 (그전까지 7-5 임시 양식 사용)
- [ ] 주로 쓰는 택배사와 그 택배사의 송장 업로드 양식
- [ ] 배송비 정책(고정 금액 / 일정 금액 이상 무료 / 제주·도서산간 추가)
