// S02 오늘 현황 (/)
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../components/Page.jsx';
import Icon from '../components/Icon.jsx';
import { EmptyState } from '../components/ui.jsx';
import { useData, gradeClass } from '../data/DataContext.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { dateRange, kDate, shortDate, todayStr, won } from '../lib/format.js';
import { ordersInPeriod, summarize, topCustomers } from '../lib/stats.js';
import { isShipped, orderSummary, sortOrders } from '../lib/orders.js';

const PERIODS = [
  { id: 'today', label: '오늘' },
  { id: 'week', label: '이번 주' },
  { id: 'month', label: '이번 달' },
];

export default function Home() {
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const { orders, customers, grades, stats } = useData();
  const [period, setPeriod] = useState('today');

  const inPeriod = useMemo(() => ordersInPeriod(orders, period), [orders, period]);
  const s = useMemo(() => summarize(inPeriod), [inPeriod]);
  const top = useMemo(() => topCustomers(customers, stats), [customers, stats]);
  const todo = useMemo(() => sortOrders(inPeriod.filter((o) => !isShipped(o) || !o.paid)).slice(0, 6), [inPeriod]);

  const [from, to] = dateRange(period);
  const rangeText = from === to ? kDate(from) : `${kDate(from)} ~ ${kDate(to)}`;
  const periodLabel = PERIODS.find((p) => p.id === period).label;
  const goOrders = (tab) => navigate(`/orders?period=${period}${tab ? `&tab=${tab}` : ''}`);
  const hasData = orders.length > 0;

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
          <span className="num">{shortDate(todayStr())}</span>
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
      </div>
    </section>
  );

  const Stat = ({ k, unit, v, money, m, cls = '', tab }) => (
    <button type="button" className={`stat ${cls}`} onClick={() => goOrders(tab)}>
      <span className="k">
        {k}
        {unit && bp === 'mobile' && <span className="u">(원)</span>}
      </span>
      <span className={`v ${money ? 'money' : ''}`}>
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
        gridTemplateColumns: bp === 'desktop' ? '1fr 1.6fr 1fr 1fr 1.6fr 1.6fr' : bp === 'tablet' ? 'repeat(3, minmax(0, 1fr))' : '1fr 1fr',
      }}
    >
      <Stat k="주문 건수" v={s.count} />
      <Stat k="총 판매금액" unit v={s.sales} money />
      <Stat k="미발송" v={s.unsent} cls={s.unsent > 0 ? 'warn' : ''} m={s.unsent > 0 ? '보내야 해요' : '다 보냈어요'} tab="unsent" />
      <Stat k="발송완료" v={s.sent} tab="sent" />
      <Stat k="미입금" unit v={s.unpaidAmt} money cls={s.unpaidCnt > 0 ? 'alert' : ''} m={`${s.unpaidCnt}건`} tab="unpaid" />
      <Stat k="입금" unit v={s.paidAmt} money m={`${s.paidCnt}건`} tab="paid" />
    </section>
  );

  const topEmpty = (
    <EmptyState sub="주문이 쌓이면 많이 사 주신 분을 순서대로 보여 드려요.">
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/orders/new')}>
        <Icon name="plus" size={22} />
        주문 등록
      </button>
    </EmptyState>
  );

  const topHead = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <h2 className="t-sec">우수고객 TOP 10</h2>
      <span className="sub small">누적 구매액 순</span>
    </div>
  );

  const topList = (
    <section className="stack-sm" aria-label="우수고객 TOP 10">
      {topHead}
      {top.length === 0 ? (
        topEmpty
      ) : (
        <ol className="card list-card">
          {top.map(({ customer: c, stat }, i) => (
            <li key={c.id}>
              <button type="button" className="row-link" onClick={() => navigate(`/customers/${c.id}`)}>
                <span className={`rk ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '1.125rem', fontWeight: 800 }}>
                    {c.name}
                    <span className={`gb ${gradeClass(grades, c.gradeId)}`}>{grades.find((g) => g.id === c.gradeId)?.name || '등급 없음'}</span>
                  </span>
                  <span className="sub small num">{stat.count}건 구매</span>
                </span>
                <span className="num" style={{ fontSize: '1.1875rem', fontWeight: 800 }}>
                  {won(stat.amount)}원
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  if (bp === 'desktop') {
    return (
      <Page title="오늘 현황" home>
        {periodPicker}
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
                    {top.map(({ customer: c, stat }, i) => (
                      <tr key={c.id} onClick={() => navigate(`/customers/${c.id}`)}>
                        <td><span className={`rk ${i < 3 ? 'top' : ''}`}>{i + 1}</span></td>
                        <td>
                          <button type="button" className="link plain" style={{ fontSize: '1.125rem', color: 'var(--color-text)', minHeight: 44 }}>
                            {c.name}
                          </button>
                        </td>
                        <td><span className={`gb ${gradeClass(grades, c.gradeId)}`}>{grades.find((g) => g.id === c.gradeId)?.name || '-'}</span></td>
                        <td className="r num">{stat.count}건</td>
                        <td className="r num" style={{ fontWeight: 800 }}>{won(stat.amount)}원</td>
                      </tr>
                    ))}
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
            {!hasData && topEmpty}
          </section>
        </div>
      </Page>
    );
  }

  if (bp === 'tablet') {
    return (
      <Page title="오늘 현황" home>
        {periodPicker}
        {statGrid}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
          <div className="stack-sm">
            <h2 className="t-sec">지금 할 일</h2>
            {slip || topEmpty}
          </div>
          {topList}
        </div>
      </Page>
    );
  }

  return (
    <Page home>
      {periodPicker}
      {slip}
      {statGrid}
      {topList}
      <div style={{ height: 64 }} />
    </Page>
  );
}
