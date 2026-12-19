import { orderSummary } from './orders.js';
import { phoneFmt } from './phone.js';

/** 첫 로그인 때 넣는 기본 택배사 5곳 (CRR-03, PRD 7-7). 배포 전 주소 확인 필요 */
export const DEFAULT_COURIERS = [
  { code: 'cj', name: 'CJ대한통운', homepageUrl: 'https://www.cjlogistics.com', trackingUrl: 'https://trace.cjlogistics.com/next/tracking.html?wblNo={운송장번호}' },
  { code: 'epost', name: '우체국택배', homepageUrl: 'https://service.epost.go.kr', trackingUrl: 'https://service.epost.go.kr/trace.RetrieveDomRigiTraceList.comm?sid1={운송장번호}' },
  { code: 'hanjin', name: '한진택배', homepageUrl: 'https://www.hanjin.com', trackingUrl: 'https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mCode=MN038&schLang=KR&wblnumText2={운송장번호}' },
  { code: 'lotte', name: '롯데택배', homepageUrl: 'https://www.lotteglogis.com', trackingUrl: 'https://www.lotteglogis.com/home/reservation/tracking/linkView?InvNo={운송장번호}' },
  { code: 'logen', name: '로젠택배', homepageUrl: 'https://www.ilogen.com', trackingUrl: 'https://www.ilogen.com/web/personal/trace/{운송장번호}' },
];

/* 송장 파일 양식 (SHP-02).
   열 순서는 PRD 7-6 기본 양식을 따른다. 택배사별 실제 업로드 양식은 계약 영업소에서
   받은 뒤 columns만 바꾸면 된다 (PRD 8-5 열린 질문). */
const BASIC_COLUMNS = [
  ['받는분 이름', (o) => o.receiverName],
  ['받는분 전화', (o) => phoneFmt(o.receiverPhone)],
  ['받는분 우편번호', (o) => o.receiverZip || ''],
  ['받는분 주소', (o) => [o.receiverAddress, o.receiverAddressDetail].filter(Boolean).join(' ')],
  ['품목명', (o) => orderSummary(o)],
  ['수량', (o) => o.items.reduce((a, x) => a + x.qty, 0)],
  ['배송메시지', (o) => o.deliveryMemo || ''],
  ['보내는분 이름', (o, farm) => farm.name],
  ['보내는분 전화', (o, farm) => phoneFmt(farm.phone)],
  ['보내는분 주소', (o, farm) => farm.addr],
  ['주문번호', (o) => o.cafe24OrderNo || o.id],
];

export const EXPORT_TEMPLATES = [
  { id: 'basic', label: '기본 양식', fileLabel: '기본', desc: '어느 택배사든 열어 볼 수 있어요', columns: BASIC_COLUMNS },
  { id: 'cj', label: 'CJ대한통운', fileLabel: 'CJ대한통운', desc: 'CNPlus 대량 접수 양식', columns: BASIC_COLUMNS },
  { id: 'epost', label: '우체국', fileLabel: '우체국', desc: '인터넷우체국 소포 양식', columns: BASIC_COLUMNS },
  { id: 'hanjin', label: '한진', fileLabel: '한진', desc: '한진 원클릭 양식', columns: BASIC_COLUMNS },
  { id: 'lotte', label: '롯데', fileLabel: '롯데', desc: '롯데 대량 접수 양식', columns: BASIC_COLUMNS },
  { id: 'logen', label: '로젠', fileLabel: '로젠', desc: '로젠 iLOGEN 양식', columns: BASIC_COLUMNS },
];

export function exportRows(template, orders, farm) {
  return [template.columns.map((c) => c[0]), ...orders.map((o) => template.columns.map((c) => c[1](o, farm)))];
}
