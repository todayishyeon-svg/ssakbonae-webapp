// 로그인하지 않으면 /login으로 보내고, 로그인한 뒤 원래 가려던 주소로 돌아온다 (AUTH-04)
import { useEffect } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from './AuthProvider.jsx';
import Spinner from '../components/Spinner.jsx';
import Button from '../components/Button.jsx';
import Icon from '../components/Icon.jsx';
import { koreanError } from '../lib/firebaseErrors.js';

/** 돌아갈 주소는 이 앱 안의 주소만 받는다 */
export function safeNext(next) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/';
  return next;
}

function Gate({ children }) {
  return <main className="gate">{children}</main>;
}

function SetupError({ error, onRetry, onSignOut }) {
  return (
    <Gate>
      <div className="gate-card" role="alert">
        <span className="gate-ic">
          <Icon name="alert" size={32} />
        </span>
        <h1 className="t-title">처음 쓸 준비를 하지 못했어요</h1>
        <p className="sub">{koreanError(error, '기본 등급과 택배사를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.')}</p>
        <Button icon="refresh" block onClick={onRetry}>
          다시 시도
        </Button>
        <Button variant="quiet" icon="logout" block onClick={onSignOut}>
          로그아웃
        </Button>
      </div>
    </Gate>
  );
}

export default function ProtectedRoute({ children }) {
  const { user, loading, setup, retrySetup, signOut, signedOutByUser } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Gate>
        <Spinner label="로그인 정보를 확인하고 있어요" />
      </Gate>
    );
  }
  if (!user) {
    const next = location.pathname + location.search + location.hash;
    const to = next === '/' || signedOutByUser ? '/login' : `/login?next=${encodeURIComponent(next)}`;
    return <Navigate to={to} replace />;
  }
  if (setup.status === 'error') return <SetupError error={setup.error} onRetry={retrySetup} onSignOut={signOut} />;
  if (setup.status !== 'done') {
    return (
      <Gate>
        <Spinner label="쓸 준비를 하고 있어요" />
      </Gate>
    );
  }
  return children;
}

/** 로그인한 채로 /login에 오면 원래 가려던 주소(없으면 /)로 보낸다 */
export function GuestOnly({ children }) {
  const { user, loading, signedOutByUser, clearSignedOut } = useAuth();
  const [params] = useSearchParams();
  // 로그인 화면까지 왔으면 '직접 로그아웃' 표시는 할 일을 다 했다
  useEffect(() => {
    if (!user && signedOutByUser) clearSignedOut();
  }, [user, signedOutByUser, clearSignedOut]);
  if (loading) {
    return (
      <Gate>
        <Spinner label="로그인 정보를 확인하고 있어요" />
      </Gate>
    );
  }
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return children;
}
