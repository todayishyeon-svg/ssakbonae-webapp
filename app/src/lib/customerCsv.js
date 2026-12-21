// 고객 일괄 등록·백업 파일 (고객 CSV/엑셀). 양식·백업·올리기가 같은 열 구성을 쓴다.
import { formatPhone, josa, makeSearchText, onlyDigits, todayKST } from './format.js';

/** 양식·백업의 열 순서 */
export const CUSTOMER_COLUMNS = ['이름', '연락처', '우편번호', '주소', '상세주소', '회원등급', '등록일', '메모', '누적구매액', '구매횟수'];
const FIELDS = ['name', 'phone', 'zipcode', 'address', 'addressDetail', 'grade', 'registeredAt', 'memo', 'totalAmount', 'orderCount'];

/** 열 이름 별칭: 띄어쓰기·괄호 안 글자는 빼고 비교한다 ("이름(필수)", "누적 구매액" 등) */
export const CUSTOMER_ALIASES = {
  name: ['이름', '고객명', '성명', '고객이름', '받는분', '주문자명'],
  phone: ['연락처', '휴대폰', '휴대전화', '전화번호', '핸드폰', '휴대폰번호', '휴대전화번호', '전화'],
  zipcode: ['우편번호', '우편'],
  address: ['주소', '기본주소', '도로명주소'],
  addressDetail: ['상세주소', '나머지주소'],
  grade: ['회원등급', '등급'],
  registeredAt: ['등록일', '가입일', '등록일자'],
  memo: ['메모', '비고', '특이사항'],
  totalAmount: ['누적구매액', '구매액', '누적금액', '총구매액'],
  orderCount: ['구매횟수', '주문횟수', '구매수'],
};

const normHeader = (h) => String(h ?? '').replace(/\(.*?\)/g, '').replace(/[\s_·-]/g, '').trim();

/** 첫 줄(열 이름)에서 각 칸이 몇 번째 열인지 찾는다 → { name: 0, phone: 1, … } (없으면 -1) */
export function mapCustomerHeaders(headerRow) {
  const heads = headerRow.map(normHeader);
  const idx = {};
  for (const [field, names] of Object.entries(CUSTOMER_ALIASES)) idx[field] = heads.findIndex((h) => names.includes(h));
  return idx;
}

/** 양식: 열 이름 + 예시 2줄 */
export function templateRows() {
  return [
    CUSTOMER_COLUMNS,
    ['김영희', '010-1234-5678', '06236', '서울 강남구 테헤란로 152', '101동 1203호', '일반회원', '2026-01-15', '배송 전 전화 주세요', '0', '0'],
    ['박철수', '010-9876-5432', '', '경북 청송군 청송읍 사과길 27', '없음', '정회원', '2025-11-03', '', '125000', '3'],
  ];
}

/**
 * 연락처: 숫자만 남긴다. 엑셀이 앞자리 0을 지운 번호(1012345678)는 0을 붙여 되살린다.
 * → { digits, fixed } (fixed: 0을 붙였으면 true)
 */
export function normalizePhone(raw) {
  const d = onlyDigits(raw);
  if (d && !d.startsWith('0') && d.length >= 8 && d.length <= 10) return { digits: `0${d}`, fixed: true };
  return { digits: d, fixed: false };
}

const pad = (n) => String(n).padStart(2, '0');
function validYmd(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : '';
}

/**
 * 등록일 읽기 → 'YYYY-MM-DD' 또는 ''(못 읽음).
 * 2026-01-15 · 2026.1.15 · 2026. 1. 15. · 2026/01/15 · 20260115 · 엑셀 날짜 숫자(46037)
 */
