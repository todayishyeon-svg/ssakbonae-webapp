import { describe, expect, it } from 'vitest';
import { authModeFromEnv, chooseSignInMode, redirectMarks, redirectOutcome } from './authMode.js';

const phone = { touch: true, mobileUa: true, canRedirect: true, redirectFailed: false };

describe('authModeFromEnv', () => {
  it('popup만 popup, 비었거나 다른 값은 auto', () => {
    expect(authModeFromEnv('popup')).toBe('popup');
    expect(authModeFromEnv(' POPUP ')).toBe('popup');
    expect(authModeFromEnv('')).toBe('auto');
    expect(authModeFromEnv(undefined)).toBe('auto');
    expect(authModeFromEnv('redirect')).toBe('auto');
  });
});

describe('chooseSignInMode', () => {
  it('휴대폰 + redirect 가능한 주소면 redirect', () => {
    expect(chooseSignInMode({ ...phone, envMode: 'auto' })).toBe('redirect');
  });
  it('VITE_AUTH_MODE=popup 이면 휴대폰도 popup', () => {
    expect(chooseSignInMode({ ...phone, envMode: 'popup' })).toBe('popup');
  });
  it('이 탭에서 redirect가 한 번 실패했으면 popup', () => {
    expect(chooseSignInMode({ ...phone, envMode: 'auto', redirectFailed: true })).toBe('popup');
  });
  it('PC이거나 앱 주소가 authDomain과 다르면 popup', () => {
    expect(chooseSignInMode({ ...phone, envMode: 'auto', touch: false, mobileUa: false })).toBe('popup');
    expect(chooseSignInMode({ ...phone, envMode: 'auto', canRedirect: false })).toBe('popup');
  });
});

describe('redirectOutcome', () => {
  it('redirect를 하지 않았으면 none', () => {
    expect(redirectOutcome({ pending: false, error: null, hasUser: false })).toBe('none');
    expect(redirectOutcome({ pending: false, error: null, hasUser: true })).toBe('none');
  });
  it('다녀와서 로그인됐으면 ok, 로그인 안 됐으면 failed', () => {
    expect(redirectOutcome({ pending: true, error: null, hasUser: true })).toBe('ok');
    expect(redirectOutcome({ pending: true, error: null, hasUser: false })).toBe('failed');
  });
  it('getRedirectResult 오류면 failed', () => {
    expect(redirectOutcome({ pending: true, error: { code: 'auth/network-request-failed' }, hasUser: false })).toBe('failed');
    expect(redirectOutcome({ pending: false, error: { code: 'auth/internal-error' }, hasUser: false })).toBe('failed');
  });
});

describe('redirectMarks', () => {
  it('sessionStorage를 못 써도 실패 표시를 메모리에 기억한다', () => {
    expect(redirectMarks.takePending()).toBe(false);
    redirectMarks.setFailed(true);
    expect(redirectMarks.failed()).toBe(true);
    redirectMarks.setFailed(false);
    expect(redirectMarks.failed()).toBe(false);
  });
});
