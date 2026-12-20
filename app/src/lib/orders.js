import { digits, makeSearchText, won } from './format.js';

export function goodsAmount(items) {
  return items.reduce((a, x) => a + x.price * x.qty, 0);
}
export function calcTotal(items, shippingFee) {
  return goodsAmount(items) + (Number(shippingFee) || 0);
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
    return `${o.orderDate}|${o.createdAt || ''}`;
  };
  return [...list].sort((a, b) => {
    const x = val(a), y = val(b);
    return x < y ? -dir : x > y ? dir : 0;
  });
}

export const wonText = (n) => `${won(n)}원`;
