// S13·S14로 가는 모바일 더보기 메뉴 (/more)
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../app/AuthProvider.jsx';
import { useData } from '../../data/DataContext.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';

const MENU = [
  { to: '/orders/import-cafe24', icon: 'upload', label: '카페24 주문 가져오기' },
  { to: '/orders/tracking-input', icon: 'truck', label: '운송장번호 일괄 입력' },
  { to: '/settings/couriers', icon: 'box', label: '택배사 관리' },
  { to: '/settings', icon: 'settings', label: '설정' },
  { to: '/me', icon: 'logout', label: '내 정보 · 로그아웃' },
];

export default function More() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings, error, retry } = useData();
  const name = user?.name || '';
  return (
    <Page title="더보기">
      <ErrorBanner error={error} onRetry={retry} />
      <button type="button" className="card" onClick={() => navigate('/me')} style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '1rem', textAlign: 'left', width: '100%' }}>
        <span className="avatar" style={{ width: '3.5rem', height: '3.5rem', fontSize: 24 }}>{name.slice(0, 1) || '나'}</span>
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <b style={{ fontSize: 20 }}>{name}</b>
          <span className="sub small">{settings.farm.name}</span>
        </span>
        <Icon name="next" size={22} />
      </button>
      <nav className="card" style={{ overflow: 'hidden' }} aria-label="더보기 메뉴">
        {MENU.map((m) => (
          <button key={m.to} type="button" className="menu-row" onClick={() => navigate(m.to)}>
            <span className="mi">
              <Icon name={m.icon} size={24} />
            </span>
            <span className="mt">{m.label}</span>
            <Icon name="next" size={22} className="r" />
          </button>
        ))}
      </nav>
    </Page>
  );
}
