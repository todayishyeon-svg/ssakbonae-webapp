import { digits } from './format.js';

export const SLOT = '{운송장번호}';

/** 배송조회 주소: 조회 주소에 번호를 넣고, 없으면 홈페이지 + 번호 복사 (CRR-05) */
export function trackingLink(courier, trackingNo) {
  const no = digits(trackingNo);
  if (courier?.trackingUrl && courier.trackingUrl.includes(SLOT)) {
    return { url: courier.trackingUrl.replace(SLOT, encodeURIComponent(no)), needsCopy: false };
  }
  return { url: courier?.homepageUrl || '', needsCopy: true };
}

export async function openTracking(courier, trackingNo, toast) {
  const { url, needsCopy } = trackingLink(courier, trackingNo);
  if (url) window.open(url, '_blank', 'noopener');
  if (needsCopy) {
    try {
      await navigator.clipboard.writeText(trackingNo);
      toast?.('운송장번호를 복사했어요. 택배사 홈페이지 조회칸에 붙여넣어 주세요.');
    } catch {
      toast?.(`운송장번호 ${trackingNo}를 택배사 홈페이지 조회칸에 넣어 주세요.`);
    }
  }
}

/** 택배사 저장 전 검사 (PRD 7-7) */
export function validateCourier({ name, homepageUrl, trackingUrl }) {
  const err = {};
  if (!name?.trim()) err.name = '택배사 이름을 넣어 주세요';
  if (!/^https:\/\/.+\..+/.test(homepageUrl || '')) err.homepageUrl = 'https://로 시작하는 주소를 넣어 주세요';
  if (trackingUrl) {
    if (!trackingUrl.startsWith('https://')) err.trackingUrl = 'https://로 시작하는 주소를 넣어 주세요';
    else if (trackingUrl.split(SLOT).length !== 2) err.trackingUrl = `운송장번호가 들어갈 자리에 ${SLOT}라고 한 번 적어 주세요`;
  }
  return err;
}

/** 운송장번호 자릿수 검사: 택배사마다 9~14자리 */
export function isValidTrackingNo(no) {
  const d = digits(no);
  return d.length >= 9 && d.length <= 14;
}
