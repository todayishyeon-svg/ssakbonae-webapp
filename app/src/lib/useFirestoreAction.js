// 저장·삭제 같은 비동기 작업을 감싼다: 실행 중(busy), 성공 토스트, 실패 시 한국어 오류 토스트.
// 실패해도 입력한 내용은 건드리지 않는다. 폼은 { ok: true }일 때만 비우거나 화면을 옮긴다.
//
//   const { run, busy } = useFirestoreAction();
//   const { ok } = await run(() => add('products', form), { success: '상품을 저장했어요' });
//   if (ok) navigate('/products');
import { useCallback, useRef, useState } from 'react';
import { useToast } from '../components/Toast.jsx';
import { toKoreanMessage } from './firebaseErrors.js';
import { reportIfAuthLost } from './authLost.js';

const QUEUED = '인터넷이 끊겨서 이 기기에 먼저 저장했어요. 연결되면 자동으로 올라가요.';

export function useFirestoreAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef(false); // 두 번 눌러도 한 번만 실행

  const run = useCallback(
    // success: 문구, 또는 결과를 받아 문구를 만드는 함수
    async (task, { success = '저장했어요' } = {}) => {
      if (running.current) return { ok: false, skipped: true };
      running.current = true;
      setBusy(true);
      try {
        const result = await task();
        if (typeof navigator !== 'undefined' && navigator.onLine === false) toast.info(QUEUED);
        else if (success) toast.success(typeof success === 'function' ? success(result) : success);
        return { ok: true, result };
      } catch (error) {
        toast.error(toKoreanMessage(error));
        reportIfAuthLost(error);
        return { ok: false, error };
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [toast],
  );

  return { run, busy };
}
