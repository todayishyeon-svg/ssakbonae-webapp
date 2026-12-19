import { digits } from './format.js';
import { phoneFmt } from './phone.js';

/** 열 이름 별칭 사전 (PRD 7-5) — 실제 카페24 파일로 검증 후 보완 */
export const CAFE24_ALIASES = {
  cafe24OrderNo: ['주문번호'],
  orderedAt: ['주문일시', '주문일'],
  buyerName: ['주문자명', '주문자'],
  buyerPhone: ['주문자 휴대전화', '주문자 휴대폰', '주문자 연락처'],
  receiverName: ['수령인', '수령자명', '받는사람'],
  receiverPhone: ['수령인 휴대전화', '수령인 휴대폰', '수령인 연락처'],
  receiverZip: ['수령인 우편번호', '우편번호'],
  receiverAddress: ['수령인 주소(전체)', '수령인 주소', '배송지 주소'],
  productName: ['상품명', '상품명(옵션포함)'],
  option: ['상품옵션', '옵션'],
  qty: ['수량'],
  unitPrice: ['판매가', '상품구매금액'],
  shippingFee: ['배송비'],
  amount: ['총 결제금액', '결제금액', '실결제금액'],
  deliveryMemo: ['배송메시지', '배송 메시지'],
};

/** 싹보내 칸 이름 (칸 맞추기 화면 표시용) */
export const FIELD_LABELS = {
  cafe24OrderNo: '주문번호', orderedAt: '주문날짜', buyerName: '주문자 이름', buyerPhone: '주문자 연락처',
  receiverName: '받는사람 이름', receiverPhone: '받는사람 연락처', receiverZip: '받는사람 우편번호',
  receiverAddress: '받는사람 주소', productName: '상품', option: '상품 옵션', qty: '수량',
  unitPrice: '판매가', shippingFee: '배송비', amount: '총 결제금액', deliveryMemo: '배송메모',
};
/** 없으면 가져올 수 없는 칸 */
export const REQUIRED_FIELDS = ['cafe24OrderNo', 'buyerName', 'buyerPhone', 'receiverName', 'receiverPhone', 'receiverAddress', 'productName', 'qty'];
export const IGNORE = '__ignore__';

const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/**
 * 첫 줄의 열 이름을 싹보내 칸으로 연결한다.
 * saved: 사용자가 지난번에 직접 연결한 { 열이름: 필드 } (C24-03)
 * 반환: { [열이름]: 필드 | '' }
 */
export function autoMap(headers, saved = {}) {
  const result = {};
  const used = new Set();
  for (const h of headers) {
    if (!h) continue;
    if (saved[h]) { result[h] = saved[h]; if (saved[h] !== IGNORE) used.add(saved[h]); continue; }
    let found = '';
    for (const [field, aliases] of Object.entries(CAFE24_ALIASES)) {
      if (used.has(field)) continue;
      if (aliases.some((a) => norm(a) === norm(h))) { found = field; break; }
    }
    if (found) used.add(found);
    result[h] = found;
  }
  return result;
}

export function missingRequired(mapping) {
  const have = new Set(Object.values(mapping));
  return REQUIRED_FIELDS.filter((f) => !have.has(f));
}

function toDate(s) {
  const m = String(s).match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}
const num = (s) => Number(digits(s)) || 0;

/**
 * 행들을 주문번호로 묶어 주문으로 만든다 (상품 1개당 1줄 → 주문 1건).
 * 총 결제금액은 같은 주문 줄마다 반복되므로 한 번만 센다.
 */
export function rowsToOrders(rows, mapping, today) {
  const [headers, ...body] = rows;
  const idx = {};
  headers.forEach((h, i) => { const f = mapping[h]; if (f && f !== IGNORE && idx[f] === undefined) idx[f] = i; });
  const get = (r, f) => (idx[f] === undefined ? '' : String(r[idx[f]] ?? '').trim());

  const byNo = new Map();
  for (const r of body) {
    const no = get(r, 'cafe24OrderNo');
    if (!no) continue;
    let o = byNo.get(no);
    if (!o) {
      const addr = get(r, 'receiverAddress');
      o = {
        cafe24OrderNo: no,
        orderDate: toDate(get(r, 'orderedAt')) || today,
        buyerName: get(r, 'buyerName'),
        buyerPhone: phoneFmt(get(r, 'buyerPhone')),
        receiverName: get(r, 'receiverName') || get(r, 'buyerName'),
        receiverPhone: phoneFmt(get(r, 'receiverPhone') || get(r, 'buyerPhone')),
        receiverZip: digits(get(r, 'receiverZip')),
        receiverAddress: addr,
        receiverAddressDetail: '',
        deliveryMemo: get(r, 'deliveryMemo'),
        items: [],
        shippingFee: num(get(r, 'shippingFee')),
        paidAmount: num(get(r, 'amount')),
      };
      byNo.set(no, o);
    }
    const qty = Math.max(1, num(get(r, 'qty')) || 1);
    const unit = num(get(r, 'unitPrice'));
    o.items.push({ productId: null, name: get(r, 'productName'), spec: get(r, 'option'), price: unit, qty });
  }
  return [...byNo.values()].map((o) => {
    const goods = o.items.reduce((a, x) => a + x.price * x.qty, 0);
    // 판매가 칸이 없으면 결제금액으로 총금액을 맞춘다
    const totalAmount = goods > 0 ? goods + o.shippingFee : o.paidAmount;
    if (goods === 0 && o.items.length === 1 && o.paidAmount) o.items[0].price = Math.round((o.paidAmount - o.shippingFee) / o.items[0].qty);
    const { paidAmount, ...rest } = o;
    return { ...rest, totalAmount };
  });
}
