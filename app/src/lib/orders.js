import { digits, formatPhone, makeSearchText, won } from './format.js';

export function goodsAmount(items) {
  return items.reduce((a, x) => a + x.price * x.qty, 0);
}
/** 배송비 칸 값(빈칸·쉼표 포함) → 0 이상 정수. 빈칸은 0 = 무료배송 */
export function feeValue(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s.startsWith('-')) return 0; // 음수는 0원
  // 소수점 아래는 버린다 ("3500.5" → 3500). 그 밖의 글자는 빼고 숫자만
  return Number(s.split('.')[0].replace(/[^0-9]/g, '')) || 0;
}

/** 목록·상세·복제 카드의 배송비 글: 0원이면 "무료배송", 아니면 "배송비 4,000원" */
export function feeText(fee) {
  const n = feeValue(fee);
  return n ? `배송비 ${n.toLocaleString('ko-KR')}원` : '무료배송';
}

export function calcTotal(items, shippingFee) {
  return goodsAmount(items) + feeValue(shippingFee);
}
/** "부사 사과 5kg × 2 외 1" */
export function orderSummary(o) {
  if (!o.items?.length) return '상품 없음';
  const f = o.items[0];
  const s = `${f.name} ${(f.spec || '').split(' ')[0]} × ${f.qty}`.replace(/\s+×/, ' ×');
  return o.items.length > 1 ? `${s} 외 ${o.items.length - 1}` : s;
}
export function fullAddress(zip, addr, detail) {
  return `${zip ? `(${zip}) ` : ''}${addr || ''}${detail ? ` ${detail}` : ''}`.trim();
}
export function receiverAddress(o) {
  return fullAddress(o.receiverZip, o.receiverAddress, o.receiverAddressDetail);
}
export function payerOf(o) {
  return o.payerName || o.buyerName;
}
export function isShipped(o) {
  return o.shipStatus === 'sent';
}
export function sourceLabel(o) {
  if (o.source === 'cafe24') return '카페24';
  if (o.copiedFrom) return '복제';
  return '직접';
}
/** 화면 검색용 문자열 (PRD 7-1 searchText) */
/** 주문 searchText: 주문자·받는 분·입금자 이름 + 연락처 숫자 */
export function orderSearchText(o) {
  return makeSearchText(o.buyerName, o.receiverName, o.payerName, digits(o.buyerPhone), digits(o.receiverPhone));
}

/** 주문 검색: 이름·입금자명은 글자, 연락처는 숫자 3자리 이상 (CUS-03, ORD-03) */
export function matchOrder(o, q) {
  const t = (q || '').trim();
  if (!t) return true;
  if (`${o.buyerName} ${o.receiverName} ${payerOf(o)}`.includes(t)) return true;
  const qd = digits(t);
  return qd.length >= 3 && (digits(o.buyerPhone).includes(qd) || digits(o.receiverPhone).includes(qd));
}

export function sortOrders(list, key = 'date', dir = -1) {
  const val = (o) => {
    if (key === 'amount') return o.totalAmount;
    if (key === 'buyer') return o.buyerName;
    if (key === 'recv') return o.receiverName;
    // 같은 날이면 먼저 저장한 주문이 아래 (createdAt은 Timestamp라 초로 비교)
    return `${o.orderDate}|${String(o.createdAt?.seconds ?? 9999999999).padStart(10, '0')}`;
  };
  return [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    return x < y ? -dir : x > y ? dir : 0;
  });
}

export const wonText = (n) => `${won(n)}원`;

/* ---------- 주문 저장 (PRD 7-1 orders, ORD-01·02·09) ---------- */
export const PAYER_MAX = 20;
export const CAFE24_RAW_DETAIL = '카페24 원본';
const ADDR_ERR = '[주소 검색]을 눌러 주소를 넣어 주세요';
const DETAIL_ERR = '상세주소를 넣어 주세요. 없으면 [상세주소 없음]을 눌러 주세요';

/** 카페24에서 가져와 주소를 나누지 못한 주문: 노란 "주소 확인" */
export function needsAddressCheck(o) {
  return o.source === 'cafe24' && (o.receiverAddressDetail || '').trim() === CAFE24_RAW_DETAIL;
}

