// S01 로그인 (/login)
import { useState } from 'react';
import Icon, { GoogleG } from '../components/Icon.jsx';
import { useAuth, isInAppBrowser } from '../features/auth/AuthContext.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';

function GoogleButton() {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="gbtn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await login();
      }}
    >
      <GoogleG />
      <span>Google 계정으로 시작하기</span>
    </button>
  );
}

function InAppNotice() {
  if (!isInAppBrowser()) return null;
  return (
    <p className="bk-banner" role="alert">
      <span className="msg">
        <Icon name="info" size={22} />
        카카오톡 같은 앱 안에서는 로그인이 안 돼요. 오른쪽 위 메뉴에서 ‘다른 브라우저로 열기’를 눌러 크롬이나 사파리로 열어 주세요.
      </span>
    </p>
  );
}

export default function Login() {
  const bp = useBreakpoint();
  if (bp !== 'mobile') {
    return (
      <main className="login-w">
        <section className="login-intro">
          <div className="login-badge" style={{ width: '10rem', height: '10rem', background: 'var(--color-white)' }}>
            <img src="/icons/logo-symbol.png" alt="" style={{ width: 112 }} />
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.3 }}>
            오늘 들어온 주문,
            <br />
            송장까지 한 번에 싹!
          </h1>
          <ul className="stack" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            <li>
              <span className="ic"><Icon name="orders" size={26} /></span>
              <span>전화·문자 주문을 한 곳에 모아요<br /><span className="sub" style={{ fontWeight: 600, fontSize: 17 }}>카페24 주문도 파일 하나로 가져와요</span></span>
            </li>
            <li>
              <span className="ic"><Icon name="truck" size={26} /></span>
              <span>송장 파일을 버튼 하나로 만들어요<br /><span className="sub" style={{ fontWeight: 600, fontSize: 17 }}>택배사에 바로 올릴 수 있어요</span></span>
            </li>
            <li>
              <span className="ic"><Icon name="sms" size={26} /></span>
              <span>발송 안내 문자를 바로 보내요<br /><span className="sub" style={{ fontWeight: 600, fontSize: 17 }}>운송장번호와 조회 주소가 들어가요</span></span>
            </li>
          </ul>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '3rem 4.5rem', gap: '1.5rem', maxWidth: 620 }}>
          <img src="/icons/logo-wordmark.png" alt="싹보내" style={{ width: 168 }} />
          <h2 style={{ fontSize: '1.875rem', fontWeight: 800, letterSpacing: '-0.03em' }}>반가워요. 시작해 볼까요?</h2>
          <p className="sub" style={{ fontSize: 19 }}>농가를 위한 고객·주문·송장 관리</p>
          <InAppNotice />
          <GoogleButton />
          <p className="sub" style={{ fontSize: '1rem', lineHeight: 1.55 }}>
            처음이면 자동으로 가입돼요.
            <br />
            내 정보는 나만 볼 수 있어요.
          </p>
        </section>
      </main>
    );
  }
  return (
    <main className="login-m">
      <div className="login-hero">
        <div className="login-badge">
          <img src="/icons/logo-symbol.png" alt="" style={{ width: '8rem', height: 'auto' }} />
        </div>
        <h1 style={{ marginTop: 6 }}>
          <img src="/icons/logo-wordmark.png" alt="싹보내" style={{ width: '11rem', display: 'block' }} />
        </h1>
        <p style={{ fontSize: '1.375rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.45 }}>
          오늘 들어온 주문,
          <br />
          송장까지 한 번에 싹!
        </p>
        <p className="sub" style={{ fontSize: 17 }}>농가를 위한 고객·주문·송장 관리</p>
      </div>
      <div className="stack" style={{ gap: 14 }}>
        <InAppNotice />
        <GoogleButton />
        <p className="sub" style={{ fontSize: '1rem', textAlign: 'center', lineHeight: 1.55 }}>
          처음이면 자동으로 가입돼요.
          <br />
          내 정보는 나만 볼 수 있어요.
        </p>
      </div>
    </main>
  );
}
