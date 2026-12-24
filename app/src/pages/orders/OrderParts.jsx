import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Checkbox, PayToggle, Select, ShipToggle, EmptyState, NoMatch } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useOrderActions } from '../../features/orders/orderActions.js';
import { DATE_CHIPS, STATUS_TABS } from '../../features/orders/useOrderList.js';
import { digits, kDate, shortDate, won } from '../../lib/format.js';
import { courierOptions, feeText, feeValue, isShipped, needsAddressCheck, orderSummary, payerOf, receiverAddress, sourceLabel } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';
import { fillTemplate, telHref } from '../../lib/sms.js';
import SmsButton from '../../components/SmsButton.jsx';
import { isValidTrackingNo, openTracking } from '../../lib/tracking.js';

/** 카페24 주소를 나누지 못한 주문 (상세주소가 "카페24 원본") */
export function AddressCheck({ o }) {
  if (!needsAddressCheck(o)) return null;
  return (
    <span className="addr-check" title="카페24에서 가져온 주소를 그대로 넣었어요. 주소가 맞는지 확인해 주세요">
      <Icon name="alert" size={16} />
      주소 확인
    </span>
  );
}

export function SourceTag({ o }) {
  if (!o.source || (o.source === 'manual' && !o.copiedFrom)) return null;
  return <span className={`src ${o.source === 'cafe24' ? 'src-c24' : ''}`}>{sourceLabel(o)}</span>;
}

/* ---------- 목록 위 조건들 ---------- */
export function DateChips({ ol }) {
  return (
    <div className="stack-sm">
      <div className="chips" role="group" aria-label="기간">
        {DATE_CHIPS.map((c) => (
          <button key={c.id} type="button" className={`chip ${ol.period === c.id ? 'on' : ''}`} aria-pressed={ol.period === c.id} onClick={() => ol.setPeriod(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {ol.period === 'custom' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <input className="in num" type="date" aria-label="시작 날짜" value={ol.from} onChange={(e) => ol.setFrom(e.target.value)} />
          <input className="in num" type="date" aria-label="끝 날짜" value={ol.to} onChange={(e) => ol.setTo(e.target.value)} />
        </div>
      )}
    </div>
  );
}

export function StatusTabs({ ol }) {
  return (
    <div className="stabs" role="tablist" aria-label="주문 상태">
      {STATUS_TABS.filter((t) => !t.hidden || ol.tab === t.id).map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={ol.tab === t.id} className={`stab ${ol.tab === t.id ? 'on' : ''}`} onClick={() => ol.setTab(t.id)}>
          {t.label}
          <span className="n">({ol.counts[t.id]})</span>
        </button>
      ))}
    </div>
  );
}

export function OrdersEmpty() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="주문을 직접 등록하거나 카페24에서 가져와 보세요.">
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/orders/new')}>
        <Icon name="plus" size={22} />
        주문 등록
      </button>
      <button type="button" className="btn btn-sub btn-block" onClick={() => navigate('/orders/import-cafe24')}>
        <Icon name="upload" size={22} />
        카페24 가져오기
      </button>
    </EmptyState>
  );
}

export function OrdersNoMatch({ ol }) {
  return <NoMatch title="찾는 주문이 없어요" onReset={ol.reset} />;
}

/** 목록 카드·표의 [복제] → 주문 복제 화면 (S15) */
export function CloneButton({ o }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="btn btn-quiet clone-btn" onClick={(e) => { e.stopPropagation(); navigate(`/orders/${o.id}/clone`); }} aria-label={`${o.buyerName}님 주문 복제`}>
      <Icon name="copy" size={20} />
      복제
    </button>
  );
}

/** 상세: 복제로 만든 주문이면 원본 주문 링크 (ORD-13) */
function CopiedFrom({ o }) {
  const navigate = useNavigate();
  const { orders } = useData();
  if (!o.copiedFrom) return null;
  const src = orders.find((x) => x.id === o.copiedFrom);
  if (!src) return <p className="hint copied-from"><Icon name="copy" size={18} />지운 주문에서 복제했어요</p>;
  return (
    <button type="button" className="link copied-from" onClick={() => navigate(`/orders/${src.id}`)}>
      <Icon name="copy" size={18} />
      {kDate(src.orderDate)} {src.buyerName}님 주문에서 복제
    </button>
  );
}

