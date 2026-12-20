// 배송조회 (PRD 7-7, CRR-05). 택배사의 배송조회 주소에 운송장번호를 넣어 열고, 주소가 없으면 홈페이지를 열고 번호를 복사한다.
import { digits } from './format.js';

export const SLOT = '{운송장번호}';
/** [조회 시험]에 쓰는 예시 운송장번호 */
export const SAMPLE_TRACKING_NO = '123456789012';

export function trackingLink(courier, trackingNo) {
  const no = digits(trackingNo);
  if (courier?.trackingUrl && courier.trackingUrl.includes(SLOT)) {
    return { url: courier.trackingUrl.replace(SLOT, encodeURIComponent(no)), needsCopy: false };
  }
  return { url: courier?.homepageUrl || '', needsCopy: true };
}

export async function openTracking(courier, trackingNo, toast) {
  const { url, needsCopy } = trackingLink(courier, trackingNo);
  if (url) window.open(url, '_blank', 'noopener'); // 팝업 차단을 피하려고 누른 즉시 연다
  if (needsCopy) {
    try {
      await navigator.clipboard.writeText(String(trackingNo));
      toast?.('운송장번호를 복사했어요. 택배사 홈페이지 조회칸에 붙여넣어 주세요.');
    } catch {
      toast?.(`운송장번호 ${trackingNo}를 택배사 홈페이지 조회칸에 넣어 주세요.`);
    }
  }
}

/** 배송조회 주소에 {운송장번호}가 몇 번 들어 있는지 */
export const slotCount = (url) => (url || '').split(SLOT).length - 1;

/** 택배사 저장 전 검사 (PRD 7-7): 이름 필수, 홈페이지 https:// 필수, 조회 주소는 https:// + {운송장번호} 정확히 1번 */
export function validateCourier({ name, homepageUrl, trackingUrl }) {
  const err = {};
  if (!name?.trim()) err.name = '택배사 이름을 넣어 주세요';
  const home = (homepageUrl || '').trim();
  if (!home || home === 'https://') err.homepageUrl = '홈페이지 주소를 넣어 주세요. https://로 시작해요';
  else if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(home)) err.homepageUrl = 'https://로 시작하는 주소를 넣어 주세요. 예: https://www.cjlogistics.com';
  const trk = (trackingUrl || '').trim();
  if (trk) {
    if (!/^https:\/\/\S+$/.test(trk)) err.trackingUrl = 'https://로 시작하는 주소를 넣어 주세요';
    else if (slotCount(trk) === 0) err.trackingUrl = `운송장번호가 들어갈 자리에 ${SLOT}라고 적어 주세요`;
    else if (slotCount(trk) > 1) err.trackingUrl = `${SLOT}는 한 번만 적어 주세요. 지금 ${slotCount(trk)}번 들어 있어요`;
  }
  return err;
}

/** 운송장번호 자릿수 검사: 택배사마다 9~14자리 */
export function isValidTrackingNo(no) {
  const d = digits(no);
  return d.length >= 9 && d.length <= 14;
}
