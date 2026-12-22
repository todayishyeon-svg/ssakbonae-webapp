import { describe, expect, it } from 'vitest';
import { compare, dashboard, deltaText, periodRange, periodText, prevRange, summarize } from './stats.js';

const o = (over) => ({ orderDate: '2026-12-22', totalAmount: 10000, shipStatus: 'unsent', paid: false, buyerName: '가', buyerPhone: '010-0000-0001', customerId: '', ...over });

describe('기간 (DSH-01, 한국 날짜 기준, 주는 월요일 시작)', () => {
  it('오늘·이번 주·이번 달', () => {
    expect(periodRange('today', '2026-12-22')).toEqual(['2026-12-22', '2026-12-22']);
    expect(periodRange('week', '2026-12-22')).toEqual(['2026-12-21', '2026-12-27']); // 화요일 → 월~일
    expect(periodRange('month', '2026-12-22')).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('월요일·일요일 경계: 월요일은 그 주의 첫날, 일요일은 그 주의 끝날', () => {
    expect(periodRange('week', '2026-12-21')).toEqual(['2026-12-21', '2026-12-27']); // 월요일
    expect(periodRange('week', '2026-12-27')).toEqual(['2026-12-21', '2026-12-27']); // 일요일
    expect(periodRange('week', '2026-12-28')).toEqual(['2026-12-28', '2027-01-03']); // 해를 넘는 주
  });

  it('월말 경계: 2월·윤년·31일', () => {
    expect(periodRange('month', '2027-02-28')).toEqual(['2027-02-01', '2027-02-28']);
    expect(periodRange('month', '2028-02-29')).toEqual(['2028-02-01', '2028-02-29']);
    expect(periodRange('month', '2026-12-31')).toEqual(['2026-12-01', '2026-12-31']);
    expect(periodRange('month', '2027-01-01')).toEqual(['2027-01-01', '2027-01-31']);
  });

  it('이전 기간: 어제, 지난주 월~일, 지난달 1일~말일', () => {
    expect(prevRange('today', '2027-01-01')).toEqual(['2026-12-31', '2026-12-31']);
    expect(prevRange('week', '2026-12-21')).toEqual(['2026-12-14', '2026-12-20']);
    expect(prevRange('month', '2027-03-31')).toEqual(['2027-02-01', '2027-02-28']); // 3월 31일 → 2월 (31일 없음)
    expect(prevRange('month', '2027-01-15')).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('기간 표시', () => {
    expect(periodText('week', '2026-12-17')).toBe('12월 14일(월) ~ 12월 20일(일)');
    expect(periodText('today', '2026-12-22')).toBe('12월 22일(화)');
  });
});

describe('summarize (PRD 7-8)', () => {
  it('건수·판매금액·발송·입금 합계', () => {
    const s = summarize([
      o({ totalAmount: 35000, paid: true, shipStatus: 'sent' }),
      o({ totalAmount: 1234000 }),
      o({ totalAmount: 81000, paid: true }),
    ]);
    expect(s).toMatchObject({ count: 3, sales: 1350000, unsent: 2, sent: 1, unpaidAmt: 1234000, unpaidCnt: 1, paidAmt: 116000, paidCnt: 2 });
  });

  it('우수고객 TOP 10: 기간 안 구매금액 순, 고객 id 또는 연락처로 묶기, 10명까지', () => {
    const list = [
      ...Array.from({ length: 12 }, (_, i) => o({ customerId: `c${i}`, buyerName: `고객${i}`, totalAmount: (i + 1) * 1000 })),
      o({ customerId: 'c0', buyerName: '고객0', totalAmount: 50000 }), // c0 합계 51,000 → 1등
      o({ buyerName: '비회원', buyerPhone: '010-9999-0000', totalAmount: 6000 }),
      o({ buyerName: '비회원', buyerPhone: '01099990000', totalAmount: 6000 }), // 연락처 모양이 달라도 같은 분 → 12,000
    ];
    const top = summarize(list).topCustomers;
    expect(top).toHaveLength(10);
    expect(top[0]).toMatchObject({ customerId: 'c0', count: 2, amount: 51000 });
    expect(top.map((t) => t.amount)).toEqual([51000, 12000, 12000, 11000, 10000, 9000, 8000, 7000, 6000, 5000]);
    expect(top.slice(1, 3).map((t) => t.name)).toEqual(['비회원', '고객11']); // 같은 금액이면 건수 많은 순
  });

  it('주문이 없으면 모두 0', () => {
    expect(summarize([])).toMatchObject({ count: 0, sales: 0, topCustomers: [] });
  });
});

describe('이전 기간 대비 (DSH-07)', () => {
  it('이번 주와 지난주를 나눠 차이를 낸다', () => {
    const orders = [o({ orderDate: '2026-12-21' }), o({ orderDate: '2026-12-27', paid: true }), o({ orderDate: '2026-12-20', totalAmount: 50000 }), o({ orderDate: '2026-12-13' })];
    const d = dashboard(orders, 'week', '2026-12-22');
    expect(d.cur.count).toBe(2);
    expect(d.prev.count).toBe(1); // 12-13은 지지난주라 빠진다
    expect(d.delta).toMatchObject({ count: 1, sales: -30000, paidCnt: 1 });
    expect(compare(d.cur, d.cur).count).toBe(0);
  });

  it('증감 문장', () => {
    expect(deltaText(3, '건', 'today')).toBe('어제보다 +3건');
    expect(deltaText(-30000, '원', 'week')).toBe('지난주보다 -30,000원');
    expect(deltaText(0, '건', 'month')).toBe('지난달과 같아요');
    expect(deltaText(0, '건', 'today')).toBe('어제와 같아요');
  });
});
