// S14 내 정보·로그아웃 (/me)
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../app/AuthProvider.jsx';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';

export default function Me() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { settings, error, retry } = useData();
  const { confirm, toast } = useFeedback();
  const name = user?.name || '';

  const onLogout = async () => {
    const ok = await confirm({ title: '로그아웃할까요?', body: '다시 쓰려면 Google 계정으로 로그인하면 돼요. 저장한 정보는 그대로 있어요.', ok: '로그아웃' });
    if (!ok) return;
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (e) {
      toast.error(toKoreanMessage(e));
    }
  };

  return (
    <Page title="내 정보" back="/more" backMobileOnly narrow>
      <ErrorBanner error={error} onRetry={retry} />
      <section className="card pad" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center' }}>
        <span className="avatar" style={{ width: '5.5rem', height: '5.5rem', fontSize: '2.25rem' }}>{name.slice(0, 1) || '나'}</span>
        <p className="t-title">{name || '이름 없음'}</p>
        {user?.email && <p className="sub">{user.email}</p>}
        {settings.farm.name && (
          <p className="bd bd-none" style={{ height: '2.125rem' }}>
            <Icon name="store" size={16} />
            {settings.farm.name}
          </p>
        )}
        <p className="hint">Google 계정으로 로그인했어요. 내 정보는 나만 볼 수 있어요.</p>
      </section>
      <button type="button" className="btn btn-dline btn-block" onClick={onLogout}>
        <Icon name="logout" size={22} />
        로그아웃
      </button>
    </Page>
  );
}
