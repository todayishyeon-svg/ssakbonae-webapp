import { useEffect, useState } from 'react';
import { NavLink, Outlet, useMatches, useNavigate, useLocation } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import OfflineBanner from '../components/OfflineBanner.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { useData } from '../data/DataContext.jsx';
import { useAuth } from '../app/AuthProvider.jsx';
import { kDate, todayStr } from '../lib/format.js';
import { applyFontScale, useProfile } from '../lib/useProfile.js';

function useRouteHandle() {
  const matches = useMatches();
  return matches.reduce((acc, m) => ({ ...acc, ...(m.handle || {}) }), {});
}

const TABS = [
  { to: '/', icon: 'home', label: '홈', key: 'home' },
  { to: '/orders', icon: 'orders', label: '주문', key: 'orders' },
  { to: '/customers', icon: 'users', label: '고객', key: 'customers' },
  { to: '/products', icon: 'box', label: '상품', key: 'products' },
  { to: '/more', icon: 'more', label: '더보기', key: 'more' },
];

/** 설정의 글씨 크기를 html font-size에 적용한다. 로그아웃해서 앱 틀이 사라지면 원래 크기로 */
function FontScaleSync() {
  const { profile } = useProfile();
  useEffect(() => {
    applyFontScale(profile.fontScale);
    return () => applyFontScale(1);
  }, [profile.fontScale]);
  return null;
}

/** 다른 화면으로 가면 맨 위부터 보여 준다 (휴대폰은 창 전체가 스크롤된다. 저장 뒤 상세 화면이 아래에서 열리지 않게) */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** 화면 폭에 맞는 레이아웃을 고른다: 모바일 0~767 · 태블릿 768~1279 · PC 1280~ (PRD 5-1) */
export default function AppLayout() {
  const bp = useBreakpoint();
  return (
    <>
      <FontScaleSync />
      <ScrollToTop />
      <OfflineBanner />
      {bp === 'desktop' ? <DesktopLayout /> : bp === 'tablet' ? <TabletLayout /> : <MobileLayout />}
    </>
  );
}

/** 오른쪽 아래 떠 있는 큰 버튼 */
function Fab({ to, label }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="fab" onClick={() => navigate(to)}>
      <Icon name="plus" size={26} stroke={2.6} />
      {label}
    </button>
  );
}

const ORDER_FAB = { to: '/orders/new', label: '주문' };

/* ---------- 모바일: 아래 탭 5개 + 떠 있는 "+ 주문" 버튼 ---------- */
function MobileLayout() {
  const h = useRouteHandle();
  // 라우트 handle.fab: 없으면 "+ 주문", 객체면 그 버튼(고객·상품), false면 숨김
  const fab = h.form || h.fab === false ? null : h.fab || ORDER_FAB;
  return (
    <div className={`m-shell ${h.form ? 'form-mode' : ''}`}>
      <main className="m-main">
        <Outlet />
      </main>
      {!h.form && (
        <nav className="tabbar" aria-label="주요 메뉴">
          {TABS.map((t) => (
            <NavLink key={t.key} to={t.to} className={() => `nv ${h.tab === t.key ? 'on' : ''}`} aria-current={h.tab === t.key ? 'page' : undefined}>
              <Icon name={t.icon} size={26} stroke={h.tab === t.key ? 2.4 : 2} />
              {t.label}
            </NavLink>
          ))}
        </nav>
      )}
      {fab && <Fab {...fab} />}
    </div>
  );
}

/* ---------- 태블릿: 왼쪽 레일 ---------- */
const RAIL = [
  { to: '/', icon: 'home', label: '홈', key: 'home' },
  { to: '/orders', icon: 'orders', label: '주문', key: 'orders' },
  { to: '/orders/tracking-input', icon: 'truck', label: '운송장', key: 'tracking' },
  { to: '/customers', icon: 'users', label: '고객', key: 'customers' },
  { to: '/products', icon: 'box', label: '상품', key: 'products' },
  { to: '/settings', icon: 'settings', label: '설정', key: 'settings' },
];

