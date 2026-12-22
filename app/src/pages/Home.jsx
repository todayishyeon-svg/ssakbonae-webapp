// S02 오늘 현황 (/) — PRD 3-8 DSH-01~07, 7-8
// 이전 기간 첫날 ~ 이번 기간 끝날의 orderDate 범위를 한 번 구독해서, 이번 기간과 이전 기간을 브라우저에서 나눠 계산한다.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../components/Page.jsx';
import Icon from '../components/Icon.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { EmptyState, Spinner } from '../components/ui.jsx';
import { useData, gradeClass } from '../data/DataContext.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { useCollection } from '../lib/useCollection.js';
import { orderRangeQuery } from '../features/orders/useOrderList.js';
import { shortDate, todayKST, won } from '../lib/format.js';
import { dashboard, deltaText, periodInfo, periodText, PERIODS, prevRange, periodRange } from '../lib/stats.js';
import { isShipped, orderSummary, sortOrders } from '../lib/orders.js';

export default function Home() {
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const { orders: allOrders, customers, grades, loading: allLoading, error: allError, retry: allRetry } = useData();
  const [period, setPeriod] = useState('today');

  // 화면을 켜 둔 채 자정을 넘기면 날짜를 바꾼다 (1분마다 한국 날짜 확인)
  const [today, setToday] = useState(todayKST);
  useEffect(() => {
    const t = setInterval(() => setToday(todayKST()), 60000);
    return () => clearInterval(t);
  }, []);
  const [, to] = periodRange(period, today);
  const [prevFrom] = prevRange(period, today);
  const range = useCollection(orderRangeQuery(prevFrom, to));
  const d = useMemo(() => dashboard(range.data, period, today), [range.data, period, today]);
  const s = d.cur;
  const inPeriod = useMemo(() => range.data.filter((o) => o.orderDate >= d.range[0] && o.orderDate <= d.range[1]), [range.data, d.range]);
  const top = s.topCustomers;
  const todo = useMemo(() => sortOrders(inPeriod.filter((o) => !isShipped(o) || !o.paid)).slice(0, 6), [inPeriod]);
  const customerOf = (id) => (id ? customers.find((c) => c.id === id) : null);
  // 고객으로 이어지지 않은 주문자는 '고객 등록 전', 이어졌는데 고객이 없으면 '지운 고객'
  const noCustomerBadge = (t) => <span className="gb gr-c">{t.customerId ? '지운 고객' : '고객 등록 전'}</span>;

  const rangeText = periodText(period, today);
  const periodLabel = periodInfo(period).label;
  const goOrders = (tab) => navigate(`/orders?period=${period}${tab ? `&tab=${tab}` : ''}`);
  const hasData = s.count > 0;
  const delta = (k, unit) => deltaText(d.delta[k], unit, period);

  const periodPicker = (
    <div>
      <div className="segs" role="group" aria-label="기간" style={bp === 'desktop' ? { width: 420 } : undefined}>
        {PERIODS.map((p) => (
          <button key={p.id} type="button" className={`seg ${period === p.id ? 'on' : ''}`} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="sub small" style={{ marginTop: '0.625rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Icon name="calendar" size={18} />
        <span className="num">{rangeText}</span>
      </p>
    </div>
  );

  const slip = hasData && (
    <section className="slip" aria-label="지금 할 일">
      <div className="slip-stub" aria-hidden="true">
        <span className="bars">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} />
          ))}
        </span>
        <span className="vt">오늘 할 일</span>
      </div>
      <div className="slip-perf" aria-hidden="true" />
      <div className="slip-body">
        <p className="slip-k">
          <span>{periodLabel} 들어온 주문 기준</span>
          <span className="num" style={{ whiteSpace: 'nowrap' }}>{shortDate(today)}</span>
        </p>
        {s.unsent > 0 && (
          <p className="slip-big">
            보내야 할 주문 <b>{s.unsent}</b>건
          </p>
        )}
        {s.unpaidCnt > 0 && (
          <p className="slip-red">
            받아야 할 돈 {s.unpaidCnt}건, {won(s.unpaidAmt)}원
          </p>
        )}
        {s.unsent === 0 && s.unpaidCnt === 0 && (
          <>
            <p className="slip-ok">
              <Icon name="check" size={26} stroke={3} />
              <span>할 일을 모두 마쳤어요</span>
            </p>
            <p className="sub">새 주문이 들어오면 여기에 보여 드려요.</p>
          </>
        )}
        {s.unsent > 0 && (
          <div className="row-btns">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/tracking-input')}>
              <Icon name="truck" size={22} />
              운송장 입력
            </button>
            <button type="button" className="btn btn-sub" onClick={() => goOrders('unsent')}>
              주문 보기
            </button>
          </div>
        )}
        {s.unpaidCnt > 0 && (
          <button type="button" className="btn btn-sub" onClick={() => goOrders('unpaid')}>
            미입금 주문 보기
          </button>
        )}
      </div>
    </section>
  );

  const Stat = ({ k, unit, v, money, m, cls = '', tab }) => (
    <button type="button" className={`stat ${cls}`} onClick={() => goOrders(tab)} aria-label={`${k} ${money ? `${won(v)}원` : `${v}건`}${m ? `, ${m}` : ''}. 주문 목록 보기`}>
      <span className="k">
        {k}
        {unit && bp === 'mobile' && <span className="u">(원)</span>}
      </span>
      <span className={`v ${money ? 'money' : ''} ${money && won(v).length >= 9 ? 'long' : ''}`}>
        {money ? won(v) : v}
        <small>{money ? (bp === 'mobile' ? '' : '원') : '건'}</small>
      </span>
      {m && <span className="m">{m}</span>}
      {bp === 'mobile' && <Icon name="next" size={20} className="go" />}
    </button>
  );

  const statGrid = (
    <section
      aria-label="숫자 요약"
      style={{
        display: 'grid',
        gap: bp === 'mobile' ? 10 : 14,
        // 휴대폰: 두 줄씩, 글씨를 아주 크게 키워 카드가 좁아지면 한 줄에 하나
        gridTemplateColumns: bp === 'desktop' ? '1fr 1.6fr 1fr 1fr 1.6fr 1.6fr' : bp === 'tablet' ? 'repeat(3, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr))',
      }}
    >
      <Stat k="주문 건수" v={s.count} m={delta('count', '건')} />
      <Stat k="총 판매금액" unit v={s.sales} money m={delta('sales', '원')} />
      <Stat k="미발송" v={s.unsent} cls={s.unsent > 0 ? 'warn' : ''} m={s.unsent > 0 ? `보내야 할 주문 ${s.unsent}건` : '다 보냈어요'} tab="unsent" />
      <Stat k="발송완료" v={s.sent} m={delta('sent', '건')} tab="sent" />
      <Stat k="미입금" unit v={s.unpaidAmt} money cls={s.unpaidCnt > 0 ? 'alert' : ''} m={s.unpaidCnt > 0 ? `받아야 할 돈 ${s.unpaidCnt}건` : '다 받았어요'} tab="unpaid" />
      <Stat k="입금" unit v={s.paidAmt} money m={`${s.paidCnt}건 · ${delta('paidAmt', '원')}`} tab="paid" />
    </section>
  );

  const topEmpty = (
    <EmptyState title={`${periodLabel} 들어온 주문이 없어요`} sub="주문이 쌓이면 많이 사 주신 분을 순서대로 보여 드려요.">
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/orders/new')}>
        <Icon name="plus" size={22} />
        주문 등록
      </button>
    </EmptyState>
  );

  const topHead = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <h2 className="t-sec">우수고객 TOP 10</h2>
      <span className="sub small">{periodLabel} 구매금액 순</span>
    </div>
  );

  const topList = (
    <section className="stack-sm" aria-label="우수고객 TOP 10">
      {topHead}
      {top.length === 0 ? (
        topEmpty
      ) : (
        <ol className="card list-card">
          {top.map((t, i) => {
            const c = customerOf(t.customerId);
            return (
              <li key={t.key}>
                <button type="button" className="row-link" disabled={!c} onClick={() => c && navigate(`/customers/${c.id}`)}>
                  <span className={`rk ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '1.125rem', fontWeight: 800, flexWrap: 'wrap' }}>
                      {c?.name || t.name}
                      {c ? <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{grades.find((g) => g.id === c.gradeId)?.name || '등급 없음'}</span> : noCustomerBadge(t)}
                    </span>
                    <span className="sub small num">{t.count}건 구매</span>
                  </span>
                  <span className="num" style={{ fontSize: '1.1875rem', fontWeight: 800 }}>
                    {won(t.amount)}원
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );

  // 주문이 아예 없으면 안내만 (DSH 빈 화면)
  if (!allLoading && !allError && allOrders.length === 0) {
    return (
      <Page title={bp === 'mobile' ? undefined : '오늘 현황'} home>
        <ErrorBanner error={range.error} onRetry={range.retry} />
        <EmptyState title="아직 주문이 없어요" sub="주문을 등록하면 여기에서 오늘 할 일과 판매 현황을 한눈에 볼 수 있어요.">
          <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/new')}>
            <Icon name="plus" size={22} />
            주문 등록
          </button>
        </EmptyState>
      </Page>
    );
  }
  const noTodo = <p className="mob-note">{periodLabel} 들어온 주문이 없어요. 위에서 기간을 바꿔 볼 수 있어요.</p>;
  const status = (
    <>
      <ErrorBanner error={range.error || allError} onRetry={range.error ? range.retry : allRetry} />
      {range.loading && range.data.length === 0 && <Spinner />}
    </>
  );

  if (bp === 'desktop') {
    return (
      <Page title="오늘 현황" home>
        {periodPicker}
        {status}
        {statGrid}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
          <section className="stack-sm" aria-label="우수고객 TOP 10">
            {topHead}
            {top.length === 0 ? (
              topEmpty
            ) : (
              <div className="tbox">
                <table className="t">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '10%' }}>순위</th>
                      <th scope="col" style={{ width: '34%' }}>이름</th>
                      <th scope="col" style={{ width: '18%' }}>등급</th>
                      <th scope="col" className="r" style={{ width: '14%' }}>구매 건수</th>
                      <th scope="col" className="r" style={{ width: '24%' }}>구매 금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((t, i) => {
                      const c = customerOf(t.customerId);
                      return (
                        <tr key={t.key} onClick={() => c && navigate(`/customers/${c.id}`)}>
                          <td><span className={`rk ${i < 3 ? 'top' : ''}`}>{i + 1}</span></td>
                          <td>
                            {c ? (
                              <button type="button" className="link plain" style={{ fontSize: '1.125rem', color: 'var(--color-text)' }}>
                                {c.name}
                              </button>
                            ) : (
                              <span style={{ fontSize: '1.125rem', fontWeight: 700 }}>{t.name}</span>
                            )}
                          </td>
                          <td>{c ? <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{grades.find((g) => g.id === c.gradeId)?.name || '-'}</span> : noCustomerBadge(t)}</td>
                          <td className="r num">{t.count}건</td>
                          <td className="r num" style={{ fontWeight: 800 }}>{won(t.amount)}원</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="stack-sm" aria-label="지금 할 일">
            <h2 className="t-sec">지금 할 일</h2>
            {slip}
            {todo.length > 0 && (
              <ul className="card list-card">
                {todo.map((o) => (
                  <li key={o.id}>
                    <button type="button" className="row-link" onClick={() => navigate(`/orders/${o.id}`)}>
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                        <b style={{ fontSize: 18 }}>
                          {o.buyerName} <span className="sub small" style={{ fontWeight: 600 }}>{shortDate(o.orderDate)}</span>
                        </b>
                        <span className="sub small ellipsis">{orderSummary(o)}</span>
                      </span>
                      <span style={{ display: 'flex', gap: 6 }}>
                        {!isShipped(o) && <span className="bd bd-wait">미발송</span>}
                        {!o.paid && <span className="bd bd-unpaid">미입금</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!hasData && noTodo}
          </section>
        </div>
      </Page>
    );
  }

  if (bp === 'tablet') {
    return (
      <Page title="오늘 현황" home>
        {periodPicker}
        {status}
        {statGrid}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
          <div className="stack-sm">
            <h2 className="t-sec">지금 할 일</h2>
            {slip || noTodo}
          </div>
          {topList}
        </div>
      </Page>
    );
  }

  return (
    <Page home>
      {periodPicker}
      {status}
      {slip}
      {statGrid}
      {topList}
      <div style={{ height: 64 }} />
    </Page>
  );
}
