// 날짜·금액 표시. 날짜는 한국 시간 기준 'YYYY-MM-DD' 문자열(orderDate)로 다룬다.

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n) => String(n).padStart(2, '0');

const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // 한국은 서머타임이 없어 늘 UTC+9

/** Date · 밀리초 · Firestore Timestamp · 날짜 문자열 → 한국 시간 기준 'YYYY-MM-DD' (값이 없으면 '') */
export function toKSTDate(value) {
  if (value == null || value === '') return '';
  let ms;
  if (typeof value?.toMillis === 'function') ms = value.toMillis();
  else if (value instanceof Date) ms = value.getTime();
  else if (typeof value === 'number') ms = value;
  else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  else ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return '';
  const k = new Date(ms + KST_OFFSET_MS);
  return `${k.getUTCFullYear()}-${pad(k.getUTCMonth() + 1)}-${pad(k.getUTCDate())}`;
}

/** 한국 시간(Asia/Seoul) 기준 오늘 'YYYY-MM-DD' (orderDate에 쓴다) */
export function todayKST(now = new Date()) {
  return toKSTDate(now);
}
export function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr() {
  return todayKST();
}
export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
/** 12월 19일(금) */
export function kDate(s) {
  if (!s) return '';
  const d = parseYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${DOW[d.getDay()]})`;
}
/** 12.19 */
export function shortDate(s) {
  if (!s) return '';
  const d = parseYmd(s);
  return `${d.getMonth() + 1}.${pad(d.getDate())}`;
}
export function compactDate(s = todayStr()) {
  return s.replace(/-/g, '');
}

/** 기간 범위 [시작, 끝] — 주는 월요일 시작 (DSH-01) */
export function dateRange(period, base = parseYmd(todayKST())) {
  const t = base;
  if (period === 'today') return [ymd(t), ymd(t)];
  if (period === 'week') {
    const dow = (t.getDay() + 6) % 7;
    const s = addDays(t, -dow);
    return [ymd(s), ymd(addDays(s, 6))];
  }
  if (period === 'month') {
    return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0))];
  }
  return ['0000-00-00', '9999-12-31'];
}
export function inRange(dateStr, [from, to]) {
  return dateStr >= from && dateStr <= to;
}
export function daysBetween(fromStr, toStr = todayStr()) {
  return Math.round((parseYmd(toStr) - parseYmd(fromStr)) / 86400000);
}

/** 금액은 만 단위로 줄이지 않고 전부 표기 (PRD 7-8) */
export function won(n) {
  return (Number(n) || 0).toLocaleString('ko-KR');
}
/** 45000 → '45,000원'. 원 단위 정수로 반올림한다 */
export function formatWon(n) {
  return `${won(Math.round(Number(n) || 0))}원`;
}

/** 숫자만 남긴다 ('010-1234-5678' → '01012345678') */
export function onlyDigits(s) {
  return String(s ?? '').replace(/[^0-9]/g, '');
}
export const digits = onlyDigits;

/** 연락처를 010-1234-5678 모양으로 (입력 중인 값도 된다) */
export function formatPhone(s) {
  const d = onlyDigits(s).slice(0, 11);
  if (d.length < 4) return d;
  if (d.startsWith('02')) {
    if (d.length < 6) return `02-${d.slice(2)}`;
    if (d.length <= 9) return `02-${d.slice(2, 5)}-${d.slice(5)}`;
    return `02-${d.slice(2, 6)}-${d.slice(6, 10)}`;
  }
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

/**
 * 검색용 문자열 (PRD 7-1 searchText): 값들을 공백으로 이어 소문자로.
 * 연락처는 숫자만 넣어 두면 '1234'로도 찾을 수 있다. 예: makeSearchText(name, onlyDigits(phone), address)
 */
export function makeSearchText(...values) {
  return values
    .flat()
    .filter((v) => v != null && v !== '')
    .map((v) => String(v).trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
/** 숫자 입력에 천 단위 쉼표 */
export function moneyInput(v) {
  const n = digits(v).slice(0, 9);
  return n ? won(Number(n)) : '';
}

/**
 * 받침에 맞는 조사를 붙인다: josa('시험택배', '을/를') → '시험택배를', josa('정회원', '으로/로') → '정회원으로'.
 * 한글이 아닌 글자로 끝나면 '을(를)'처럼 둘 다 적는다.
 */
export function josa(word, pair) {
  const [withJong, noJong] = pair.split('/');
  const w = String(word ?? '');
  const code = w.charCodeAt(w.length - 1) - 0xac00;
  if (!(code >= 0 && code <= 11171)) return `${w}${withJong}(${noJong})`;
  const jong = code % 28;
  if (withJong === '으로') return w + (jong === 0 || jong === 8 ? '로' : '으로'); // ㄹ받침은 '로'
  return w + (jong ? withJong : noJong);
}
