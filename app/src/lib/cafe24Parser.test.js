import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { decodeCsv } from './spreadsheet.js';
import { autoMap, ignoredKnownColumns, cafe24Date, cafe24Phone, CAFE24_ALIASES, IGNORE, mappingComplete, mappingToSave, missingRequired, orderProblem, rowsToOrders, splitDuplicates } from './cafe24Parser.js';
import { CAFE24_RAW_DETAIL, needsAddressCheck } from './orders.js';

// 화면의 [예시 파일 받기]와 같은 파일 (PRD 7-5 임시 양식, UTF-8 BOM)
const SAMPLE = fileURLToPath(new URL('../../public/samples/sample-cafe24-orders.csv', import.meta.url));
const csvRows = (text) => utils.sheet_to_json(read(text, { type: 'string', raw: true }).Sheets.Sheet1, { header: 1, raw: false, defval: '' }).map((r) => r.map((c) => String(c).trim()));
const sampleRows = () => csvRows(decodeCsv(new Uint8Array(readFileSync(SAMPLE)).buffer));

describe('카페24 파서 (PRD 7-5)', () => {
  const rows = sampleRows();
  const mapping = autoMap(rows[0]);
  const orders = rowsToOrders(rows, mapping, '2026-12-22');
  const byNo = (no) => orders.find((o) => o.cafe24OrderNo === no);

  it('임시 CSV 4줄 → 주문 3건', () => {
    expect(rows.length - 1).toBe(4);
    expect(missingRequired(mapping)).toEqual([]);
    expect(orders.map((o) => o.cafe24OrderNo)).toEqual(['20261219-0000101', '20261219-0000102', '20261219-0000103']);
  });

  it('다상품 주문: 상품마다 판매가 × 수량, 총 결제금액은 한 번만', () => {
    const two = byNo('20261219-0000102');
    expect(two.items).toEqual([
      { productId: '', name: '부사 사과', spec: '10kg 상품', price: 59000, qty: 1 },
      { productId: '', name: '배추 김치', spec: '3kg', price: 22000, qty: 1 },
    ]);
    expect(two.totalAmount).toBe(81000); // 81,000이 두 줄에 있어도 162,000이 아니다
    const jeju = byNo('20261219-0000103');
    expect(jeju.items[0]).toMatchObject({ price: 25000, qty: 2 });
    expect(jeju).toMatchObject({ shippingFee: 4000, totalAmount: 54000, deliveryMemo: '' });
  });

  it('이미 가져온 주문번호는 건너뛴다', () => {
    const { fresh, dup } = splitDuplicates(orders, [{ cafe24OrderNo: '20261219-0000102' }, { cafe24OrderNo: '' }]);
    expect(fresh.map((o) => o.cafe24OrderNo)).toEqual(['20261219-0000101', '20261219-0000103']);
    expect(dup).toHaveLength(1);
  });

  it('주문일시 → 한국 날짜, 연락처 정규화, 입금자명은 주문자 이름', () => {
    expect(byNo('20261219-0000101')).toMatchObject({ orderDate: '2026-12-19', buyerPhone: '010-0000-1001', payerName: '김테스트', receiverZip: '06236' });
    expect(cafe24Date('2026-12-19 08:12:33')).toBe('2026-12-19');
    expect(cafe24Date('2026.12.19 23:59')).toBe('2026-12-19');
    expect(cafe24Date('2026-12-19T15:30:00Z')).toBe('2026-12-20'); // UTC 15:30 = 한국 다음 날 00:30
    expect(cafe24Date('46010')).toBe('2025-12-19'); // 엑셀 날짜 숫자 (1899-12-30부터 46010일)
    expect(cafe24Date('')).toBe('');
    expect(cafe24Phone('1000001001')).toBe('010-0000-1001'); // 엑셀이 지운 앞자리 0
    expect(cafe24Phone('010 0000 1001')).toBe('010-0000-1001');
  });

  it('주소가 한 칸이면 기본주소에 넣고 상세주소는 "카페24 원본" → 주소 확인', () => {
    const one = byNo('20261219-0000101');
    expect(one.receiverAddress).toBe('서울특별시 강남구 테헤란로 100 101동 1001호');
    expect(one.receiverAddressDetail).toBe(CAFE24_RAW_DETAIL);
    expect(needsAddressCheck({ ...one, source: 'cafe24' })).toBe(true);
  });

  it('상세주소·입금자명 칸이 있으면 그 값을 쓴다', () => {
    const r = [
      ['주문번호', '주문자명', '주문자 휴대전화', '입금자명', '수령인', '수령인 휴대전화', '수령인 주소', '수령인 상세주소', '상품명', '수량', '판매가'],
      ['A1', '홍길동', '01011112222', '홍입금', '홍길동', '01011112222', '서울 중구 세종대로 110', '3층', '사과', '2', '10000'],
      ['A2', '김둘', '01033334444', '', '김둘', '01033334444', '서울 중구 세종대로 110', '', '배', '1', '5000'],
    ];
    const m = autoMap(r[0]);
    expect(m['입금자명']).toBe('payerName');
    expect(m['수령인 상세주소']).toBe('receiverAddressDetail');
    const [a, b] = rowsToOrders(r, m, '2026-12-22');
    expect(a).toMatchObject({ payerName: '홍입금', receiverAddress: '서울 중구 세종대로 110', receiverAddressDetail: '3층', totalAmount: 20000, orderDate: '2026-12-22' });
    expect(b).toMatchObject({ payerName: '김둘', receiverAddressDetail: '없음' });
    expect(needsAddressCheck({ ...a, source: 'cafe24' })).toBe(false);
  });

  it('칸 연결: 못 찾은 칸만 비워 두고, 저장한 연결이 있으면 다음엔 모두 정해진다', () => {
    const headers = ['주문 번호', '받는분', '결제수단', '주문자명', '주문자 휴대전화', '수령인 휴대전화', '수령인 우편번호', '수령인 주소(전체)', '상품명', '수량'];
    const first = autoMap(headers);
    expect(first['주문 번호']).toBe('cafe24OrderNo'); // 띄어쓰기는 무시
    expect(first['받는분']).toBe('');
    expect(first['결제수단']).toBe('');
    const chosen = { ...first, 받는분: 'receiverName' };
    const saved = mappingToSave(headers, chosen);
    expect(saved['결제수단']).toBe(IGNORE);
    const again = autoMap(headers, saved);
    expect(mappingComplete(headers, again)).toBe(true);
  });

  it('양식이 바뀌어도 별칭 사전만 고치면 된다', () => {
    const r = [['오더넘버', '주문자명', '주문자 휴대전화', '수령인', '수령인 휴대전화', '수령인 주소', '상품명', '수량'], ['X1', '가', '01011112222', '가', '01011112222', '주소', '사과', '1']];
    expect(autoMap(r[0])['오더넘버']).toBe('');
    CAFE24_ALIASES.cafe24OrderNo.push('오더넘버');
    try {
      expect(rowsToOrders(r, autoMap(r[0]), '2026-12-22')[0].cafe24OrderNo).toBe('X1');
    } finally {
      CAFE24_ALIASES.cafe24OrderNo.pop();
    }
  });

  it('0원 결제는 0원, 합계 줄은 건너뛴다', () => {
    const r = [
      ['주문번호', '주문자명', '주문자 휴대전화', '수령인', '수령인 휴대전화', '수령인 주소', '상품명', '수량', '판매가', '총 결제금액'],
      ['Z1', '가', '01011112222', '가', '01011112222', '주소', '사과', '1', '30000', '0'],
      ['합계', '', '', '', '', '', '', '1', '30000', '0'],
      ['Z2', '나', '01033334444', '나', '01033334444', '주소', '배', '1', '20000', ''],
    ];
    const list = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(list.map((o) => [o.cafe24OrderNo, o.totalAmount])).toEqual([['Z1', 0], ['Z2', 20000]]);
  });

  it('가져올 수 없는 주문을 알려 준다', () => {
    expect(orderProblem(byNo('20261219-0000101'))).toBe('');
    expect(orderProblem({ ...byNo('20261219-0000101'), buyerPhone: '123' })).toBe('주문자 연락처가 이상해요');
    expect(orderProblem({ ...byNo('20261219-0000101'), receiverZip: '' })).toContain('우편번호');
    expect(orderProblem({ ...byNo('20261219-0000101'), receiverZip: '1234' })).toContain('우편번호');
  });
});