function TabletLayout() {
  const h = useRouteHandle();
  const nav = h.nav || h.tab;
  return (
    <div className="w-shell">
      <nav className="rail" aria-label="주요 메뉴">
        <img src="/icons/logo-symbol.png" alt="싹보내" />
        {RAIL.map((t) => (
          <NavLink key={t.key} to={t.to} className={() => `sd ${nav === t.key ? 'on' : ''}`} aria-current={nav === t.key ? 'page' : undefined}>
            <Icon name={t.icon} size={28} />
            {t.label}
          </NavLink>
        ))}
        <NavLink to="/me" className={() => `sd ${nav === 'me' ? 'on' : ''}`} style={{ marginTop: 'auto' }}>
          <Icon name="user" size={28} />
          내 정보
        </NavLink>
      </nav>
      <div className="w-body">
        {h.split ? (
          <Outlet />
        ) : (
          <div className="w-scroll scroll">
            <Outlet />
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- PC: 사이드바 + 위 검색줄 ---------- */
const SIDE = [
  { items: [{ to: '/', icon: 'home', label: '오늘 현황', key: 'home' }] },
  {
    group: '주문 관리',
    items: [
      { to: '/orders', icon: 'orders', label: '주문', key: 'orders' },
      { to: '/orders/import-cafe24', icon: 'upload', label: '카페24 가져오기', key: 'import' },
      { to: '/orders/tracking-input', icon: 'truck', label: '운송장 입력', key: 'tracking' },
    ],
  },
  {
    group: '고객 · 상품',
    items: [
      { to: '/customers', icon: 'users', label: '고객', key: 'customers' },
      { to: '/products', icon: 'box', label: '상품', key: 'products' },
    ],
  },
  {
    group: '설정',
    items: [
      { to: '/settings/couriers', icon: 'truck', label: '택배사 관리', key: 'couriers' },
      { to: '/settings', icon: 'settings', label: '설정', key: 'settings' },
    ],
  },
];

function DesktopLayout() {
  const h = useRouteHandle();
  const nav = h.nav || h.tab;
  const { settings } = useData();
  const { user } = useAuth();
  return (
    <div className="w-shell d-shell">
      <nav className="sidebar" aria-label="주요 메뉴">
        <div className="brand">
          <img src="/icons/logo-wordmark.png" alt="싹보내" />
          {settings.farm.name && (
            <span className="bd bd-none" style={{ alignSelf: 'flex-start' }}>
              <Icon name="store" size={16} />
              {settings.farm.name}
            </span>
          )}
        </div>
        {SIDE.map((g, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {g.group && <p className="grp">{g.group}</p>}
            {g.items.map((t) => (
              <NavLink key={t.key} to={t.to} className={() => `sd ${nav === t.key ? 'on' : ''}`} aria-current={nav === t.key ? 'page' : undefined}>
                <Icon name={t.icon} size={22} />
                {t.label}
              </NavLink>
            ))}
          </div>
        ))}
        <NavLink to="/me" className={() => `sd me ${nav === 'me' ? 'on' : ''}`}>
          <span className="avatar" style={{ width: '2.5rem', height: '2.5rem', fontSize: 17 }}>
            {(user?.name || '나').slice(0, 1)}
          </span>
          <span className="cell-2">
            <b>{user?.name}</b>
            <span className="s">내 정보 · 로그아웃</span>
          </span>
        </NavLink>
      </nav>
      <div className="w-body">
        <TopBar />
        {h.split ? (
          <Outlet />
        ) : (
          <div className="w-scroll scroll">
            <Outlet />
          </div>
        )}
      </div>
    </div>
  );
}

function TopBar() {
  const navigate = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const go = (v) => {
    setQ(v);
    // 입력하면 주문 목록으로 가서 바로 찾는다
    const p = new URLSearchParams(loc.pathname === '/orders' ? loc.search : '');
    if (v) p.set('q', v);
    else p.delete('q');
    navigate(`/orders?${p.toString()}`, { replace: loc.pathname === '/orders' });
  };
  return (
    <header className="topbar">
      <div className="search">
        <label className="vh" htmlFor="top-q">
          주문 찾기
        </label>
        <Icon name="search" size={22} className="s-ic" />
        <input id="top-q" className="in" type="search" placeholder="주문자·받는사람·입금자 이름이나 연락처로 찾기" value={q} onChange={(e) => go(e.target.value)} autoComplete="off" />
        {q && (
          <button type="button" className="s-x" onClick={() => go('')}>
            <Icon name="x" size={18} />
            지우기
          </button>
        )}
      </div>
      <p className="sub" style={{ marginLeft: 'auto', fontWeight: 700, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <Icon name="calendar" size={20} />
        {kDate(todayStr())}
      </p>
      <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/new')}>
        <Icon name="plus" size={22} />
        주문 등록
      </button>
    </header>
  );
}
