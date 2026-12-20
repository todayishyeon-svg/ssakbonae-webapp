// 로그인 상태 (PRD 3-1 AUTH, 7-3)
//  - onAuthStateChanged로 user·loading을 관리하고 useAuth()로 내준다.
//  - browserLocalPersistence: 브라우저를 닫았다 열어도 로그인이 유지된다.
//  - 로그인하면 ensureUserSetup()으로 첫 로그인 기본값을 만든다 (setup 상태).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase.js';
import { ensureUserSetup } from '../data/userSetup.js';
import { isSilentAuthError } from '../lib/firebaseErrors.js';

// 설정값이 없으면 auth가 null이다 (App이 안내 화면을 보여 주므로 여기까지 오지 않는다)
// 클릭 뒤 바로 팝업을 열어야 팝업 차단에 덜 걸리므로, 끝났는지 표시해 두고 끝났으면 기다리지 않는다
let persistenceDone = !auth;
const persistenceReady = auth
  ? setPersistence(auth, browserLocalPersistence)
      .catch(() => {})
      .finally(() => {
        persistenceDone = true;
      })
  : Promise.resolve();

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [fbUser, setFbUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [setup, setSetup] = useState({ status: 'idle', error: null });
  const [attempt, setAttempt] = useState(0);
  // 내 정보에서 직접 로그아웃했으면 다음 로그인 뒤 /me로 돌아가지 않게 한다
  const [signedOutByUser, setSignedOutByUser] = useState(false);

  useEffect(() => {
    // redirect 로그인에서 돌아왔을 때 실패했으면 로그인 화면이 알려 준다
    getRedirectResult(auth).catch((e) => {
      if (!isSilentAuthError(e)) setAuthError(e);
    });
    return onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      if (u) setSignedOutByUser(false);
      setLoading(false);
    });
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
    if (!persistenceDone) await persistenceReady;
    if (mode === 'redirect') return signInWithRedirect(auth, googleProvider);
    try {
      return await signInWithPopup(auth, googleProvider);
    } catch (e) {
      if (e?.code === 'auth/popup-blocked') return signInWithRedirect(auth, googleProvider);
      throw e;
    }
  }, []);

  const signOut = useCallback(async () => {
    setSignedOutByUser(true);
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      setSignedOutByUser(false);
      throw e;
    }
  }, []);
  const retrySetup = useCallback(() => setAttempt((n) => n + 1), []);
  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearSignedOut = useCallback(() => setSignedOutByUser(false), []);

  const user = useMemo(
    () => (fbUser ? { uid: fbUser.uid, name: fbUser.displayName || '', email: fbUser.email || '', photoURL: fbUser.photoURL || '' } : null),
    [fbUser],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, signedOutByUser, clearSignedOut, authError, clearAuthError, setup, retrySetup }),
    [user, loading, signIn, signOut, signedOutByUser, clearSignedOut, authError, clearAuthError, setup, retrySetup],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
