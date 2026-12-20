// 카카오톡·네이버·인스타그램 같은 앱 안 브라우저는 Google 로그인이 막힌다 (PRD 7-3)
const IN_APP = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|BAND\//i;

export function isInAppBrowser(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  return IN_APP.test(ua);
}
