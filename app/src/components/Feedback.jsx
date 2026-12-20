import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const Ctx = createContext(null);

/** 토스트(저장했어요 · 되돌리기)와 확인 창을 한 곳에서 관리 */
export function FeedbackProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback((msg, opts = {}) => {
    clearTimeout(timer.current);
    const id = Date.now();
    setToast({ id, msg, undo: opts.undo, ok: opts.ok });
    if (opts.ok && navigator.vibrate) navigator.vibrate(30);
    // 되돌리기가 있으면 5초, 아니면 3초 (PRD 4-3)
    timer.current = setTimeout(() => setToast((t) => (t?.id === id ? null : t)), opts.undo ? 5000 : 3000);
  }, []);

  const saved = useCallback((msg = '저장했어요') => showToast(msg, { ok: true }), [showToast]);

  // 저장소 요청이 실패해 아무도 잡지 않은 오류는 그 내용(한국어)을 토스트로 알려 준다.
  useEffect(() => {
    const onReject = (e) => {
      const msg = e.reason?.message;
      if (msg && /[가-힣]/.test(msg)) showToast(msg);
    };
    window.addEventListener('unhandledrejection', onReject);
    return () => window.removeEventListener('unhandledrejection', onReject);
  }, [showToast]);

  /** await confirm({ title, body, ok, danger }) → true / false */
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);

  const closeDialog = (v) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <Ctx.Provider value={{ showToast, saved, confirm }}>
      {children}
      {toast && (
        <div className="toast" role="status" aria-live="polite" key={toast.id}>
          {toast.ok && <Icon name="check" size={22} stroke={3} className="ok" />}
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={async () => {
                setToast(null);
                await toast.undo();
              }}
            >
              <Icon name="undo" size={20} />
              되돌리기
            </button>
          )}
        </div>
      )}
      {dialog && <ConfirmDialog {...dialog} onClose={closeDialog} />}
    </Ctx.Provider>
  );
}

function ConfirmDialog({ title, body, ok = '확인', cancel = '취소', danger, onClose }) {
  const okRef = useRef(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="dscrim" onClick={() => onClose(false)} />
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-b">
        <p className="t" id="dlg-t">{title}</p>
        {body && <p className="b" id="dlg-b">{body}</p>}
        <div className="row-btns">
          <button type="button" className="btn btn-quiet" onClick={() => onClose(false)}>
            {cancel}
          </button>
          <button type="button" ref={okRef} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => onClose(true)}>
            {ok}
          </button>
        </div>
      </div>
    </>
  );
}

export function useFeedback() {
  return useContext(Ctx);
}
