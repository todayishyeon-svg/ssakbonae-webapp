import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { BASIC_COLUMNS, formatById, formatForCourier, INVOICE_FORMATS, invoiceCsv, invoiceFileName, invoiceRows, joinAddress } from './invoiceFormats.js';
import { findTrackingColumns, matchTrackingRows } from './trackingFile.js';

const farm = { name: '햇살농원', phone: '0548331234', addr: '경북 청송군 청송읍 1' };
const order = (over = {}) => ({
  id: 'o1',
  receiverName: '박받음',
  receiverPhone: '01000002002',
  receiverZip: '06236',
  receiverAddress: '서울 강남구 테헤란로 152',
  receiverAddressDetail: '101동 1203호',
  items: [{ name: '부사 사과', spec: '10kg', price: 59000, qty: 2 }],
  deliveryMemo: '',
  cafe24OrderNo: '',
  ...over,
});
/** CSV를 엑셀처럼 다시 읽어서 칸을 확인한다 */
const parseCsv = (text) => utils.sheet_to_json(read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: true }).Sheets.Sheet1, { header: 1, raw: true, defval: '' });

describe('송장 파일 (PRD 7-6)', () => {
  it('UTF-8 BOM으로 시작하고 기본 양식 열 순서를 따른다', () => {
    const csv = invoiceCsv(INVOICE_FORMATS[0], [order()], farm);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\r\n')[0]).toBe('\uFEFF받는분 이름,받는분 전화,받는분 우편번호,받는분 주소,품목명,수량,배송메시지,보내는분 이름,보내는분 전화,보내는분 주소,주문번호');
  });

  it('쉼표·따옴표·줄바꿈이 있는 값만 큰따옴표로 감싼다', () => {
    const csv = invoiceCsv(INVOICE_FORMATS[0], [order({ receiverName: '김"큰"손', deliveryMemo: '문 앞에, 놓아 주세요\n벨 누르지 마세요', receiverAddressDetail: '3층' })], farm);
    const line = csv.slice(csv.indexOf('\r\n') + 2);
    expect(line.startsWith('"김""큰""손",010-0000-2002,06236,서울 강남구 테헤란로 152 3층,')).toBe(true);
    expect(line).toContain('"문 앞에, 놓아 주세요\n벨 누르지 마세요"');
    // 엑셀처럼 다시 읽으면 값이 그대로 돌아온다
    const [, row] = parseCsv(csv);
    expect(row[0]).toBe('김"큰"손');
    expect(row[6]).toBe('문 앞에, 놓아 주세요\n벨 누르지 마세요');
  });

  it('받는분 주소 = 기본주소 + 공백 + 상세주소 (없음·카페24 원본은 빼고)', () => {
    expect(joinAddress(order())).toBe('서울 강남구 테헤란로 152 101동 1203호');
    expect(joinAddress(order({ receiverAddressDetail: '없음' }))).toBe('서울 강남구 테헤란로 152');
    expect(joinAddress(order({ receiverAddress: '서울 강남구 테헤란로 152 101동', receiverAddressDetail: '카페24 원본' }))).toBe('서울 강남구 테헤란로 152 101동');
    expect(joinAddress(order({ receiverAddressDetail: '' }))).toBe('서울 강남구 테헤란로 152');
  });

  it('상세주소 열이 따로 있는 양식은 나눠서 넣는다', () => {
    const split = { id: 't', label: '시험', columns: [['주소', 'receiverAddressBase'], ['상세주소', 'receiverAddressDetail']] };
    expect(invoiceRows(split, [order()], farm)[1]).toEqual(['서울 강남구 테헤란로 152', '101동 1203호']);
    expect(invoiceRows(split, [order({ receiverAddressDetail: '없음' })], farm)[1]).toEqual(['서울 강남구 테헤란로 152', '']);
  });

  it('연락처는 010-1234-5678 모양 (받는분·보내는분 모두)', () => {
    const [, row] = invoiceRows(INVOICE_FORMATS[0], [order({ receiverPhone: '010 1234 5678' })], farm);
    expect(row[1]).toBe('010-1234-5678');
    expect(row[8]).toBe('054-833-1234');
    expect(invoiceRows(INVOICE_FORMATS[0], [order({ receiverPhone: '0212345678' })], farm)[1][1]).toBe('02-1234-5678');
  });

  it('품목·수량·주문번호: 카페24 주문번호가 있으면 그것을 쓴다', () => {
    const o = order({ items: [{ name: '부사 사과', spec: '10kg', price: 1, qty: 2 }, { name: '김치', spec: '3kg', price: 1, qty: 1 }], cafe24OrderNo: '20261219-0000102' });
    const [, row] = invoiceRows(INVOICE_FORMATS[0], [o], farm);
    expect(row[4]).toBe('부사 사과 10kg × 2 외 1');
    expect(row[5]).toBe(3);
    expect(row[10]).toBe('20261219-0000102');
  });

  it('양식 6가지, 파일 이름, 기본 택배사로 처음 양식 고르기', () => {
    expect(INVOICE_FORMATS.map((f) => f.title)).toEqual(['기본 양식', 'CJ대한통운', '우체국', '한진', '롯데', '로젠']);
    INVOICE_FORMATS.forEach((f) => expect(f.columns).toBe(BASIC_COLUMNS)); // 실제 양식을 받기 전까지 기본과 같다
    expect(invoiceFileName(formatById('cj'), 'csv', '20261219')).toBe('싹보내_송장_CJ대한통운_20261219.csv');
    expect(invoiceFileName(formatById('basic'), 'xlsx', '20261219')).toBe('싹보내_송장_기본_20261219.xlsx');
    expect(formatForCourier('우체국택배')).toBe('epost');
    expect(formatForCourier('경동택배')).toBe('basic');
  });
});

