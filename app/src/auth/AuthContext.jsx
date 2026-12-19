import { createContext, useContext, useState } from 'react';
import { ensureInitialized } from '../data/DataContext.jsx';

// 디자인 단계 로그인: 브라우저에 로그인 표시만 남긴다.
// Firebase 단계에서 Google 로그인(모바일 redirect, PC popup)으로 바꾼다 (PRD 6-1).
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
    await ensureInitialized();
    const u = { uid: 'local', name: '김햇살', email: '' };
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
