import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { useFocusTrap } from '../lib/useFocusTrap.js';

/**
 * 고르기 목록·작은 입력 창. 모바일은 아래에서 올라오는 시트, 태블릿·PC는 가운데 창(Modal).
 * Esc 키나 바깥을 누르면 닫힌다. 열리면 안쪽 첫 칸으로 포커스가 가고, Tab은 창 안에서만 돈다.
 */
export default function BottomSheet({ title, onClose, children, footer, forceModal }) {
  const bp = useBreakpoint();
  const asSheet = bp === 'mobile' && !forceModal;
  const boxRef = useFocusTrap({ prefer: '.sheet-b' });
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return createPortal(
    <>
      <div className="scrim" onClick={onClose} />
      <div className={`sheet ${asSheet ? '' : 'modal'}`} role="dialog" aria-modal="true" aria-label={title} ref={boxRef} tabIndex={-1}>
        {asSheet && <div className="grab" aria-hidden="true" />}
        <div className="sheet-h">
          <h2 className="t-sec">{title}</h2>
          <Button variant="quiet" small icon="x" onClick={onClose}>
            닫기
          </Button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </div>
    </>,
    document.body,
  );
}

/** 어느 화면 크기에서나 가운데 창으로 연다 */
export function Modal(props) {
  return <BottomSheet {...props} forceModal />;
}
