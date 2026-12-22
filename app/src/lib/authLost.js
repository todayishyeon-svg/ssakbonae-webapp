// 로그인이 풀렸다는 오류(토큰 만료·계정 정지 등)를 AuthProvider에 알린다.
// 화면의 오류 처리(useCollection·useFirestoreAction·useProfile 등)가 오류를 받으면 reportIfAuthLost(error)를 부른다.
// AuthProvider가 확인한 뒤(토큰을 새로 받아 보고) 정말 풀렸으면 /login으로 보내고 "로그인이 풀렸어요"를 보여 준다.

export const AUTH_LOST_EVENT = 'ssakbonae:auth-lost';

const CODES = new Set(['unauthenticated', 'auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-disabled', 'auth/user-not-found']);

export function isAuthLost(error) {
  return CODES.has(error?.code);
}

export function reportIfAuthLost(error) {
  if (isAuthLost(error) && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(AUTH_LOST_EVENT, { detail: error }));
}
