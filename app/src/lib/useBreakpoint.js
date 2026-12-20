import { useEffect, useState } from 'react';

// 모바일 0~767 / 태블릿 768~1279 / PC 1280~ (PRD 4-2)
const TABLET = '(min-width: 768px)';
const DESKTOP = '(min-width: 1280px)';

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
