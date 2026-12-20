// repository.subscribe로 컬렉션을 실시간 구독한다 → { data, loading, error, fromCache, retry }
// 오류가 나면 화면 위에 <ErrorBanner error={error} onRetry={retry} />를 보여 준다.
//
//   const { data: orders, loading, error, retry } = useCollection({ col: 'orders', orderBy: [['orderDate', 'desc']] });
import { useCallback, useEffect, useState } from 'react';
import { subscribe } from '../data/repository.js';
import { useAuth } from '../app/AuthProvider.jsx';

const EMPTY = { data: [], loading: false, error: null, fromCache: false };

export function useCollection(query) {
  const uid = useAuth()?.user?.uid;
  const key = query ? JSON.stringify(query) : ''; // 같은 조건이면 다시 구독하지 않는다
  const [state, setState] = useState({ ...EMPTY, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid || !key) {
      setState(EMPTY);
      return undefined;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      return subscribe(
        JSON.parse(key),
        (data, meta) => setState({ data, loading: false, error: null, fromCache: meta.fromCache }),
        (error) => setState((s) => ({ ...s, loading: false, error })),
      );
    } catch (error) {
      setState({ ...EMPTY, error });
      return undefined;
    }
  }, [uid, key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
