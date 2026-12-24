// S15 주문 복제 (/orders/:id/clone) — PRD 7-10, ORD-10·11·13
// 위(태블릿·PC는 왼쪽): 그대로 가져온 정보(읽기 전용) / 아래(오른쪽): 받는 사람 입력 + 방금 등록한 목록.
// 받는 사람을 한 명씩 넣고 [저장하고 다음 받는사람]을 누를 때마다 주문 1건을 만든다. 원본 주문은 바꾸지 않는다.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import Sheet from '../../components/BottomSheet.jsx';
import AddressField from '../../components/AddressField.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { PayToggle, SearchBar, TextField, EmptyState, Spinner } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { useBreakpoint } from '../../lib/useBreakpoint.js';
import { digits, todayKST, won } from '../../lib/format.js';
import { feeValue, fullAddress, PAYER_MAX, sortOrders } from '../../lib/orders.js';
import { findDuplicatePhone, toCustomerDoc } from '../../lib/customers.js';
import { phoneFmt } from '../../lib/phone.js';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';
import { BLANK_RECEIVER, makeCloneDraft, validateCloneReceiver } from '../../features/orders/cloneOrder.js';
import { scrollToFirstError } from './OrderForm.jsx';

export default function OrderClone() {
  const { id } = useParams();
  const d = useData();
  const src = d.orders.find((o) => o.id === id);
  if (d.loading || !src) {
    return (
      <Page title="주문 복제" back={src ? `/orders/${id}` : '/orders'} narrow>
        <ErrorBanner error={d.error} onRetry={d.retry} />
        {d.loading ? <Spinner /> : !d.error && <EmptyState sub="복제할 주문을 찾을 수 없어요. 이미 지웠을 수 있어요." />}
      </Page>
    );
  }
  return <CloneFields key={src.id} src={src} />;
}

