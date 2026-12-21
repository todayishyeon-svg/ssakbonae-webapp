// 고객 데이터 (PRD 7-1 customers, 7-4 검색, CUS-01~08). 화면과 저장소 사이의 순수 함수만 둔다.
import { formatPhone, makeSearchText, onlyDigits, todayKST } from './format.js';

export const CUSTOMER_SORTS = [
  { id: 'name', label: '이름순' },
  { id: 'recent', label: '최근 등록순' },
  { id: 'amount', label: '누적 구매액순' },
];

/** 연락처 검사: 0으로 시작하는 숫자 9~11자리 (보안 규칙과 같은 조건) */
export const isValidCustomerPhone = (phone) => /^0\d{8,10}$/.test(onlyDigits(phone));
export const CUSTOMER_PHONE_ERROR = '연락처를 숫자 9~11자리로 넣어 주세요. 예: 010-1234-5678';

/** 빈 등록 폼. gradeId는 기본 등급, 등록일은 오늘(한국 시간) */
export function emptyCustomerForm(defaultGradeId = '', today = todayKST()) {
  return { name: '', phone: '', zipcode: '', address: '', addressDetail: '', memo: '', gradeId: defaultGradeId, registeredAt: today };
}

export function customerToForm(c) {
  return {
    name: c.name || '',
    phone: formatPhone(c.phone || c.phoneDigits || ''),
    zipcode: c.zipcode || '',
    address: c.address || '',
    addressDetail: c.addressDetail || '',
    memo: c.memo || '',
    gradeId: c.gradeId || '',
    registeredAt: c.registeredAt || '',
  };
}

/** 폼 검사 → { 칸: 문구 } */
export function validateCustomer(f) {
  const e = {};
  if (!f.name.trim()) e.name = '이름을 넣어 주세요';
  else if (f.name.trim().length > 30) e.name = '이름은 30자까지 넣을 수 있어요';
  if (!onlyDigits(f.phone)) e.phone = '연락처를 넣어 주세요';
  else if (!isValidCustomerPhone(f.phone)) e.phone = CUSTOMER_PHONE_ERROR;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.registeredAt || '')) e.registeredAt = '등록일을 골라 주세요';
  return e;
}

/**
 * 저장할 문서 (PRD 7-1). phoneDigits = 숫자만, searchText = 이름+연락처+주소 소문자.
 * 새 고객이면 누적값(totalAmount·orderCount)을 0, lastOrderDate를 ''로 시작한다.
 */
export function toCustomerDoc(f, { isNew }) {
  const phoneDigits = onlyDigits(f.phone);
  const doc = {
    name: f.name.trim(),
    phone: formatPhone(phoneDigits),
    phoneDigits,
    zipcode: f.zipcode || '',
    address: (f.address || '').trim(),
    addressDetail: (f.addressDetail || '').trim(),
    memo: (f.memo || '').trim(),
    gradeId: f.gradeId || '',
    registeredAt: f.registeredAt,
    searchText: makeSearchText(f.name, phoneDigits, f.address, f.addressDetail),
  };
  return isNew ? { ...doc, totalAmount: 0, orderCount: 0, lastOrderDate: '' } : doc;
}

/** 같은 연락처(phoneDigits)인 다른 고객 */
export function findDuplicatePhone(customers, phone, exceptId) {
  const d = onlyDigits(phone);
  if (!d) return null;
  return customers.find((c) => c.id !== exceptId && (c.phoneDigits || onlyDigits(c.phone)) === d) || null;
}

/**
 * 검색 (PRD 7-4): 이름·연락처·주소를 한 칸에서. 숫자(와 하이픈·띄어쓰기)만 넣으면 연락처 숫자로도 비교한다("1234"만 쳐도 찾음).
 * 숫자는 주소의 번지·동호수("27", "101")에도 맞춰 본다.
 */
export function matchCustomer(c, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  const phoneDigits = c.phoneDigits || onlyDigits(c.phone);
  const text = c.searchText || makeSearchText(c.name, phoneDigits, c.address, c.addressDetail);
  if (/^[\d\s-]+$/.test(q) && phoneDigits.includes(onlyDigits(q))) return true;
  return text.includes(q.replace(/\s+/g, ' '));
}

const byName = (a, b) => (a.name || '').localeCompare(b.name || '', 'ko');
const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);

/** 정렬: 이름순 / 최근 등록순(등록일 → 만든 시각) / 누적 구매액순 */
export function sortCustomers(list, sort = 'name') {
  const arr = [...list];
  if (sort === 'recent') return arr.sort((a, b) => (b.registeredAt || '').localeCompare(a.registeredAt || '') || millis(b.createdAt) - millis(a.createdAt) || byName(a, b));
  if (sort === 'amount') return arr.sort((a, b) => (b.totalAmount || 0) - (a.totalAmount || 0) || byName(a, b));
  return arr.sort(byName);
}

/** 등급 배지 색: 맨 위 등급 gr-a, 맨 아래(또는 없는 등급) gr-c, 그 사이 gr-b */
export function gradeClass(grades, gradeId) {
  const i = grades.findIndex((g) => g.id === gradeId);
  if (i < 0 || i === grades.length - 1) return 'gr-c';
  return i === 0 ? 'gr-a' : 'gr-b';
}
export function gradeName(grades, id) {
  return grades.find((g) => g.id === id)?.name || '등급 없음';
}
