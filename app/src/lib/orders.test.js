import { describe, expect, it } from 'vitest';
import { courierOptions, customerDeltas, feeText, feeValue, lastOrderDateAfter, needsAddressCheck, toOrderDoc, validateOrderForm } from './orders.js';
import { orderRangeQuery } from '../features/orders/useOrderList.js';

const form = (patch = {}) => ({
  customerId: '', buyerName: '김영희', buyerPhone: '01012345678', buyerZip: '06236', buyerAddress: '서울 강남구 테헤란로 1', buyerAddressDetail: '101호',
  sameAsBuyer: true, receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '',
  deliveryMemo: ' 문 앞 ', items: [{ productId: 'p1', name: '사과', spec: '5kg', price: 30000, qty: 2 }], shippingFee: '4,000', orderDate: '2026-12-22', payerName: '김영희', paid: false, ...patch,
});

describe('주문 저장', () => {
  it('toOrderDoc: 주문자와 같으면 받는 사람·주소를 주문자 값으로, 총금액 = 상품 합계 + 배송비', () => {
    const d = toOrderDoc(form(), 'c1');
    expect(d).toMatchObject({ customerId: 'c1', buyerPhone: '010-1234-5678', receiverName: '김영희', receiverPhone: '010-1234-5678', receiverZip: '06236', receiverAddressDetail: '101호', deliveryMemo: '문 앞', shippingFee: 4000, totalAmount: 64000, payerName: '김영희' });
    expect(d.items[0]).toEqual({ productId: 'p1', name: '사과', spec: '5kg', price: 30000, qty: 2 });
    expect(d.searchText).toContain('01012345678');
  });

  it('validateOrderForm: 필수 칸, 받는 사람 주소 3칸, 입금자명 1~20자', () => {
    expect(validateOrderForm(form())).toEqual({});
    const e = validateOrderForm(form({ buyerName: '', buyerZip: '', buyerAddress: '', items: [], payerName: '가'.repeat(21) }));
    expect(Object.keys(e).sort()).toEqual(['buyerAddress', 'buyerName', 'items', 'payerName']);
    expect(e.buyerAddress).toContain('주문자 주소가 없어요');
    const r = validateOrderForm(form({ sameAsBuyer: false, receiverName: '박', receiverPhone: '0101', receiverZip: '06236', receiverAddress: '주소', receiverAddressDetail: ' ' }));
    // 우편번호는 보안 규칙과 같이 숫자 5자리만
    expect(validateOrderForm(form({ buyerZip: '1234' })).buyerAddress).toContain('우편번호가 이상해요');
    expect(validateOrderForm(form({ buyerZip: 6236 })).buyerAddress).toContain('우편번호가 이상해요');
    expect(validateOrderForm(form({ buyerAddress: '   ' })).buyerAddress).toBeTruthy();
    expect(Object.keys(r).sort()).toEqual(['receiverAddressDetail', 'receiverPhone']);
  });

  it('customerDeltas: 새 주문은 더하고, 수정은 차이만, 고객이 바뀌면 옛 고객은 빼고 새 고객은 더한다', () => {
    expect(customerDeltas([], [{ customerId: 'a', totalAmount: 5000 }])).toEqual({ a: { totalAmount: 5000, orderCount: 1 } });
    expect(customerDeltas([{ customerId: 'a', totalAmount: 5000 }], [{ customerId: 'a', totalAmount: 7000 }])).toEqual({ a: { totalAmount: 2000, orderCount: 0 } });
    expect(customerDeltas([{ customerId: 'a', totalAmount: 5000 }], [{ customerId: 'b', totalAmount: 5000 }])).toEqual({ a: { totalAmount: -5000, orderCount: -1 }, b: { totalAmount: 5000, orderCount: 1 } });
    expect(customerDeltas([{ customerId: '', totalAmount: 5000 }], [])).toEqual({});
  });

  it('lastOrderDateAfter: 지운 주문을 빼고 새 주문을 더해 가장 늦은 날', () => {
    const orders = [{ id: '1', customerId: 'a', orderDate: '2026-12-01' }, { id: '2', customerId: 'a', orderDate: '2026-12-20' }, { id: '3', customerId: 'b', orderDate: '2026-12-25' }];
    expect(lastOrderDateAfter(orders, 'a')).toBe('2026-12-20');
    expect(lastOrderDateAfter(orders, 'a', ['2'])).toBe('2026-12-01');
    expect(lastOrderDateAfter(orders, 'a', ['1', '2'])).toBe('');
    expect(lastOrderDateAfter(orders, 'a', ['2'], [{ id: '2', customerId: 'a', orderDate: '2026-12-05' }])).toBe('2026-12-05');
  });

  it('주소 확인·택배사 순서·기간 쿼리', () => {
    expect(needsAddressCheck({ source: 'cafe24', receiverAddressDetail: '카페24 원본' })).toBe(true);
    expect(needsAddressCheck({ source: 'manual', receiverAddressDetail: '카페24 원본' })).toBe(false);
    const cs = [{ id: 'a', order: 0, active: true }, { id: 'b', order: 1, active: true, isDefault: true }, { id: 'c', order: 2, active: false }];
    expect(courierOptions(cs).map((c) => c.id)).toEqual(['b', 'a']);
    expect(courierOptions(cs, 'c').map((c) => c.id)).toEqual(['b', 'a', 'c']);
    expect(orderRangeQuery('2026-12-01', '2026-12-31')).toEqual({ col: 'orders', where: [['orderDate', '>=', '2026-12-01'], ['orderDate', '<=', '2026-12-31']], orderBy: [['orderDate', 'desc']] });
    expect(orderRangeQuery('0000-00-00', '9999-12-31').where).toEqual([]);
  });
});



describe('배송비', () => {
  it('빈칸·0은 0원(무료배송), 쉼표는 빼고 0 이상 정수', () => {
    expect(feeValue('')).toBe(0);
    expect(feeValue(undefined)).toBe(0);
    expect(feeValue('4,000')).toBe(4000);
    expect(feeValue(3500)).toBe(3500);
    expect(feeValue('-300')).toBe(0);
    expect(feeValue(-300)).toBe(0);
    expect(feeValue('3,500.5')).toBe(3500);
    expect(feeValue(3500.4)).toBe(3500);
    expect(feeValue('0')).toBe(0);
  });
  it('0원이면 무료배송, 아니면 배송비 4,000원', () => {
    expect(feeText(0)).toBe('무료배송');
    expect(feeText(undefined)).toBe('무료배송');
    expect(feeText(4000)).toBe('배송비 4,000원');
  });
  it('빈칸으로 저장하면 배송비 0, 총금액 = 상품 합계', () => {
    const d = toOrderDoc(form({ shippingFee: '' }), 'c1');
    expect(d).toMatchObject({ shippingFee: 0, totalAmount: 60000 });
  });
  it('수정에서 배송비를 바꾸면 고객 누적액은 차이만큼', () => {
    const before = [{ customerId: 'c1', totalAmount: 64000 }];
    const after = [{ customerId: 'c1', totalAmount: 60000 }];
    expect(customerDeltas(before, after)).toEqual({ c1: { totalAmount: -4000, orderCount: 0 } });
  });
});
