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
import { formatPhone, josa, kDate, onlyDigits, todayKST } from '../../lib/format.js';
import { useData } from '../../data/DataContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { downloadFullBackup } from '../../lib/fullBackup.js';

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
          <FullBackup lastBackup={profile.lastCustomerBackupAt} />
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

/** 데이터 백업: 고객·상품·주문을 시트별로 담은 .xlsx 하나 (싹보내_전체백업_YYYYMMDD.xlsx) */
function FullBackup({ lastBackup }) {
  const { customers, products, orders, grades, loading, error, retry } = useData();
  const { run } = useFirestoreAction();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await downloadFullBackup({ customers, products, orders, grades }, todayKST());
    } catch {
      toast.error('백업 파일을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요. 계속 안 되면 화면을 새로고침해 주세요.');
      setBusy(false);
      return;
    }
    // 고객도 함께 받았으니 고객 백업 알림(30일)도 오늘로 미룬다
    await run(() => updateProfile({ lastCustomerBackupAt: todayKST() }), {
      success: `백업 파일을 받았어요. 고객 ${customers.length}명, 상품 ${products.length}개, 주문 ${orders.length}건`,
    });
    setBusy(false);
  };

  const notReady = loading || !!error;
  return (
    <section className="fsec" aria-labelledby="st-backup-h">
      <div>
        <h2 className="t-sec" id="st-backup-h">데이터 백업</h2>
        <p className="hint" style={{ marginTop: 4 }}>
          고객·상품·주문을 엑셀 파일 하나로 받아요. 휴대폰을 잃어버려도 안심이에요.
          {lastBackup ? ` 마지막 백업: ${kDate(lastBackup)}` : ' 아직 백업을 받지 않았어요.'}
        </p>
      </div>
      <button type="button" className="btn btn-sub btn-block" onClick={download} disabled={busy || notReady} aria-busy={busy}>
        <Icon name="download" size={22} />
        {busy ? '백업 파일을 만들고 있어요' : error ? '지금은 받을 수 없어요' : loading ? '정보를 불러오고 있어요' : '전체 백업 받기 (.xlsx)'}
      </button>
      {error && (
        <>
          <p className="err" role="alert">
            <Icon name="alert" size={18} />
            고객·상품·주문을 불러오지 못해 지금은 받을 수 없어요. 인터넷 연결을 확인하고 [다시 불러오기]를 눌러 주세요.
          </p>
          <button type="button" className="btn btn-quiet btn-block" onClick={retry}>
            <Icon name="refresh" size={20} />
            다시 불러오기
          </button>
        </>
      )}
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