/* ---------- 주문 카드 (모바일 · 태블릿) ---------- */
export function OrderCard({ o, selected, onSelect, active, onOpen, compact }) {
  const act = useOrderActions();
  const recvDiff = o.receiverName !== o.buyerName;
  const showPayer = payerOf(o) !== o.buyerName;
  return (
    <li className={`ocard ${selected ? 'sel' : ''} ${active ? 'on' : ''}`}>
      <div className="ocard-top">
        <Checkbox checked={selected} onChange={onSelect} label={`${o.buyerName} 주문 선택`} />
        <button type="button" className="ocard-main" onClick={onOpen} aria-current={active ? 'true' : undefined}>
          <span className="ocard-names">
            <span>{o.buyerName}</span>
            {recvDiff && (
              <>
                <span className="arr">→</span>
                <span>{o.receiverName}</span>
              </>
            )}
          </span>
          <span className="ocard-sum">{orderSummary(o)}</span>
          {showPayer && (
            <span className="payer-line">
              <Icon name="won" size={16} />
              입금자 {payerOf(o)}
            </span>
          )}
          <span className="ocard-meta">
            <span className="ocard-amt">
              {won(o.totalAmount)}
              <small>원</small>
            </span>
            <span className="ocard-fee">{feeText(o.shippingFee)}</span>
            <span className="ocard-date">
              {shortDate(o.orderDate)} <SourceTag o={o} /> <AddressCheck o={o} />
            </span>
          </span>
        </button>
      </div>
      {!compact && (
        <div className="ocard-tgs with-clone">
          <ShipToggle on={isShipped(o)} onClick={() => act.toggleShip(o)} wide />
          <PayToggle on={o.paid} onClick={() => act.togglePay(o)} wide />
          <CloneButton o={o} />
        </div>
      )}
    </li>
  );
}

