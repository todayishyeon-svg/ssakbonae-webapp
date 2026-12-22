// 문자·전화 (PRD 7-7). 휴대폰은 기본 문자앱을 열고, PC는 문자앱이 없으니 문자 내용을 복사한다.
import { digits, formatPhone, josa, won } from './format.js';
import { trackingLink } from './tracking.js';

/** 문자 템플릿에 넣을 수 있는 치환어 (S13 문자 템플릿 버튼 순서) */
export const TEMPLATE_TOKENS = ['{주문자}', '{농가명}', '{택배사}', '{운송장번호}', '{조회링크}', '{금액}', '{입금자명}'];

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');
const isIOS = () => /iPhone|iPad|iPod/i.test(ua()) || (/Macintosh/.test(ua()) && navigator.maxTouchPoints > 1);

/** 이 기기에 문자앱이 있는지: 안드로이드·아이폰·아이패드만 true. PC는 false라서 복사로 바꾼다 */
export function canOpenSms() {
  return /Android|iPhone|iPad|iPod/i.test(ua()) || isIOS();
}

/** 휴대폰 기본 문자앱 링크 (안드로이드 '?body=', 아이폰 '&body=') */
export function smsHref(phone, body = '') {
  const to = digits(phone);
  if (!body) return `sms:${to}`;
  return `sms:${to}${isIOS() ? '&' : '?'}body=${encodeURIComponent(body)}`;
}
export function telHref(phone) {
  return `tel:${digits(phone)}`;
}

/** 기본 문자앱 열기 (PRD 7-7 openSms) */
export function openSms(phone, body) {
  window.location.href = smsHref(phone, body);
}

/** PC에서 붙여넣을 문자 내용: 받는 사람 연락처 + 내용 */
export function smsCopyText(phone, body) {
  const to = formatPhone(phone);
  return [to && `받는 사람: ${to}`, body].filter(Boolean).join('\n\n');
}

/**
 * [문자] 버튼이 부르는 함수. 휴대폰이면 문자앱을 열고, PC면 연락처와 내용을 복사한다.
 * toast(msg, result)는 복사 결과를 알릴 때 쓴다(result: 'copied' | 'failed'). 돌려주는 값: 'opened' | 'copied' | 'failed'
 */
export async function sendSms(phone, body, toast) {
  if (canOpenSms()) {
    openSms(phone, body);
    return 'opened';
  }
  try {
    await navigator.clipboard.writeText(smsCopyText(phone, body));
    toast?.(body ? '문자 내용을 복사했어요. 휴대폰 문자나 카카오톡에 붙여넣어 보내 주세요.' : '연락처를 복사했어요. 휴대폰 문자나 카카오톡에 붙여넣어 주세요.', 'copied');
    return 'copied';
  } catch {
    toast?.('복사하지 못했어요. 브라우저가 복사를 막았을 수 있어요. 휴대폰에서 [문자]를 눌러 주세요.', 'failed');
    return 'failed';
  }
}

/** 치환어 채우기 (PRD 7-7 fill). 한글 이름도 되도록 중괄호 안 아무 글자나 받는다. 모르는 치환어는 그대로 둔다 */
// 치환어 바로 뒤의 조사는 채운 말에 맞춘다: "{택배사}로" → "CJ대한통운으로", "{주문자}를" → "김영희를"
// ('이/가'는 "이에요"와 헷갈려서 바꾸지 않는다. 채운 말이 한글로 끝나지 않으면 그대로 둔다)
const PARTICLES = { 으로: '으로/로', 로: '으로/로', 을: '을/를', 를: '을/를', 은: '은/는', 는: '은/는', 과: '과/와', 와: '과/와' };
export const fill = (tpl, values) =>
  (tpl || '').replace(/\{([^{}]+)\}(으로|로|을|를|은|는|과|와)?/g, (m, k, p) => {
    const v = values[k];
    if (v == null) return m;
    if (!p) return v;
    return /[가-힣]$/.test(v) ? josa(v, PARTICLES[p]) : v + p;
  });

/** 주문 한 건으로 치환어 값을 만든다. farm은 농가명 글자나 { name } / { farmName }.
 *  농가명을 아직 안 적었으면 "김영희님, 입니다."처럼 어색해지지 않게 '저희 농장'을 넣는다 */
export const FARM_FALLBACK = '저희 농장';

export function templateValues(order, courier, farm) {
  const farmName = typeof farm === 'string' ? farm : farm?.farmName || farm?.name || '';
  return {
    주문자: order.buyerName || '',
    농가명: farmName.trim() || FARM_FALLBACK,
    택배사: order.courierName || courier?.name || '택배',
    운송장번호: order.trackingNo || '',
    조회링크: courier && order.trackingNo ? trackingLink(courier, order.trackingNo).url : '',
    금액: won(order.totalAmount),
    입금자명: order.payerName || order.buyerName || '',
  };
}

export function fillTemplate(tpl, order, courier, farm) {
  return fill(tpl, templateValues(order, courier, farm));
}

/** 미리보기용 예시 주문 */
export const SAMPLE_ORDER = {
  buyerName: '김영희',
  payerName: '김영희',
  courierName: 'CJ대한통운',
  trackingNo: '123456789012',
  totalAmount: 45000,
};
