import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { autoMap, missingRequired, rowsToOrders } from './cafe24Parser.js';
import { decodeCsv } from './spreadsheet.js';
import { toCsv, csvCell } from './csv.js';
import { phoneFmt, isValidPhone } from './phone.js';
import { dateRange, won } from './format.js';
import { summarize } from './stats.js';
import { exportRows, EXPORT_TEMPLATES } from './couriers.js';
import { fillTemplate, smsHref } from './sms.js';
import { trackingLink } from './tracking.js';
import { classifyCustomerRows } from './customerImport.js';

const SAMPLE = fileURLToPath(new URL('../../../design/data/sample-cafe24-orders.csv', import.meta.url));

function sampleRows() {
  const text = decodeCsv(new Uint8Array(readFileSync(SAMPLE)).buffer);
  const wb = read(text, { type: 'string', raw: true });
  return utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }).map((r) => r.map((c) => String(c).trim()));
}

describe('카페24 파일 가져오기', () => {
  const rows = sampleRows();
  const mapping = autoMap(rows[0]);

  it('열 이름을 자동으로 맞춘다', () => {
    expect(missingRequired(mapping)).toEqual([]);
    expect(mapping['결제수단']).toBe('');
  });

  it('주문번호로 묶고, 총 결제금액은 한 번만 센다', () => {
    const orders = rowsToOrders(rows, mapping, '2026-12-20');
    expect(orders).toHaveLength(3);
    const two = orders.find((o) => o.cafe24OrderNo === '20261219-0000102');
    expect(two.items).toHaveLength(2);
    expect(two.totalAmount).toBe(81000);
    expect(two.receiverName).toBe('박받음');
    const jeju = orders.find((o) => o.cafe24OrderNo === '20261219-0000103');
    expect(jeju.totalAmount).toBe(54000); // 25,000 × 2 + 배송비 4,000
    expect(jeju.orderDate).toBe('2026-12-19');
    expect(jeju.deliveryMemo).toBe('');
  });

  it('직접 고른 칸을 기억해 쓴다', () => {
    const m = autoMap(['주문 번호', '받는분'], { 받는분: 'receiverName' });
    expect(m['받는분']).toBe('receiverName');
  });

  it('UTF-8 BOM을 지우고, UTF-8이 아니면 EUC-KR로 읽는다', () => {
    const bom = new Uint8Array([0xef, 0xbb, 0xbf, 0x41]);
    expect(decodeCsv(bom.buffer)).toBe('A');
    const euckr = new Uint8Array([0xc1, 0xd6, 0xb9, 0xae]); // '주문'
    expect(decodeCsv(euckr.buffer)).toBe('주문');
  });
});

describe('송장 파일', () => {
  it('BOM을 붙이고 쉼표·따옴표·줄바꿈이 있는 값만 감싼다', () => {
    expect(toCsv([['a', 'b,c'], ['"x"', 'y\nz']])).toBe('\uFEFFa,"b,c"\r\n"""x""","y\nz"');
    expect(csvCell(1234)).toBe('1234');
  });

  it('기본 양식은 받는분부터 주문번호까지 11칸', () => {
    const o = { id: 'o1', receiverName: '박받음', receiverPhone: '01000002002', receiverZip: '48058', receiverAddress: '부산 해운대구', receiverAddressDetail: '1203호', items: [{ name: '부사 사과', spec: '10kg 상품', price: 59000, qty: 1 }, { name: '김치', spec: '3kg', price: 22000, qty: 2 }], deliveryMemo: '', cafe24OrderNo: '' };
    const [head, row] = exportRows(EXPORT_TEMPLATES[0], [o], { name: '햇살농원', phone: '054-833-1234', addr: '청송' });
    expect(head).toHaveLength(11);
    expect(row[1]).toBe('010-0000-2002');
    expect(row[4]).toBe('부사 사과 10kg × 1 외 1');
    expect(row[5]).toBe(3);
    expect(row[10]).toBe('o1');
  });
});

