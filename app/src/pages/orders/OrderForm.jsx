// S04 주문 등록·수정 (/orders/new, /orders/:id/edit)
// ① 주문자 ② 받는 사람 ③ 상품 ④ 금액·입금. 태블릿·PC는 ①② 왼쪽, ③④ 오른쪽 2단.
// 저장은 writeBatch 한 번: 주문 + 고객 누적값(increment). 입력 중인 내용은 sessionStorage에 임시 저장한다.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import Sheet from '../../components/BottomSheet.jsx';
import AddressField from '../../components/AddressField.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { PayToggle, Section, TextField, EmptyState, Spinner } from '../../components/ui.jsx';
import { useData, gradeClass } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { useBreakpoint } from '../../lib/useBreakpoint.js';
import { digits, josa, moneyInput, todayKST, won } from '../../lib/format.js';
import { feeValue, fullAddress, goodsAmount, PAYER_MAX, toOrderDoc, validateOrderForm } from '../../lib/orders.js';
import { findDuplicatePhone, toCustomerDoc } from '../../lib/customers.js';
import { sortProducts } from '../../lib/products.js';
import { phoneFmt } from '../../lib/phone.js';

function emptyForm(settings) {
  return {
    customerId: '',
    buyerName: '', buyerPhone: '', buyerZip: '', buyerAddress: '', buyerAddressDetail: '',
    sameAsBuyer: true,
    receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '',
    deliveryMemo: '',
    items: [],
    // 기본 0원 = 무료배송. 칸은 비워 둔다('0' 앞에 커서가 가서 40,000원처럼 잘못 들어가지 않게)
    shippingFee: settings.defaultShippingFee ? won(settings.defaultShippingFee) : '',
    orderDate: todayKST(),
    payerName: '', payerEdited: false,
    paid: false,
  };
}

function fromOrder(o) {
  const same = o.receiverName === o.buyerName && digits(o.receiverPhone) === digits(o.buyerPhone);
  return {
    customerId: o.customerId || '',
    buyerName: o.buyerName, buyerPhone: phoneFmt(o.buyerPhone),
    buyerZip: same ? o.receiverZip : '', buyerAddress: same ? o.receiverAddress : '', buyerAddressDetail: same ? o.receiverAddressDetail || '' : '',
    sameAsBuyer: same,
    receiverName: o.receiverName, receiverPhone: phoneFmt(o.receiverPhone), receiverZip: o.receiverZip || '', receiverAddress: o.receiverAddress || '', receiverAddressDetail: o.receiverAddressDetail || '',
    deliveryMemo: o.deliveryMemo || '',
    items: structuredClone(o.items || []),
    shippingFee: feeValue(o.shippingFee) ? won(feeValue(o.shippingFee)) : '',
    orderDate: o.orderDate,
    payerName: o.payerName || o.buyerName, payerEdited: !!o.payerName && o.payerName !== o.buyerName,
    paid: !!o.paid,
  };
}

/** 복제 화면 [바꾸기]: 주문자·상품·배송비·입금자명은 원본에서, 받는 사람은 새로, 날짜는 오늘·미입금. 저장하면 새 주문(copiedFrom) */
function fromCopy(o, customers) {
  const base = fromOrder(o);
  const c = customers.find((x) => x.id === o.customerId);
  const blankRecv = { receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '', deliveryMemo: '' };
  // 고객 카드에 주소가 있을 때만 그 주소로 (없으면 원본 주문의 주소를 그대로)
  const buyerAddr = c?.address ? { buyerZip: c.zipcode || '', buyerAddress: c.address, buyerAddressDetail: c.addressDetail || '' } : {};
  return { ...base, ...buyerAddr, ...(base.sameAsBuyer ? {} : blankRecv), deliveryMemo: '', orderDate: todayKST(), paid: false, copiedFrom: o.id };
}

