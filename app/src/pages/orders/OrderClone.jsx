// S15 주문 복제 (/orders/:id/clone)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import Sheet from '../../components/BottomSheet.jsx';
import { AddressFields } from '../../components/AddressSearch.jsx';
import { PayToggle, SearchBar, TextField, EmptyState } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { digits, moneyInput, todayStr, won } from '../../lib/format.js';
import { calcTotal, fullAddress, sortOrders } from '../../lib/orders.js';
import { isValidPhone, phoneFmt, PHONE_ERROR } from '../../lib/phone.js';
import { ProductPicker, scrollToFirstError } from './OrderForm.jsx';

const blankRecv = { receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '', deliveryMemo: '' };

/** 주문 복제 (PRD 7-10): 주문자·상품은 그대로, 받는 사람만 바꿔 한 명씩 등록 */
export default function OrderClone() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { orders, customers, products, actions } = useData();
  const { saved, showToast, confirm } = useFeedback();
  const src = orders.find((o) => o.id === id);

  const [items, setItems] = useState(() => (src ? structuredClone(src.items) : []));
  const [fee, setFee] = useState(() => won(src?.shippingFee ?? 0));
  const [editSrc, setEditSrc] = useState(false);
  const [pickProduct, setPickProduct] = useState(false);
  const [r, setR] = useState(blankRecv);
  const [payer, setPayer] = useState(src ? src.payerName || src.buyerName : '');
  const [paid, setPaid] = useState(false);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState([]);
  const [sheet, setSheet] = useState(null); // 'customers' | 'recent'

  const recent = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const o of sortOrders(orders)) {
      const k = digits(o.receiverPhone);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(o);
      if (out.length === 10) break;
    }
    return out;
  }, [orders]);

  if (!src) {
    return (
      <Page title="주문 복제" back="/orders">
        <EmptyState sub="복제할 주문을 찾을 수 없어요." />
      </Page>
    );
  }

  const feeN = Number(digits(fee)) || 0;
  const total = calcTotal(items, feeN);
  const up = (p) => setR((x) => ({ ...x, ...p }));

  const validate = () => {
    const e = {};
    if (!r.receiverName.trim()) e.receiverName = '받는 사람 이름을 넣어 주세요';
    if (!isValidPhone(r.receiverPhone)) e.receiverPhone = PHONE_ERROR;
    if (!r.receiverAddress) e.receiverAddress = '[주소 검색]을 눌러 주소를 넣어 주세요';
    if (!r.receiverAddressDetail.trim()) e.receiverAddressDetail = '상세주소를 넣어 주세요. 없으면 ‘없음’이라고 적어 주세요';
    if (!items.length) e.items = '상품을 하나 이상 담아 주세요';
    return e;
  };

  const save = async (next) => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    // 주문자 정보와 상품만 복사하고, 발송·입금·택배 정보는 새로 시작한다
    const order = {
      orderDate: todayStr(),
      source: 'manual',
      cafe24OrderNo: '',
      customerId: src.customerId,
      buyerName: src.buyerName,
      buyerPhone: src.buyerPhone,
      payerName: payer.trim() || src.buyerName,
      ...r,
      receiverPhone: phoneFmt(r.receiverPhone),
      receiverName: r.receiverName.trim(),
      receiverAddressDetail: r.receiverAddressDetail.trim(),
      items: structuredClone(items),
      shippingFee: feeN,
      totalAmount: calcTotal(items, feeN),
      shipStatus: 'unsent',
      paid,
      courierId: '',
      courierName: '',
      trackingNo: '',
      shippedAt: '',
      copiedFrom: src.id,
    };
    const [created] = await actions.addOrders([order]);
    if (next) {
      setDone((d) => [...d, created]);
      setR(blankRecv);
      setErrors({});
      saved(`${order.receiverName}님 주문을 저장했어요`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      requestAnimationFrame(() => document.getElementById('cl-name')?.focus({ preventScroll: true }));
    } else {
      saved(`복제한 주문 ${done.length + 1}건을 저장했어요`);
      navigate('/orders', { replace: true });
    }
  };

  const cancelDone = async (o) => {
    const ok = await confirm({ title: `${o.receiverName}님 주문을 지울까요?`, body: '방금 복제한 주문만 지워요. 원래 주문은 그대로예요.', ok: '삭제', danger: true });
    if (!ok) return;
    await actions.deleteOrders([o.id]);
    setDone((d) => d.filter((x) => x.id !== o.id));
    showToast('지웠어요');
  };

  const fill = (x) => {
    up({ receiverName: x.name, receiverPhone: phoneFmt(x.phone), receiverZip: x.zip || '', receiverAddress: x.address || '', receiverAddressDetail: x.detail || '' });
    setSheet(null);
  };

  return (
    <Page
      title="주문 복제"
      back={`/orders/${src.id}`}
      narrow
      footer={
        <>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => save(true)}>
            <Icon name="plus" size={24} />
            저장하고 다음 받는사람
          </button>
          <button type="button" className="btn btn-sub btn-block" onClick={() => save(false)}>
            <Icon name="check" size={22} />
            저장하고 끝내기
          </button>
        </>
      }
    >
      <p className="sub">상품과 금액은 그대로 두고, 받는 사람만 바꿔서 한 명씩 등록해요.</p>

      <section className="src-card" aria-label="그대로 가져온 정보">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 className="t-sec">그대로 가져온 정보</h2>
          <button type="button" className="link" onClick={() => setEditSrc((v) => !v)}>
            {editSrc ? '다 바꿨어요' : '바꾸기'}
          </button>
        </div>
        <dl className="kv">
          <dt>주문자</dt>
          <dd>
            {src.buyerName} <span className="num sub" style={{ fontWeight: 600 }}>{phoneFmt(src.buyerPhone)}</span>
          </dd>
        </dl>
        <ul className="stack-sm" style={{ gap: 6 }}>
          {items.map((it, i) => (
            <li key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: 17 }}>
              <span>
                <b>{it.name}</b> <span className="sub">{it.spec} × {it.qty}</span>
              </span>
              {editSrc ? (
                <div className="qty" role="group" aria-label={`${it.name} 수량`}>
                  <button type="button" aria-label="하나 덜" onClick={() => setItems((xs) => (it.qty <= 1 ? xs.filter((_, k) => k !== i) : xs.map((x, k) => (k === i ? { ...x, qty: x.qty - 1 } : x))))}>
                    <Icon name="minus" size={22} />
                  </button>
                  <span className="q">{it.qty}</span>
                  <button type="button" aria-label="하나 더" onClick={() => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, qty: x.qty + 1 } : x)))}>
                    <Icon name="plus" size={22} />
                  </button>
                </div>
              ) : (
                <span className="num" style={{ fontWeight: 700 }}>{won(it.price * it.qty)}원</span>
              )}
            </li>
          ))}
        </ul>
        {editSrc && (
          <>
            <button type="button" className="btn btn-quiet btn-block" onClick={() => setPickProduct(true)}>
              <Icon name="plus" size={22} />
              상품 추가
            </button>
            <TextField label="배송비" inputMode="numeric" suffix="원" value={fee} onChange={(v) => setFee(moneyInput(v) || '0')} />
          </>
        )}
        {errors.items && <p className="err" role="alert">{errors.items}</p>}
        {!editSrc && (
          <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17 }}>
            <span className="sub">배송비</span>
            <span className="num" style={{ fontWeight: 700 }}>{feeN ? `${won(feeN)}원` : '무료'}</span>
          </p>
        )}
        <p style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1.5px solid var(--color-paper-line-3)', paddingTop: '0.625rem' }}>
          <span style={{ fontWeight: 700 }}>총금액</span>
          <span className="num" style={{ fontSize: '1.5rem', fontWeight: 800 }}>{won(total)}원</span>
        </p>
      </section>

      {done.length > 0 && (
        <div className="stack-sm">
          <p className="count-banner" role="status">
            <Icon name="check" size={24} stroke={3} />
            <span>
              복제해서 <b>{done.length}</b>건 등록했어요
            </span>
          </p>
          <ul className="done-list">
            {done.map((d, i) => (
              <li className="done-row" key={d.id}>
                <span className="done-n">{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <b style={{ fontSize: 18 }}>{d.receiverName}</b>
                  <span className="sub small ellipsis">{fullAddress('', d.receiverAddress, d.receiverAddressDetail)}</span>
                </span>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => cancelDone(d)}>
                  취소
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="fsec" aria-label="받는 사람">
        <h2 className="t-sec">받는 사람{done.length > 0 && ` (${done.length + 1}번째)`}</h2>
        <div className="row-btns">
          <button type="button" className="btn btn-quiet" onClick={() => setSheet('customers')}>
            <Icon name="users" size={22} />
            고객 목록에서 고르기
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setSheet('recent')}>
            <Icon name="refresh" size={22} />
            최근 받는사람 10명
          </button>
        </div>
        <TextField id="cl-name" label="이름" required value={r.receiverName} onChange={(v) => up({ receiverName: v })} error={errors.receiverName} />
        <TextField label="연락처" required type="tel" inputMode="numeric" value={r.receiverPhone} onChange={(v) => up({ receiverPhone: phoneFmt(v) })} error={errors.receiverPhone} placeholder="010-0000-0000" />
        <AddressFields
          idPrefix="cl"
          zip={r.receiverZip}
          address={r.receiverAddress}
          detail={r.receiverAddressDetail}
          error={errors.receiverAddress}
          detailError={errors.receiverAddressDetail}
          onChange={(p) => up({ ...(p.zip !== undefined && { receiverZip: p.zip, receiverAddress: p.address }), ...(p.detail !== undefined && { receiverAddressDetail: p.detail }) })}
        />
        <TextField label="배송메모" optional value={r.deliveryMemo} onChange={(v) => up({ deliveryMemo: v })} placeholder="예: 경비실에 맡겨 주세요" />
        <TextField label="입금자명" value={payer} onChange={setPayer} hint="원본 주문의 입금자명이 들어가 있어요. 다르면 고쳐 주세요." />
        <div className="field">
          <span className="lb">
            입금 여부 <span className="opt">다음 받는사람에도 그대로 써요</span>
          </span>
          <PayToggle on={paid} big wide onClick={() => setPaid((v) => !v)} />
        </div>
      </section>

      {sheet === 'customers' && <CustomerPicker customers={customers} onClose={() => setSheet(null)} onPick={(c) => fill({ name: c.name, phone: c.phone, zip: c.zipcode, address: c.address, detail: c.addressDetail })} />}
      {sheet === 'recent' && (
        <Sheet title="최근 받는사람 10명" onClose={() => setSheet(null)}>
          {recent.length === 0 && <p className="hint">아직 받는 사람 기록이 없어요.</p>}
          {recent.map((o) => (
            <button key={o.id} type="button" className="pick" onClick={() => fill({ name: o.receiverName, phone: o.receiverPhone, zip: o.receiverZip, address: o.receiverAddress, detail: o.receiverAddressDetail })}>
              <span className="pk-m">
                <span className="pk-t">{o.receiverName}</span>
                <span className="pk-s">
                  <span className="num">{phoneFmt(o.receiverPhone)}</span> · {o.receiverAddress}
                </span>
              </span>
              <Icon name="next" size={22} />
            </button>
          ))}
        </Sheet>
      )}
      {pickProduct && (
        <ProductPicker
          products={products}
          onClose={() => setPickProduct(false)}
          onPick={(p) => {
            setItems((xs) => {
              const i = xs.findIndex((x) => x.productId === p.id);
              if (i >= 0) return xs.map((x, k) => (k === i ? { ...x, qty: x.qty + 1 } : x));
              return [...xs, { productId: p.id, name: p.name, spec: p.spec, price: p.price, qty: 1 }];
            });
            setPickProduct(false);
          }}
        />
      )}
    </Page>
  );
}

export function CustomerPicker({ customers, onPick, onClose }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim();
    const d = digits(t);
    return customers.filter((c) => !t || c.name.includes(t) || (d.length >= 3 && (c.phoneDigits || digits(c.phone)).includes(d))).slice(0, 50);
  }, [customers, q]);
  return (
    <Sheet title="고객 고르기" onClose={onClose}>
      <SearchBar value={q} onChange={setQ} placeholder="이름이나 연락처로 찾기" label="고객 검색" />
      {list.length === 0 && <p className="hint">찾는 고객이 없어요.</p>}
      {list.map((c) => (
        <button key={c.id} type="button" className="pick" onClick={() => onPick(c)}>
          <span className="pk-m">
            <span className="pk-t">{c.name}</span>
            <span className="pk-s">
              <span className="num">{phoneFmt(c.phone)}</span> · {c.address || '주소 없음'}
            </span>
          </span>
          <Icon name="next" size={22} />
        </button>
      ))}
    </Sheet>
  );
}