describe('연락처 · 금액 · 날짜', () => {
  it('연락처 모양을 맞춘다', () => {
    expect(phoneFmt('01012345678')).toBe('010-1234-5678');
    expect(phoneFmt('0212345678')).toBe('02-1234-5678');
    expect(phoneFmt('0548331234')).toBe('054-833-1234');
    expect(isValidPhone('010-1234-5678')).toBe(true);
    expect(isValidPhone('1234')).toBe(false);
  });

  it('금액은 줄이지 않고 다 쓴다', () => {
    expect(won(1234567)).toBe('1,234,567');
  });

  it('주는 월요일부터', () => {
    const fri = new Date(2026, 11, 18);
    expect(dateRange('week', fri)).toEqual(['2026-12-14', '2026-12-20']);
    expect(dateRange('month', fri)).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('오늘 현황 숫자', () => {
    const s = summarize([
      { totalAmount: 1000, shipStatus: 'sent', paid: true },
      { totalAmount: 2000, shipStatus: 'unsent', paid: false },
    ]);
    expect(s).toMatchObject({ count: 2, sales: 3000, sent: 1, unsent: 1, paidAmt: 1000, unpaidAmt: 2000, unpaidCnt: 1 });
  });
});

describe('문자 · 배송조회', () => {
  const cj = { name: 'CJ대한통운', homepageUrl: 'https://www.cjlogistics.com', trackingUrl: 'https://trace.example/?no={운송장번호}' };
  it('템플릿 단어를 바꾼다', () => {
    const o = { buyerName: '김영희', trackingNo: '123456789012', courierName: 'CJ대한통운', totalAmount: 45000 };
    expect(fillTemplate('{주문자}님 {택배사} {운송장번호} {금액}원 {조회링크}', o, cj)).toBe('김영희님 CJ대한통운 123456789012 45,000원 https://trace.example/?no=123456789012');
    expect(fillTemplate('{주문자}님, {농가명}입니다.', o, cj, { name: '햇살농원' })).toBe('김영희님, 햇살농원입니다.');
  });
  it('조회 주소가 없으면 홈페이지 + 번호 복사', () => {
    expect(trackingLink({ homepageUrl: 'https://www.hanjin.com', trackingUrl: '' }, '1')).toEqual({ url: 'https://www.hanjin.com', needsCopy: true });
  });
  it('문자 링크', () => {
    expect(smsHref('010-1234-5678')).toBe('sms:01012345678');
  });
});

describe('고객 일괄 등록', () => {
  it('새 고객 · 이미 있는 고객 · 오류를 나눈다', () => {
    const rows = [
      ['이름', '연락처', '주소', '상세주소', '등급', '메모'],
      ['김새로', '010-1111-2222', '', '', '', ''],
      ['이있음', '01033334444', '', '', '', ''],
      ['', '010-5555-6666', '', '', '', ''],
      ['박짧음', '010-12', '', '', '', ''],
    ];
    const r = classifyCustomerRows(rows, [{ id: 'c1', phone: '010-3333-4444', phoneDigits: '01033334444' }]);
    expect(r.map((x) => x.state)).toEqual(['ok', 'dup', 'bad', 'bad']);
    expect(r[1].existingId).toBe('c1');
  });
});

describe('로그인 도우미', () => {
  it('앱 안 브라우저를 알아본다', async () => {
    const { isInAppBrowser } = await import('./inAppBrowser.js');
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 KAKAOTALK 10.8.0')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 NAVER(inapp; search; 2000; 12.6.0)')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Instagram 300.0')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe(false);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1')).toBe(false);
  });
  it('Firebase 오류를 한국어로 바꾸고, 사용자가 닫은 창은 조용히 넘긴다', async () => {
    const { koreanError, isSilentAuthError } = await import('./firebaseErrors.js');
    expect(koreanError({ code: 'auth/network-request-failed' })).toMatch(/인터넷/);
    expect(koreanError({ code: 'permission-denied' })).toMatch(/권한/);
    expect(koreanError({ code: 'what' }, '기본 문구')).toBe('기본 문구');
    expect(isSilentAuthError({ code: 'auth/popup-closed-by-user' })).toBe(true);
    expect(isSilentAuthError({ code: 'auth/popup-blocked' })).toBe(false);
  });
});
