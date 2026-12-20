// S04 주문 등록·수정 (/orders/new, /orders/:id/edit)
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import Sheet from '../../components/BottomSheet.jsx';
import { AddressFields } from '../../components/AddressSearch.jsx';
import { PayToggle, Section, TextField, EmptyState } from '../../components/ui.jsx';
import { useData, gradeClass } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { digits, moneyInput, todayStr, won } from '../../lib/format.js';
import { goodsAmount } from '../../lib/orders.js';
import { isValidPhone, phoneFmt, PHONE_ERROR } from '../../lib/phone.js';

const ADDR_ERR = '[주소 검색]을 눌러 주소를 넣어 주세요';
const DETAIL_ERR = '상세주소를 넣어 주세요. 없으면 ‘없음’이라고 적어 주세요';

function emptyForm(settings) {
  return {
    customerId: '',
    buyerName: '', buyerPhone: '', buyerZip: '', buyerAddress: '', buyerAddressDetail: '',
    sameAsBuyer: true,
    receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '',
    deliveryMemo: '',
    items: [],
    shippingFee: won(settings.defaultShippingFee ?? 4000),
    orderDate: todayStr(),
    payerName: '', payerEdited: false,
    paid: false,
  };
}

function fromOrder(o) {
  const same = o.receiverName === o.buyerName && digits(o.receiverPhone) === digits(o.buyerPhone);
  return {
    customerId: o.customerId || '',
    buyerName: o.buyerName, buyerPhone: phoneFmt(o.buyerPhone),
    buyerZip: same ? o.receiverZip : '', buyerAddress: same ? o.receiverAddress : '', buyerAddressDetail: same ? o.receiverAddressDetail : '',
    sameAsBuyer: same,
    receiverName: o.receiverName, receiverPhone: phoneFmt(o.receiverPhone), receiverZip: o.receiverZip, receiverAddress: o.receiverAddress, receiverAddressDetail: o.receiverAddressDetail || '',
    deliveryMemo: o.deliveryMemo || '',
    items: structuredClone(o.items),
    shippingFee: won(o.shippingFee),
    orderDate: o.orderDate,
    payerName: o.payerName || o.buyerName, payerEdited: !!o.payerName && o.payerName !== o.buyerName,
    paid: !!o.paid,
  };
}

function fromCustomer(c, base) {
  return {
    ...base,
    customerId: c.id, buyerName: c.name, buyerPhone: phoneFmt(c.phone),
    buyerZip: c.zipcode || '', buyerAddress: c.address || '', buyerAddressDetail: c.addressDetail || '',
    payerName: base.payerEdited ? base.payerName : c.name,
  };
}

function validate(f) {
  const e = {};
  if (!f.buyerName.trim()) e.buyerName = '주문자 이름을 넣어 주세요';
  if (!isValidPhone(f.buyerPhone)) e.buyerPhone = PHONE_ERROR;
  if (f.sameAsBuyer) {
    if (!f.buyerAddress) e.buyerAddress = ADDR_ERR;
    if (!f.buyerAddressDetail.trim()) e.buyerAddressDetail = DETAIL_ERR;
  } else {
    if (!f.receiverName.trim()) e.receiverName = '받는 사람 이름을 넣어 주세요';
    if (!isValidPhone(f.receiverPhone)) e.receiverPhone = PHONE_ERROR;
    if (!f.receiverAddress) e.receiverAddress = ADDR_ERR;
    if (!f.receiverAddressDetail.trim()) e.receiverAddressDetail = DETAIL_ERR;
  }
  if (!f.items.length) e.items = '상품을 하나 이상 담아 주세요';
  return e;
}

export function scrollToFirstError() {
  requestAnimationFrame(() => {
    const el = document.querySelector('.in.bad, .err');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el?.matches('input:not([readonly]), textarea')) el.focus({ preventScroll: true });
  });
}