describe('택배사 파일로 운송장 채우기 (SHP-04)', () => {
  const orders = [
    { id: 'a', receiverName: '김영희', receiverPhone: '010-1111-2222' },
    { id: 'b', receiverName: '박철수', receiverPhone: '010-3333-4444' },
    { id: 'c', receiverName: '박철수', receiverPhone: '010-3333-4444' },
    { id: 'd', receiverName: '이순자', receiverPhone: '010-5555-6666' },
  ];
  const rows = [
    ['운송장 번호', '수하인명', '수하인 전화', '주소'],
    ['6012-3456-7890', '김 영희', '01011112222', ''],
    ['601234567891', '박철수', '010-3333-4444', ''],
    ['601234567892', '박철수', '1033334444', ''], // 엑셀이 앞자리 0을 지운 연락처
    ['601234567893', '박철수', '010-3333-4444', ''],
    ['601234567894', '이순재', '010-5555-6666', ''],
    ['601234567895', '최없음', '010-9999-9999', ''],
    ['123', '이순자', '010-5555-6666', ''],
    ['', '', '', ''],
  ];

  it('열 이름이 달라도 찾는다', () => {
    expect(findTrackingColumns(rows[0])).toEqual({ trackingNo: 0, name: 1, phone: 2 });
    expect(findTrackingColumns(['주문번호', '송장번호(13자리)', '수취인 성명', '수취인 휴대폰번호'])).toEqual({ trackingNo: 1, name: 2, phone: 3 });
    expect(findTrackingColumns(['보내는분 전화', '받는분', '받는분 전화번호', '운송장'])).toEqual({ trackingNo: 3, name: 1, phone: 2 });
  });

  it('연락처 + 이름으로 찾고, 못 찾은 줄은 이유와 함께 따로 준다', () => {
    const { matched, unmatched } = matchTrackingRows(rows, orders);
    expect(matched).toEqual([
      { orderId: 'a', trackingNo: '601234567890', line: 2 },
      { orderId: 'b', trackingNo: '601234567891', line: 3 },
      { orderId: 'c', trackingNo: '601234567892', line: 4 },
    ]);
    expect(unmatched.map((u) => [u.line, u.reason])).toEqual([
      [5, '같은 분 주문에 이미 운송장번호를 다 채웠어요'],
      [6, '연락처는 같은데 이름이 달라요'],
      [7, '미발송 주문에서 같은 받는 분을 찾지 못했어요'],
      [8, '운송장번호가 이상해요. 숫자 9~14자리예요'],
    ]);
  });

  it('필요한 칸이 없으면 알려 준다', () => {
    expect(matchTrackingRows([['운송장번호', '이름']], orders).missing).toEqual(['받는분 이름', '받는분 연락처']);
  });
});
