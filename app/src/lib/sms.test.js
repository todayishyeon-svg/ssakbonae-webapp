import { afterEach, describe, expect, it, vi } from 'vitest';
import { canOpenSms, fill, fillTemplate, sendSms, smsCopyText, smsHref, TEMPLATE_TOKENS } from './sms.js';
import { SLOT, slotCount, trackingLink, validateCourier } from './tracking.js';

const setUA = (userAgent, extra = {}) => vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0, ...extra });
afterEach(() => vi.unstubAllGlobals());

describe('fill · fillTemplate', () => {
  it('한글 치환어를 바꾸고, 모르는 치환어는 그대로 둔다', () => {
    expect(fill('{주문자}님 {없는말}', { 주문자: '김영희' })).toBe('김영희님 {없는말}');
  });
  it('7개 치환어를 모두 채운다 ({입금자명} 포함)', () => {
    const cj = { name: 'CJ대한통운', trackingUrl: `https://t.example/?no=${SLOT}` };
    const o = { buyerName: '김영희', payerName: '박철수', trackingNo: '1234-5678-9012', courierName: 'CJ대한통운', totalAmount: 45000 };
    expect(TEMPLATE_TOKENS).toHaveLength(7);
    expect(fillTemplate(TEMPLATE_TOKENS.join('|'), o, cj, { farmName: '햇살농원' })).toBe('김영희|햇살농원|CJ대한통운|1234-5678-9012|https://t.example/?no=123456789012|45,000|박철수');
  });
  it('입금자명이 없으면 주문자 이름을 쓴다', () => {
    expect(fillTemplate('{입금자명}', { buyerName: '김영희', totalAmount: 0 })).toBe('김영희');
  });
});

describe('PC는 문자 대신 복사', () => {
  it('안드로이드·아이폰은 문자앱, PC는 아님', () => {
    setUA('Mozilla/5.0 (Linux; Android 14)');
    expect(canOpenSms()).toBe(true);
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    expect(canOpenSms()).toBe(true);
    expect(smsHref('010-1234-5678', '안녕')).toBe('sms:01012345678&body=%EC%95%88%EB%85%95');
    setUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
    expect(canOpenSms()).toBe(false);
  });
  it('PC에서 sendSms는 연락처와 내용을 복사하고 알려 준다', async () => {
    const writeText = vi.fn().mockResolvedValue();
    setUA('Mozilla/5.0 (Windows NT 10.0)', { clipboard: { writeText } });
    const toast = vi.fn();
    expect(await sendSms('01012345678', '발송했어요', toast)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('받는 사람: 010-1234-5678\n\n발송했어요');
    expect(toast.mock.calls[0]).toEqual([expect.stringContaining('문자 내용을 복사했어요'), 'copied']);
  });
  it('복사가 막히면 failed와 안내 문구', async () => {
    setUA('Mozilla/5.0 (Windows NT 10.0)', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    const toast = vi.fn();
    expect(await sendSms('01012345678', '내용', toast)).toBe('failed');
    expect(toast.mock.calls[0]).toEqual([expect.stringContaining('복사하지 못했어요'), 'failed']);
  });
  it('복사할 글: 연락처가 없으면 내용만', () => {
    expect(smsCopyText('', '내용')).toBe('내용');
  });
});

describe('택배사 검사 (PRD 7-7)', () => {
  const ok = { name: '경동택배', homepageUrl: 'https://kdexp.com' };
  it('이름·홈페이지는 필수, 홈페이지는 https://', () => {
    expect(validateCourier({ name: '', homepageUrl: 'https://' })).toMatchObject({ name: expect.any(String), homepageUrl: expect.any(String) });
    expect(validateCourier({ ...ok, homepageUrl: 'http://kdexp.com' }).homepageUrl).toBeTruthy();
    expect(validateCourier(ok)).toEqual({});
  });
  it('조회 주소는 선택, 넣으면 {운송장번호}가 정확히 1번', () => {
    expect(validateCourier({ ...ok, trackingUrl: `https://kdexp.com/t?no=${SLOT}` })).toEqual({});
    expect(validateCourier({ ...ok, trackingUrl: 'https://kdexp.com/t?no=' }).trackingUrl).toContain('적어 주세요');
    expect(validateCourier({ ...ok, trackingUrl: `https://kdexp.com/${SLOT}/${SLOT}` }).trackingUrl).toContain('한 번만');
    expect(validateCourier({ ...ok, trackingUrl: `http://kdexp.com/${SLOT}` }).trackingUrl).toContain('https://');
    expect(slotCount(`a${SLOT}b${SLOT}`)).toBe(2);
  });
  it('trackingLink는 숫자만 넣는다', () => {
    expect(trackingLink({ trackingUrl: `https://x.example/${SLOT}` }, '1234-5678').url).toBe('https://x.example/12345678');
  });
  it('농가명을 안 적었으면 \'저희 농장\'으로 채운다', () => {
    expect(fillTemplate('{주문자}님, {농가명}입니다.', { buyerName: '김영희' }, null, '')).toBe('김영희님, 저희 농장입니다.');
    expect(fillTemplate('{농가명}', {}, null, { farmName: '  ' })).toBe('저희 농장');
  });
  it('치환어 뒤 조사를 채운 말에 맞춘다', () => {
    expect(fillTemplate('{택배사}로 보냈어요', { courierName: 'CJ대한통운' })).toBe('CJ대한통운으로 보냈어요');
    expect(fillTemplate('{택배사}로 보냈어요', { courierName: '로젠택배' })).toBe('로젠택배로 보냈어요');
    expect(fillTemplate('{택배사}으로', { courierName: '한진택배' })).toBe('한진택배로');
    expect(fillTemplate('{주문자}님, {농가명}입니다', { buyerName: '김영희' }, null, '싹보내')).toBe('김영희님, 싹보내입니다');
    expect(fillTemplate('{택배사}로', { courierName: 'CJ' })).toBe('CJ로');
  });
});
