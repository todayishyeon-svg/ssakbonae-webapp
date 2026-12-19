import { digits } from './format.js';

/** 입력 중인 연락처를 010-1234-5678 형식으로 맞춘다 */
export function phoneFmt(s) {
  const d = digits(s).slice(0, 11);
  if (d.length < 4) return d;
  if (d.startsWith('02')) {
    if (d.length < 6) return `02-${d.slice(2)}`;
    if (d.length <= 9) return `02-${d.slice(2, 5)}-${d.slice(5)}`;
    return `02-${d.slice(2, 6)}-${d.slice(6, 10)}`;
  }
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

/** 연락처는 0으로 시작하는 숫자 9~11자리 (보안 규칙과 같은 기준) */
export function isValidPhone(s) {
  return /^0[0-9]{8,10}$/.test(digits(s));
}

export const PHONE_ERROR = '연락처는 숫자 10~11자리로 넣어 주세요';
