// S03 주문 목록 · S05 주문 상세 (/orders, /orders/:id)
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { Checkbox, PayToggle, SearchBar, ShipToggle, Spinner } from '../../components/ui.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { useBreakpoint } from '../../lib/useBreakpoint.js';
import { useData } from '../../data/DataContext.jsx';
import { useOrderList } from '../../features/orders/useOrderList.js';
import { useOrderActions } from '../../features/orders/orderActions.js';
import { AddressCheck, CloneButton, DateChips, OrderCard, OrderDetail, OrderMissing, OrdersEmpty, OrdersNoMatch, SourceTag, StatusTabs } from './OrderParts.jsx';
import { shortDate, won } from '../../lib/format.js';
import { feeText, isShipped, orderSummary, payerOf } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';

function useSelection(list) {
  const [sel, setSel] = useState(() => new Set());
  // 목록에서 사라진 주문은 선택에서도 뺀다
  useEffect(() => {
    setSel((s) => {
      const ids = new Set(list.map((o) => o.id));
      const n = new Set([...s].filter((id) => ids.has(id)));
      return n.size === s.size ? s : n;
    });
  }, [list]);
  const toggle = (id, on) =>
    setSel((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const all = list.length > 0 && list.every((o) => sel.has(o.id));
  const toggleAll = () => setSel(all ? new Set() : new Set(list.map((o) => o.id)));
  return { sel, ids: [...sel], count: sel.size, toggle, all, toggleAll, clear: () => setSel(new Set()) };
}

export default function OrdersPage() {
  const bp = useBreakpoint();
  const { id } = useParams();
  if (bp === 'desktop') return <DesktopOrders id={id} />;
  if (bp === 'tablet') return <TabletOrders id={id} />;
  return id ? <MobileOrderDetail id={id} /> : <MobileOrders />;
}

/** 목록·주문 정보를 못 불러왔을 때 빨간 띠 + [다시 불러오기] */
function OrderErrors({ ol }) {
  const d = useData();
  return <ErrorBanner error={ol.error || d.error} onRetry={() => {
        if (ol.error) ol.retry();
        if (d.error) d.retry();
      }} />;
}

function SelectAllLine({ ol, s }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span className="sub small">
        <span className="num">{ol.list.length}</span>건
      </span>
      <button type="button" className="link plain" onClick={s.toggleAll} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Icon name="check" size={20} />
        {s.all ? '선택 해제' : '모두 선택'}
      </button>
    </div>
  );
}

function InlineSelBar({ s }) {
  const act = useOrderActions();
  return (
    <div className="selbar-inline" role="region" aria-label="선택한 주문">
      <b>
        <span className="num">{s.count}</span>건 선택
      </b>
      <button type="button" className="btn btn-navy" onClick={() => act.bulkShip(s.ids)}>발송완료</button>
      <button type="button" className="btn btn-navy" onClick={() => act.bulkPay(s.ids)}>입금완료</button>
      <button type="button" className="btn btn-navy" onClick={() => act.bulkExport(s.ids)}>송장 파일</button>
      <button type="button" className="btn btn-navy del" onClick={() => act.remove(s.ids, s.clear)}>삭제</button>
      <button type="button" className="btn ghost" onClick={s.clear}>선택 해제</button>
    </div>
  );
}

/* ---------- 모바일 ---------- */
function MobileOrders() {
  const navigate = useNavigate();
  const ol = useOrderList();
  const s = useSelection(ol.list);
  const act = useOrderActions();
  return (
    <>
      <Page title="주문">
        <OrderErrors ol={ol} />
        <SearchBar value={ol.q} onChange={ol.setQ} placeholder="이름, 연락처, 입금자명으로 찾기" label="주문 검색" />
        <div className="row-btns">
          <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/import-cafe24')}>
            <Icon name="upload" size={22} />
            카페24 가져오기
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/tracking-input')}>
            <Icon name="truck" size={22} />
            운송장 입력
          </button>
        </div>
        <DateChips ol={ol} />
        <StatusTabs ol={ol} />
        {ol.loading ? (
          <Spinner />
        ) : ol.total === 0 ? (
          !ol.error && <OrdersEmpty />
        ) : ol.list.length === 0 ? (
          <OrdersNoMatch ol={ol} />
        ) : (
          <>
            <SelectAllLine ol={ol} s={s} />
            <ul className="stack-sm" style={{ gap: 12 }}>
              {ol.list.map((o) => (
                <OrderCard key={o.id} o={o} selected={s.sel.has(o.id)} onSelect={(on) => s.toggle(o.id, on)} onOpen={() => navigate(`/orders/${o.id}`)} />
              ))}
            </ul>
          </>
        )}
        <div style={{ height: s.count ? 120 : 40 }} />
      </Page>
      {s.count > 0 && (
        <div className="selbar" role="region" aria-label="선택한 주문">
          <div className="selbar-top">
            <b>
              <span className="num">{s.count}</span>건 선택
            </b>
            <button type="button" className="selbar-clear" onClick={s.clear}>
              선택 해제
            </button>
          </div>
          <div className="selbar-btns">
            <button type="button" className="sbb" onClick={() => act.bulkShip(s.ids)}>
              <Icon name="truck" size={22} />
              발송완료
            </button>
            <button type="button" className="sbb" onClick={() => act.bulkPay(s.ids)}>
              <Icon name="won" size={22} />
              입금완료
            </button>
            <button type="button" className="sbb" onClick={() => act.bulkExport(s.ids)}>
              <Icon name="download" size={22} />
              송장 파일
            </button>
            <button type="button" className="sbb del" onClick={() => act.remove(s.ids, s.clear)}>
              <Icon name="trash" size={22} />
              삭제
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function MobileOrderDetail({ id }) {
  const { orders, loading, error, retry } = useData();
  const navigate = useNavigate();
  const o = orders.find((x) => x.id === id);
  return (
    <Page title="주문 상세" back="/orders">
      <ErrorBanner error={error} onRetry={retry} />
      {o ? <OrderDetail o={o} onDeleted={() => navigate('/orders', { replace: true })} /> : loading ? <Spinner /> : !error && <OrderMissing />}
    </Page>
  );
}

/* ---------- 태블릿: 목록 | 상세 ---------- */
function TabletOrders({ id }) {
  const navigate = useNavigate();
  const { orders, loading } = useData();
  const ol = useOrderList();
  const s = useSelection(ol.list);
  const o = id && orders.find((x) => x.id === id);
  const qs = ol.search ? `?${ol.search}` : '';
  return (
    <>
      <div className="w-titlebar">
        <h1 className="t-title">주문</h1>
        <div className="acts">
          <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/import-cafe24')}>
            <Icon name="upload" size={22} />
            카페24 가져오기
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/tracking-input')}>
            <Icon name="truck" size={22} />
            운송장 입력
          </button>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/new')}>
            <Icon name="plus" size={22} />
            주문 등록
          </button>
        </div>
      </div>
      <div className="split">
        <div className="split-list scroll">
          <OrderErrors ol={ol} />
          <SearchBar value={ol.q} onChange={ol.setQ} placeholder="이름, 연락처, 입금자명" label="주문 검색" />
          <DateChips ol={ol} />
          <StatusTabs ol={ol} />
          {s.count > 0 && <InlineSelBar s={s} />}
          {ol.loading ? (
            <Spinner />
          ) : ol.total === 0 ? (
            !ol.error && <OrdersEmpty />
          ) : ol.list.length === 0 ? (
            <OrdersNoMatch ol={ol} />
          ) : (
            <>
              <SelectAllLine ol={ol} s={s} />
              <ul className="stack-sm" style={{ gap: 12 }}>
                {ol.list.map((x) => (
                  <OrderCard key={x.id} o={x} active={x.id === id} selected={s.sel.has(x.id)} onSelect={(on) => s.toggle(x.id, on)} onOpen={() => navigate(`/orders/${x.id}${qs}`, { replace: !!id })} />
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="split-pane scroll">
          {o ? (
            <div style={{ maxWidth: 640 }}>
              <OrderDetail o={o} onDeleted={() => navigate(`/orders${qs}`, { replace: true })} />
            </div>
          ) : id ? (
            loading ? <Spinner /> : <OrderMissing />
          ) : (
            <div className="empty" style={{ height: '100%', justifyContent: 'center' }}>
              <Icon name="back" size={40} style={{ color: 'var(--color-slate-400)' }} />
              <p className="empty-t">왼쪽에서 주문을 골라 주세요</p>
              <p className="empty-s">주문을 누르면 여기에 자세히 보여 드려요.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- PC: 표 + 오른쪽 서랍 ---------- */
function SortTh({ ol, k, children, className }) {
  const on = ol.sort === k;
  return (
    <th scope="col" className={className} aria-sort={on ? (ol.dir < 0 ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="sortb" onClick={() => ol.setSort(k)}>
        {children}
        <Icon name="sort" size={16} style={{ opacity: on ? 1 : 0.45 }} />
      </button>
    </th>
  );
}

function DesktopOrders({ id }) {
  const navigate = useNavigate();
  const { orders, loading } = useData();
  const act = useOrderActions();
  const ol = useOrderList();
  const s = useSelection(ol.list);
  const o = id && orders.find((x) => x.id === id);
  const qs = ol.search ? `?${ol.search}` : '';
  const close = () => navigate(`/orders${qs}`);

  return (
    <>
      <div className="w-scroll scroll">
        <Page
          title="주문"
          actions={
            <>
              <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/import-cafe24')}>
                <Icon name="upload" size={22} />
                카페24 가져오기
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => navigate('/orders/tracking-input')}>
                <Icon name="truck" size={22} />
                운송장 입력
              </button>
            </>
          }
        >
          <OrderErrors ol={ol} />
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ width: '25rem' }}>
              <SearchBar value={ol.q} onChange={ol.setQ} placeholder="이름, 연락처, 입금자명으로 찾기" label="주문 검색" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <DateChips ol={ol} />
            </div>
          </div>
          <StatusTabs ol={ol} />
          {s.count > 0 && <InlineSelBar s={s} />}
          {ol.loading ? (
            <Spinner />
          ) : ol.total === 0 ? (
            !ol.error && <OrdersEmpty />
          ) : ol.list.length === 0 ? (
            <OrdersNoMatch ol={ol} />
          ) : (
            <div className="tbox">
              <table className="t compact" style={{ minWidth: 1100 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: 52 }}>
                      <Checkbox checked={s.all} onChange={s.toggleAll} label="모두 선택" />
                    </th>
                    <SortTh ol={ol} k="date">주문일</SortTh>
                    <SortTh ol={ol} k="buyer">주문자</SortTh>
                    <th scope="col">연락처</th>
                    <SortTh ol={ol} k="recv">받는사람</SortTh>
                    <th scope="col">상품</th>
                    <SortTh ol={ol} k="amount" className="r">금액</SortTh>
                    <th scope="col">입금</th>
                    <th scope="col">발송</th>
                    <th scope="col">택배 · 운송장</th>
                    <th scope="col">출처</th>
                    <th scope="col">복제</th>
                  </tr>
                </thead>
                <tbody>
                  {ol.list.map((x) => (
                    <tr key={x.id} className={`${s.sel.has(x.id) ? 'sel' : ''} ${x.id === id ? 'on' : ''}`} onClick={() => navigate(`/orders/${x.id}${qs}`)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={s.sel.has(x.id)} onChange={(on) => s.toggle(x.id, on)} label={`${x.buyerName} 주문 선택`} />
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{shortDate(x.orderDate)}</td>
                      <td style={{ fontWeight: 800 }}>{x.buyerName}</td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{phoneFmt(x.buyerPhone)}</td>
                      <td>
                        <span className="cell-2" style={{ gap: 4 }}>
                          <span>{x.receiverName}</span>
                          <AddressCheck o={x} />
                        </span>
                      </td>
                      <td style={{ maxWidth: 220 }}>
                        <span className="ellipsis">{orderSummary(x)}</span>
                      </td>
                      <td className="r num" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                        {won(x.totalAmount)}원
                        <span className="cell-fee">{feeText(x.shippingFee)}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="cell-2" style={{ gap: 4 }}>
                          <PayToggle on={x.paid} sm onClick={() => act.togglePay(x)} />
                          {payerOf(x) !== x.buyerName && <span className="s" style={{ color: 'var(--color-red-800)', fontWeight: 700 }}>입금자 {payerOf(x)}</span>}
                        </div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <ShipToggle on={isShipped(x)} sm onClick={() => act.toggleShip(x)} />
                      </td>
                      <td>
                        {x.trackingNo ? (
                          <span className="cell-2">
                            <span>{x.courierName}</span>
                            <span className="s num">{x.trackingNo}</span>
                          </span>
                        ) : (
                          <span className="sub">없음</span>
                        )}
                      </td>
                      <td>
                        <SourceTag o={x} />
                        {x.source !== 'cafe24' && !x.copiedFrom && <span className="src">직접</span>}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <CloneButton o={x} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Page>
      </div>
      {id && (
        <aside className="drawer" aria-label="주문 상세">
          <div className="drawer-h">
            <h2 className="t-sec">주문 상세</h2>
            <button type="button" className="btn btn-quiet" onClick={close}>
              <Icon name="x" size={20} />
              닫기
            </button>
          </div>
          <div className="drawer-b scroll">{o ? <OrderDetail o={o} onDeleted={close} /> : loading ? <Spinner /> : <OrderMissing />}</div>
        </aside>
      )}
    </>
  );
}

