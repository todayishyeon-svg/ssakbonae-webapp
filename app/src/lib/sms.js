import { digits, won } from './format.js';
import { trackingLink } from './tracking.js';

export const TEMPLATE_TOKENS = ['{주문자}', '{농가명}', '{택배사}', '{운송장번호}', '{조회링크}', '{금액}'];

const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

/** 휴대폰 기본 문자앱 링크 (안드로이드 '?body=', 아이폰 '&body=') */
export function smsHref(phone, body = '') {
  const to = digits(phone);
  if (!body) return `sms:${to}`;
  return `sms:${to}${isIOS() ? '&' : '?'}body=${encodeURIComponent(body)}`;
}
export function telHref(phone) {
  return `tel:${digits(phone)}`;
}

/** 문자 템플릿 치환. farm = 설정의 농가 정보({농가명}) */
export function fillTemplate(tpl, order, courier, farm) {
  const link = courier && order.trackingNo ? trackingLink(courier, order.trackingNo).url : '';
  const map = {
    주문자: order.buyerName,
    농가명: farm?.name || '',
    택배사: order.courierName || courier?.name || '택배',
    운송장번호: order.trackingNo || '',
    조회링크: link,
    금액: won(order.totalAmount),
  };
  return (tpl || '').replace(/\{([^}]+)\}/g, (m, k) => (k in map ? map[k] : m));
}