/* ---------- 주문 상세 (모바일 화면 · 태블릿 오른쪽 · PC 서랍) ---------- */
export function OrderDetail({ o, onDeleted }) {
  const navigate = useNavigate();
  const act = useOrderActions();
  const { couriers, courierById, defaultCourier, settings } = useData();
  const { showToast } = useFeedback();
  const [courierId, setCourierId] = useState(o.courierId || defaultCourier?.id || '');
  const [trk, setTrk] = useState(o.trackingNo || '');
  const [err, setErr] = useState('');

  useEffect(() => {
    setCourierId(o.courierId || defaultCourier?.id || '');
    setTrk(o.trackingNo || '');
    setErr('');
  }, [o.id, o.courierId, o.trackingNo, defaultCourier?.id]);

  const courier = courierById(o.courierId);
  // 기본 택배사를 맨 위에 (숨긴 택배사는 이 주문에 쓴 것만)
  const options = courierOptions(couriers, o.courierId).map((c) => ({ value: c.id, label: c.isDefault ? `${c.name} (기본)` : c.name }));

  const saveTracking = async () => {
    if (!courierId) return setErr('택배사를 골라 주세요');
    if (!isValidTrackingNo(trk)) return setErr('운송장번호는 숫자 9자리 이상이에요. 다시 확인해 주세요');
    setErr('');
    await act.saveTracking([{ id: o.id, courierId, trackingNo: trk }], '운송장번호를 저장했어요. 발송완료로 바꿨어요');
  };

  return (
    <div className="stack">
      <section className="card pad stack-sm" style={{ gap: 12 }}>
        <p className="sub small" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontWeight: 600 }}>
          <span>{kDate(o.orderDate)} 주문</span>
          <span className={`src ${o.source === 'cafe24' ? 'src-c24' : ''}`}>{sourceLabel(o)} 등록</span>
        </p>
        <CopiedFrom o={o} />
        <h2 className="t-title" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          {o.buyerName}
          {o.receiverName !== o.buyerName && (
            <>
              <span style={{ color: 'var(--color-slate-400)', fontWeight: 600 }}>→</span>
              {o.receiverName}
            </>
          )}
        </h2>
        <p style={{ fontSize: '1.125rem', color: 'var(--color-slate-700)' }}>{orderSummary(o)}</p>
        <p className="num" style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.2 }}>
          {won(o.totalAmount)}
          <span style={{ fontSize: '1.25rem', marginLeft: 2 }}>원</span>
        </p>
        <p className="sub" style={{ fontWeight: 700, marginTop: -4 }}>{feeText(o.shippingFee)}</p>
        {/* 글씨를 키워 한 줄에 둘이 안 들어가면 위아래로 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))', gap: 10 }}>
          <ShipToggle on={isShipped(o)} onClick={() => act.toggleShip(o)} big wide />
          <PayToggle on={o.paid} onClick={() => act.togglePay(o)} big wide />
        </div>
        <p className="hint">누르면 상태가 바뀌어요. 잘못 눌렀다면 아래 알림에서 되돌릴 수 있어요.</p>
      </section>

      <section className="card pad stack-sm" style={{ gap: 14 }}>
        <h3 className="t-sec">받는 사람</h3>
        <dl className="kv">
          <dt>이름</dt>
          <dd>{o.receiverName}</dd>
          <dt>연락처</dt>
          <dd className="num">{phoneFmt(o.receiverPhone)}</dd>
          <dt>주소</dt>
          <dd>
            {receiverAddress(o)} <AddressCheck o={o} />
          </dd>
          <dt>배송메모</dt>
          <dd>{o.deliveryMemo || '없음'}</dd>
        </dl>
        <div className="row-btns">
          <a className="btn btn-sub" href={telHref(o.receiverPhone)}>
            <Icon name="phone" size={22} />
            전화
          </a>
          <SmsButton phone={o.receiverPhone} copyLabel="연락처 복사" />
        </div>
      </section>

      <section className="card pad stack-sm" style={{ gap: 12 }}>
        <h3 className="t-sec">상품</h3>
        <ul>
          {o.items.map((it, i) => (
            <li className="item" key={i}>
              <div className="item-h">
                <span className="item-n">{it.name}</span>
                <span className="item-sub">{won(it.price * it.qty)}원</span>
              </div>
              <span className="item-s">
                {it.spec ? `${it.spec} · ` : ''}
                {won(it.price)}원 × {it.qty}
              </span>
            </li>
          ))}
        </ul>
        <dl className="kv">
          <dt>배송비</dt>
          <dd className="num r">{feeValue(o.shippingFee) ? `${won(feeValue(o.shippingFee))}원` : '무료배송'}</dd>
          <dt>입금자명</dt>
          <dd className="r">{payerOf(o)}</dd>
          <dt>주문자 연락처</dt>
          <dd className="num r">{phoneFmt(o.buyerPhone)}</dd>
          {o.cafe24OrderNo && (
            <>
              <dt>카페24 주문번호</dt>
              <dd className="num r">{o.cafe24OrderNo}</dd>
            </>
          )}
        </dl>
        <div className="total">
          <span className="k">총금액</span>
          <span className="v">
            {won(o.totalAmount)}
            <small>원</small>
          </span>
        </div>
        {!o.paid && (
          <SmsButton className="btn btn-quiet btn-block" phone={o.buyerPhone} body={fillTemplate(settings.smsTemplates.payment, o, courier, settings.farm)} copyLabel="입금 안내 문자 내용 복사">
            입금 안내 문자 보내기
          </SmsButton>
        )}
      </section>

      <section className="card pad stack" style={{ gap: 16 }}>
        <h3 className="t-sec">배송</h3>
        <div className="field">
          <label className="lb" htmlFor={`dc-${o.id}`}>
            택배사
          </label>
          <Select id={`dc-${o.id}`} value={courierId} onChange={setCourierId} options={[{ value: '', label: '택배사 고르기' }, ...options]} />
        </div>
        <div className="field">
          <label className="lb" htmlFor={`dn-${o.id}`}>
            운송장번호
          </label>
          <input
            id={`dn-${o.id}`}
            className={`in num ${err ? 'bad' : ''}`}
            type="text"
            inputMode="numeric"
            value={trk}
            onChange={(e) => setTrk(digits(e.target.value).slice(0, 14))}
            onKeyDown={(e) => e.key === 'Enter' && saveTracking()}
            placeholder="숫자만 넣어 주세요"
            autoComplete="off"
          />
          {err ? (
            <p className="err" role="alert">
              <Icon name="alert" size={18} />
              {err}
            </p>
          ) : (
            <p className="hint">저장하면 발송완료로 바뀌어요.</p>
          )}
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={saveTracking}>
          <Icon name="save" size={22} />
          운송장번호 저장
        </button>
        {o.trackingNo && (
          <>
            <div className="divider" />
            <p style={{ fontWeight: 700 }}>
              {o.courierName || courier?.name} <span className="num">{o.trackingNo}</span>
            </p>
            <div className="row-btns">
              <button type="button" className="btn btn-quiet" onClick={() => openTracking(courier || { homepageUrl: '' }, o.trackingNo, showToast)}>
                <Icon name="link" size={22} />
                배송조회
              </button>
              <SmsButton phone={o.buyerPhone} body={fillTemplate(settings.smsTemplates.shipped, o, courier, settings.farm)} copyLabel="발송 안내 문자 내용 복사">
                발송 안내 문자 보내기
              </SmsButton>
            </div>
          </>
        )}
      </section>

      <div className="row-btns">
        <button type="button" className="btn btn-quiet" onClick={() => navigate(`/orders/${o.id}/edit`)}>
          <Icon name="edit" size={22} />
          수정
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => navigate(`/orders/${o.id}/clone`)}>
          <Icon name="copy" size={22} />
          주문 복제
        </button>
        <button type="button" className="btn btn-dline" onClick={() => act.remove([o.id], onDeleted)}>
          <Icon name="trash" size={22} />
          삭제
        </button>
      </div>
    </div>
  );
}

export function OrderMissing() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="주문을 찾을 수 없어요.">
      <button type="button" className="btn btn-primary" onClick={() => navigate('/orders')}>
        주문 목록으로
      </button>
    </EmptyState>
  );
}
