// users/{uid} 문서(농가 정보·글씨 크기·문자 템플릿)를 실시간으로 읽는다 → { profile, loading, error, retry }
// 비어 있는 칸은 기본값으로 채워 준다.
import { useCallback, useEffect, useState } from 'react';
import { subscribeProfile } from '../data/repository.js';
import { reportIfAuthLost } from './authLost.js';
import { useAuth } from '../app/AuthProvider.jsx';
import { DEFAULT_SETTINGS } from '../data/defaults.js';

export const FONT_SCALES = [
  { value: 1, label: '보통' },
  { value: 1.125, label: '크게' },
  { value: 1.25, label: '아주 크게' },
];

export function withDefaults(raw) {
  const p = raw || {};
  return {
    farmName: p.farmName || '',
    ownerPhone: p.ownerPhone || '',
    address: p.address || '',
    fontScale: FONT_SCALES.some((s) => s.value === p.fontScale) ? p.fontScale : 1,
    smsTemplates: { ...DEFAULT_SETTINGS.smsTemplates, ...(p.smsTemplates || {}) },
    lastCustomerBackupAt: p.lastCustomerBackupAt || p.lastBackup || '', // 마지막 고객 백업 날짜 (YYYY-MM-DD, 예전 이름 lastBackup도 읽음)
  };
}

export function useProfile() {
  const uid = useAuth()?.user?.uid;
  const [state, setState] = useState({ profile: withDefaults(null), loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) {
      setState({ profile: withDefaults(null), loading: false, error: null });
      return undefined;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      return subscribeProfile(
        (raw) => setState({ profile: withDefaults(raw), loading: false, error: null }),
        (error) => {
          reportIfAuthLost(error);
          setState((s) => ({ ...s, loading: false, error }));
        },
      );
    } catch (error) {
      reportIfAuthLost(error);
      setState((s) => ({ ...s, loading: false, error }));
      return undefined;
    }
  }, [uid, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}

/** 글씨 크기: html의 font-size를 바꾼다. 크기를 모두 rem으로 써서 화면 전체가 함께 커진다 */
export function applyFontScale(scale) {
  const root = document.documentElement;
  if (!scale || scale === 1) root.style.removeProperty('font-size');
  else root.style.fontSize = `${scale * 100}%`;
}
