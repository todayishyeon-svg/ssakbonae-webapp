import { useEffect, useRef } from 'react';
import Button from './Button.jsx';

/** 확인 창. 삭제처럼 되돌리기 어려운 일은 danger로 빨강 버튼을 쓴다 (PRD 4-1).
 *  [확인] → true, [취소] → false, 바깥 누르기·Esc → null (셋 다 구분해야 하는 곳에서 쓴다) */
export default function ConfirmDialog({ title, body, ok = '확인', cancel = '취소', danger, onClose }) {
  const okRef = useRef(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="dscrim" onClick={() => onClose(null)} />
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby={body ? 'dlg-b' : undefined}>
        <p className="t" id="dlg-t">
          {title}
        </p>
        {body && (
          <p className="b" id="dlg-b">
            {body}
          </p>
        )}
        <div className="row-btns">
          <Button variant="quiet" onClick={() => onClose(false)}>
            {cancel}
          </Button>
          <Button ref={okRef} variant={danger ? 'danger' : 'primary'} onClick={() => onClose(true)}>
            {ok}
          </Button>
        </div>
      </div>
    </>
  );
}
