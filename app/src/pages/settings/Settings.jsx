// S13 설정 (/settings): 농가 정보, 글씨 크기, 하위 화면(회원등급·택배사·문자 템플릿)으로 가는 메뉴
import { Suspense, lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { Spinner, TextField } from '../../components/ui.jsx';
import { updateProfile } from '../../data/repository.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { FONT_SCALES, applyFontScale, useProfile } from '../../lib/useProfile.js';
import { formatPhone, josa, onlyDigits } from '../../lib/format.js';

// 개발 모드(npm run dev)에서만: 배포 빌드에서는 import.meta.env.DEV가 false라 이 파일을 아예 넣지 않는다
const ErrorTester = import.meta.env.DEV ? lazy(() => import('./ErrorTester.jsx')) : null;

const MENU = [
  { to: '/settings/grades', icon: 'users', label: '회원등급 관리', sub: '일반회원·정회원 같은 고객 등급' },
  { to: '/settings/couriers', icon: 'truck', label: '택배사 관리', sub: '택배사 주소, 기본 택배사' },
  { to: '/settings/templates', icon: 'sms', label: '문자 템플릿', sub: '발송 안내·입금 안내·감사 인사' },
];

/** 연락처 검사: 비워 두거나, 0으로 시작하는 9~11자리 */
function phoneError(phone) {
  const d = onlyDigits(phone);
  if (!d) return '';
  return /^0\d{8,10}$/.test(d) ? '' : '연락처를 다시 확인해 주세요. 예: 010-1234-5678';
}

export default function Settings() {
  const { profile, loading, error, retry } = useProfile();

  return (
    <Page title="설정" back="/more" backMobileOnly narrow>
      <ErrorBanner error={error} onRetry={retry} />
      {loading ? (
        <Spinner />
      ) : (
        <>
          {/* 저장된 값이 바뀌면(다른 기기에서 고침 등) 입력칸을 새 값으로 다시 채운다 */}
          <FarmForm key={`${profile.farmName}|${profile.ownerPhone}|${profile.address}`} profile={profile} />
          <FontSize key={profile.fontScale} current={profile.fontScale} />
        </>
      )}
      <nav className="card" style={{ overflow: 'hidden' }} aria-label="설정 메뉴">
        {MENU.map((m) => (
          <SettingsLink key={m.to} {...m} />
        ))}
      </nav>
      {ErrorTester && (
        <Suspense fallback={null}>
          <ErrorTester />
        </Suspense>
      )}
    </Page>
  );
}

function SettingsLink({ to, icon, label, sub }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="menu-row" onClick={() => navigate(to)}>
      <span className="mi">
        <Icon name={icon} size={24} />
      </span>
      <span className="mt" style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
        {label}
        <span className="hint">{sub}</span>
      </span>
      <Icon name="next" size={22} className="r" />
    </button>
  );
}

/** 농가 정보: 송장의 보내는 사람에 들어간다 */
function FarmForm({ profile }) {
  const { run, busy } = useFirestoreAction();
  const [f, setF] = useState({ farmName: profile.farmName, ownerPhone: profile.ownerPhone, address: profile.address });
  const [errors, setErrors] = useState({});
  const up = (p) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    const e = {};
    if (!f.farmName.trim()) e.farmName = '농가명을 넣어 주세요. 송장의 보내는 사람과 문자에 들어가요';
    if (phoneError(f.ownerPhone)) e.ownerPhone = phoneError(f.ownerPhone);
    setErrors(e);
    if (Object.keys(e).length) return;
    await run(
      () => updateProfile({ farmName: f.farmName.trim(), ownerPhone: formatPhone(f.ownerPhone), address: f.address.trim() }),
      { success: '농가 정보를 저장했어요' },
    );
  };

  return (
    <section className="fsec" aria-labelledby="st-farm-h">
      <div>
        <h2 className="t-sec" id="st-farm-h">농가 정보</h2>
        <p className="hint" style={{ marginTop: 4 }}>송장의 보내는 사람에 들어가요.</p>
      </div>
      <TextField label="농가명" required value={f.farmName} onChange={(v) => up({ farmName: v })} error={errors.farmName} autoComplete="organization" />
      <TextField label="대표 연락처" type="tel" inputMode="numeric" value={f.ownerPhone} onChange={(v) => up({ ownerPhone: formatPhone(v) })} error={errors.ownerPhone} autoComplete="tel" />
      <TextField label="주소" value={f.address} onChange={(v) => up({ address: v })} autoComplete="street-address" />
      <button type="button" className="btn btn-primary btn-block" onClick={save} disabled={busy}>
        <Icon name="save" size={22} />
        {busy ? '저장하고 있어요' : '농가 정보 저장하기'}
      </button>
    </section>
  );
}

/** 글씨 크기: 누르면 바로 바뀌고 저장된다. 저장에 실패하면 원래 크기로 돌아간다 */
function FontSize({ current }) {
  const { run, busy } = useFirestoreAction();
  const [picked, setPicked] = useState(current);

  const choose = async (value) => {
    if (value === picked || busy) return;
    setPicked(value);
    applyFontScale(value);
    const label = FONT_SCALES.find((s) => s.value === value)?.label;
    const { ok } = await run(() => updateProfile({ fontScale: value }), { success: `글씨를 ${josa(label, '으로/로')} 바꿨어요` });
    if (!ok) {
      setPicked(current);
      applyFontScale(current);
    }
  };

  return (
    <section className="fsec" aria-labelledby="st-size-h">
      <h2 className="t-sec" id="st-size-h">글씨 크기</h2>
      <div className="segs" role="group" aria-labelledby="st-size-h">
        {FONT_SCALES.map((z) => (
          <button key={z.value} type="button" className={`seg ${picked === z.value ? 'on' : ''}`} aria-pressed={picked === z.value} onClick={() => choose(z.value)}>
            {z.label}
          </button>
        ))}
      </div>
      <p className="hint">누르면 앱 전체 글씨가 바로 바뀌어요.</p>
    </section>
  );
}