/** 기존 고객을 고르면 customerId·연락처·주소를 채운다 */
function fromCustomer(c, base) {
  return {
    ...base,
    customerId: c.id, buyerName: c.name, buyerPhone: phoneFmt(c.phone || c.phoneDigits),
    buyerZip: c.zipcode || '', buyerAddress: c.address || '', buyerAddressDetail: c.addressDetail || '',
    payerName: base.payerEdited ? base.payerName : c.name,
  };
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
  const d = useData();
  const editing = id ? d.orders.find((o) => o.id === id) : null;
  const copyId = !id ? params.get('copy') : null;
  const copyFrom = copyId ? d.orders.find((o) => o.id === copyId) : null;
  const title = id ? '주문 수정' : copyId ? '주문 등록 (복제)' : '주문 등록';

  // 주문·고객을 다 불러온 뒤에 폼을 만든다 (수정할 주문, ?customer= 고객을 채우려면 필요)
  if (d.loading || (id && !editing) || (copyId && !copyFrom)) {
    return (
      <Page title={title} back={id ? `/orders/${id}` : '/orders'} narrow>
        <ErrorBanner error={d.error} onRetry={d.retry} />
        {d.loading ? <Spinner /> : !d.error && <EmptyState sub="주문을 찾을 수 없어요. 이미 지웠을 수 있어요." />}
      </Page>
    );
  }
  return <OrderFields key={id || (copyId ? `copy-${copyId}` : 'new')} editing={editing} copyFrom={copyFrom} title={title} />;
}