function CloneFields({ src }) {
  const navigate = useNavigate();
  const wide = useBreakpoint() !== 'mobile';
  const { orders, customers, grades, actions } = useData();
  const { confirm, showToast, toast } = useFeedback();
  const { run, busy } = useFirestoreAction();
  const draftKey = `ssakbonae:draft:clone:${src.id}`;

  // 초안은 원본에서 한 번만 만든다 (원본이 나중에 바뀌어도 이 화면의 초안은 그대로)
  const [draft] = useState(() => makeCloneDraft(src));
  const saved = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || 'null');
    } catch {
      return null; // 임시 저장이 깨졌으면 새로 시작
    }
  }, [draftKey]);
  const [r, setR] = useState(saved?.r || BLANK_RECEIVER);
  const [payer, setPayer] = useState(saved?.payer ?? draft.payerName);
  const [paid, setPaid] = useState(!!saved?.paid);
  const [asCustomer, setAsCustomer] = useState(!!saved?.asCustomer);
  const [done, setDone] = useState(saved?.done || []); // [{ id, name, phone, addr }]
  const [errors, setErrors] = useState({});
  const [sheet, setSheet] = useState(null); // 'customers' | 'recent'
  const [cancelling, setCancelling] = useState(''); // [취소] 두 번 눌러도 한 번만

  // 새로 고침해도 입력이 남도록 임시 저장 (앱 안에서 다른 화면으로 떠나면 지운다)
  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify({ r, payer, paid, asCustomer, done }));
  }, [r, payer, paid, asCustomer, done, draftKey]);
  useEffect(() => () => sessionStorage.removeItem(draftKey), [draftKey]);

  // 방금 저장한 줄은 구독이 따라오기 전에도 바로 보여 준다 (다른 곳에서 지운 줄은 [취소] 때 정리)
  const doneLive = done;

  const recent = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const o of sortOrders(orders)) {
      const k = digits(o.receiverPhone);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(o);
      if (out.length === 10) break;
    }
    return out;
  }, [orders]);

  const up = (p) => {
    setR((x) => ({ ...x, ...p }));
    setErrors((e) => {
      const n = { ...e };
      Object.keys(p).forEach((k) => delete n[k]);
      if (p.receiverZip !== undefined) delete n.receiverAddress;
      return n;
    });
  };
  const fill = (x) => {
    up({ receiverName: x.name || '', receiverPhone: phoneFmt(x.phone || ''), receiverZip: x.zip || '', receiverAddress: x.address || '', receiverAddressDetail: x.detail || '' });
    setSheet(null);
  };

  const save = async (next) => {
    const e = validateCloneReceiver(r, payer);
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();

    const last = doneLive[doneLive.length - 1];
    if (last && last.phone === digits(r.receiverPhone)) {
      const again = await confirm({ title: '방금 같은 분께 등록했어요. 한 번 더 등록할까요?', body: `${last.name}님께 같은 주문이 하나 더 생겨요.`, ok: '한 번 더 등록', cancel: '그만두기' });
      if (!again) return;
    }

    // 받는 분을 고객으로도 저장 (체크했을 때만, 이미 같은 연락처 고객이 있으면 새로 만들지 않는다)
    let receiverCustomer = null;
    let already = false;
    if (asCustomer) {
      if (findDuplicatePhone(customers, r.receiverPhone)) already = true;
      else {
        const g = grades.find((x) => x.isDefault) || grades[grades.length - 1];
        receiverCustomer = toCustomerDoc(
          { name: r.receiverName, phone: r.receiverPhone, zipcode: r.receiverZip, address: r.receiverAddress, addressDetail: r.receiverAddressDetail, memo: '', gradeId: g?.id || '', registeredAt: todayKST() },
          { isNew: true },
        );
      }
    }
    const name = r.receiverName.trim();
    const extra = receiverCustomer ? ` ${name}님을 고객으로도 저장했어요` : already ? ' 이미 고객 목록에 있는 분이라 고객은 새로 만들지 않았어요' : '';
    const { ok, result } = await run(() => actions.saveClone({ draft, receiver: r, paid, payerName: payer, receiverCustomer }), {
      success: next ? `${name}님 주문을 등록했어요.${extra}` : `같은 주문으로 ${doneLive.length + 1}건 등록했어요.${extra}`,
    });
    if (!ok) return; // 실패하면 입력값은 그대로 둔다

    const entry = { id: result.id, name, phone: digits(r.receiverPhone), addr: fullAddress('', r.receiverAddress, r.receiverAddressDetail) };
    if (next) {
      // 받는 사람 칸만 비우고(입금 여부·입금자명은 그대로) 이름 칸으로
      setDone((xs) => [...xs, entry]);
      setR(BLANK_RECEIVER);
      setAsCustomer(false);
      setErrors({});
      requestAnimationFrame(() => {
        const el = document.getElementById('cl-name');
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } else {
      sessionStorage.removeItem(draftKey);
      navigate('/orders', { replace: true });
    }
  };

  const cancelDone = async (x) => {
    if (cancelling) return;
    const ok = await confirm({ title: `${x.name}님 주문을 지울까요?`, body: '방금 복제한 주문만 지우고, 주문자 누적 구매액도 그만큼 되돌려요. 원래 주문은 그대로예요. 받는 분을 고객으로 저장했다면 고객은 남아 있어요.', ok: '삭제', danger: true });
    if (!ok) return;
    setCancelling(x.id);
    try {
      await actions.cancelClone(x.id);
      setDone((xs) => xs.filter((y) => y.id !== x.id));
      showToast(`${x.name}님 주문을 지웠어요`);
    } catch (err) {
      toast.error(toKoreanMessage(err));
    } finally {
      setCancelling('');
    }
  };

  const srcCard = (
    <section className="src-card" aria-label="그대로 가져온 정보">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <h2 className="t-sec">그대로 가져온 정보</h2>
        <button type="button" className="link" onClick={() => navigate(`/orders/new?copy=${src.id}`)}>
          바꾸기
        </button>
      </div>
      <dl className="kv">
        <dt>주문자</dt>
        <dd>
          {draft.buyerName} <span className="num sub" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{phoneFmt(draft.buyerPhone)}</span>
        </dd>
      </dl>
      <ul className="src-items">
        {draft.items.map((it, i) => (
          <li key={i}>
            <span>
              <b>{it.name}</b> <span className="sub">{it.spec ? `${it.spec} ` : ''}× {it.qty}</span>
            </span>
            <span className="num" style={{ fontWeight: 700 }}>{won(it.price * it.qty)}원</span>
          </li>
        ))}
      </ul>
      <p className="src-line">
        <span className="sub">배송비</span>
        <span className="num" style={{ fontWeight: 700 }}>{feeValue(draft.shippingFee) ? `${won(feeValue(draft.shippingFee))}원` : '무료배송'}</span>
      </p>
      <p className="src-total">
        <span style={{ fontWeight: 700 }}>총금액</span>
        <span className="num">{won(draft.totalAmount)}원</span>
      </p>
      <p className="hint">상품·금액을 바꾸려면 [바꾸기]를 눌러요. 일반 주문 등록 화면에서 고쳐서 새 주문으로 저장해요. 원래 주문은 바뀌지 않아요.</p>
    </section>
  );

  const doneList = doneLive.length > 0 && (
    <div className="stack-sm">
      <p className="count-banner" role="status">
        <Icon name="check" size={24} stroke={3} />
        <span>
          같은 주문으로 <b>{doneLive.length}</b>건째 등록했어요
        </span>
      </p>
      <ul className="done-list" aria-label="방금 등록한 받는 사람">
        {doneLive.map((x, i) => (
          <li className="done-row" key={x.id}>
            <span className="done-n">{i + 1}</span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <b style={{ fontSize: '1.125rem' }}>{x.name}</b>
              <span className="sub small ellipsis">{x.addr}</span>
            </span>
            <button type="button" className="btn btn-quiet" onClick={() => cancelDone(x)} disabled={!!cancelling} aria-label={`${x.name}님 주문 취소`}>
              취소
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const form = (
    <section className="fsec" aria-label="받는 사람">
      <h2 className="t-sec">받는 사람{doneLive.length > 0 && ` (${doneLive.length + 1}번째)`}</h2>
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
      <TextField id="cl-name" label="이름" required value={r.receiverName} onChange={(v) => up({ receiverName: v })} error={errors.receiverName} maxLength={30} autoComplete="off" />
      <TextField label="연락처" required type="tel" inputMode="numeric" value={r.receiverPhone} onChange={(v) => up({ receiverPhone: phoneFmt(v) })} error={errors.receiverPhone} placeholder="010-0000-0000" />
      <AddressField
        required
        value={{ zipcode: r.receiverZip, address: r.receiverAddress, addressDetail: r.receiverAddressDetail }}
        error={errors.receiverAddress}
        detailError={errors.receiverAddressDetail}
        onChange={(p) => up({ ...(p.zipcode !== undefined && { receiverZip: p.zipcode, receiverAddress: p.address }), ...(p.addressDetail !== undefined && { receiverAddressDetail: p.addressDetail }) })}
      />
      <TextField label="배송메모" optional value={r.deliveryMemo} onChange={(v) => up({ deliveryMemo: v })} placeholder="예: 경비실에 맡겨 주세요" maxLength={100} />
      <label className="ck-line">
        <span className="ck">
          <input type="checkbox" checked={asCustomer} onChange={(e) => setAsCustomer(e.target.checked)} />
          <span className="box">
            <Icon name="check" size={18} stroke={3.5} />
          </span>
        </span>
        <span>받는 분을 고객으로도 저장해요</span>
      </label>
      <TextField label="입금자명" required value={payer} onChange={(v) => { setPayer(v); setErrors((x) => ({ ...x, payerName: undefined })); }} error={errors.payerName} maxLength={PAYER_MAX} hint="원본 주문의 입금자명이 들어가 있어요. 다르면 고쳐 주세요." />
      <div className="field">
        <span className="lb">
          입금 여부 <span className="opt">다음 받는사람에도 그대로 써요</span>
        </span>
        <PayToggle on={paid} big wide onClick={() => setPaid((v) => !v)} />
      </div>
    </section>
  );

  const buttons = (
    <>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => save(true)} disabled={busy}>
        <Icon name="plus" size={24} />
        저장하고 다음 받는사람
      </button>
      <button type="button" className="btn btn-sub btn-block" onClick={() => save(false)} disabled={busy}>
        <Icon name="check" size={22} />
        저장하고 끝내기
      </button>
    </>
  );

  return (
    <Page title="주문 복제" back={`/orders/${src.id}`} narrow={!wide} footer={buttons}>
      <p className="sub">상품과 금액은 그대로 두고, 받는 사람만 바꿔서 한 명씩 등록해요.</p>
      {wide ? (
        <div className="clone-grid">
          <div className="oform-col clone-src">{srcCard}</div>
          <div className="oform-col">
            {doneList}
            {form}
          </div>
        </div>
      ) : (
        <>
          {srcCard}
          {doneList}
          {form}
        </>
      )}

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
