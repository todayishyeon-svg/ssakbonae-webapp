// 로그인 방식 고르기 (PRD 7-3 + 안전장치)
//  - VITE_AUTH_MODE=popup 이면 모든 기기에서 로그인 창(popup)만 쓴다.
//  - 그 밖에는 휴대폰·태블릿이고 redirect를 쓸 수 있는 주소일 때만 페이지 이동(redirect), 나머지는 popup.
//  - redirect 로그인이 오류로 끝났거나, 돌아왔는데도 로그인이 안 돼 있으면 이 탭에서는 다음부터 popup으로 한다.
//    (브라우저는 사용자가 누르지 않은 팝업을 막으므로, 자동으로 바로 띄우지 않고 다음 [로그인] 누름에서 popup을 쓴다)
//  redirect는 다른 주소로 다녀오므로 상태를 메모리에 둘 수 없어 sessionStorage에 표시만 남긴다(업무 데이터 아님, 탭을 닫으면 사라짐).

const PENDING_KEY = 'ssakbonae:auth-redirect-pending';
const FAILED_KEY = 'ssakbonae:auth-redirect-failed';
// sessionStorage를 못 쓰는 브라우저(개인 정보 보호 모드 등)에서도 이 화면이 떠 있는 동안은 기억한다
let failedInMemory = false;

/** .env의 VITE_AUTH_MODE → 'popup'(항상 로그인 창) | 'auto'(기기에 따라) */
export function authModeFromEnv(value) {
  return String(value || '').trim().toLowerCase() === 'popup' ? 'popup' : 'auto';
}

/**
 * @param {{ envMode: 'popup'|'auto', redirectFailed: boolean, touch: boolean, mobileUa: boolean, canRedirect: boolean }} o
 * @returns {'popup'|'redirect'}
 */
export function chooseSignInMode({ envMode, redirectFailed, touch, mobileUa, canRedirect }) {
  if (envMode === 'popup' || redirectFailed) return 'popup';
  return touch && mobileUa && canRedirect ? 'redirect' : 'popup';
}

/**
 * redirect에서 돌아온 뒤 판단: 'ok' | 'failed'(오류, 또는 다녀왔는데 로그인 안 됨) | 'none'(redirect를 하지 않았음)
 * @param {{ pending: boolean, error: unknown, hasUser: boolean }} o
 */
export function redirectOutcome({ pending, error, hasUser }) {
  if (error) return 'failed';
  if (!pending) return 'none';
  return hasUser ? 'ok' : 'failed';
}

function store() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null; // 사파리 개인 정보 보호 모드 등
  }
}

export const redirectMarks = {
  setPending() {
    try {
      store()?.setItem(PENDING_KEY, '1');
    } catch {
      // 저장소가 가득 찼거나 막혔으면 표시 없이 진행 (돌아와서 오류면 그래도 안내한다)
    }
  },
  takePending() {
    try {
      const s = store();
      const v = s?.getItem(PENDING_KEY) === '1';
      s?.removeItem(PENDING_KEY);
      return v;
    } catch {
      return false;
    }
  },
  setFailed(on) {
    failedInMemory = !!on;
    const s = store();
    try {
      if (on) s?.setItem(FAILED_KEY, '1');
      else s?.removeItem(FAILED_KEY);
    } catch {
      // 메모리 값(failedInMemory)으로 충분하다
    }
  },
  failed() {
    try {
      return failedInMemory || store()?.getItem(FAILED_KEY) === '1';
    } catch {
      return failedInMemory;
    }
  },
};
