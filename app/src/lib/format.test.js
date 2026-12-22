import { describe, expect, it } from 'vitest';
import { formatPhone, formatWon, makeSearchText, onlyDigits, todayKST, toKSTDate } from './format.js';
import { toKoreanMessage } from './firebaseErrors.js';

describe('format.js', () => {
  it('onlyDigits: 숫자만 남긴다', () => {
    expect(onlyDigits('010-1234-5678')).toBe('01012345678');
    expect(onlyDigits(' 02) 345 6789 ')).toBe('023456789');
    expect(onlyDigits(null)).toBe('');
  });

  it('formatPhone: 휴대폰·서울·지역 번호 모양', () => {
    expect(formatPhone('01012345678')).toBe('010-1234-5678');
    expect(formatPhone('0311234567')).toBe('031-123-4567');
    expect(formatPhone('0212345678')).toBe('02-1234-5678');
    expect(formatPhone('023456789')).toBe('02-345-6789');
    expect(formatPhone('0101')).toBe('010-1'); // 입력 중
  });

  it('formatWon: 원 단위 정수, 만 단위로 줄이지 않는다', () => {
    expect(formatWon(45000)).toBe('45,000원');
    expect(formatWon(1234567)).toBe('1,234,567원');
    expect(formatWon('3000')).toBe('3,000원');
    expect(formatWon(1999.6)).toBe('2,000원');
    expect(formatWon(undefined)).toBe('0원');
  });

  it('todayKST: 한국 날짜는 UTC 15시에 바뀐다', () => {
    expect(todayKST(new Date('2026-12-20T14:59:59Z'))).toBe('2026-12-20');
    expect(todayKST(new Date('2026-12-20T15:00:00Z'))).toBe('2026-12-21');
    expect(todayKST(new Date('2026-12-31T15:30:00Z'))).toBe('2027-01-01');
  });

  it('toKSTDate: Date·밀리초·Timestamp·문자열', () => {
    const at = new Date('2026-03-01T16:00:00Z'); // 한국 3월 2일 새벽 1시
    expect(toKSTDate(at)).toBe('2026-03-02');
    expect(toKSTDate(at.getTime())).toBe('2026-03-02');
    expect(toKSTDate({ toMillis: () => at.getTime() })).toBe('2026-03-02');
    expect(toKSTDate('2026-03-02')).toBe('2026-03-02');
    expect(toKSTDate(null)).toBe('');
    expect(toKSTDate('아무 글')).toBe('');
  });

  it('makeSearchText: 빈 값은 빼고 소문자로 잇는다', () => {
    expect(makeSearchText('김영희', onlyDigits('010-1234-5678'), '서울시 강남구 ')).toBe('김영희 01012345678 서울시 강남구');
    expect(makeSearchText('Apple  Farm', '', null, undefined)).toBe('apple farm');
    expect(makeSearchText(['사과', '배'])).toBe('사과 배');
  });
});

describe('firebaseErrors.toKoreanMessage', () => {
  it('정해진 문구로 바꾼다', () => {
    expect(toKoreanMessage({ code: 'permission-denied' })).toBe('권한이 없거나 저장할 수 없는 내용이에요. 빠진 칸(우편번호·주소·이름 등)이 없는지 확인해 주세요. 그래도 안 되면 로그아웃한 뒤 다시 로그인해 주세요.');
    expect(toKoreanMessage({ code: 'unauthenticated' })).toBe('로그인이 풀렸어요. 다시 로그인해 주세요.');
    expect(toKoreanMessage({ code: 'unavailable' })).toBe('인터넷 연결이 불안정해요. 와이파이나 데이터를 확인해 주세요. 연결되면 자동으로 이어서 해요.');
    expect(toKoreanMessage({ code: 'deadline-exceeded' })).toBe('인터넷 연결이 불안정해요. 와이파이나 데이터를 확인해 주세요. 연결되면 자동으로 이어서 해요.');
    expect(toKoreanMessage({ code: 'resource-exhausted' })).toBe('오늘 사용량이 너무 많아요. 잠시 후 다시 시도해 주세요.');
    expect(toKoreanMessage({ code: 'not-found' })).toBe('찾는 정보가 없어요. 이미 삭제됐을 수 있어요.');
    expect(toKoreanMessage({ code: 'failed-precondition' })).toBe('자료를 준비하고 있어요. 잠시 후 다시 시도해 주세요.');
    expect(toKoreanMessage({ code: 'firestore/permission-denied' })).toMatch(/권한/);
    expect(toKoreanMessage({ code: 'auth/popup-blocked' })).toMatch(/팝업/);
    expect(toKoreanMessage({ code: 'auth/network-request-failed' })).toMatch(/인터넷/);
  });
  it('모르는 오류는 오류 코드를 함께 보여 준다', () => {
    expect(toKoreanMessage({ code: 'aborted' })).toBe('잠시 문제가 생겼어요. 다시 시도해 주세요. (오류 코드: aborted)');
    expect(toKoreanMessage(new TypeError('x'))).toBe('잠시 문제가 생겼어요. 다시 시도해 주세요. (오류 코드: TypeError)');
    expect(toKoreanMessage(new Error('저장할 수 없어요'))).toBe('저장할 수 없어요');
  });
});

import { josa } from './format.js';
describe('josa', () => {
  it('받침에 맞는 조사', () => {
    expect(josa('시험택배', '을/를')).toBe('시험택배를');
    expect(josa('로젠택배', '은/는')).toBe('로젠택배는');
    expect(josa('CJ대한통운', '을/를')).toBe('CJ대한통운을');
    expect(josa('정회원', '으로/로')).toBe('정회원으로');
    expect(josa('VIP', '을/를')).toBe('VIP을(를)');
  });
});

describe('authLost: 로그인이 풀린 오류만 골라 알린다', async () => {
  const { isAuthLost, reportIfAuthLost, AUTH_LOST_EVENT } = await import('./authLost.js');
  it('로그인 관련 코드만 true', () => {
    for (const code of ['unauthenticated', 'auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-disabled']) expect(isAuthLost({ code })).toBe(true);
    for (const code of ['permission-denied', 'unavailable', 'resource-exhausted', undefined]) expect(isAuthLost({ code })).toBe(false);
    expect(isAuthLost(null)).toBe(false);
  });
  it('해당할 때만 이벤트를 보낸다', () => {
    const seen = [];
    globalThis.window = globalThis.window || new EventTarget();
    const on = (e) => seen.push(e.detail.code);
    window.addEventListener(AUTH_LOST_EVENT, on);
    reportIfAuthLost({ code: 'permission-denied' });
    reportIfAuthLost({ code: 'unauthenticated' });
    window.removeEventListener(AUTH_LOST_EVENT, on);
    expect(seen).toEqual(['unauthenticated']);
  });
});
