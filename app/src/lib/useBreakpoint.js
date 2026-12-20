import { useEffect, useState } from 'react';

// 모바일 0~767 / 태블릿 768~1279 / PC 1280~ (PRD 5-1)
// em 단위: 브라우저 기본 글자(16px)일 때 768px·1280px과 같고, 글자를 크게 설정하면 그만큼 일찍 좁은 화면 배치로 바뀐다.
const TABLET = '(min-width: 48em)';
const DESKTOP = '(min-width: 80em)';

function current() {
  if (typeof window === 'undefined') return 'mobile';
  if (window.matchMedia(DESKTOP).matches) return 'desktop';
  if (window.matchMedia(TABLET).matches) return 'tablet';
  return 'mobile';
}

export function useBreakpoint() {
  const [bp, setBp] = useState(current);
  useEffect(() => {
    const mqs = [window.matchMedia(TABLET), window.matchMedia(DESKTOP)];
    const on = () => setBp(current());
    mqs.forEach((m) => m.addEventListener('change', on));
    return () => mqs.forEach((m) => m.removeEventListener('change', on));
  }, []);
  return bp;
}

/** 300ms 늦춰서 검색 (PRD 6-4) */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
