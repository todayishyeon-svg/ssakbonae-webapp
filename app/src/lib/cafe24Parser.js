// 카페24 주문 파일 → 싹보내 주문 (PRD 7-5, C24-01~06, S06).
// 실제 카페24 양식은 아직 받지 못해 PRD 7-5의 임시 양식으로 만든다.
// 양식(열 이름)이 바뀌면 아래 CAFE24_ALIASES만 고치면 된다. 화면·저장 코드는 싹보내 칸 이름(왼쪽 키)만 쓴다.
import { digits, formatPhone, toKSTDate } from './format.js';
import { normalizePhone, parseDate } from './customerCsv.js';
import { CAFE24_RAW_DETAIL } from './orders.js';

/** 열 이름 별칭 사전: 싹보내 칸 → 카페24 열 이름 후보 (띄어쓰기·대소문자는 무시하고 비교) */
export const CAFE24_ALIASES = {
  cafe24OrderNo: ['주문번호'],
  orderedAt: ['주문일시', '주문일', '주문일자'],
  buyerName: ['주문자명', '주문자', '주문자 이름'],
  buyerPhone: ['주문자 휴대전화', '주문자 휴대폰', '주문자 연락처', '주문자 전화번호'],
  payerName: ['입금자명', '입금자'],
  receiverName: ['수령인', '수령자명', '수령인명', '받는사람'],
  receiverPhone: ['수령인 휴대전화', '수령인 휴대폰', '수령인 연락처', '수령인 전화번호'],
  receiverZip: ['수령인 우편번호', '우편번호'],
  receiverAddress: ['수령인 주소(전체)', '수령인 주소', '수령인 기본주소', '배송지 주소'],
  receiverAddressDetail: ['수령인 상세주소', '상세주소', '배송지 상세주소'],
  productName: ['상품명', '상품명(옵션포함)'],
  option: ['상품옵션', '옵션'],
  qty: ['수량'],
  unitPrice: ['판매가', '상품구매금액', '상품 판매가'],
  shippingFee: ['배송비', '배송료', '배송비(원)', '배송비 금액', '주문 배송비', '총 배송비'],
  amount: ['총 결제금액', '결제금액', '실결제금액'],
  deliveryMemo: ['배송메시지', '배송 메시지'],
};

/** 싹보내 칸 이름 (칸 맞추기 화면 표시용) */
export const FIELD_LABELS = {
  cafe24OrderNo: '주문번호', orderedAt: '주문날짜', buyerName: '주문자 이름', buyerPhone: '주문자 연락처', payerName: '입금자명',
  receiverName: '받는사람 이름', receiverPhone: '받는사람 연락처', receiverZip: '받는사람 우편번호',
  receiverAddress: '받는사람 주소', receiverAddressDetail: '받는사람 상세주소', productName: '상품', option: '상품 옵션', qty: '수량',
  unitPrice: '판매가', shippingFee: '배송비', amount: '총 결제금액', deliveryMemo: '배송메모',
};
/** 없으면 가져올 수 없는 칸 */
// 우편번호는 보안 규칙이 숫자 5자리를 요구하므로 꼭 연결한다
export const REQUIRED_FIELDS = ['cafe24OrderNo', 'buyerName', 'buyerPhone', 'receiverName', 'receiverPhone', 'receiverZip', 'receiverAddress', 'productName', 'qty'];
/** "가져오지 않기"로 고른 열 */
export const IGNORE = '__ignore__';

const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/**
 * 첫 줄의 열 이름을 싹보내 칸으로 연결한다.
 * saved: 지난번에 저장한 { 열이름: 칸 | IGNORE } (users/{uid}.cafe24Mapping, C24-03)
 * → { [열이름]: 칸 | IGNORE | '' }  ('' = 못 찾음: 화면에서 노랑)
 */
export function autoMap(headers, saved = {}) {
  const result = {};
  const used = new Set();
  // 저장한 연결을 먼저 쓴다
  for (const h of headers) {
    if (h && saved[h] && (saved[h] === IGNORE || FIELD_LABELS[saved[h]]) && !used.has(saved[h])) {
      result[h] = saved[h];
      if (saved[h] !== IGNORE) used.add(saved[h]);
    }
  }
  for (const h of headers) {
    if (!h || result[h] !== undefined) continue;
    let found = '';
    for (const [field, aliases] of Object.entries(CAFE24_ALIASES)) {
      if (used.has(field)) continue;
      if (aliases.some((a) => norm(a) === norm(h))) {
        found = field;
        break;
      }
    }
    if (found) used.add(found);
    result[h] = found;
  }
  return result;
}