describe('카페24 배송비 칸', () => {
  const head = ['주문번호', '주문자명', '주문자 휴대전화', '수령인', '수령인 휴대전화', '수령인 우편번호', '수령인 주소', '상품명', '수량', '판매가'];
  const line = (no, extra = []) => [no, '시험', '01000001001', '시험', '01000001001', '06236', '서울 강남구 1', '사과', '2', '10000', ...extra];

  it('배송비 칸이 없으면 0원, 총금액은 상품 합계', () => {
    const r = [head, line('A1')];
    const [o] = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(o).toMatchObject({ shippingFee: 0, totalAmount: 20000 });
  });

  it('배송비 칸이 비었으면 0원, 값이 있으면 그 값(쉼표·원 빼고)', () => {
    const r = [[...head, '배송비'], line('A1', ['']), line('A2', ['4,000원']), line('A3', ['-500'])];
    const [a, b, c] = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(a).toMatchObject({ shippingFee: 0, totalAmount: 20000 });
    expect(b).toMatchObject({ shippingFee: 4000, totalAmount: 24000 });
    expect(c.shippingFee).toBe(0);
    expect('feeSeen' in a).toBe(false);
  });

  it('같은 주문 여러 줄: 배송비는 한 번만, 첫 줄이 비면 처음 값이 있는 줄', () => {
    const r = [[...head, '배송료'], line('B1', ['']), line('B1', ['3000']), line('B1', ['3000'])];
    const [o] = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(o.items).toHaveLength(3);
    expect(o).toMatchObject({ shippingFee: 3000, totalAmount: 63000 });
  });

});

