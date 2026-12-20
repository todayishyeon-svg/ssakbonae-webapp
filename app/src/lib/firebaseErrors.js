// Firebase(로그인·Firestore) 오류 코드를 사용자에게 보여 줄 한국어 문구로 바꾼다.
// 문구에는 "무슨 일인지 + 어떻게 하면 되는지"를 함께 쓴다 (PRD 4-1).

const MESSAGES = {
  /* ---- 로그인 (auth/…) ---- */
  'auth/network-request-failed': '인터넷이 연결되지 않아 로그인하지 못했어요. 와이파이나 데이터를 켠 뒤 다시 눌러 주세요.',
  'auth/popup-blocked': '로그인 창이 막혔어요. 브라우저 주소창 옆의 팝업 차단을 풀고 다시 눌러 주세요.',
  'auth/unauthorized-domain': '이 주소에서는 로그인을 쓸 수 없어요. Firebase 콘솔의 승인된 도메인에 이 주소를 넣어 주세요.',
  'auth/operation-not-allowed': 'Google 로그인이 아직 켜져 있지 않아요. Firebase 콘솔에서 Google 로그인을 사용으로 바꿔 주세요.',
  'auth/too-many-requests': '로그인 시도가 너무 많았어요. 잠시 기다렸다가 다시 눌러 주세요.',
  'auth/user-disabled': '사용이 중지된 계정이에요. 다른 Google 계정으로 로그인해 주세요.',
  'auth/account-exists-with-different-credential': '같은 이메일로 다른 방법으로 가입한 계정이 있어요. 처음 가입한 방법으로 로그인해 주세요.',
  'auth/web-storage-unsupported': '이 브라우저에서는 로그인을 기억할 수 없어요. 크롬이나 사파리로 열어 주세요.',
  'auth/operation-not-supported-in-this-environment': '이 브라우저에서는 로그인할 수 없어요. 크롬이나 사파리로 열어 주세요.',
  'auth/invalid-api-key': 'Firebase 설정값(API 키)이 맞지 않아요. .env의 VITE_FIREBASE_API_KEY를 확인해 주세요.',
  'auth/internal-error': '로그인 중에 문제가 생겼어요. 잠시 뒤 다시 눌러 주세요.',
  'auth/timeout': '로그인 응답이 늦어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',

  /* ---- Firestore ---- */
  'permission-denied': '내 정보에 접근할 권한이 없어요. 로그아웃했다가 다시 로그인해 주세요. 계속되면 Firestore 보안 규칙을 확인해 주세요.',
  unauthenticated: '로그인이 풀렸어요. 다시 로그인해 주세요.',
  unavailable: '인터넷이 연결되지 않아 저장소에 닿지 못했어요. 연결을 확인하고 다시 시도해 주세요.',
  'deadline-exceeded': '저장소 응답이 너무 늦어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
  'not-found': '저장소에서 찾는 정보가 없어요. Firebase 콘솔에서 Firestore 데이터베이스를 만들었는지 확인해 주세요.',
  'resource-exhausted': '오늘 쓸 수 있는 저장 횟수를 다 썼어요. 내일 다시 시도하거나 Firebase 요금제를 확인해 주세요.',
  'failed-precondition': '저장소 준비가 덜 됐어요. 잠시 뒤 다시 시도해 주세요.',
  aborted: '다른 곳에서 같은 정보를 고치고 있어서 멈췄어요. 다시 시도해 주세요.',
  'already-exists': '이미 저장된 정보예요. 화면을 새로 고친 뒤 확인해 주세요.',
  'invalid-argument': '저장할 값이 올바르지 않아요. 입력한 내용을 확인해 주세요.',
  cancelled: '요청이 취소됐어요. 다시 시도해 주세요.',
  internal: '저장소에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
};

// 사용자가 스스로 창을 닫은 경우 등: 알리지 않는다
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export function isSilentAuthError(err) {
  return SILENT.has(err?.code);
}

/** 오류를 한국어 문구로. 모르는 코드면 fallback */
export function koreanError(err, fallback = '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.') {
  const code = err?.code || '';
  return MESSAGES[code] || MESSAGES[code.replace(/^firestore\//, '')] || fallback;
}
