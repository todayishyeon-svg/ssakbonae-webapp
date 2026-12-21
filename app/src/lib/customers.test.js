import { describe, expect, it } from 'vitest';
import { emptyCustomerForm, findDuplicatePhone, matchCustomer, sortCustomers, toCustomerDoc, validateCustomer } from './customers.js';

const form = { ...emptyCustomerForm('g-basic', '2026-12-21'), name: ' 김영희 ', phone: '010-1234-5678', address: '경북 청송군 사과길 27', addressDetail: '101호' };

describe('고객 문서 (PRD 7-1)', () => {
  it('phoneDigits·searchText를 만들고 새 고객은 누적값 0으로 시작한다', () => {
    const d = toCustomerDoc(form, { isNew: true });
    expect(d).toMatchObject({ name: '김영희', phone: '010-1234-5678', phoneDigits: '01012345678', gradeId: 'g-basic', registeredAt: '2026-12-21', totalAmount: 0, orderCount: 0, lastOrderDate: '' });
    expect(d.searchText).toBe('김영희 01012345678 경북 청송군 사과길 27 101호');
  });
  it('수정할 때는 누적값을 건드리지 않는다', () => {
    expect(toCustomerDoc(form, { isNew: false })).not.toHaveProperty('totalAmount');
  });
});

describe('검사', () => {
  it('이름·연락처(9~11자리)·등록일', () => {
    expect(validateCustomer({ ...form, name: '', phone: '' })).toMatchObject({ name: expect.any(String), phone: '연락처를 넣어 주세요' });
    expect(validateCustomer({ ...form, phone: '010-12' }).phone).toContain('9~11자리');
    expect(validateCustomer({ ...form, phone: '02-123-4567' })).toEqual({});
    expect(validateCustomer({ ...form, registeredAt: '' }).registeredAt).toBeTruthy();
  });
  it('같은 연락처 고객을 찾는다 (자기 자신은 빼고)', () => {
    const list = [{ id: 'a', name: '김영희', phoneDigits: '01012345678' }];
    expect(findDuplicatePhone(list, '010-1234-5678')?.id).toBe('a');
    expect(findDuplicatePhone(list, '010-1234-5678', 'a')).toBeNull();
  });
});

describe('검색 (PRD 7-4)', () => {
  const c = { name: '김영희', phoneDigits: '01012345678', address: '경북 청송군 사과길 27', addressDetail: '101호', searchText: '김영희 01012345678 경북 청송군 사과길 27 101호' };
  it('이름·주소·연락처 숫자', () => {
    expect(matchCustomer(c, '영희')).toBe(true);
    expect(matchCustomer(c, '청송')).toBe(true);
    expect(matchCustomer(c, '5678')).toBe(true);
    expect(matchCustomer(c, '1234-5678')).toBe(true);
    expect(matchCustomer(c, '9999')).toBe(false);
    expect(matchCustomer(c, '101')).toBe(true); // 동호수
    expect(matchCustomer(c, '27')).toBe(true); // 번지
    expect(matchCustomer(c, '')).toBe(true);
  });
});

describe('정렬', () => {
  const list = [
    { id: '1', name: '나', registeredAt: '2026-01-02', totalAmount: 100 },
    { id: '2', name: '가', registeredAt: '2026-03-01', totalAmount: 50 },
    { id: '3', name: '다', registeredAt: '2025-12-31', totalAmount: 900 },
  ];
  it('이름순 / 최근 등록순 / 누적 구매액순', () => {
    expect(sortCustomers(list, 'name').map((c) => c.id)).toEqual(['2', '1', '3']);
    expect(sortCustomers(list, 'recent').map((c) => c.id)).toEqual(['2', '1', '3']);
    expect(sortCustomers(list, 'amount').map((c) => c.id)).toEqual(['3', '1', '2']);
  });
});
