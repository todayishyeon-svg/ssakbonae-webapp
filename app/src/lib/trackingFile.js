// 택배사 파일로 운송장번호 채우기 (PRD 3-7 SHP-04, 5-3 S08)
// 택배사가 돌려준 엑셀/CSV에서 '받는사람 연락처 + 이름'으로 미발송 주문을 찾아 운송장번호를 채운다.
// 택배사마다 열 이름이 달라서 후보 이름으로 찾는다. 양식이 다르면 아래 사전만 고친다.
import { digits } from './format.js';
import { isValidTrackingNo } from './tracking.js';
import { normalizePhone } from './customerCsv.js';

export const TRACKING_FILE_ALIASES = {
  trackingNo: ['운송장번호', '송장번호', '운송장', '등기번호', '운송장 번호'],
  name: ['받는분 이름', '받는분', '받는분명', '받는사람', '받는사람 이름', '수하인', '수하인명', '수취인', '수취인명', '수령인', '수령인명'],
  phone: ['받는분 전화', '받는분 연락처', '받는분 휴대폰', '받는사람 연락처', '받는사람 전화', '수하인 전화', '수하인 연락처', '수하인 휴대폰', '수취인 연락처', '수취인 전화', '수령인 연락처', '수령인 휴대전화', '받는분 전화번호'],
};

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

/** 사전에 없는 열 이름을 위한 두 번째 후보 (띄어쓰기를 지운 이름에 맞춘다): '수하인 전화번호', '받는분 휴대폰번호' 같은 것 */
const WHO = '(받는분|받는사람|받으시는분|수하인|수취인|수령인)';
const TRACKING_FILE_PATTERNS = {
  trackingNo: /운송장|송장번호|등기번호/,
  name: new RegExp(`^${WHO}(이름|명|성명)?$`),
  phone: new RegExp(`^${WHO}.*(전화|연락처|휴대)`),
};

/** 제목 줄에서 열 위치 찾기 → { trackingNo, name, phone } (없으면 -1) */
export function findTrackingColumns(header) {
  const h = header.map(norm);
  const find = (key) => {
    const names = TRACKING_FILE_ALIASES[key].map(norm);
    const exact = h.findIndex((x) => names.includes(x));
    return exact >= 0 ? exact : h.findIndex((x) => TRACKING_FILE_PATTERNS[key].test(x));
  };
  return { trackingNo: find('trackingNo'), name: find('name'), phone: find('phone') };
}

/** 찾지 못한 열 이름(한국어) */
export function missingTrackingColumns(cols) {
  const label = { trackingNo: '운송장번호', name: '받는분 이름', phone: '받는분 연락처' };
  return Object.keys(label).filter((k) => cols[k] < 0).map((k) => label[k]);
}

/**
 * rows: 파일 줄(첫 줄은 제목), orders: 미발송 주문(오래된 순).
 * 연락처(숫자만)와 이름(띄어쓰기 무시)이 둘 다 같은 주문을 찾는다.
 * 같은 분에게 간 주문이 여러 건이면 파일 줄 순서대로 아직 안 채운 주문에 하나씩 넣는다.
 * → { matched: [{ orderId, trackingNo, line }], unmatched: [{ line, name, phone, trackingNo, reason }] }
 */
export function matchTrackingRows(rows, orders) {
  const cols = findTrackingColumns(rows[0] || []);
  const missing = missingTrackingColumns(cols);
  if (missing.length) return { matched: [], unmatched: [], missing };
  const used = new Set();
  const matched = [];
  const unmatched = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2; // 엑셀 줄 번호 (제목이 1줄)
    const name = String(r[cols.name] ?? '').trim();
    const phone = String(r[cols.phone] ?? '').trim();
    const raw = String(r[cols.trackingNo] ?? '').trim();
    if (!name && !phone && !raw) return; // 빈 줄
    const trackingNo = digits(raw);
    const miss = (reason) => unmatched.push({ line, name, phone, trackingNo: raw, reason });
    if (!trackingNo) return miss('운송장번호가 비었어요');
    if (!isValidTrackingNo(trackingNo)) return miss('운송장번호가 이상해요. 숫자 9~14자리예요');
    const p = normalizePhone(phone).digits; // 엑셀이 지운 앞자리 0도 되살린다
    const same = orders.filter((o) => p && digits(o.receiverPhone) === p && norm(o.receiverName) === norm(name));
    if (!same.length) {
      const phoneOnly = orders.some((o) => p && digits(o.receiverPhone) === p);
      return miss(phoneOnly ? '연락처는 같은데 이름이 달라요' : '미발송 주문에서 같은 받는 분을 찾지 못했어요');
    }
    const o = same.find((x) => !used.has(x.id));
    if (!o) return miss('같은 분 주문에 이미 운송장번호를 다 채웠어요');
    used.add(o.id);
    matched.push({ orderId: o.id, trackingNo, line });
  });
  return { matched, unmatched, missing: [] };
}
