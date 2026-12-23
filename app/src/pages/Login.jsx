// S01 로그인 (/login)
import { useEffect, useState } from 'react';
import Icon, { GoogleG } from '../components/Icon.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import { preferredSignInMode, useAuth } from '../app/AuthProvider.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { isInAppBrowser } from '../lib/inAppBrowser.js';
import { isSilentAuthError, toKoreanMessage } from '../lib/firebaseErrors.js';

/** 로그인 창(팝업). 휴대폰·태블릿이고 앱 주소가 authDomain과 같을 때만 페이지 이동(redirect) (AUTH-01, preferredSignInMode) */
function GoogleButton() {
  const { signIn } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    setBusy(true);
    try {
      await signIn(preferredSignInMode());
    } catch (e) {
      if (!isSilentAuthError(e)) toast.error(toKoreanMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className="gbtn" disabled={busy} aria-busy={busy} onClick={onClick}>
      <GoogleG />
      <span>{busy ? '로그인하고 있어요' : 'Google 계정으로 시작하기'}</span>
    </button>
  );
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 앱 안 브라우저는 clipboard API를 막는 경우가 많다
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** 카카오톡·네이버·인스타그램 앱 안: 로그인 버튼 대신 안내 + [주소 복사] */
function InAppGuide() {
  const toast = useToast();
  const url = window.location.href;
  const onCopy = async () => {
    if (await copyText(url)) toast.success('주소를 복사했어요. 크롬이나 사파리 주소창에 붙여 넣어 주세요.');
    else toast.error('주소를 복사하지 못했어요. 아래 주소를 길게 눌러 복사해 주세요.');
  };
  return (
    <div className="inapp" role="alert">
      <p className="inapp-t">
        <Icon name="info" size={24} />
        크롬이나 사파리로 열어 주세요
      </p>
      <p>카카오톡·네이버·인스타그램 같은 앱 안에서는 Google 로그인이 막혀 있어요. 주소를 복사해서 크롬이나 사파리에 붙여 넣어 주세요.</p>
      <p className="inapp-url">{url}</p>
      <Button icon="copy" block onClick={onCopy}>
        주소 복사
      </Button>
    </div>
  );
}

/** 직접 로그아웃하지 않았는데 로그인이 풀려서 온 경우 (다른 탭에서 로그아웃, 로그인 시간이 지남) */
function SessionExpiredNotice() {
  const { sessionExpired } = useAuth();
  if (!sessionExpired) return null;
  return (
    <div className="inapp" role="alert">
      <p className="inapp-t">
        <Icon name="info" size={24} />
        로그인이 풀렸어요
      </p>
      <p>다른 창에서 로그아웃했거나 로그인한 지 오래돼서 풀렸어요. 아래 버튼을 눌러 다시 로그인해 주세요. 저장한 정보는 그대로 있어요.</p>
    </div>
  );
}

/** redirect 로그인이 실패했거나 다녀왔는데도 로그인이 안 됐을 때: 다음 누름은 작은 창(popup)으로 한다 */
function RedirectFallbackNotice() {
  const { redirectFallback } = useAuth();
  if (!redirectFallback) return null;
  return (
    <div className="inapp" role="alert">
      <p className="inapp-t">
        <Icon name="info" size={24} />
        로그인이 끝나지 않았어요
      </p>
      <p>Google 로그인 화면에서 돌아왔지만 로그인이 되지 않았어요. 아래 버튼을 한 번 더 누르면 작은 로그인 창으로 다시 해요. 창이 안 뜨면 브라우저의 팝업 차단을 풀어 주세요.</p>
    </div>
  );
}

function LoginAction() {
  return (
    <>
      <SessionExpiredNotice />
      <RedirectFallbackNotice />
      {isInAppBrowser() ? <InAppGuide /> : <GoogleButton />}
    </>
  );
}

/** redirect 로그인이 실패하고 돌아왔으면 알려 준다 */
function useRedirectError() {
  const { authError, clearAuthError } = useAuth();
  const toast = useToast();
  useEffect(() => {
    if (!authError) return;
    toast.error(toKoreanMessage(authError));
    clearAuthError();
  }, [authError, clearAuthError, toast]);
}

export default function Login() {
  const bp = useBreakpoint();
  useRedirectError();
  if (bp !== 'mobile') {
    return (
      <main className="login-w">
        <section className="login-intro">
          <div className="login-badge" style={{ width: '10rem', height: '10rem', background: 'var(--color-white)' }}>
            <img src="/icons/logo-symbol.png" alt="" style={{ width: '7rem' }} />
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.3 }}>
            오늘 들어온 주문,
            <br />
            송장까지 한 번에 싹!
          </h1>
          <ul className="stack" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
            <li>
              <span className="ic"><Icon name="orders" size={26} /></span>
              <span>전화·문자 주문을 한 곳에 모아요<br /><span className="sub" style={{ fontWeight: 600, fontSize: '1.0625rem' }}>카페24 주문도 파일 하나로 가져와요</span></span>
            </li>
            <li>
              <span className="ic"><Icon name="truck" size={26} /></span>
              <span>송장 파일을 버튼 하나로 만들어요<br /><span className="sub" style={{ fontWeight: 600, fontSize: '1.0625rem' }}>택배사에 바로 올릴 수 있어요</span></span>
            </li>
            <li>
              <span className="ic"><Icon name="sms" size={26} /></span>
              <span>발송 안내 문자를 바로 보내요<br /><span className="sub" style={{ fontWeight: 600, fontSize: '1.0625rem' }}>운송장번호와 조회 주소가 들어가요</span></span>
            </li>
          </ul>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 'clamp(1.5rem, 4vw, 3rem) clamp(1.5rem, 5vw, 4.5rem)', gap: '1.5rem', maxWidth: '38.75rem' }}>
          <img src="/icons/logo-wordmark.png" alt="싹보내" style={{ width: '10.5rem' }} />
          <h2 style={{ fontSize: '1.875rem', fontWeight: 800, letterSpacing: '-0.03em' }}>반가워요. 시작해 볼까요?</h2>
          <p className="sub" style={{ fontSize: '1.1875rem' }}>농가를 위한 고객·주문·송장 관리</p>
          <LoginAction />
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
        <h1 style={{ marginTop: '0.375rem' }}>
          <img src="/icons/logo-wordmark.png" alt="싹보내" style={{ width: '11rem', display: 'block' }} />
        </h1>
        <p style={{ fontSize: '1.375rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.45 }}>
          오늘 들어온 주문,
          <br />
          송장까지 한 번에 싹!
        </p>
        <p className="sub" style={{ fontSize: '1.0625rem' }}>농가를 위한 고객·주문·송장 관리</p>
      </div>
      <div className="stack" style={{ gap: '0.875rem' }}>
        <LoginAction />
        <p className="sub" style={{ fontSize: '1rem', textAlign: 'center', lineHeight: 1.55 }}>
          처음이면 자동으로 가입돼요.
          <br />
          내 정보는 나만 볼 수 있어요.
        </p>
      </div>
    </main>
  );
}
