// repository.subscribe로 컬렉션을 실시간 구독한다 → { data, loading, error, fromCache, retry }
// 오류가 나면 화면 위에 <ErrorBanner error={error} onRetry={retry} />를 보여 준다.
//
//   const { data: orders, loading, error, retry } = useCollection({ col: 'orders', orderBy: [['orderDate', 'desc']] });
import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from '../data/repository.js';
import { useAuth } from '../app/AuthProvider.jsx';
import { reportIfAuthLost } from './authLost.js';

const EMPTY = { data: [], loading: false, error: null, fromCache: false };

export function useCollection(query) {
  const uid = useAuth()?.user?.uid;
  // 같은 조건이면 다시 구독하지 않는다. 비교에만 문자열을 쓰고, 실제 조건은 원래 객체(Date 등)를 그대로 쓴다
  const key = query ? JSON.stringify(query) : '';
  const queryRef = useRef(query);
  queryRef.current = query;
  const lastKey = useRef(null);
  const [state, setState] = useState({ ...EMPTY, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid || !key) {
      setState(EMPTY);
      return undefined;
    }
    // 다른 사람·다른 조건이면 이전 목록을 비운다 (다시 불러오기일 때만 남겨 둔다)
    const sameQuery = lastKey.current === `${uid}|${key}`;
    lastKey.current = `${uid}|${key}`;
    setState((s) => (sameQuery ? { ...s, loading: true, error: null } : { ...EMPTY, loading: true }));
    try {
      return subscribe(
        queryRef.current,
        (data, meta) => setState({ data, loading: false, error: null, fromCache: meta.fromCache }),
        (error) => {
          reportIfAuthLost(error);
          setState((s) => ({ ...s, loading: false, error }));
        },
      );
    } catch (error) {
      reportIfAuthLost(error);
      setState({ ...EMPTY, error });
      return undefined;
    }
  }, [uid, key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