/**
 * '가져오지 않기'로 저장돼 있지만 지금 사전으로는 알아볼 수 있는 열 (사전에 별칭을 새로 넣은 뒤 예전 저장값 때문에 빠지는 칸)
 * → [{ header, field }]. 화면은 ③에서 "칸 다시 맞추기"를 권한다. 일부러 뺀 열일 수도 있어서 저절로 바꾸지는 않는다.
 */
export function ignoredKnownColumns(headers, mapping) {
  const used = new Set(Object.values(mapping).filter((v) => v && v !== IGNORE));
  const out = [];
  for (const h of headers) {
    if (!h || mapping[h] !== IGNORE) continue;
    const field = Object.keys(CAFE24_ALIASES).find((f) => !used.has(f) && CAFE24_ALIASES[f].some((a) => norm(a) === norm(h)));
    if (field) out.push({ header: h, field });
  }
  return out;
}

export function missingRequired(mapping) {
  const have = new Set(Object.values(mapping));
  return REQUIRED_FIELDS.filter((f) => !have.has(f));
}

/** 모든 열이 정해졌는지 (못 찾은 칸 없음 + 꼭 필요한 칸 있음) → 칸 맞추기 단계를 건너뛸 수 있다 */
export function mappingComplete(headers, mapping) {
  return headers.filter(Boolean).every((h) => mapping[h]) && missingRequired(mapping).length === 0;
}

/** 저장할 연결: 못 고른 열은 '가져오지 않기'로 저장해서 다음엔 묻지 않는다 */
export function mappingToSave(headers, mapping) {
  return Object.fromEntries(headers.filter(Boolean).map((h) => [h, mapping[h] || IGNORE]));
}

/**
 * 주문일시 → 한국 날짜 'YYYY-MM-DD'.
 * "2026-12-19 08:12:33"(카페24는 한국 시간) · "2026.12.19" · 엑셀 날짜 숫자 · 시간대가 붙은 ISO("…Z", "+09:00")
 */
export function cafe24Date(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? '' : toKSTDate(t);
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(s.split('.')[0]); // 엑셀 날짜 숫자(시간은 소수점)
  const datePart = s.split(/[\sT]/)[0].replace(/\.$/, '');
  return parseDate(datePart) || parseDate(s.replace(/\s+\d{1,2}:\d{2}(:\d{2})?$/, ''));
}

/** 연락처 정규화: 숫자만, 엑셀이 지운 앞자리 0 복구, 010-1234-5678 모양 */
export function cafe24Phone(raw) {
  return formatPhone(normalizePhone(raw).digits);
}

const num = (s) => Number(String(s ?? '').replace(/[^\d.-]/g, '')) || 0;
const int = (s) => Math.max(0, Math.round(num(s)));

/**
 * 행들을 주문번호로 묶어 주문으로 만든다 (상품 1개당 1줄 → 주문 1건, items 여러 개).
 *  - 상품 금액은 판매가 × 수량. 총 결제금액·배송비는 같은 주문 줄마다 반복되므로 한 번만 쓴다.
 *  - 배송비는 배송비 칸 값(쉼표·'원' 빼고 0 이상 정수). 칸이 없거나 모든 줄이 비었으면 0원(무료배송).
 *    첫 줄이 비거나 '-'처럼 숫자가 없고 아래 줄에만 적혀 있으면 처음으로 숫자가 있는 줄 것을 쓴다. 총 결제금액도 같다.
 *  - totalAmount는 실제로 받은 돈인 총 결제금액(할인·적립금 반영). 칸이 없으면 상품 합계 + 배송비.
 *  - 주소가 한 칸(전체 주소)이면 기본주소에 넣고 상세주소는 "카페24 원본" → 목록에 노란 "주소 확인"
 *  - 입금자명 칸이 없거나 비면 주문자 이름
 * rows[0]은 열 이름. today는 주문일시가 비었을 때 쓸 날짜.
 */