export default function OrderForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { orders, customers, products, grades, settings, actions } = useData();
  const { saved } = useFeedback();
  const editing = id ? orders.find((o) => o.id === id) : null;
  const draftKey = `ssakbonae:draft:order:${id || 'new'}`;

  const [f, setF] = useState(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
      if (d) return d;
    } catch {
      /* 무시 */
    }
    if (editing) return fromOrder(editing);
    const c = customers.find((x) => x.id === params.get('customer'));
    return c ? fromCustomer(c, emptyForm(settings)) : emptyForm(settings);
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);

  // 새로 고침해도 입력이 남도록 임시 저장 (PRD 6-4)
  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify(f));
  }, [f, draftKey]);
  // 앱 안에서 다른 화면으로 떠나면 임시 저장도 지운다 (새로 고침 때는 남는다)
  useEffect(() => () => sessionStorage.removeItem(draftKey), [draftKey]);
  useEffect(() => {
    if (tried) setErrors(validate(f));
  }, [f, tried]);

  const up = (patch) => setF((x) => ({ ...x, ...patch }));
  const setBuyerName = (v) => setF((x) => ({ ...x, buyerName: v, customerId: '', payerName: x.payerEdited ? x.payerName : v }));

  const suggestions = useMemo(() => {
    if (f.customerId) return [];
    const name = f.buyerName.trim();
    const pd = digits(f.buyerPhone);
    if (!name && pd.length < 3) return [];
    return customers
      .filter((c) => (name && c.name.includes(name)) || (pd.length >= 3 && (c.phoneDigits || digits(c.phone)).includes(pd)))
      .slice(0, 5);
  }, [customers, f.buyerName, f.buyerPhone, f.customerId]);

  const known = f.customerId || customers.some((c) => (c.phoneDigits || digits(c.phone)) === digits(f.buyerPhone));
  const goods = goodsAmount(f.items);
  const fee = Number(digits(f.shippingFee)) || 0;

  const addProduct = (p) => {
    setF((x) => {
      const i = x.items.findIndex((it) => it.productId === p.id);
      if (i >= 0) return { ...x, items: x.items.map((it, k) => (k === i ? { ...it, qty: it.qty + 1 } : it)) };
      // 주문 시점의 상품 정보를 그대로 복사해 둔다 (PRD 7-1)
      return { ...x, items: [...x.items, { productId: p.id, name: p.name, spec: p.spec, price: p.price, qty: 1 }] };
    });
    setPickOpen(false);
  };
  const setQty = (i, q) => setF((x) => ({ ...x, items: q <= 0 ? x.items.filter((_, k) => k !== i) : x.items.map((it, k) => (k === i ? { ...it, qty: q } : it)) }));

  const save = async () => {
    setTried(true);
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    const same = f.sameAsBuyer;
    const payload = {
      customerId: f.customerId,
      buyerName: f.buyerName.trim(),
      buyerPhone: phoneFmt(f.buyerPhone),
      receiverName: same ? f.buyerName.trim() : f.receiverName.trim(),
      receiverPhone: phoneFmt(same ? f.buyerPhone : f.receiverPhone),
      receiverZip: same ? f.buyerZip : f.receiverZip,
      receiverAddress: same ? f.buyerAddress : f.receiverAddress,
      receiverAddressDetail: (same ? f.buyerAddressDetail : f.receiverAddressDetail).trim(),
      deliveryMemo: f.deliveryMemo.trim(),
      items: f.items,
      shippingFee: fee,
      orderDate: f.orderDate || todayStr(),
      payerName: (f.payerName || f.buyerName).trim(),
      paid: f.paid,
      sameAsBuyer: same,
    };
    const { order, newCustomer } = await actions.saveOrder(payload, editing?.id);
    sessionStorage.removeItem(draftKey);
    saved(newCustomer ? '저장했어요. 새 고객도 등록했어요' : '저장했어요');
    navigate(`/orders/${order.id}`, { replace: true });
  };

  if (id && !editing) {
    return (
      <Page title="주문 수정" back="/orders">
        <EmptyState sub="주문을 찾을 수 없어요." />
      </Page>
    );
  }

  return (
    <Page
      title={editing ? '주문 수정' : '주문 등록'}
      back={editing ? `/orders/${id}` : '/orders'}
      narrow
      footer={
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={save}>
          <Icon name="save" size={24} />
          저장하기
        </button>
      }
    >
      <Section n="1" title="주문자">
        <TextField label="이름" required value={f.buyerName} onChange={setBuyerName} error={errors.buyerName} placeholder="이름이나 연락처를 넣으면 고객을 찾아 드려요" />
        <TextField label="연락처" required type="tel" inputMode="numeric" className={`in num ${errors.buyerPhone ? 'bad' : ''}`} value={f.buyerPhone} onChange={(v) => up({ buyerPhone: phoneFmt(v), customerId: '' })} error={errors.buyerPhone} placeholder="010-0000-0000" />
        {suggestions.length > 0 && (
          <div className="sugg" role="list" aria-label="기존 고객">
            <p className="sugg-h">기존 고객이에요. 누르면 연락처·주소를 채워 드려요</p>
            {suggestions.map((c) => (
              <button key={c.id} type="button" role="listitem" onClick={() => setF((x) => fromCustomer(c, x))}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '1.125rem', fontWeight: 800 }}>
                    {c.name}
                    <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{grades.find((g) => g.id === c.gradeId)?.name || '등급 없음'}</span>
                  </span>
                  <span className="sub small">
                    <span className="num">{phoneFmt(c.phone)}</span> · {c.address || '주소 없음'}
                  </span>
                </span>
                <Icon name="next" size={22} />
              </button>
            ))}
          </div>
        )}
        {f.customerId && (
          <div className="picked">
            <Icon name="check" size={22} stroke={3} style={{ color: 'var(--color-primary)' }} />
            <span style={{ flex: 1 }}>기존 고객 {f.buyerName}님을 골랐어요</span>
            <button type="button" className="link" onClick={() => up({ customerId: '' })}>
              다시 고르기
            </button>
          </div>
        )}
        {!known && digits(f.buyerPhone).length >= 10 && suggestions.length === 0 && <p className="hint">처음 주문하신 분이에요. 저장하면 고객 목록에도 함께 등록돼요.</p>}
        <AddressFields
          idPrefix="ob"
          required={f.sameAsBuyer}
          zip={f.buyerZip}
          address={f.buyerAddress}
          detail={f.buyerAddressDetail}
          error={errors.buyerAddress}
          detailError={errors.buyerAddressDetail}
          onChange={(p) => up({ ...(p.zip !== undefined && { buyerZip: p.zip, buyerAddress: p.address }), ...(p.detail !== undefined && { buyerAddressDetail: p.detail }) })}
        />
      </Section>

      <Section n="2" title="받는 사람">
        <button type="button" className={`bigcheck ${f.sameAsBuyer ? 'on' : ''}`} aria-pressed={f.sameAsBuyer} onClick={() => up({ sameAsBuyer: !f.sameAsBuyer })}>
          <span className="box">
            <Icon name="check" size={22} stroke={3.5} />
          </span>
          주문자와 같아요
        </button>
        {!f.sameAsBuyer && (
          <div className="stack" style={{ gap: 18 }}>
            <TextField label="이름" required value={f.receiverName} onChange={(v) => up({ receiverName: v })} error={errors.receiverName} />
            <TextField label="연락처" required type="tel" inputMode="numeric" value={f.receiverPhone} onChange={(v) => up({ receiverPhone: phoneFmt(v) })} error={errors.receiverPhone} placeholder="010-0000-0000" />
            <AddressFields
              idPrefix="or"
              zip={f.receiverZip}
              address={f.receiverAddress}
              detail={f.receiverAddressDetail}
              error={errors.receiverAddress}
              detailError={errors.receiverAddressDetail}
              onChange={(p) => up({ ...(p.zip !== undefined && { receiverZip: p.zip, receiverAddress: p.address }), ...(p.detail !== undefined && { receiverAddressDetail: p.detail }) })}
            />
          </div>
        )}
        <TextField label="배송메모" optional value={f.deliveryMemo} onChange={(v) => up({ deliveryMemo: v })} placeholder="예: 문 앞에 놓아 주세요" />
      </Section>

      <Section n="3" title="상품">
        {f.items.length > 0 ? (
          <ul>
            {f.items.map((it, i) => (
              <li className="item" key={`${it.productId}-${i}`}>
                <div className="item-h">
                  <span className="item-n">{it.name}</span>
                  <button type="button" className="link" style={{ color: 'var(--color-danger)' }} onClick={() => setQty(i, 0)}>
                    빼기
                  </button>
                </div>
                <span className="item-s">
                  {it.spec} · {won(it.price)}원
                </span>
                <div className="item-f">
                  <div className="qty" role="group" aria-label={`${it.name} 수량`}>
                    <button type="button" onClick={() => setQty(i, it.qty - 1)} aria-label={it.qty === 1 ? '빼기' : '하나 덜'}>
                      <Icon name="minus" size={24} stroke={2.6} />
                    </button>
                    <span className="q" aria-live="polite">{it.qty}</span>
                    <button type="button" onClick={() => setQty(i, it.qty + 1)} aria-label="하나 더">
                      <Icon name="plus" size={24} stroke={2.6} />
                    </button>
                  </div>
                  <span className="item-sub">{won(it.price * it.qty)}원</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">아직 담은 상품이 없어요.</p>
        )}
        <button type="button" className="btn btn-sub btn-block" onClick={() => setPickOpen(true)}>
          <Icon name="plus" size={22} />
          상품 추가
        </button>
        {errors.items && (
          <p className="err" role="alert">
            <Icon name="alert" size={18} />
            {errors.items}
          </p>
        )}
      </Section>

      <Section n="4" title="금액 · 입금">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <TextField label="배송비" inputMode="numeric" suffix="원" value={f.shippingFee} onChange={(v) => up({ shippingFee: moneyInput(v) || '0' })} />
          <TextField label="주문날짜" type="date" className="in num" value={f.orderDate} onChange={(v) => up({ orderDate: v })} />
        </div>
        <TextField
          label="입금자명"
          value={f.payerName}
          onChange={(v) => up({ payerName: v, payerEdited: v !== f.buyerName })}
          placeholder="입금하신 분 이름"
          hint="주문자 이름이 기본으로 들어가요. 입금하신 분 이름이 다르면 고쳐 주세요."
        />
        {f.payerEdited && (
          <button type="button" className="link" style={{ alignSelf: 'flex-start', marginTop: -10 }} onClick={() => up({ payerName: f.buyerName, payerEdited: false })}>
            주문자 이름으로 되돌리기
          </button>
        )}
        <div className="field">
          <span className="lb">입금 여부</span>
          <PayToggle on={f.paid} big wide onClick={() => up({ paid: !f.paid })} />
        </div>
        <p className="sub small" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>상품 금액</span>
          <span className="num" style={{ fontWeight: 700 }}>{won(goods)}원</span>
        </p>
        <div className="total">
          <span className="k">총금액</span>
          <span className="v">
            {won(goods + fee)}
            <small>원</small>
          </span>
        </div>
      </Section>

      {pickOpen && <ProductPicker products={products} onPick={addProduct} onClose={() => setPickOpen(false)} />}
    </Page>
  );
}

export function ProductPicker({ products, onPick, onClose }) {
  const navigate = useNavigate();
  const list = products.filter((p) => p.active);
  return (
    <Sheet title="상품 고르기" onClose={onClose}>
      {list.length === 0 ? (
        <div className="empty">
          <p className="empty-t">판매중인 상품이 없어요</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/products/new')}>
            <Icon name="plus" size={22} />
            상품 등록
          </button>
        </div>
      ) : (
        list.map((p) => (
          <button key={p.id} type="button" className="pick" onClick={() => onPick(p)}>
            <span className="pk-m">
              <span className="pk-t">{p.name}</span>
              <span className="pk-s">{p.spec}</span>
            </span>
            <span className="pk-r">{won(p.price)}원</span>
          </button>
        ))
      )}
    </Sheet>
  );
}
