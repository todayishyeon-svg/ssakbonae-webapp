// 주문 쓰기 (PRD 7-1 orders, ORD-01·02·04·05·07·09, SHP-03).
// 주문을 저장·수정·삭제할 때 고객 누적값(totalAmount·orderCount·lastOrderDate)을 같은 writeBatch에서 함께 고친다.
// 누적 금액·횟수는 increment로 차이만큼 더하거나 빼고, 최근 주문일은 남은 주문에서 다시 구한다.
import { batchWrite, listOnce, newId } from './repository.js';
import { CAFE24_RAW_DETAIL, customerDeltas, lastOrderDateAfter, newOrderDefaults, orderSearchText } from '../lib/orders.js';
import { digits, todayKST } from '../lib/format.js';
import { toCustomerDoc } from '../lib/customers.js';

/**
 * 고객 누적값 쓰기들. before/after는 바뀌기 전·후 주문, orders는 지금 모든 주문(최근 주문일 계산용).
 * 이미 지운 고객은 건너뛴다(없는 문서를 update하면 batch 전체가 실패하므로).
 */
function customerOps({ before = [], after = [], orders, customers, skipIds = [] }) {
  const exists = new Set(customers.map((c) => c.id));
  const removedIds = before.map((o) => o.id).filter(Boolean);
  return Object.entries(customerDeltas(before, after))
    .filter(([cid]) => exists.has(cid) && !skipIds.includes(cid))
    .map(([cid, inc]) => ({
      type: 'update',
      col: 'customers',
      id: cid,
      inc,
      data: { lastOrderDate: lastOrderDateAfter(orders, cid, removedIds, after) },
    }));
}

/**
 * 주문 저장. doc = toOrderDoc(...) 결과.
 *  - prev: 고치는 주문(새 주문이면 없음)
 *  - newCustomer: "고객으로도 등록할까요?"에 [등록]이면 toCustomerDoc(..., {isNew:true}) 결과 (이 주문의 주문자가 된다)
 *  - alsoCustomer: 주문과 상관없이 같은 batch로 새로 등록할 고객(복제 화면의 받는 사람). 누적값은 0으로 시작한다
 * → { id, customerId }
 */
export async function saveOrder({ doc, prev, newCustomer, alsoCustomer, orders, customers }) {
  const ops = [];
  let alsoId = '';
  if (alsoCustomer) {
    alsoId = newId('customers');
    ops.push({ type: 'set', col: 'customers', id: alsoId, data: { ...alsoCustomer, totalAmount: 0, orderCount: 0, lastOrderDate: '' } });
  }
  let order = { ...doc };
  let newCid = '';
  if (newCustomer) {
    newCid = newId('customers');
    order = { ...order, customerId: newCid };
    // 새 고객은 이 주문 하나를 담은 누적값으로 시작한다
    ops.push({ type: 'set', col: 'customers', id: newCid, data: { ...newCustomer, totalAmount: order.totalAmount, orderCount: 1, lastOrderDate: order.orderDate } });
  }
  const id = prev ? prev.id : newId('orders');
  const paidAt = order.paid ? (prev?.paid ? prev.paidAt || null : todayKST()) : null;
  if (prev) ops.push({ type: 'update', col: 'orders', id, data: { ...order, paidAt } });
  else ops.push({ type: 'set', col: 'orders', id, data: { ...newOrderDefaults(), ...order, paidAt } });
  ops.push(...customerOps({ before: prev ? [prev] : [], after: [{ ...order, id }], orders, customers, skipIds: [newCid] }));
  await batchWrite(ops);
  return { id, customerId: order.customerId, alsoCustomerId: alsoId };
}

/** 주문 여러 건 지우기 + 고객 누적값 빼기. 되돌리기 함수를 돌려준다 */
export async function deleteOrders(list, { orders, customers }) {
  await batchWrite([...list.map((o) => ({ type: 'delete', col: 'orders', id: o.id })), ...customerOps({ before: list, orders, customers })]);
  // 되돌릴 때는 그 사이 바뀐 주문·고객(다른 기기에서 지운 고객 등)을 다시 읽어서 계산한다. 못 읽으면 지울 때의 목록을 쓴다
  return async () => {
    const [nowOrders, nowCustomers] = await Promise.all([listOnce('orders').catch(() => orders), listOnce('customers').catch(() => customers)]);
    const left = nowOrders.filter((o) => !list.some((x) => x.id === o.id));
    await batchWrite([
      ...list.map(({ id, createdAt, updatedAt, ...data }) => ({ type: 'set', col: 'orders', id, data })),
      ...customerOps({ after: list, orders: left, customers: nowCustomers }),
    ]);
  };
}

/**
 * 상태만 바꾸기 (발송·입금·운송장). entries: [{ order, patch }] → 되돌리기 함수.
 * 금액이 바뀌지 않으므로 고객 누적값은 건드리지 않는다.
 */