describe('카페24 배송비·결제금액 여러 줄, 예전 칸 연결', () => {
  const head = ['주문번호', '주문자명', '주문자 휴대전화', '수령인', '수령인 휴대전화', '수령인 우편번호', '수령인 주소', '상품명', '수량', '판매가', '배송비', '총 결제금액'];
  const line = (no, fee, amt) => [no, '시험', '01000001001', '시험', '01000001001', '06236', '서울 강남구 1', '사과', '1', '10000', fee, amt];

  it("첫 줄이 '-'이면 아래 줄의 배송비, 총 결제금액도 처음으로 숫자가 있는 줄", () => {
    const r = [head, line('C1', '-', ''), line('C1', '4,000', '21,000')];
    const [o] = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(o).toMatchObject({ shippingFee: 4000, totalAmount: 21000 });
  });

  it("'0'은 숫자라서 0원으로 정해지고, 결제금액 칸이 끝까지 비면 상품 합계 + 배송비", () => {
    const r = [head, line('C2', '0', ''), line('C2', '3000', '')];
    const [o] = rowsToOrders(r, autoMap(r[0]), '2026-12-22');
    expect(o).toMatchObject({ shippingFee: 0, totalAmount: 20000 });
  });

  it("'가져오지 않기'로 저장된 열이 지금 사전으로 알아볼 수 있으면 알려 준다", () => {
    const headers = ['주문번호', '배송료', '결제수단'];
    const m = autoMap(headers, { 배송료: IGNORE, 결제수단: IGNORE });
    expect(m['배송료']).toBe(IGNORE); // 저절로 바꾸지는 않는다
    expect(ignoredKnownColumns(headers, m)).toEqual([{ header: '배송료', field: 'shippingFee' }]);
  });
});
