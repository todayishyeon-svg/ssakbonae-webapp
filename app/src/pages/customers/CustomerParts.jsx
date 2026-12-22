// S09·S10 고객 화면 부품: 데이터는 useCustomerData()(repository 구독)에서 받는다
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { CallSmsButtons, EmptyState, Spinner } from '../../components/ui.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';
import { useFeedback } from '../../components/Feedback.jsx';
import SmsButton from '../../components/SmsButton.jsx';
import { count, remove, updateProfile } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { useProfile } from '../../lib/useProfile.js';
import { gradeClass, gradeName } from '../../lib/customers.js';
import { backupRows } from '../../lib/customerCsv.js';
import { downloadCsv } from '../../lib/csv.js';
import { compactDate, daysBetween, formatPhone, josa, kDate, todayKST, won } from '../../lib/format.js';
import { fillTemplate, telHref } from '../../lib/sms.js';
import { isShipped, orderSummary, sortOrders } from '../../lib/orders.js';

export const GRADES_Q = { col: 'grades', orderBy: [['order', 'asc']] };

/** 고객 화면들이 함께 쓰는 데이터: 고객·등급 구독 + 설정(문자 템플릿·농가명·백업 날짜) */
export function useCustomerData() {
  const customers = useCollection('customers');
  const grades = useCollection(GRADES_Q);
  const { profile, error: profileError, retry: retryProfile } = useProfile();
  const error = customers.error || grades.error || profileError;
  return {
    customers: customers.data,
    grades: grades.data,
    profile,
    loading: customers.loading || grades.loading,
    error,
    retry: () => {
      if (customers.error) customers.retry();
      if (grades.error) grades.retry();
      if (profileError) retryProfile();
    },
  };
}

/** [문자]에 넣을 감사 인사 (설정 > 문자 템플릿의 thanks) */
export function thanksMessage(profile, c) {
  return fillTemplate(profile.smsTemplates.thanks, { buyerName: c.name, payerName: c.name, totalAmount: c.totalAmount || 0 }, null, profile.farmName);
}

/** 고객 전체 백업 CSV(양식과 같은 열, 등록일 순): users/{uid}.lastCustomerBackupAt에 날짜를 남기고, 30일이 지나면 목록 위에 알림 띠를 띄운다 */
export function useCustomerBackup(customers, grades, profile) {
  const { run } = useFirestoreAction();
  const last = profile.lastCustomerBackupAt;
  const days = last ? daysBetween(last) : null;
  return {
    last,
    days,
    due: customers.length > 0 && (days === null || days > 30),
    message: last ? `고객 백업을 받은 지 ${days}일이 지났어요. 휴대폰을 잃어버려도 괜찮도록 백업해 두세요.` : '아직 고객 백업을 받지 않았어요. 한 번 받아 두면 안심이에요.',
    async run() {
      downloadCsv(backupRows(customers, grades), `싹보내_고객백업_${compactDate()}.csv`);
      await run(() => updateProfile({ lastCustomerBackupAt: todayKST() }), { success: `고객 ${customers.length}명을 백업했어요` });
    },
  };
}

export function BackupBanner({ customers, grades, profile }) {
  const bk = useCustomerBackup(customers, grades, profile);
  if (!bk.due) return null;
  return (
    <div className="bk-banner" role="status">
      <span className="msg">
        <Icon name="shield" size={22} />
        <span>{bk.message}</span>
      </span>
      <button type="button" className="btn" onClick={bk.run}>
        <Icon name="download" size={20} />
        지금 백업 받기
      </button>
    </div>
  );
}

export function CustomersEmpty() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="주문을 등록하면 주문자가 고객으로 자동 등록돼요. 직접 넣어도 돼요.">
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/customers/new')}>
        <Icon name="plus" size={22} />
        고객 등록
      </button>
    </EmptyState>
  );
}

/** 목록 카드: 이름 + 등급 배지, 연락처, 주소 첫 줄, 오른쪽에 [전화] [문자] 원형 버튼 */
export function CustomerCard({ c, grades, smsBody, active, onOpen }) {
  return (
    <li className={`ccard ${active ? 'on' : ''}`}>
      <button type="button" className="ccard-main" onClick={onOpen} aria-current={active ? 'true' : undefined}>
        <span className="ccard-name">
          {c.name}
          <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{gradeName(grades, c.gradeId)}</span>
        </span>
        <span className="ccard-sub num">{formatPhone(c.phone)}</span>
        <span className="ccard-sub ellipsis">{c.address || '주소 없음'}</span>
      </button>
      <CallSmsButtons phone={c.phone} body={smsBody} />
    </li>
  );
}

