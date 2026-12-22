// 대시보드 집계 (PRD 3-8 DSH-01~07, 7-8). 날짜는 모두 한국 시간 'YYYY-MM-DD' 글자로 다룬다.
import { addDays, dateRange, josa, kDate, parseYmd, todayKST, won, ymd } from './format.js';
import { isShipped } from './orders.js';

export const PERIODS = [
  { id: 'today', label: '오늘', prevLabel: '어제' },
  { id: 'week', label: '이번 주', prevLabel: '지난주' },
  { id: 'month', label: '이번 달', prevLabel: '지난달' },
];
export const periodInfo = (id) => PERIODS.find((p) => p.id === id) || PERIODS[0];

/** 기간 [시작, 끝]: 오늘 = 오늘, 이번 주 = 월요일~일요일, 이번 달 = 1일~말일 (today는 한국 날짜) */
export function periodRange(period, today = todayKST()) {
  return dateRange(period, parseYmd(today));
}

/** 이전 기간: 이번 기간 첫날의 하루 전이 들어 있는 같은 종류의 기간 (어제, 지난주 월~일, 지난달 1일~말일) */
export function prevRange(period, today = todayKST()) {
  const [from] = periodRange(period, today);
  return periodRange(period, ymd(addDays(parseYmd(from), -1)));
}

/** 화면에 보일 기간: '12월 15일(월) ~ 12월 21일(일)', 오늘이면 '12월 22일(화)' */
export function periodText(period, today = todayKST()) {
  const [from, to] = periodRange(period, today);
  return from === to ? kDate(from) : `${kDate(from)} ~ ${kDate(to)}`;
}

export const inRange = (o, [from, to]) => o.orderDate >= from && o.orderDate <= to;

/** 기간 안 주문을 한 번에 계산 (PRD 7-8). 우수고객은 기간 안 구매금액 순 TOP 10 (DSH-05) */
export function summarize(orders, topN = 10) {
  const s = { count: 0, sales: 0, unsent: 0, sent: 0, unpaidAmt: 0, unpaidCnt: 0, paidAmt: 0, paidCnt: 0 };
  const byCustomer = new Map();
  for (const o of orders) {
    const amt = Number(o.totalAmount) || 0;
    s.count += 1;
    s.sales += amt;
    if (isShipped(o)) s.sent += 1;
    else s.unsent += 1;
    if (o.paid) {
      s.paidAmt += amt;
      s.paidCnt += 1;
    } else {
      s.unpaidAmt += amt;
      s.unpaidCnt += 1;
    }
    // 고객으로 이어진 주문은 고객 id로, 아니면 주문자 연락처로 묶는다
    const key = o.customerId || `tel:${String(o.buyerPhone || '').replace(/\D/g, '')}`;
    const c = byCustomer.get(key) || { key, customerId: o.customerId || '', name: o.buyerName || '', count: 0, amount: 0 };
    c.count += 1;
    c.amount += amt;
    byCustomer.set(key, c);
  }
  // 금액 많은 순 → 건수 많은 순 → 이름 가나다 순 (같으면 순서가 흔들리지 않게)
  s.topCustomers = [...byCustomer.values()].sort((a, b) => b.amount - a.amount || b.count - a.count || a.name.localeCompare(b.name, 'ko')).slice(0, topN);
  return s;
}

/** 이전 기간 대비 증감 (DSH-07): 같은 summarize 결과 둘의 차이 */
export function compare(cur, prev) {
  const keys = ['count', 'sales', 'unsent', 'sent', 'unpaidAmt', 'unpaidCnt', 'paidAmt', 'paidCnt'];
  return Object.fromEntries(keys.map((k) => [k, (cur[k] || 0) - (prev[k] || 0)]));
}

/** '어제보다 +3건', '지난주보다 -12,000원', '지난달과 같아요' */
export function deltaText(diff, unit, period) {
  const prev = periodInfo(period).prevLabel;
  if (!diff) return `${josa(prev, '과/와')} 같아요`;
  const n = unit === '원' ? won(Math.abs(diff)) : Math.abs(diff);
  return `${prev}보다 ${diff > 0 ? '+' : '-'}${n}${unit}`;
}

/** 대시보드 계산 한 번에: 이번 기간 + 이전 기간 주문 목록 → { range, cur, prev, delta } */
export function dashboard(orders, period, today = todayKST()) {
  const range = periodRange(period, today);
  const pr = prevRange(period, today);
  const cur = summarize(orders.filter((o) => inRange(o, range)));
  const prev = summarize(orders.filter((o) => inRange(o, pr)));
  return { range, prevRange: pr, cur, prev, delta: compare(cur, prev) };
}

/** 고객별 누적 구매액·횟수·최근 주문일 (고객 화면에서 쓴다) */
export function customerStats(orders) {
  const map = new Map();
  for (const o of orders) {
    if (!o.customerId) continue;
    const c = map.get(o.customerId) || { count: 0, amount: 0, last: '' };
    c.count += 1;
    c.amount += Number(o.totalAmount) || 0;
    if (o.orderDate > c.last) c.last = o.orderDate;
    map.set(o.customerId, c);
  }
  return map;
}
