import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from './Toast.jsx';
import { reportIfAuthLost } from '../lib/authLost.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import { toKoreanMessage } from '../lib/firebaseErrors.js';
import { SYNC_ERROR_EVENT } from '../data/repository.js';

const Ctx = createContext(null);

/**
 * 화면에서 자주 쓰는 알림 묶음 (ToastProvider 안에 둔다).
 * showToast(msg, { undo, ok }) · saved() · await confirm({ title, body, ok, danger })
 */
export function FeedbackProvider({ children }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null);

  const showToast = useCallback(
    (msg, opts = {}) => {
      const action = opts.undo ? { label: '되돌리기', onClick: opts.undo } : undefined;
      return toast.show(opts.ok ? 'success' : 'info', msg, { action });
    },
    [toast],
  );

  const saved = useCallback((msg = '저장했어요') => toast.success(msg), [toast]);

  // 저장소 요청이 실패해 아무도 잡지 않은 오류는 그 내용(한국어)을 오류 알림으로 보여 준다.
  useEffect(() => {
    // Firebase 오류(code가 있는 오류)는 영어 메시지 대신 한국어 문구로 바꿔 보여 준다
    const onReject = (e) => {
      const r = e.reason;
      if (typeof r?.code === 'string' && /^(auth\/|[a-z-]+$)/.test(r.code) && /Firebase|Firestore/.test(r.name || '')) {
        toast.error(toKoreanMessage(r));
        reportIfAuthLost(r);
        return;
      }
      const msg = r?.message;
      if (msg && /[가-힣]/.test(msg)) toast.error(msg);
    };
    // 오프라인에서 먼저 저장해 둔 내용이 연결된 뒤 서버에서 거절되면 알려 준다 (data/repository.js)
    const onSyncError = (e) => {
      toast.error(`저장해 둔 내용을 올리지 못했어요. ${toKoreanMessage(e.detail)}`);
      reportIfAuthLost(e.detail);
    };
    window.addEventListener('unhandledrejection', onReject);
    window.addEventListener(SYNC_ERROR_EVENT, onSyncError);
    return () => {
      window.removeEventListener('unhandledrejection', onReject);
      window.removeEventListener(SYNC_ERROR_EVENT, onSyncError);
    };
  }, [toast]);

  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);

  const closeDialog = (v) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  const value = useMemo(() => ({ showToast, saved, confirm, toast }), [showToast, saved, confirm, toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {dialog && <ConfirmDialog {...dialog} onClose={closeDialog} />}
    </Ctx.Provider>
  );
}

export function useFeedback() {
  return useContext(Ctx);
}