export async function patchOrders(entries) {
  const before = entries.map(({ order, patch }) => ({ id: order.id, data: Object.fromEntries(Object.keys(patch).map((k) => [k, order[k] ?? null])) }));
  await batchWrite(entries.map(({ order, patch }) => ({ type: 'update', col: 'orders', id: order.id, data: patch })));
  return () => batchWrite(before.map((b) => ({ type: 'update', col: 'orders', id: b.id, data: b.data })));
}

/**
 * 카페24 주문 가져오기 저장 (PRD 7-5, C24-04~06).
 *  - list: cafe24Parser.rowsToOrders → splitDuplicates의 fresh (이미 있는 주문번호는 이미 뺐다. 여기서도 한 번 더 거른다)
 *  - 주문: source 'cafe24', 입금완료(paid true, paidAt = 주문날짜), 미발송
 *  - 주문자 연락처로 고객을 찾아 잇고, 없으면 새 고객(기본 등급)을 만든다. 고객 누적액·횟수·최근 주문일을 함께 고친다
 *  - 400건씩 writeBatch: 주문 200건 + 그 주문들의 고객 쓰기(최대 200) = 400 이하. 묶음마다 onProgress(저장한 수, 전체)
 * → { saved, skipped, newCustomers }
 */
export async function importCafe24Orders(list, { orders, customers, grades = [], today = todayKST(), onProgress } = {}) {
  const have = new Set(orders.map((o) => o.cafe24OrderNo).filter(Boolean));
  const seen = new Set();
  const fresh = list.filter((o) => {
    if (!o.cafe24OrderNo || have.has(o.cafe24OrderNo) || seen.has(o.cafe24OrderNo)) return false;
    seen.add(o.cafe24OrderNo);
    return true;
  });
  const byPhone = new Map(customers.map((c) => [c.phoneDigits || digits(c.phone), c]));
  const byId = new Map(customers.map((c) => [c.id, c]));
  const grade = grades.find((g) => g.isDefault) || grades[grades.length - 1];
  const addedBy = new Map(); // 고객 id → 이번에 가져온 주문들
  let newCustomers = 0;
  const CHUNK = 200;

  for (let i = 0; i < fresh.length; i += CHUNK) {
    const part = fresh.slice(i, i + CHUNK);
    const ops = [];
    const touched = new Map(); // 고객 id → { total, count, isNew, doc }
    for (const o of part) {
      const pd = digits(o.buyerPhone);
      let c = byPhone.get(pd);
      let cid = c?.id || '';
      if (!c && /^0\d{8,10}$/.test(pd) && o.buyerName) {
        // 처음 보는 주문자 → 새 고객 (받는 사람이 본인이면 그 주소도)
        cid = newId('customers');
        const self = digits(o.receiverPhone) === pd;
        const doc = toCustomerDoc(
          { name: o.buyerName, phone: pd, zipcode: self ? o.receiverZip : '', address: self ? o.receiverAddress : '', addressDetail: self && o.receiverAddressDetail !== CAFE24_RAW_DETAIL ? o.receiverAddressDetail : '', memo: '', gradeId: grade?.id || '', registeredAt: today },
          { isNew: true },
        );
        c = { id: cid, ...doc };
        byPhone.set(pd, c);
        byId.set(cid, c);
        touched.set(cid, { total: 0, count: 0, isNew: true, doc });
        newCustomers += 1;
      }
      const id = newId('orders');
      const order = { ...newOrderDefaults(), ...o, customerId: cid, source: 'cafe24', paid: true, paidAt: o.orderDate, shipStatus: 'unsent' };
      ops.push({ type: 'set', col: 'orders', id, data: { ...order, searchText: orderSearchText(order) } });
      if (cid) {
        const t = touched.get(cid) || { total: 0, count: 0, isNew: false };
        t.total += order.totalAmount;
        t.count += 1;
        touched.set(cid, t);
        addedBy.set(cid, [...(addedBy.get(cid) || []), order]);
      }
    }
    for (const [cid, t] of touched) {
      const c = byId.get(cid);
      const last = [c?.lastOrderDate || '', lastOrderDateAfter(orders, cid, [], addedBy.get(cid) || [])].sort().pop();
      if (t.isNew) {
        ops.push({ type: 'set', col: 'customers', id: cid, data: { ...t.doc, totalAmount: t.total, orderCount: t.count, lastOrderDate: last } });
        // 다음 묶음에서는 이미 있는 고객으로 더한다
        t.isNew = false;
      } else {
        ops.push({ type: 'update', col: 'customers', id: cid, inc: { totalAmount: t.total, orderCount: t.count }, data: { lastOrderDate: last } });
      }
      if (c) c.lastOrderDate = last;
    }
    try {
      await batchWrite(ops);
    } catch (error) {
      // 앞 묶음은 이미 저장됐다: 몇 건까지 저장했는지 알려서 화면이 안내하게 한다 (다시 가져오면 저장된 건 건너뜀)
      error.savedSoFar = i;
      throw error;
    }
    onProgress?.(Math.min(i + CHUNK, fresh.length), fresh.length);
  }
  return { saved: fresh.length, skipped: list.length - fresh.length, newCustomers };
}
