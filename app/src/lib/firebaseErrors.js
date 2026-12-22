// Firebase(로그인·Firestore) 오류를 사용자에게 보여 줄 한국어 문구로 바꾼다.
// 문구에는 "무슨 일인지 + 어떻게 하면 되는지"를 함께 쓴다 (PRD 4-1).

const OFFLINE = '인터넷 연결이 불안정해요. 와이파이나 데이터를 확인해 주세요. 연결되면 자동으로 이어서 해요.';

const MESSAGES = {
  /* ---- Firestore ---- */
  // 보안 규칙이 거절: 남의 데이터이거나(로그인 문제), 저장하려는 내용이 규칙 검사(우편번호 5자리 등)에 맞지 않을 때
  'permission-denied': '권한이 없거나 저장할 수 없는 내용이에요. 빠진 칸(우편번호·주소·이름 등)이 없는지 확인해 주세요. 그래도 안 되면 로그아웃한 뒤 다시 로그인해 주세요.',
  unauthenticated: '로그인이 풀렸어요. 다시 로그인해 주세요.',
  unavailable: OFFLINE,
  'deadline-exceeded': OFFLINE,
  'resource-exhausted': '오늘 사용량이 너무 많아요. 잠시 후 다시 시도해 주세요.',
  'not-found': '찾는 정보가 없어요. 이미 삭제됐을 수 있어요.',
  'failed-precondition': '자료를 준비하고 있어요. 잠시 후 다시 시도해 주세요.', // 색인 만드는 중

  /* ---- 로그인 (auth/…) ---- */
  'auth/popup-blocked': '로그인 창이 막혔어요. 브라우저 주소창 옆의 팝업 차단을 풀고 다시 눌러 주세요.',
  'auth/network-request-failed': '인터넷이 연결되지 않아 로그인하지 못했어요. 와이파이나 데이터를 켠 뒤 다시 눌러 주세요.',
  'auth/unauthorized-domain': '이 주소에서는 로그인을 쓸 수 없어요. Firebase 콘솔의 승인된 도메인에 이 주소를 넣어 주세요.',
  'auth/operation-not-allowed': 'Google 로그인이 아직 켜져 있지 않아요. Firebase 콘솔에서 Google 로그인을 사용으로 바꿔 주세요.',
  'auth/too-many-requests': '로그인 시도가 너무 많았어요. 잠시 기다렸다가 다시 눌러 주세요.',
  'auth/user-disabled': '사용이 중지된 계정이에요. 다른 Google 계정으로 로그인해 주세요.',
  'auth/account-exists-with-different-credential': '같은 이메일로 다른 방법으로 가입한 계정이 있어요. 처음 가입한 방법으로 로그인해 주세요.',
  'auth/web-storage-unsupported': '이 브라우저에서는 로그인을 기억할 수 없어요. 크롬이나 사파리로 열어 주세요.',
  'auth/operation-not-supported-in-this-environment': '이 브라우저에서는 로그인할 수 없어요. 크롬이나 사파리로 열어 주세요.',
  'auth/invalid-api-key': 'Firebase 설정값(API 키)이 맞지 않아요. .env의 VITE_FIREBASE_API_KEY를 확인해 주세요.',
  'auth/timeout': '로그인 응답이 늦어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',
  'auth/internal-error': '로그인 중에 문제가 생겼어요. 잠시 뒤 다시 눌러 주세요.',
};

// 사용자가 스스로 창을 닫은 경우 등: 알리지 않는다
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export function isSilentAuthError(error) {
  return SILENT.has(error?.code);
}

/** 오류 → 한국어 문구. 모르는 코드면 오류 코드를 함께 보여 준다 */
export function toKoreanMessage(error) {
  const code = String(error?.code || '').replace(/^firestore\//, '');
  if (MESSAGES[code]) return MESSAGES[code];
  // 앱이 직접 만든 한국어 오류(코드 없음)는 그대로 보여 준다
  if (!code && /[가-힣]/.test(error?.message || '')) return error.message;
  return `잠시 문제가 생겼어요. 다시 시도해 주세요. (오류 코드: ${code || error?.name || '알 수 없음'})`;
}
