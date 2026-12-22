import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const ToastCtx = createContext(null);

// 보여 주는 시간: 기본 3초, 되돌리기가 있으면 5초(PRD 4-1), 오류는 6초 + [닫기]
const DURATION = { success: 3000, info: 3000, error: 6000 };
const UNDO_MS = 5000;
const ICON = { success: 'check', info: 'info', error: 'alert' };

/**
 * 화면 아래 가운데 알림. 한 번에 하나만 보인다.
 * const toast = useToast();
 * toast.success('저장했어요') · toast.error('…해 주세요') · toast.info('…', { action: { label: '되돌리기', icon, onClick }, duration })
 */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const close = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((type, message, opts = {}) => {
    clearTimeout(timer.current);
    const id = Date.now() + Math.random();
    setToast({ id, type, message, action: opts.action });
    if (type === 'success' && navigator.vibrate) navigator.vibrate(30);
    // duration: null이면 사용자가 누를 때까지 둔다 (새 버전 알림)
    if (opts.duration === null) return id;
    const ms = opts.duration ?? (opts.action ? Math.max(UNDO_MS, DURATION[type]) : DURATION[type]);
    timer.current = setTimeout(() => setToast((t) => (t?.id === id ? null : t)), ms);
    return id;
  }, []);

  const api = useMemo(
    () => ({
      show,
      close,
      success: (msg, opts) => show('success', msg, opts),
      error: (msg, opts) => show('error', msg, opts),
      info: (msg, opts) => show('info', msg, opts),
    }),
    [show, close],
  );

  return (
    <ToastCtx.Provider value={api}>
      {children}
      {/* 읽어 주는 기능이 바로 알 수 있게: 오류는 alert, 나머지는 status */}
      <div className="toast-zone">
        {toast && (
          <div key={toast.id} className={`toast toast-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'} aria-live={toast.type === 'error' ? 'assertive' : 'polite'}>
            <Icon name={ICON[toast.type]} size={22} stroke={3} className="t-ic" />
            <span className="t-msg">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="t-btn"
                onClick={async () => {
                  close();
                  await toast.action.onClick();
                }}
              >
                <Icon name={toast.action.icon || 'undo'} size={20} />
                {toast.action.label || '되돌리기'}
              </button>
            )}
            {toast.type === 'error' && (
              <button type="button" className="t-btn t-close" onClick={close}>
                <Icon name="x" size={20} />
                닫기
              </button>
            )}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
