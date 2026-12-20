import { digits, formatPhone } from './format.js';

/** 입력 중인 연락처를 010-1234-5678 형식으로 맞춘다 (format.js의 formatPhone) */
export const phoneFmt = formatPhone;

/** 연락처는 0으로 시작하는 숫자 9~11자리 (보안 규칙과 같은 기준) */
export function isValidPhone(s) {
  return /^0[0-9]{8,10}$/.test(digits(s));
}

export const PHONE_ERROR = '연락처는 숫자 10~11자리로 넣어 주세요';