export function parseDate(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  let m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/);
  if (m) return validYmd(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return validYmd(+m[1], +m[2], +m[3]);
  if (/^\d{5}$/.test(s)) {
    // 엑셀 날짜 숫자: 1899-12-30부터 센 날 수
    const dt = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
    return validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  return '';
}

/** 금액·횟수: 쉼표와 "원"·"번"을 빼고 0 이상 정수. 비었으면 null, 숫자가 아니면 NaN */
function parseCount(raw) {
  const s = String(raw ?? '').replace(/[,\s원번회건]/g, '');
  if (!s) return null;
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

/**
 * 한 줄 검사. raw = { name, phone, zipcode, address, addressDetail, grade, registeredAt, memo, totalAmount, orderCount } (글자)
 * → { errors: [], warnings: [], data, provided }
 *   data: 저장할 값(등급은 gradeId로), provided: 파일에 값이 있던 칸 (덮어쓰기는 이 칸만 바꾼다)
 */
export function parseCustomerRow(raw, { grades = [], today = todayKST() } = {}) {
  const errors = [];
  const warnings = [];
  const v = (k) => String(raw[k] ?? '').trim();
  const provided = new Set(FIELDS.filter((k) => v(k) !== ''));
  const defaultGrade = grades.find((g) => g.isDefault) || grades[grades.length - 1];

  const name = v('name');
  if (!name) errors.push('이름이 비어 있어요');
  else if (name.length > 30) errors.push('이름이 너무 길어요 (30자까지)');

  const { digits, fixed } = normalizePhone(v('phone'));
  if (!digits) errors.push('연락처가 비어 있어요');
  else if (!/^0\d{8,10}$/.test(digits)) errors.push('연락처 자리 수가 맞지 않아요 (0으로 시작하는 9~11자리)');
  else if (fixed) warnings.push('엑셀이 지운 앞자리 0을 붙였어요');

  let gradeId = defaultGrade?.id || '';
  if (v('grade')) {
    const g = grades.find((x) => x.name.replace(/\s/g, '') === v('grade').replace(/\s/g, ''));
    if (g) gradeId = g.id;
    else warnings.push(`‘${v('grade')}’ 등급이 없어서 ${josa(defaultGrade?.name || '기본 등급', '으로/로')} 넣어요`);
  }

  let registeredAt = today;
  if (v('registeredAt')) {
    registeredAt = parseDate(v('registeredAt'));
    if (!registeredAt) errors.push('등록일을 2026-01-15처럼 적어 주세요');
  }

  const totalAmount = parseCount(v('totalAmount'));
  if (Number.isNaN(totalAmount)) errors.push('누적구매액은 숫자로 적어 주세요');
  const orderCount = parseCount(v('orderCount'));
  if (Number.isNaN(orderCount)) errors.push('구매횟수는 숫자로 적어 주세요');

  const zipcode = onlyDigits(v('zipcode'));
  return {
    errors,
    warnings,
    provided,
    data: {
      name,
      phone: formatPhone(digits),
      phoneDigits: digits,
      zipcode: zipcode && zipcode.length < 5 ? zipcode.padStart(5, '0') : zipcode, // 엑셀이 지운 앞자리 0
      address: v('address'),
      addressDetail: v('addressDetail'),
      gradeId,
      registeredAt,
      memo: v('memo'),
      totalAmount: Number.isInteger(totalAmount) ? totalAmount : 0,
      orderCount: Number.isInteger(orderCount) ? orderCount : 0,
    },
  };
}

/**
 * 파일 전체 검사. rows = 2차원 배열(첫 줄 열 이름)
 * → { missing: ['이름'…], rows: [{ line, state: 'new'|'exist'|'error', errors, warnings, data, provided, existingId }] }
 * 파일 안에서 연락처가 겹치면 아래 줄을 오류로 한다.
 */
export function classifyCustomerFile(rows, customers, grades, today = todayKST()) {
  if (!rows.length) return { missing: ['이름', '연락처'], rows: [] };
  const [header, ...body] = rows;
  const idx = mapCustomerHeaders(header);
  const missing = [idx.name < 0 && '이름', idx.phone < 0 && '연락처'].filter(Boolean);
  if (missing.length) return { missing, rows: [] };

  const byPhone = new Map(customers.map((c) => [c.phoneDigits || onlyDigits(c.phone), c]));
  const firstLine = new Map();
  const out = body
    .map((r, i) => ({ r, line: i + 2 }))
    .filter(({ r }) => r.some((c) => String(c ?? '').trim() !== ''))
    .map(({ r, line }) => {
      const raw = Object.fromEntries(Object.entries(idx).map(([k, i]) => [k, i < 0 ? '' : r[i]]));
      const p = parseCustomerRow(raw, { grades, today });
      const pd = p.data.phoneDigits;
      if (!p.errors.length && firstLine.has(pd)) p.errors.push(`${firstLine.get(pd)}번째 줄과 연락처가 같아요`);
      if (!p.errors.length) firstLine.set(pd, line);
      const ex = !p.errors.length ? byPhone.get(pd) : null;
      return { line, ...p, state: p.errors.length ? 'error' : ex ? 'exist' : 'new', existingId: ex?.id || null, existing: ex || null };
    });
  return { missing, rows: out };
}

/** 새 고객 문서 (PRD 7-1): 누적값은 파일 값, 없으면 0 */
export function newCustomerDoc(d) {
  return { ...d, lastOrderDate: '', searchText: makeSearchText(d.name, d.phoneDigits, d.address, d.addressDetail) };
}

/** 덮어쓰기: 파일에 값이 있던 칸만 바꾼다 (연락처는 같은 고객이라 그대로) */
export function overwritePatch(row) {
  const map = { name: 'name', zipcode: 'zipcode', address: 'address', addressDetail: 'addressDetail', grade: 'gradeId', registeredAt: 'registeredAt', memo: 'memo', totalAmount: 'totalAmount', orderCount: 'orderCount' };
  const patch = {};
  for (const [k, f] of Object.entries(map)) if (row.provided.has(k)) patch[f] = row.data[f];
  const merged = { ...row.existing, ...patch };
  patch.searchText = makeSearchText(merged.name, row.data.phoneDigits, merged.address, merged.addressDetail);
  return patch;
}

/** 저장할 쓰기 목록 (repository.batchWrite 형식). mode: 'skip' | 'overwrite' */
export function importOps(rows, mode) {
  const ops = rows.filter((r) => r.state === 'new').map((r) => ({ type: 'set', col: 'customers', data: newCustomerDoc(r.data) }));
  if (mode === 'overwrite') for (const r of rows.filter((x) => x.state === 'exist')) ops.push({ type: 'update', col: 'customers', id: r.existingId, data: overwritePatch(r) });
  return ops;
}

/** 백업: 등록일 순, 같은 열 구성, 연락처 010-0000-0000 */
export function backupRows(customers, grades) {
  const gname = (id) => grades.find((g) => g.id === id)?.name || '';
  const sorted = [...customers].sort((a, b) => (a.registeredAt || '').localeCompare(b.registeredAt || '') || (a.name || '').localeCompare(b.name || '', 'ko'));
  return [
    CUSTOMER_COLUMNS,
    ...sorted.map((c) => [
      c.name || '',
      formatPhone(c.phoneDigits || c.phone || ''),
      c.zipcode || '',
      c.address || '',
      c.addressDetail || '',
      gname(c.gradeId),
      c.registeredAt || '',
      c.memo || '',
      String(c.totalAmount || 0),
      String(c.orderCount || 0),
    ]),
  ];
}
