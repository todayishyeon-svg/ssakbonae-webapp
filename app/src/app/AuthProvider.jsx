// 로그인 상태 (PRD 3-1 AUTH, 7-3)
//  - onAuthStateChanged로 user·loading을 관리하고 useAuth()로 내준다.
//  - 로그인 유지: getAuth() 기본값(indexedDB → localStorage 순, 둘 다 LOCAL)이라 브라우저를 닫았다 열어도 유지된다.
//    setPersistence(browserLocalPersistence)로 바꾸면 indexedDB에 남은 로그인 정보와 둘로 갈라져
//    다른 탭에서 로그아웃해도 이 탭이 로그인된 채로 남았다(2026-12-22 확인). 그래서 기본값을 그대로 쓴다.
//  - 로그인하면 ensureUserSetup()으로 첫 로그인 기본값을 만든다 (setup 상태).
//  - 이 탭에서 [로그아웃]을 누르지 않았는데 로그인이 풀리면(다른 탭에서 로그아웃, 토큰 만료·취소) sessionExpired를 켠다.
//    ProtectedRoute가 /login으로 보내고, 로그인 화면이 "로그인이 풀렸어요"를 보여 준다.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase.js';
import { ensureUserSetup } from '../data/userSetup.js';
import { isSilentAuthError } from '../lib/firebaseErrors.js';
import { AUTH_LOST_EVENT } from '../lib/authLost.js';
import { authModeFromEnv, chooseSignInMode, redirectMarks, redirectOutcome } from '../lib/authMode.js';

/** VITE_AUTH_MODE=popup 이면 모든 기기에서 로그인 창만 쓴다 (.env.example) */
const ENV_AUTH_MODE = authModeFromEnv(import.meta.env.VITE_AUTH_MODE);


/**
 * redirect 로그인은 앱 주소와 authDomain(로그인 도우미 주소)이 같을 때만 쓴다.
 * 다르면(localhost, 기본 xxx.firebaseapp.com과 다른 배포 주소) 크롬이 남의 주소 저장소를 막아서
 * 로그인하고 돌아와도 로그인이 안 된 채로 남는다 (Firebase "redirect 로그인 모범 사례", 2026-12-22 확인).
 */
export function canUseRedirect() {
  return !!auth && typeof window !== 'undefined' && auth.config?.authDomain === window.location.host;
}

/**
 * 휴대폰·태블릿(손가락 터치 기기) + redirect를 쓸 수 있을 때만 'redirect', 그 밖은 'popup' (PRD 7-3).
 * VITE_AUTH_MODE=popup 이거나 이 탭에서 redirect 로그인이 한 번 실패했으면 늘 'popup' (lib/authMode.js)
 */
