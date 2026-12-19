import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useBreakpoint } from '../hooks/useBreakpoint.js';
import { useData } from '../data/DataContext.jsx';

/** 이전 화면이 앱 안에 있으면 뒤로, 아니면 상위 목록으로 */
export function useBack(fallback = '/') {
  const navigate = useNavigate();
  return () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback, { replace: true }));
}

export function Fab({ to, label }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="fab" onClick={() => navigate(to)}>
      <Icon name="plus" size={26} stroke={2.6} />
      {label}
    </button>
  );
}

/**
 * 화면 틀. 모바일은 위 머리줄 + 본문 + (아래 고정 저장줄 · 떠 있는 버튼),
 * 태블릿·PC는 제목줄(+ 오른쪽 버튼들) + 본문.
 */
export default function Page({ title, back, backMobileOnly, home, actions, mobileActions, fab, footer, narrow, children, bodyClass = '' }) {
  const bp = useBreakpoint();
  const goBack = useBack(typeof back === 'string' ? back : '/');
  const { settings } = useData();
  const zoom = settings.fontScale && settings.fontScale !== 1 ? { zoom: settings.fontScale } : undefined;

  if (bp === 'mobile') {
    return (
      <>
        <header className={`m-header ${back ? 'has-back' : ''}`}>
          {back && (
            <button type="button" className="back-btn" onClick={goBack}>
              <Icon name="back" size={26} stroke={2.4} />
              뒤로
            </button>
          )}
          {home ? (
            <>
              <h1 style={{ flex: 1, marginLeft: 8 }}>
                <img className="logo" src="/icons/logo-wordmark.png" alt="싹보내 오늘 현황" />
              </h1>
              <span className="bd bd-none" style={{ height: 36 }}>
                <Icon name="store" size={16} />
                {settings.farm.name}
              </span>
            </>
          ) : (
            <h1 className="t-title">{title}</h1>
          )}
          {mobileActions}
        </header>
        <div style={zoom}>
          <div className={`page ${bodyClass}`}>{children}</div>
          {footer && <div className="sticky-foot">{footer}</div>}
        </div>
        {fab && <Fab {...fab} />}
      </>
    );
  }

  return (
    <div style={zoom}>
      <div className="w-titlebar">
        {back && !backMobileOnly && (
          <button type="button" className="btn btn-quiet btn-sm" onClick={goBack}>
            <Icon name="back" size={22} />
            뒤로
          </button>
        )}
        <h1 className="t-title">{title}</h1>
        {home && bp === 'tablet' && (
          <span className="bd bd-none" style={{ height: 40, fontSize: 16 }}>
            <Icon name="store" size={18} />
            {settings.farm.name}
          </span>
        )}
        {actions && <div className="acts">{actions}</div>}
      </div>
      <div className={`w-page ${narrow ? 'narrow' : ''} ${bodyClass}`}>
        {children}
        {footer && <div className="stack-sm" style={{ marginTop: 8 }}>{footer}</div>}
      </div>
    </div>
  );
}
