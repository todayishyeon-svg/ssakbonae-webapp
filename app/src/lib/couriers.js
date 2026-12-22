/** 첫 로그인 때 넣는 기본 택배사 5곳 (CRR-03, PRD 7-7). 배포 전 주소 확인 필요 */
export const DEFAULT_COURIERS = [
  { code: 'cj', name: 'CJ대한통운', homepageUrl: 'https://www.cjlogistics.com', trackingUrl: 'https://trace.cjlogistics.com/next/tracking.html?wblNo={운송장번호}' },
  { code: 'epost', name: '우체국택배', homepageUrl: 'https://service.epost.go.kr', trackingUrl: 'https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1={운송장번호}' },
  { code: 'hanjin', name: '한진택배', homepageUrl: 'https://www.hanjin.com', trackingUrl: 'https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2={운송장번호}' },
  { code: 'lotte', name: '롯데택배', homepageUrl: 'https://www.lotteglogis.com', trackingUrl: 'https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo={운송장번호}' },
  { code: 'logen', name: '로젠택배', homepageUrl: 'https://www.ilogen.com', trackingUrl: 'https://www.ilogen.com/web/personal/trace/{운송장번호}' },
];

// 송장 파일 양식(열 순서)은 lib/invoiceFormats.js에 있다 (PRD 7-6)
