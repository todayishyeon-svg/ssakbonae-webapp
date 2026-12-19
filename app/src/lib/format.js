// 날짜·금액 표시. 날짜는 한국 시간 기준 'YYYY-MM-DD' 문자열(orderDate)로 다룬다.

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n) => String(n).padStart(2, '0');

/** 한국 시간(Asia/Seoul) 기준 오늘의 Date (시각 00:00) */
export function todayKST(now = new Date()) {
  const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
  return new Date(kst.getFullYear(), kst.getMonth(), kst.getDate());
}
export function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr() {
  return ymd(todayKST());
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
export function dateRange(period, base = todayKST()) {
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
export function digits(s) {
  return String(s ?? '').replace(/[^0-9]/g, '');
}
/** 숫자 입력에 천 단위 쉼표 */
export function moneyInput(v) {
  const n = digits(v).slice(0, 9);
  return n ? won(Number(n)) : '';
}
