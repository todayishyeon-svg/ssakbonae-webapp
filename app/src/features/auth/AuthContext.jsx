import { createContext, useContext, useState } from 'react';

// 임시 로그인: 로그인 표시(업무 데이터 아님)만 브라우저에 남긴다.
// 다음 단계에서 Google 로그인(모바일 redirect, PC popup)으로 바꾸고,
// 첫 로그인 때 ensureInitialized()로 기본 등급·택배사를 만든다 (PRD 7-3).
const KEY = 'ssakbonae:v1:session';
const Ctx = createContext(null);

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  const login = async () => {
    const u = { uid: 'local', name: '시험 사용자', email: '' };
    localStorage.setItem(KEY, JSON.stringify(u));
    setUser(u);
  };
  const logout = () => {
    localStorage.removeItem(KEY);
    setUser(null);
  };

  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}

/** 카카오톡 등 앱 안 브라우저는 Google 로그인이 막힌다 (AUTH-01) */
export function isInAppBrowser() {
  return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp/i.test(navigator.userAgent);
}
