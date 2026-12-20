// S14 내 정보·로그아웃 (/me)
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { useAuth } from '../../features/auth/AuthContext.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';

export default function Me() {
  const { user, logout } = useAuth();
  const { settings } = useData();
  const { confirm } = useFeedback();
  const name = user?.name || settings.owner?.name || '';

  const onLogout = async () => {
    const ok = await confirm({ title: '로그아웃할까요?', body: '다시 쓰려면 Google 계정으로 로그인하면 돼요. 저장한 정보는 그대로 있어요.', ok: '로그아웃' });
    if (ok) logout();
  };

  return (
    <Page title="내 정보" back="/more" backMobileOnly narrow>
      <section className="card pad" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', textAlign: 'center' }}>
        <span className="avatar" style={{ width: '5.5rem', height: '5.5rem', fontSize: 36 }}>{name.slice(0, 1) || '김'}</span>
        <p className="t-title">{name}</p>
        {user?.email && <p className="sub">{user.email}</p>}
        <p className="bd bd-none" style={{ height: 34 }}>
          <Icon name="store" size={16} />
          {settings.farm.name}
        </p>
        <p className="hint">구글 계정으로 로그인했어요. 내 정보는 나만 볼 수 있어요.</p>
      </section>
      <button type="button" className="btn btn-dline btn-block" onClick={onLogout}>
        <Icon name="logout" size={22} />
        로그아웃
      </button>
    </Page>
  );
}
