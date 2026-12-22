import { describe, expect, it, vi } from 'vitest';

// 저장소(Firestore)는 이 테스트에서 쓰지 않는다: 순수 함수만 검사
vi.mock('../../data/orderStore.js', () => ({ saveOrder: vi.fn(), deleteOrders: vi.fn() }));
const { makeCloneDraft, cloneOrderDoc, validateCloneReceiver, KEEP } = await import('./cloneOrder.js');

const src = {
  id: 'o-src',
  customerId: 'c1',
  buyerName: '김영희',
  buyerPhone: '010-1234-5678',
  receiverName: '박철수',
  receiverPhone: '010-2222-3333',
  receiverZip: '12345',
  receiverAddress: '서울 어딘가 1',
  receiverAddressDetail: '101호',
  deliveryMemo: '문 앞',
  items: [{ productId: 'p1', name: '사과', spec: '5kg', price: 30000, qty: 2, extra: { box: '선물' } }],
  shippingFee: 4000,
  totalAmount: 64000,
  orderDate: '2026-12-01',
  shipStatus: 'sent',
  shippedAt: '2026-12-02',
  paid: true,
  paidAt: '2026-12-01',
  courierId: 'cr-cj',
  courierName: 'CJ대한통운',
  trackingNo: '601234567890',
  source: 'cafe24',
  cafe24OrderNo: '20261201-0001',
  payerName: '김입금',
};

describe('주문 복제 (PRD 7-10)', () => {
  it('복제본 items를 바꿔도 원본은 그대로예요', () => {
    const before = structuredClone(src);
    const d = makeCloneDraft(src, '2026-12-22');
    d.items[0].qty = 9;
    d.items[0].extra.box = '일반';
    d.items.push({ name: '배', price: 1, qty: 1 });
    const doc = cloneOrderDoc(d, { receiverName: '가', receiverPhone: '01011112222', receiverZip: '1', receiverAddress: 'a', receiverAddressDetail: 'b' });
    doc.items[0].qty = 1;
    expect(src).toEqual(before);
    expect(d.items[0].qty).toBe(9); // 문서를 만들 때도 초안을 깊은 복사한다
  });

  it('주문자·상품·배송비·총금액만 가져오고 나머지는 처음 값이에요', () => {
    const d = makeCloneDraft(src, '2026-12-22');
    for (const k of KEEP) expect(d[k]).toEqual(src[k]);
    expect(d.items).not.toBe(src.items);
    expect(d).toMatchObject({
      receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '', deliveryMemo: '',
      orderDate: '2026-12-22', shipStatus: 'unsent', shippedAt: null, paid: false, paidAt: null,
      courierId: '', courierName: '', trackingNo: '', source: 'manual', cafe24OrderNo: '',
      payerName: '김입금', copiedFrom: 'o-src',
    });
    expect(makeCloneDraft({ ...src, payerName: '' }).payerName).toBe('김영희'); // 입금자명이 없으면 주문자 이름
    expect(makeCloneDraft({ id: 'x', buyerName: '나' })).toMatchObject({ customerId: '', items: [], shippingFee: 0, totalAmount: 0 });
  });

  it('받는 사람·입금 여부를 넣어 저장할 문서를 만들어요', () => {
    const d = makeCloneDraft(src, '2026-12-22');
    const doc = cloneOrderDoc(d, { receiverName: ' 이민수 ', receiverPhone: '01055556666', receiverZip: '06236', receiverAddress: '서울 강남구 테헤란로 152', receiverAddressDetail: ' 3층 ', deliveryMemo: '' }, { paid: true, payerName: '' });
    expect(doc).toMatchObject({ receiverName: '이민수', receiverPhone: '010-5555-6666', receiverAddressDetail: '3층', paid: true, payerName: '김영희', totalAmount: 64000, copiedFrom: 'o-src', shipStatus: 'unsent' });
    expect(doc.searchText).toContain('이민수');
    expect(doc.searchText).toContain('01055556666');
  });

  it('받는 사람 칸을 검사해요', () => {
    const e = validateCloneReceiver({ receiverName: '', receiverPhone: '0101', receiverZip: '', receiverAddress: '', receiverAddressDetail: '' }, '');
    expect(Object.keys(e).sort()).toEqual(['payerName', 'receiverAddress', 'receiverAddressDetail', 'receiverName', 'receiverPhone']);
    expect(validateCloneReceiver({ receiverName: '가', receiverPhone: '010-1111-2222', receiverZip: '06236', receiverAddress: 'a', receiverAddressDetail: '없음' }, '나')).toEqual({});
    expect(validateCloneReceiver({ receiverName: '가', receiverPhone: '010-1111-2222', receiverZip: '1', receiverAddress: 'a', receiverAddressDetail: '없음' }, '나').receiverAddress).toContain('우편번호');
  });
});