/** 고객 상세 (S10): 기본 정보, 메모, 누적 구매액·구매 횟수·최근 주문일, 주문 이력, [이 고객으로 주문 등록] [수정] [삭제] */
export function CustomerDetail({ c, grades, profile, onDeleted }) {
  const navigate = useNavigate();
  const { run, busy } = useFirestoreAction();
  const { confirm } = useFeedback();
  const [checking, setChecking] = useState(false); // 주문 수를 세는 동안 [삭제]를 막는다
  const tile = { background: 'var(--color-bg)', borderRadius: 12, padding: 12 };

  const askDelete = async () => {
    if (checking) return;
    setChecking(true);
    // 주문 이력: 고객 문서의 누적 횟수와 서버의 주문 수 중 큰 값 (서버를 못 보면 누적 횟수만)
    // 세지 못하면(인터넷 끊김 등) 조용히 0으로 두지 않고 확인 창에 알린다
    let counted = 0;
    let countError = null;
    try {
      counted = await count({ col: 'orders', where: [['customerId', '==', c.id]] });
    } catch (e) {
      countError = e;
    }
    setChecking(false);
    const n = Math.max(c.orderCount || 0, counted);
    const countNote = countError ? ` (주문 수를 서버에서 확인하지 못해 저장된 기록으로 알려 드려요. ${toKoreanMessage(countError)})` : '';
    const yes = await confirm({
      title: `${josa(`${c.name}님`, '을/를')} 고객 목록에서 지울까요?`,
      body: n
        ? `이 고객의 주문이 ${n.toLocaleString('ko-KR')}건 있어요. 주문은 그대로 남지만 주문에서 이 고객 정보를 볼 수 없게 돼요. 지우면 되돌릴 수 없어요.${countNote}`
        : `지운 고객은 되살릴 수 없어요.${countNote}`,
      ok: '삭제',
      danger: true,
    });
    if (!yes) return;
    const { ok } = await run(() => remove('customers', c.id), { success: `${c.name}님을 지웠어요` });
    if (ok) onDeleted?.();
  };

  return (
    <div className="stack">
      <section className="card pad stack" style={{ gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
          <h2 className="t-title">{c.name}</h2>
          <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{gradeName(grades, c.gradeId)}</span>
        </div>
        <div className="row-btns">
          <a className="btn btn-sub" href={telHref(c.phone)}>
            <Icon name="phone" size={22} />
            전화
          </a>
          <SmsButton phone={c.phone} body={thanksMessage(profile, c)} copyLabel="문자 내용 복사" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8.25rem, 1fr))', gap: 8 }}>
          <div style={tile}>
            <p className="t-label">누적 구매액</p>
            <p className="num" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{won(c.totalAmount)}원</p>
          </div>
          <div style={tile}>
            <p className="t-label">구매 횟수</p>
            <p className="num" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{(c.orderCount || 0).toLocaleString('ko-KR')}번</p>
          </div>
          <div style={tile}>
            <p className="t-label">최근 주문</p>
            <p style={{ fontSize: '1.125rem', fontWeight: 800 }}>{c.lastOrderDate ? kDate(c.lastOrderDate) : '없음'}</p>
          </div>
        </div>
        <dl className="kv">
          <dt>연락처</dt>
          <dd className="num">{formatPhone(c.phone)}</dd>
          <dt>주소</dt>
          <dd>{c.address ? `${c.zipcode ? `(${c.zipcode}) ` : ''}${c.address} ${c.addressDetail || ''}` : '없음'}</dd>
          <dt>등록일</dt>
          <dd>{c.registeredAt ? kDate(c.registeredAt) : '-'}</dd>
        </dl>
        <div className="memo-box">
          <p className="t-label" style={{ color: 'var(--color-amber-800)' }}>메모</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{c.memo || '메모가 없어요.'}</p>
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={() => navigate(`/orders/new?customer=${c.id}`)}>
          <Icon name="plus" size={22} />
          이 고객으로 주문 등록
        </button>
        <div className="row-btns">
          <button type="button" className="btn btn-quiet" onClick={() => navigate(`/customers/${c.id}/edit`)}>
            <Icon name="edit" size={22} />
            수정
          </button>
          <button type="button" className="btn btn-dline" onClick={askDelete} disabled={busy || checking}>
            <Icon name="trash" size={22} />
            삭제
          </button>
        </div>
      </section>
      <section className="stack-sm">
        <h3 className="t-sec">주문 이력</h3>
        <OrderHistory customerId={c.id} />
      </section>
    </div>
  );
}

/** 이 고객의 주문 (customerId로 연결, 최근 주문일 순). 누르면 주문 상세로 간다 */
function OrderHistory({ customerId }) {
  const navigate = useNavigate();
  const { data, loading, error, retry } = useCollection({ col: 'orders', where: [['customerId', '==', customerId]] });
  if (loading) return <Spinner />;
  if (error) return <ErrorBanner error={error} onRetry={retry} />;
  if (!data.length) return <p className="card pad sub">아직 주문이 없어요.</p>;
  return (
    <ul className="stack-sm" style={{ gap: 8 }}>
      {sortOrders(data, 'date', -1).map((o) => (
        <li key={o.id}>
          <button type="button" className="hist" onClick={() => navigate(`/orders/${o.id}`)}>
            <span className="hist-m">
              <span className="hist-t">{orderSummary(o)}</span>
              <span className="hist-s">
                {kDate(o.orderDate)} · {isShipped(o) ? '발송완료 ✓' : '미발송'} · {o.paid ? '입금 ✓' : '미입금'}
              </span>
            </span>
            <span className="hist-r num">{won(o.totalAmount)}원</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CustomerMissing() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="고객을 찾을 수 없어요. 이미 지웠을 수 있어요.">
      <button type="button" className="btn btn-primary" onClick={() => navigate('/customers')}>
        고객 목록으로
      </button>
    </EmptyState>
  );
}
