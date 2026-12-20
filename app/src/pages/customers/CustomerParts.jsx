import { useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { CallSmsButtons, EmptyState, PayBadge, ShipBadge } from '../../components/ui.jsx';
import { useData, gradeClass } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { CUSTOMER_TEMPLATE_HEADERS } from '../../lib/customerImport.js';
import { downloadCsv } from '../../lib/csv.js';
import { compactDate, daysBetween, kDate, todayStr, won } from '../../lib/format.js';
import { isShipped, orderSummary, sortOrders } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';
import { smsHref, telHref } from '../../lib/sms.js';

export function gradeName(grades, id) {
  return grades.find((g) => g.id === id)?.name || '등급 없음';
}

/** 고객 전체 백업 CSV (S17) */
export function useCustomerBackup() {
  const { customers, grades, settings, actions } = useData();
  const { saved } = useFeedback();
  const last = settings.lastBackup;
  const days = last ? daysBetween(last) : null;
  return {
    last,
    days,
    due: customers.length > 0 && (days === null || days > 30),
    message: last ? `고객 백업을 받은 지 ${days}일이 지났어요. 휴대폰을 잃어버려도 괜찮도록 백업해 두세요.` : '아직 고객 백업을 받지 않았어요. 한 번 받아 두면 안심이에요.',
    async run() {
      const rows = [CUSTOMER_TEMPLATE_HEADERS, ...customers.map((c) => [c.name, phoneFmt(c.phone), c.address || '', c.addressDetail || '', gradeName(grades, c.gradeId), c.memo || ''])];
      downloadCsv(rows, `싹보내_고객백업_${compactDate()}.csv`);
      await actions.saveSettings({ lastBackup: todayStr() });
      saved(`고객 ${customers.length}명을 백업했어요`);
    },
  };
}

export function BackupBanner() {
  const bk = useCustomerBackup();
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

export function CustomerCard({ c, active, onOpen }) {
  const { grades } = useData();
  return (
    <li className={`ccard ${active ? 'on' : ''}`}>
      <button type="button" className="ccard-main" onClick={onOpen} aria-current={active ? 'true' : undefined}>
        <span className="ccard-name">
          {c.name}
          <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{gradeName(grades, c.gradeId)}</span>
        </span>
        <span className="ccard-sub num">{phoneFmt(c.phone)}</span>
        <span className="ccard-sub">{c.address || '주소 없음'}</span>
      </button>
      <CallSmsButtons phone={c.phone} />
    </li>
  );
}

/** 고객 상세 (S11) */
export function CustomerDetail({ c }) {
  const navigate = useNavigate();
  const { orders, grades, stats } = useData();
  const st = stats.get(c.id) || { count: 0, amount: 0, last: '' };
  const history = sortOrders(orders.filter((o) => o.customerId === c.id));
  const tile = { background: 'var(--color-bg)', borderRadius: 12, padding: 12 };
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
          <a className="btn btn-sub" href={smsHref(c.phone)}>
            <Icon name="sms" size={22} />
            문자
          </a>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8.25rem, 1fr))', gap: 8 }}>
          <div style={tile}>
            <p className="t-label" style={{ fontSize: 15 }}>누적 구매액</p>
            <p className="num" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{won(st.amount)}원</p>
          </div>
          <div style={tile}>
            <p className="t-label" style={{ fontSize: 15 }}>구매 횟수</p>
            <p className="num" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{st.count}번</p>
          </div>
          <div style={tile}>
            <p className="t-label" style={{ fontSize: 15 }}>최근 주문</p>
            <p style={{ fontSize: '1.0625rem', fontWeight: 800 }}>{st.last ? kDate(st.last) : '없음'}</p>
          </div>
        </div>
        <dl className="kv">
          <dt>연락처</dt>
          <dd className="num">{phoneFmt(c.phone)}</dd>
          <dt>주소</dt>
          <dd>{c.address ? `${c.zipcode ? `(${c.zipcode}) ` : ''}${c.address} ${c.addressDetail || ''}` : '없음'}</dd>
          <dt>등록일</dt>
          <dd>{c.registeredAt ? kDate(c.registeredAt) : '-'}</dd>
        </dl>
        <div className="memo-box">
          <p className="t-label" style={{ fontSize: '0.9375rem', color: 'var(--color-amber-800)' }}>메모</p>
          <p style={{ fontSize: '1.0625rem', whiteSpace: 'pre-wrap' }}>{c.memo || '메모가 없어요.'}</p>
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={() => navigate(`/orders/new?customer=${c.id}`)}>
          <Icon name="plus" size={22} />
          이 고객으로 주문 등록
        </button>
        <button type="button" className="btn btn-quiet btn-block" onClick={() => navigate(`/customers/${c.id}/edit`)}>
          <Icon name="edit" size={22} />
          고객 정보 수정
        </button>
      </section>
      <section className="stack-sm">
        <h3 className="t-sec">주문 이력</h3>
        {history.length ? (
          <ul className="card list-card">
            {history.map((o) => (
              <li key={o.id}>
                <button type="button" className="row-link" style={{ minHeight: '4.5rem', gap: 10 }} onClick={() => navigate(`/orders/${o.id}`)}>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className="sub small">{kDate(o.orderDate)}</span>
                    <b style={{ fontSize: 17 }}>{orderSummary(o)}</b>
                    <span style={{ display: 'flex', gap: '0.375rem', marginTop: 2 }}>
                      <ShipBadge on={isShipped(o)} />
                      <PayBadge on={o.paid} />
                    </span>
                  </span>
                  <span className="num" style={{ fontSize: '1.125rem', fontWeight: 800 }}>{won(o.totalAmount)}원</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card pad sub">아직 주문이 없어요.</p>
        )}
      </section>
    </div>
  );
}

export function CustomerMissing() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="고객을 찾을 수 없어요.">
      <button type="button" className="btn btn-primary" onClick={() => navigate('/customers')}>
        고객 목록으로
      </button>
    </EmptyState>
  );
}