export function preferredSignInMode() {
  if (typeof window === 'undefined') return 'popup';
  return chooseSignInMode({
    envMode: ENV_AUTH_MODE,
    redirectFailed: redirectMarks.failed(),
    touch: !!window.matchMedia?.('(pointer: coarse)').matches,
    mobileUa: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''),
    canRedirect: canUseRedirect(),
  });
}

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [fbUser, setFbUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [setup, setSetup] = useState({ status: 'idle', error: null });
  const [attempt, setAttempt] = useState(0);
  // 내 정보에서 직접 로그아웃했으면 다음 로그인 뒤 /me로 돌아가지 않게 한다
  const [signedOutByUser, setSignedOutByUser] = useState(false);
  // 직접 로그아웃하지 않았는데 로그인이 풀렸다 → 로그인 화면에 안내
  const [sessionExpired, setSessionExpired] = useState(false);
  // redirect 로그인이 실패했거나 다녀왔는데도 로그인이 안 됐다 → 로그인 화면이 "한 번 더 누르면 작은 창으로" 안내
  const [redirectFallback, setRedirectFallback] = useState(false);
  const hadUser = useRef(false); // 이 탭에서 한 번이라도 로그인한 채였는지
  const localSignOut = useRef(false); // 이 탭에서 [로그아웃]을 눌렀는지 (콜백 안에서 최신 값을 보려고 ref)

  useEffect(() => {
    // redirect 로그인에서 돌아왔을 때: 오류이거나 로그인이 안 돼 있으면 다음부터 popup으로 (안전장치)
    const pending = redirectMarks.takePending();
    const settle = (error, hasUser) => {
      const outcome = redirectOutcome({ pending, error, hasUser });
      if (outcome === 'failed') {
        redirectMarks.setFailed(true);
        setRedirectFallback(true);
      } else if (outcome === 'ok') {
        redirectMarks.setFailed(false);
      }
    };
    getRedirectResult(auth).then(
      (res) => settle(null, !!(res?.user || auth.currentUser)),
      (e) => {
        settle(e, false);
        if (!isSilentAuthError(e)) setAuthError(e);
      },
    );
    return onAuthStateChanged(auth, (u) => {
      if (u) {
        hadUser.current = true;
        localSignOut.current = false;
        setSignedOutByUser(false);
        setSessionExpired(false);
      } else if (hadUser.current && !localSignOut.current) {
        // 다른 탭에서 로그아웃했거나, 토큰을 새로 받지 못해 Firebase가 로그아웃시켰다
        setSessionExpired(true);
      }
      if (!u) hadUser.current = false;
      setFbUser(u);
      setLoading(false);
    });
  }, []);

  // 화면에서 '로그인이 풀렸다'는 오류(unauthenticated 등)를 받으면 토큰을 새로 받아 본다. 안 되면 로그아웃 처리
  useEffect(() => {
    const onLost = () => {
      if (localSignOut.current || !hadUser.current) return;
      const u = auth.currentUser;
      if (!u) {
        setSessionExpired(true);
        return;
      }
      u.getIdToken(true).catch((e) => {
        // 인터넷이 잠깐 끊겨 토큰을 못 받은 것은 로그인이 풀린 게 아니다
        if (e?.code === 'auth/network-request-failed' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
        setSessionExpired(true);
        firebaseSignOut(auth).catch(() => {});
      });
    };
    window.addEventListener(AUTH_LOST_EVENT, onLost);
    return () => window.removeEventListener(AUTH_LOST_EVENT, onLost);
  }, []);

  const uid = fbUser?.uid;
  useEffect(() => {
    if (!uid) {
      setSetup({ status: 'idle', error: null });
      return undefined;
    }
    let alive = true;
    setSetup({ status: 'running', error: null });
    ensureUserSetup(auth.currentUser || fbUser).then(
      () => alive && setSetup({ status: 'done', error: null }),
      (error) => alive && setSetup({ status: 'error', error }),
    );
    return () => {
      alive = false;
    };
    // fbUser 객체가 바뀌어도 같은 사람이면 다시 하지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, attempt]);

  /** mode: 'popup'(PC) | 'redirect'(모바일·태블릿). 팝업이 막히면 redirect로 다시 한다 */
  const signIn = useCallback(async (mode) => {
    if (mode === 'redirect') {
      redirectMarks.setPending(); // 돌아와서 성공·실패를 판단하려고 표시
      return signInWithRedirect(auth, googleProvider);
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setRedirectFallback(false);
      return cred;
    } catch (e) {
      // 팝업이 막혔을 때 redirect로 다시 하는 것도 redirect가 되는 주소에서만 (아니면 팝업 차단을 풀라고 안내)
      // (redirect가 이미 한 번 실패한 탭이면 다시 redirect로 가지 않는다)
      if (e?.code === 'auth/popup-blocked' && canUseRedirect() && !redirectMarks.failed() && ENV_AUTH_MODE !== 'popup') {
        redirectMarks.setPending();
        return signInWithRedirect(auth, googleProvider);
      }
      throw e;
    }
  }, []);

  const signOut = useCallback(async () => {
    localSignOut.current = true;
    setSignedOutByUser(true);
    setSessionExpired(false);
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      localSignOut.current = false;
      setSignedOutByUser(false);
      throw e;
    }
  }, []);
  const retrySetup = useCallback(() => setAttempt((n) => n + 1), []);
  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearSignedOut = useCallback(() => setSignedOutByUser(false), []);
  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);
  const clearRedirectFallback = useCallback(() => setRedirectFallback(false), []);

  const user = useMemo(
    () => (fbUser ? { uid: fbUser.uid, name: fbUser.displayName || '', email: fbUser.email || '', photoURL: fbUser.photoURL || '' } : null),
    [fbUser],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, signedOutByUser, clearSignedOut, sessionExpired, clearSessionExpired, redirectFallback, clearRedirectFallback, authError, clearAuthError, setup, retrySetup }),
    [user, loading, signIn, signOut, signedOutByUser, clearSignedOut, sessionExpired, clearSessionExpired, redirectFallback, clearRedirectFallback, authError, clearAuthError, setup, retrySetup],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
