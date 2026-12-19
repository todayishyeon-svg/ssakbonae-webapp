import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { useBreakpoint } from '../hooks/useBreakpoint.js';

/** 모바일은 아래에서 올라오는 시트, 태블릿·PC는 가운데 창 */
export default function Sheet({ title, onClose, children, footer }) {
  const bp = useBreakpoint();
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
      <div className={`sheet ${bp === 'mobile' ? '' : 'modal'}`} role="dialog" aria-modal="true" aria-label={title}>
        {bp === 'mobile' && <div className="grab" aria-hidden="true" />}
        <div className="sheet-h">
          <h2 className="t-sec">{title}</h2>
          <button type="button" className="btn btn-quiet btn-sm" onClick={onClose}>
            <Icon name="x" size={20} />
            닫기
          </button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer && <div style={{ padding: '12px 16px 16px', borderTop: '1.5px solid var(--color-hair)' }}>{footer}</div>}
      </div>
    </>,
    document.body,
  );
}