function OrderFields({ editing, copyFrom, title }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const bp = useBreakpoint();
  const wide = bp !== 'mobile';
  const { customers, products, grades, settings, actions, error, retry } = useData();
  const { confirm } = useFeedback();
  const { run, busy } = useFirestoreAction();
  const draftKey = `ssakbonae:draft:order:${editing?.id || (copyFrom ? `copy-${copyFrom.id}` : 'new')}`;

  const [f, setF] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
      if (saved) return saved;
    } catch {
      /* 임시 저장이 깨졌으면 무시하고 새로 시작 */
    }
    if (editing) return fromOrder(editing);
    if (copyFrom) return fromCopy(copyFrom, customers);
    const c = customers.find((x) => x.id === params.get('customer'));
    return c ? fromCustomer(c, emptyForm(settings)) : emptyForm(settings);
  });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [editAddr, setEditAddr] = useState(false);

  // 새로 고침해도 입력이 남도록 임시 저장 (PRD 6-4, 7-9)
  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify(f));
  }, [f, draftKey]);
  // 앱 안에서 다른 화면으로 떠나면 임시 저장도 지운다 (새로 고침 때는 남는다)
  useEffect(() => () => sessionStorage.removeItem(draftKey), [draftKey]);
  useEffect(() => {
    if (tried) setErrors(validateOrderForm(f));
  }, [f, tried]);

  const up = (patch) => setF((x) => ({ ...x, ...patch }));
  const setBuyerName = (v) => setF((x) => ({ ...x, buyerName: v, customerId: '', payerName: x.payerEdited ? x.payerName : v }));

  // ① 이름·연락처를 치면 기존 고객을 바로 아래에 보여 준다
  const suggestions = useMemo(() => {
    if (f.customerId) return [];
    const name = f.buyerName.trim();
    const pd = digits(f.buyerPhone);
    if (!name && pd.length < 3) return [];
    return customers.filter((c) => (name && c.name.includes(name)) || (pd.length >= 3 && (c.phoneDigits || digits(c.phone)).includes(pd))).slice(0, 5);
  }, [customers, f.buyerName, f.buyerPhone, f.customerId]);

  const known = f.customerId || findDuplicatePhone(customers, f.buyerPhone);
  const goods = goodsAmount(f.items);
  const fee = feeValue(f.shippingFee);
  const hasBuyerAddr = !!(f.buyerZip && f.buyerAddress);
  // 요약(주소 한 줄 + [주소 바꾸기])은 고른 고객의 주소가 상세주소까지 다 있을 때만. 이 화면에서 주소를 고치기 시작하면
  // 칸을 계속 보여 준다 (검색 직후 칸이 사라지면 상세주소를 못 넣고, 키보드 포커스도 잃는다)
  const buyerAddrComplete = hasBuyerAddr && !!(f.buyerAddressDetail || '').trim();
  const showBuyerAddr = f.sameAsBuyer && (!buyerAddrComplete || editAddr || errors.buyerAddress || errors.buyerAddressDetail);

  const addProduct = (p) => {
    setF((x) => {
      const i = x.items.findIndex((it) => it.productId === p.id);
      if (i >= 0) return { ...x, items: x.items.map((it, k) => (k === i ? { ...it, qty: it.qty + 1 } : it)) };
      // 주문 당시의 상품명·규격·가격을 복사해 둔다. 나중에 상품을 고쳐도 이 주문은 그대로 (PRD 7-1)
      return { ...x, items: [...x.items, { productId: p.id, name: p.name, spec: p.spec || '', price: p.price, qty: 1 }] };
    });
    setPickOpen(false);
  };
  const setQty = (i, q) => setF((x) => ({ ...x, items: q <= 0 ? x.items.filter((_, k) => k !== i) : x.items.map((it, k) => (k === i ? { ...it, qty: Math.min(q, 999) } : it)) }));

  const save = async () => {
    setTried(true);
    const e = validateOrderForm(f);
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();

    // 같은 연락처 고객이 있으면 그 고객으로 잇고, 처음 보는 분이면 고객으로도 등록할지 묻는다 (ORD-09)
    let customerId = f.customerId;
    let newCustomer = null;
    if (!customerId) {
      const ex = findDuplicatePhone(customers, f.buyerPhone);
      if (ex) customerId = ex.id;
      else {
        const answer = await confirm({
          title: `${f.buyerName.trim()}님을 고객으로도 등록할까요?`,
          body: '등록하면 고객 목록에서 연락처·주소와 구매 기록을 볼 수 있고, 다음 주문 때 이름만 쳐도 찾아 드려요.',
          ok: '고객으로 등록',
          cancel: '주문만 저장',
        });
        if (answer === null) return; // 창을 닫으면 저장하지 않는다
        if (answer) {
          const defaultGrade = grades.find((g) => g.isDefault) || grades[grades.length - 1];
          newCustomer = toCustomerDoc(
            { name: f.buyerName, phone: f.buyerPhone, zipcode: f.buyerZip, address: f.buyerAddress, addressDetail: f.buyerAddressDetail, memo: '', gradeId: defaultGrade?.id || '', registeredAt: todayKST() },
            { isNew: true },
          );
        }
      }
    }
    const doc = { ...toOrderDoc(f, customerId), ...(f.copiedFrom && !editing && { copiedFrom: f.copiedFrom }) };
    const { ok, result } = await run(() => actions.saveOrder({ doc, prev: editing, newCustomer }), {
      success: newCustomer ? `주문을 저장했어요. ${josa(doc.buyerName, '을/를')} 고객으로도 등록했어요` : '주문을 저장했어요',
    });
    if (!ok) return; // 실패해도 입력한 내용은 그대로 둔다
    sessionStorage.removeItem(draftKey);
    navigate(`/orders/${result.id}`, { replace: true });
  };

  const buyer = (
    <Section n="1" title="주문자">
      <TextField label="이름" required value={f.buyerName} onChange={setBuyerName} error={errors.buyerName} maxLength={30} autoComplete="off" hint="이름이나 연락처를 치면 기존 고객을 찾아 드려요." />
      <TextField label="연락처" required type="tel" inputMode="numeric" value={f.buyerPhone} onChange={(v) => up({ buyerPhone: phoneFmt(v), customerId: '' })} error={errors.buyerPhone} placeholder="010-0000-0000" />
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
                  <span className="num">{phoneFmt(c.phone || c.phoneDigits)}</span> · {c.address || '주소 없음'}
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
      {!known && digits(f.buyerPhone).length >= 10 && suggestions.length === 0 && <p className="hint">처음 주문하신 분이에요. 저장할 때 고객으로도 등록할지 물어볼게요.</p>}
    </Section>
  );

  const receiver = (
    <Section n="2" title="받는 사람">
      <button type="button" className={`bigcheck ${f.sameAsBuyer ? 'on' : ''}`} aria-pressed={f.sameAsBuyer} onClick={() => up({ sameAsBuyer: !f.sameAsBuyer })}>
        <span className="box">
          <Icon name="check" size={22} stroke={3.5} />
        </span>
        주문자와 같아요
      </button>
      {f.sameAsBuyer &&
        (showBuyerAddr ? (
          <>
            {!hasBuyerAddr && (
              <p className="warn-note" role="status">
                <Icon name="alert" size={20} />
                주문자 주소가 아직 없어요. 아래 [주소 검색]을 눌러 받으실 주소를 넣어 주세요.
              </p>
            )}
            <AddressField
              label="받는 주소"
              required
              value={{ zipcode: f.buyerZip, address: f.buyerAddress, addressDetail: f.buyerAddressDetail }}
              error={errors.buyerAddress}
              detailError={errors.buyerAddressDetail}
              onChange={(p) => {
                setEditAddr(true);
                up({ ...(p.zipcode !== undefined && { buyerZip: p.zipcode, buyerAddress: p.address }), ...(p.addressDetail !== undefined && { buyerAddressDetail: p.addressDetail }) });
              }}
            />
          </>
        ) : (
          <div className="field">
            <span className="lb">받는 주소</span>
            <p style={{ fontSize: '1.125rem' }}>{fullAddress(f.buyerZip, f.buyerAddress, f.buyerAddressDetail)}</p>
            <button type="button" className="btn btn-quiet" style={{ alignSelf: 'flex-start' }} onClick={() => setEditAddr(true)}>
              <Icon name="edit" size={20} />
              주소 바꾸기
            </button>
          </div>
        ))}
      {!f.sameAsBuyer && (
        <div className="stack" style={{ gap: 18 }}>
          <TextField label="이름" required value={f.receiverName} onChange={(v) => up({ receiverName: v })} error={errors.receiverName} maxLength={30} />
          <TextField label="연락처" required type="tel" inputMode="numeric" value={f.receiverPhone} onChange={(v) => up({ receiverPhone: phoneFmt(v) })} error={errors.receiverPhone} placeholder="010-0000-0000" />
          <AddressField
            required
            value={{ zipcode: f.receiverZip, address: f.receiverAddress, addressDetail: f.receiverAddressDetail }}
            error={errors.receiverAddress}
            detailError={errors.receiverAddressDetail}
            onChange={(p) => up({ ...(p.zipcode !== undefined && { receiverZip: p.zipcode, receiverAddress: p.address }), ...(p.addressDetail !== undefined && { receiverAddressDetail: p.addressDetail }) })}
          />
        </div>
      )}
      <TextField label="배송메모" optional value={f.deliveryMemo} onChange={(v) => up({ deliveryMemo: v })} placeholder="예: 문 앞에 놓아 주세요" maxLength={100} />
    </Section>
  );

  const goodsSec = (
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
                {it.spec ? `${it.spec} · ` : ''}
                {won(it.price)}원
              </span>
              <div className="item-f">
                <div className="qty" role="group" aria-label={`${it.name} 수량`}>
                  {/* 아이콘만 두지 않고 이름을 함께 보인다 (1개일 때 누르면 상품을 뺀다) */}
                  <button type="button" onClick={() => setQty(i, it.qty - 1)}>
                    <Icon name="minus" size={22} stroke={2.6} />
                    <span className="qty-l">{it.qty === 1 ? '빼기' : '덜기'}</span>
                  </button>
                  <span className="q" aria-live="polite">
                    {it.qty}
                  </span>
                  <button type="button" onClick={() => setQty(i, it.qty + 1)}>
                    <Icon name="plus" size={22} stroke={2.6} />
                    <span className="qty-l">더하기</span>
                  </button>
                </div>
                <span className="item-sub">소계 {won(it.price * it.qty)}원</span>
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
  );

  const money = (
    <Section n="4" title="금액 · 입금">
      {/* 좁은 화면·큰 글씨에서는 한 줄에 하나씩 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr))', gap: 12, alignItems: 'start' }}>
        <TextField
          label="배송비"
          inputMode="numeric"
          pattern="[0-9,]*"
          placeholder="0"
          onFocus={(e) => e.target.select()}
          suffix="원"
          value={f.shippingFee}
          onChange={(v) => up({ shippingFee: moneyInput(v) })}
          extra={fee === 0 ? <span className="free-ship">무료배송</span> : null}
          hint={fee === 0 ? '배송비를 받는 주문만 적어요. 비워 두면 0원이에요.' : undefined}
        />
        <TextField label="주문날짜" type="date" className="in num" value={f.orderDate} onChange={(v) => up({ orderDate: v })} error={errors.orderDate} />
      </div>
      <div className="field">
        <span className="lb">입금 여부</span>
        <PayToggle on={f.paid} big wide onClick={() => up({ paid: !f.paid })} />
      </div>
      <TextField
        label="입금자명"
        required
        value={f.payerName}
        maxLength={PAYER_MAX}
        onChange={(v) => up({ payerName: v, payerEdited: v !== f.buyerName })}
        error={errors.payerName}
        hint="주문자 이름이 기본으로 들어가요. 입금하신 분 이름이 다르면 고쳐 주세요."
      />
      {f.payerEdited && (
        <button type="button" className="link" style={{ alignSelf: 'flex-start', marginTop: -10 }} onClick={() => up({ payerName: f.buyerName, payerEdited: false })}>
          주문자 이름으로 되돌리기
        </button>
      )}
      <p className="sub small" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>상품 합계</span>
        <span className="num" style={{ fontWeight: 700 }}>{won(goods)}원</span>
      </p>
      <p className="sub small" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>배송비</span>
        <span className="num" style={{ fontWeight: 700 }}>{fee ? `${won(fee)}원` : '무료배송'}</span>
      </p>
      <div className="total" aria-live="polite">
        <span className="k">총금액</span>
        <span className="v">
          {won(goods + fee)}
          <small>원</small>
        </span>
      </div>
    </Section>
  );

  return (
    <Page
      title={title}
      back={editing ? `/orders/${editing.id}` : '/orders'}
      narrow={!wide}
      footer={
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={save} disabled={busy}>
          <Icon name="save" size={24} />
          {busy ? '저장하고 있어요' : '저장하기'}
        </button>
      }
    >
      <ErrorBanner error={error} onRetry={retry} />
      {wide ? (
        <div className="oform">
          <div className="oform-col">
            {buyer}
            {receiver}
          </div>
          <div className="oform-col">
            {goodsSec}
            {money}
          </div>
        </div>
      ) : (
        <>
          {buyer}
          {receiver}
          {goodsSec}
          {money}
        </>
      )}
      {pickOpen && <ProductPicker products={products} onPick={addProduct} onClose={() => setPickOpen(false)} />}
    </Page>
  );
}

/** 판매중 상품만 고른다 (판매중지는 숨김, PRD-04) */
export function ProductPicker({ products, onPick, onClose }) {
  const navigate = useNavigate();
  const list = sortProducts(products.filter((p) => p.active !== false));
  return (
    <Sheet title="상품 고르기" onClose={onClose}>
      {list.length === 0 ? (
        <div className="empty">
          <p className="empty-t">판매중인 상품이 없어요</p>
          <p className="empty-s">상품 화면에서 상품을 먼저 등록해 주세요.</p>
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