export function rowsToOrders(rows, mapping, today) {
  const [headers = [], ...body] = rows;
  const idx = {};
  headers.forEach((h, i) => {
    const f = mapping[h];
    if (f && f !== IGNORE && idx[f] === undefined) idx[f] = i;
  });
  const get = (r, f) => (idx[f] === undefined ? '' : String(r[idx[f]] ?? '').trim());
  const hasDetail = idx.receiverAddressDetail !== undefined;
  // 합계·소계 줄: 주문번호 칸에 '합계' 같은 글자가 있거나, 주문자·상품이 모두 비었다
  const isSummary = (no, r) => /^(합\s*계|총\s*계|소\s*계|total)/i.test(no) || (!get(r, 'buyerName') && !get(r, 'buyerPhone') && !get(r, 'productName'));

  const byNo = new Map();
  for (const r of body) {
    const no = get(r, 'cafe24OrderNo');
    if (!no || isSummary(no, r)) continue; // 빈 줄·합계 줄
    let o = byNo.get(no);
    if (!o) {
      const buyerName = get(r, 'buyerName');
      const buyerPhone = cafe24Phone(get(r, 'buyerPhone'));
      const detail = hasDetail ? get(r, 'receiverAddressDetail') : '';
      const zip = digits(get(r, 'receiverZip'));
      o = {
        cafe24OrderNo: no,
        orderDate: cafe24Date(get(r, 'orderedAt')) || today,
        buyerName,
        buyerPhone,
        payerName: get(r, 'payerName') || buyerName,
        receiverName: get(r, 'receiverName') || buyerName,
        receiverPhone: cafe24Phone(get(r, 'receiverPhone')) || buyerPhone,
        receiverZip: zip && zip.length < 5 ? zip.padStart(5, '0') : zip,
        receiverAddress: get(r, 'receiverAddress'),
        receiverAddressDetail: hasDetail ? detail || '없음' : CAFE24_RAW_DETAIL,
        deliveryMemo: get(r, 'deliveryMemo'),
        items: [],
        shippingFee: 0,
        feeSeen: false,
        paidAmount: null, // 총 결제금액: 처음으로 숫자가 있는 줄 것. 끝까지 없으면 null(상품 합계 + 배송비), 0원 결제(적립금 전액)는 0
      };
      byNo.set(no, o);
    }
    // 배송비·총 결제금액은 같은 주문 줄마다 반복된다. 숫자가 있는 첫 줄 것만 쓴다('-'·'없음' 같은 빈칸 표시는 건너뜀)
    const amountRaw = get(r, 'amount');
    if (o.paidAmount === null && /\d/.test(amountRaw)) o.paidAmount = int(amountRaw);
    const feeRaw = get(r, 'shippingFee');
    if (!o.feeSeen && /\d/.test(feeRaw)) {
      o.shippingFee = int(feeRaw);
      o.feeSeen = true;
    }
    const qty = Math.max(1, Math.round(num(get(r, 'qty'))) || 1);
    o.items.push({ productId: '', name: get(r, 'productName'), spec: get(r, 'option'), price: int(get(r, 'unitPrice')), qty });
  }
  for (const o of byNo.values()) delete o.feeSeen;
  return [...byNo.values()].map(({ paidAmount, ...o }) => {
    const goods = o.items.reduce((a, x) => a + x.price * x.qty, 0);
    // 판매가 칸이 없고 상품이 하나면 결제금액에서 단가를 거꾸로 구한다
    if (goods === 0 && o.items.length === 1 && paidAmount > 0) o.items[0].price = Math.max(0, Math.round((paidAmount - o.shippingFee) / o.items[0].qty));
    return { ...o, totalAmount: paidAmount ?? goods + o.shippingFee };
  });
}

/** 이미 가져온 주문(cafe24OrderNo 같음)은 건너뛴다 (C24-05) → { fresh, dup } */
export function splitDuplicates(list, existingOrders) {
  const have = new Set(existingOrders.map((o) => o.cafe24OrderNo).filter(Boolean));
  const fresh = list.filter((o) => !have.has(o.cafe24OrderNo));
  return { fresh, dup: list.filter((o) => have.has(o.cafe24OrderNo)) };
}

/** 주문 한 건이 가져올 수 있는지 (이름·연락처·주소·상품). 문제가 있으면 이유 */
export function orderProblem(o) {
  if (!o.buyerName) return '주문자 이름이 비었어요';
  if (!/^0\d{8,10}$/.test(digits(o.buyerPhone))) return '주문자 연락처가 이상해요';
  if (!/^0\d{8,10}$/.test(digits(o.receiverPhone))) return '받는사람 연락처가 이상해요';
  if (!/^\d{5}$/.test(o.receiverZip || '')) return '받는사람 우편번호가 없거나 이상해요. 숫자 5자리여야 해요';
  if (!o.receiverAddress) return '받는사람 주소가 비었어요';
  if (o.items.some((it) => !it.name)) return '상품명이 빈 줄이 있어요';
  return '';
}
