import { dateRange, inRange } from './format.js';
import { isShipped } from './orders.js';

/** 대시보드 집계 (PRD 7-8) — 기간 안 주문을 한 번에 계산 */
export function summarize(orders) {
  const s = { count: 0, sales: 0, unsent: 0, sent: 0, unpaidAmt: 0, unpaidCnt: 0, paidAmt: 0, paidCnt: 0 };
  for (const o of orders) {
    s.count += 1;
    s.sales += o.totalAmount;
    if (isShipped(o)) s.sent += 1; else s.unsent += 1;
    if (o.paid) { s.paidAmt += o.totalAmount; s.paidCnt += 1; } else { s.unpaidAmt += o.totalAmount; s.unpaidCnt += 1; }
  }
  return s;
}

export function ordersInPeriod(orders, period) {
  const r = dateRange(period);
  return orders.filter((o) => inRange(o.orderDate, r));
}

/** 고객별 누적 구매액·횟수·최근 주문일 */
export function customerStats(orders) {
  const map = new Map();
  for (const o of orders) {
    if (!o.customerId) continue;
    const c = map.get(o.customerId) || { count: 0, amount: 0, last: '' };
    c.count += 1;
    c.amount += o.totalAmount;
    if (o.orderDate > c.last) c.last = o.orderDate;
    map.set(o.customerId, c);
  }
  return map;
}

/** 우수고객 TOP 10: 누적 구매액 순 (DSH-05) */
export function topCustomers(customers, stats, n = 10) {
  return customers
    .map((c) => ({ customer: c, stat: stats.get(c.id) }))
    .filter((x) => x.stat && x.stat.count > 0)
    .sort((a, b) => b.stat.amount - a.stat.amount)
    .slice(0, n);
}
