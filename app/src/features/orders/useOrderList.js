import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../../data/DataContext.jsx';
import { useCollection } from '../../lib/useCollection.js';
import { useDebounced } from '../../lib/useBreakpoint.js';
import { dateRange } from '../../lib/format.js';
import { isShipped, matchOrder, sortOrders } from '../../lib/orders.js';

export const DATE_CHIPS = [
  { id: 'all', label: '전체 기간' },
  { id: 'today', label: '오늘' },
  { id: 'week', label: '이번 주' },
  { id: 'month', label: '이번 달' },
  { id: 'custom', label: '직접 선택' },
];
export const STATUS_TABS = [
  { id: 'all', label: '전체', test: () => true },
  { id: 'unsent', label: '미발송', test: (o) => !isShipped(o) },
  { id: 'sent', label: '발송완료', test: (o) => isShipped(o) },
  { id: 'unpaid', label: '미입금', test: (o) => !o.paid },
  { id: 'paid', label: '입금', test: (o) => o.paid, hidden: true },
];

/** orderDate 범위 쿼리. 전체 기간이면 조건 없이 최근 주문일 순 */
export function orderRangeQuery(start, end) {
  const where = [];
  if (start > '0000-00-00') where.push(['orderDate', '>=', start]);
  if (end < '9999-12-31') where.push(['orderDate', '<=', end]);
  return { col: 'orders', where, orderBy: [['orderDate', 'desc']] };
}

/** 주문 목록 조건은 주소(?q=&period=&tab=)에 둔다 → 뒤로 가기 해도 그대로 */
export function useOrderList() {
  const { orders } = useData();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const period = params.get('period') || 'month';
  const tab = params.get('tab') || 'all';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const sort = params.get('sort') || 'date';
  const dir = Number(params.get('dir') || -1);
  const dq = useDebounced(q);

  const set = (patch) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(patch)) {
          if (v === '' || v == null) n.delete(k);
          else n.set(k, v);
        }
        return n;
      },
      { replace: true },
    );

  // 기간은 Firestore에서 orderDate 범위로 가져온다 (ORD-03). 검색어·상태 탭은 가져온 목록을 브라우저에서 거른다 (PRD 7-4)
  const [start, end] = period === 'custom' ? [from || '0000-00-00', to || '9999-12-31'] : dateRange(period);
  const range = useCollection(orderRangeQuery(start, end));
  const base = useMemo(() => range.data.filter((o) => matchOrder(o, dq)), [range.data, dq]);

  const counts = useMemo(() => Object.fromEntries(STATUS_TABS.map((t) => [t.id, base.filter(t.test).length])), [base]);
  const list = useMemo(() => {
    const t = STATUS_TABS.find((x) => x.id === tab) || STATUS_TABS[0];
    return sortOrders(base.filter(t.test), sort, dir);
  }, [base, tab, sort, dir]);

  return {
    q, period, tab, from, to, sort, dir, list, counts,
    total: orders.length,
    loading: range.loading,
    error: range.error,
    retry: range.retry,
    setQ: (v) => set({ q: v }),
    setPeriod: (v) => set({ period: v }),
    setTab: (v) => set({ tab: v === 'all' ? '' : v }),
    setFrom: (v) => set({ from: v }),
    setTo: (v) => set({ to: v }),
    setSort: (key) => set({ sort: key, dir: sort === key ? -dir : -1 }),
    reset: () => setParams({}, { replace: true }),
    search: params.toString(),
  };
}
