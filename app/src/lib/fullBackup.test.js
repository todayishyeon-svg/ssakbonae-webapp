import { describe, expect, it } from 'vitest';
import { CUSTOMER_COLUMNS } from './customerCsv.js';
import { ORDER_COLUMNS, fullBackupFileName, fullBackupSheets, itemsText } from './fullBackup.js';

const grades = [{ id: 'g-basic', name: '일반회원' }];
const customers = [{ name: '김영희', phoneDigits: '01012345678', zipcode: '06236', address: '서울', addressDetail: '101호', gradeId: 'g-basic', registeredAt: '2026-12-01', totalAmount: 125000, orderCount: 3 }];
const products = [
  { name: '배', spec: '7.5kg', price: 45000, active: false },
  { name: '부사사과', spec: '5kg', price: 70000, active: true },
];
const orders = [
  { orderDate: '2026-12-20', buyerName: '김영희', buyerPhone: '01012345678', receiverName: '박', receiverPhone: '0212345678', receiverZip: '06236', receiverAddress: '서울', receiverAddressDetail: '1층', items: [{ name: '부사사과', spec: '5kg', price: 30000, qty: 2 }], shippingFee: 4000, totalAmount: 64000, payerName: '김영희', paid: true, paidAt: '2026-12-21', shipStatus: 'sent', courierName: 'CJ대한통운', trackingNo: '123', shippedAt: { toMillis: () => Date.UTC(2026, 11, 21, 16) }, source: 'manual' },
  { orderDate: '2026-12-22', buyerName: '이', items: [], shippingFee: 0, totalAmount: 0, paid: false, shipStatus: 'unsent', source: 'cafe24', cafe24OrderNo: 'C-1' },
];

describe('전체 백업 .xlsx', () => {
  const s = fullBackupSheets({ customers, products, orders, grades });

  it('시트 3개: 고객·상품·주문', () => {
    expect(Object.keys(s)).toEqual(['고객', '상품', '주문']);
  });
  it('고객 시트는 고객 CSV와 같은 열, 연락처는 글자·누적값은 숫자', () => {
    expect(s.고객[0]).toEqual(CUSTOMER_COLUMNS);
    expect(s.고객[1]).toEqual(['김영희', '010-1234-5678', '06236', '서울', '101호', '일반회원', '2026-12-01', '', 125000, 3]);
  });
  it('상품: 판매중 먼저', () => {
    expect(s.상품.slice(1).map((r) => [r[0], r[3]])).toEqual([['부사사과', '판매중'], ['배', '판매중지']]);
  });
  it('주문: 최근 날짜 먼저, 상품 글자·금액·상태, 발송일은 한국 날짜', () => {
    expect(s.주문[0]).toEqual(ORDER_COLUMNS);
    expect(s.주문[1][0]).toBe('2026-12-22');
    expect(s.주문[1][14]).toBe('미입금');
    expect(s.주문[1][20]).toBe('카페24');
    const r = s.주문[2];
    expect(r[4]).toBe('02-1234-5678');
    expect(r[9]).toBe('부사사과 5kg × 2');
    expect([r[10], r[11], r[12]]).toEqual([60000, 4000, 64000]);
    expect([r[14], r[15], r[16], r[19]]).toEqual(['입금', '2026-12-21', '발송완료', '2026-12-22']);
  });
  it('상품 여러 개, 파일 이름', () => {
    expect(itemsText([{ name: '사과', qty: 1 }, { name: '배', spec: '3kg', qty: 3 }])).toBe('사과 × 1, 배 3kg × 3');
    expect(fullBackupFileName('2026-12-22')).toBe('싹보내_전체백업_20261222.xlsx');
  });
  it('빈 데이터도 머리 줄은 있다', () => {
    const e = fullBackupSheets({});
    expect(e.고객.length + e.상품.length + e.주문.length).toBe(3);
  });
});