/** 입력 폼 검사 → { 칸: 문구 }. 칸 이름은 화면 입력칸과 같다 */
export function validateOrderForm(f) {
  const e = {};
  const phoneOk = (s) => /^0[0-9]{8,10}$/.test(digits(s));
  const PHONE = '연락처를 숫자 9~11자리로 넣어 주세요. 예: 010-1234-5678';
  if (!f.buyerName.trim()) e.buyerName = '주문자 이름을 넣어 주세요';
  if (!digits(f.buyerPhone)) e.buyerPhone = '주문자 연락처를 넣어 주세요';
  else if (!phoneOk(f.buyerPhone)) e.buyerPhone = PHONE;
  const p = f.sameAsBuyer ? 'buyer' : 'receiver';
  if (!f.sameAsBuyer) {
    if (!f.receiverName.trim()) e.receiverName = '받는 분 이름을 넣어 주세요';
    if (!digits(f.receiverPhone)) e.receiverPhone = '받는 분 연락처를 넣어 주세요';
    else if (!phoneOk(f.receiverPhone)) e.receiverPhone = PHONE;
  }
  if (!f[`${p}Zip`] || !f[`${p}Address`]?.trim()) e[`${p}Address`] = f.sameAsBuyer ? `주문자 주소가 없어요. ${ADDR_ERR}` : ADDR_ERR;
  // 보안 규칙과 같은 검사: 우편번호는 숫자 5자리 (예전 주소·잘못 들어온 값)
  else if (!/^\d{5}$/.test(String(f[`${p}Zip`]))) e[`${p}Address`] = `우편번호가 이상해요. ${ADDR_ERR}`;
  if (!(f[`${p}AddressDetail`] || '').trim()) e[`${p}AddressDetail`] = DETAIL_ERR;
  if (!f.items.length) e.items = '[상품 추가]를 눌러 상품을 하나 이상 담아 주세요';
  const payer = (f.payerName || '').trim();
  if (!payer) e.payerName = '입금자명을 넣어 주세요';
  else if (payer.length > PAYER_MAX) e.payerName = `입금자명은 ${PAYER_MAX}자까지 넣을 수 있어요`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.orderDate || '')) e.orderDate = '주문날짜를 골라 주세요';
  return e;
}

/** 입력 폼 → 저장할 주문 필드 (상태·택배 같은 처음 값은 newOrderDefaults) */
export function toOrderDoc(f, customerId) {
  const same = f.sameAsBuyer;
  const items = f.items.map((it) => ({ productId: it.productId || '', name: it.name, spec: it.spec || '', price: Math.max(0, Math.round(Number(it.price) || 0)), qty: Math.max(1, Math.round(Number(it.qty) || 1)) }));
  const shippingFee = feeValue(f.shippingFee);
  const doc = {
    customerId: customerId || '',
    buyerName: f.buyerName.trim(),
    buyerPhone: formatPhone(f.buyerPhone),
    receiverName: (same ? f.buyerName : f.receiverName).trim(),
    receiverPhone: formatPhone(same ? f.buyerPhone : f.receiverPhone),
    receiverZip: same ? f.buyerZip : f.receiverZip,
    receiverAddress: (same ? f.buyerAddress : f.receiverAddress).trim(),
    receiverAddressDetail: (same ? f.buyerAddressDetail : f.receiverAddressDetail).trim(),
    deliveryMemo: (f.deliveryMemo || '').trim(),
    items,
    shippingFee,
    totalAmount: calcTotal(items, shippingFee),
    orderDate: f.orderDate,
    payerName: (f.payerName || f.buyerName).trim(),
    paid: !!f.paid,
  };
  return { ...doc, searchText: orderSearchText(doc) };
}

/** 새 주문에만 넣는 처음 값 */
export const newOrderDefaults = () => ({ source: 'manual', shipStatus: 'unsent', courierId: '', courierName: '', trackingNo: '', shippedAt: null, paidAt: null, copiedFrom: '', cafe24OrderNo: '' });

/**
 * 고객 누적값 변화: 바뀌기 전 주문들(before)과 바뀐 뒤 주문들(after) → { 고객id: { totalAmount, orderCount } }
 * 새 주문은 before 없이, 삭제는 after 없이 넣는다. 고객이 바뀌면 옛 고객은 빼고 새 고객은 더한다.
 */
export function customerDeltas(before = [], after = []) {
  const d = {};
  const add = (o, sign) => {
    if (!o?.customerId) return;
    const x = (d[o.customerId] ||= { totalAmount: 0, orderCount: 0 });
    x.totalAmount += sign * (Number(o.totalAmount) || 0);
    x.orderCount += sign;
  };
  before.forEach((o) => add(o, -1));
  after.forEach((o) => add(o, 1));
  return d;
}

/** 바뀐 뒤 이 고객의 최근 주문일: 지금 주문들에서 빠진 것(removedIds)을 빼고 새로 생긴 것(added)을 더해 가장 늦은 날 */
export function lastOrderDateAfter(orders, customerId, removedIds = [], added = []) {
  const skip = new Set(removedIds);
  const list = [...orders.filter((o) => !skip.has(o.id)), ...added].filter((o) => o.customerId === customerId);
  return list.reduce((m, o) => (o.orderDate > m ? o.orderDate : m), '');
}

/** 택배사 고르기: 기본 택배사 먼저, 숨긴 택배사는 이 주문에 쓴 것만 */
export function courierOptions(couriers, currentId) {
  return couriers
    .filter((c) => c.active !== false || c.id === currentId)
    .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
}
