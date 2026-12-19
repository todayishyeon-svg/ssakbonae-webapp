import { digits } from './format.js';
import { phoneFmt, isValidPhone } from './phone.js';

export const CUSTOMER_TEMPLATE_HEADERS = ['이름', '연락처', '주소', '상세주소', '등급', '메모'];

const COL = {
  name: ['이름', '고객명', '성명'],
  phone: ['연락처', '휴대전화', '전화번호', '휴대폰'],
  address: ['주소', '기본주소'],
  addressDetail: ['상세주소'],
  grade: ['등급', '회원등급'],
  memo: ['메모'],
};

/**
 * 고객 일괄 등록 파일(S17)을 검사한다.
 * 각 줄: { line, name, phone, address, addressDetail, gradeName, memo, state: 'ok'|'dup'|'bad', reason, existingId }
 */
export function classifyCustomerRows(rows, customers) {
  if (!rows.length) return [];
  const [headers, ...body] = rows;
  const idx = {};
  for (const [k, names] of Object.entries(COL)) idx[k] = headers.findIndex((h) => names.includes(h.replace(/\s+/g, '')));
  const get = (r, k) => (idx[k] < 0 ? '' : String(r[idx[k]] ?? '').trim());
  const byPhone = new Map(customers.map((c) => [c.phoneDigits || digits(c.phone), c]));
  const seen = new Set();

  return body.map((r, i) => {
    const row = {
      line: i + 2,
      name: get(r, 'name'),
      phone: phoneFmt(get(r, 'phone')),
      address: get(r, 'address'),
      addressDetail: get(r, 'addressDetail'),
      gradeName: get(r, 'grade'),
      memo: get(r, 'memo'),
    };
    const pd = digits(row.phone);
    if (!row.name) return { ...row, state: 'bad', reason: '이름이 비어 있어요' };
    if (!isValidPhone(pd)) return { ...row, state: 'bad', reason: '연락처 자리 수가 맞지 않아요 (10~11자리)' };
    if (seen.has(pd)) return { ...row, state: 'bad', reason: '파일 안에 같은 연락처가 또 있어요' };
    seen.add(pd);
    const ex = byPhone.get(pd);
    if (ex) return { ...row, state: 'dup', reason: '이미 있는 고객', existingId: ex.id };
    return { ...row, state: 'ok', reason: '등록해요' };
  });
}
