import { useEffect, useRef } from 'react';
import Button from './Button.jsx';
import { useFocusTrap } from '../lib/useFocusTrap.js';

/** 확인 창. 삭제처럼 되돌리기 어려운 일은 danger로 빨강 버튼을 쓴다 (PRD 4-1).
 *  [확인] → true, [취소] → false, 바깥 누르기·Esc → null (셋 다 구분해야 하는 곳에서 쓴다)
 *  focusCancel: 기본 선택을 [취소]에 둔다(엔터를 쳐도 바뀌지 않게, 예: 송장 받은 뒤 발송완료로 바꿀까요?) */
export default function ConfirmDialog({ title, body, ok = '확인', cancel = '취소', danger, focusCancel, onClose }) {
  const okRef = useRef(null);
  const cancelRef = useRef(null);
  const boxRef = useFocusTrap(); // 먼저 불러야 창을 연 버튼을 기억한다
  useEffect(() => {
    (focusCancel ? cancelRef : okRef).current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, focusCancel]);
  return (
    <>
      <div className="dscrim" onClick={() => onClose(null)} />
      <div className="dialog" ref={boxRef} role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby={body ? 'dlg-b' : undefined}>
        <p className="t" id="dlg-t">
          {title}
        </p>
        {body && (
          <p className="b" id="dlg-b">
            {body}
          </p>
        )}
        <div className="row-btns">
          <Button ref={cancelRef} variant="quiet" onClick={() => onClose(false)}>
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
