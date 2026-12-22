// 송장 파일 양식 (PRD 3-7 SHP-01·02, 5-3 S07, 7-6)
// 양식마다 열 순서(columns)만 정의한다. 열 하나는 [제목, 키]이고, 키로 COLUMN_VALUES에서 값을 만든다.
import { compactDate, formatPhone } from './format.js';
import { CAFE24_RAW_DETAIL, orderSummary } from './orders.js';
import { toCsv } from './csv.js';

/** 상세주소 자리에 들어가는 안내용 글자: 송장에는 넣지 않는다 ([상세주소 없음]의 '없음', 카페24 한 칸 주소의 '카페24 원본') */
const NOT_DETAIL = new Set(['없음', CAFE24_RAW_DETAIL]);
export const addressDetail = (o) => {
  const d = String(o.receiverAddressDetail ?? '').trim();
  return NOT_DETAIL.has(d) ? '' : d;
};
/** 받는분 주소 = 기본주소 + 공백 + 상세주소 */
export const joinAddress = (o) => [String(o.receiverAddress ?? '').trim(), addressDetail(o)].filter(Boolean).join(' ');

/** 열 키 → 값. farm = { name, phone, addr } (보내는 사람, 화면에서 고친 값) */
export const COLUMN_VALUES = {
  receiverName: (o) => o.receiverName || '',
  receiverPhone: (o) => formatPhone(o.receiverPhone),
  receiverZip: (o) => o.receiverZip || '',
  receiverAddress: joinAddress, // 주소 한 칸 (기본 + 상세)
  receiverAddressBase: (o) => String(o.receiverAddress ?? '').trim(), // 상세주소 열이 따로 있는 양식
  receiverAddressDetail: addressDetail,
  itemName: (o) => orderSummary(o),
  qty: (o) => (o.items || []).reduce((a, x) => a + (Number(x.qty) || 0), 0),
  memo: (o) => o.deliveryMemo || '',
  senderName: (o, farm) => farm?.name || '',
  senderPhone: (o, farm) => formatPhone(farm?.phone),
  senderAddress: (o, farm) => farm?.addr || '',
  orderNo: (o) => o.cafe24OrderNo || o.id || '',
};

/** PRD 7-6 기본 양식 열 순서 */
export const BASIC_COLUMNS = [
  ['받는분 이름', 'receiverName'],
  ['받는분 전화', 'receiverPhone'],
  ['받는분 우편번호', 'receiverZip'],
  ['받는분 주소', 'receiverAddress'],
  ['품목명', 'itemName'],
  ['수량', 'qty'],
  ['배송메시지', 'memo'],
  ['보내는분 이름', 'senderName'],
  ['보내는분 전화', 'senderPhone'],
  ['보내는분 주소', 'senderAddress'],
  ['주문번호', 'orderNo'],
];

/** 상세주소 열이 따로 있는 양식을 만들 때 쓰는 열 (예: ['받는분 기본주소','receiverAddressBase'], ['받는분 상세주소','receiverAddressDetail']) */

// TODO(실제 양식 확인 필요): 택배사별 업로드 양식은 농가가 계약한 영업소에서 받은 뒤 columns만 바꾼다 (PRD 8-5 열린 질문).
//   지금은 모두 기본 양식과 같다. 상세주소 열이 따로 있으면 'receiverAddress' 대신 위 두 열을 넣는다.
export const INVOICE_FORMATS = [
  { id: 'basic', label: '기본', title: '기본 양식', desc: '어느 택배사든 열어 볼 수 있어요', courier: '', columns: BASIC_COLUMNS },
  { id: 'cj', label: 'CJ대한통운', title: 'CJ대한통운', desc: 'CJ대한통운 대량 접수 양식', courier: 'CJ대한통운', columns: BASIC_COLUMNS }, // TODO: 실제 양식 확인
  { id: 'epost', label: '우체국', title: '우체국', desc: '인터넷우체국 소포 양식', courier: '우체국', columns: BASIC_COLUMNS }, // TODO: 실제 양식 확인
  { id: 'hanjin', label: '한진', title: '한진', desc: '한진 대량 접수 양식', courier: '한진', columns: BASIC_COLUMNS }, // TODO: 실제 양식 확인
  { id: 'lotte', label: '롯데', title: '롯데', desc: '롯데 대량 접수 양식', courier: '롯데', columns: BASIC_COLUMNS }, // TODO: 실제 양식 확인
  { id: 'logen', label: '로젠', title: '로젠', desc: '로젠 대량 접수 양식', courier: '로젠', columns: BASIC_COLUMNS }, // TODO: 실제 양식 확인
];

export const formatById = (id) => INVOICE_FORMATS.find((f) => f.id === id) || INVOICE_FORMATS[0];

/** 기본 택배사 이름으로 처음 고를 양식을 정한다 (예: 'CJ대한통운' → cj, '우체국택배' → epost) */
export function formatForCourier(courierName = '') {
  return INVOICE_FORMATS.find((f) => f.courier && courierName.startsWith(f.courier))?.id || 'basic';
}

/** 제목 줄 + 주문마다 한 줄 */
export function invoiceRows(format, orders, farm) {
  return [format.columns.map(([title]) => title), ...orders.map((o) => format.columns.map(([, key]) => COLUMN_VALUES[key](o, farm)))];
}

/** UTF-8 BOM CSV. 쉼표·따옴표·줄바꿈이 있는 값만 큰따옴표로 감싼다 */
export function invoiceCsv(format, orders, farm) {
  return toCsv(invoiceRows(format, orders, farm));
}

/** 싹보내_송장_{양식}_YYYYMMDD.csv (날짜는 한국 시간) */
export function invoiceFileName(format, ext = 'csv', date = compactDate()) {
  return `싹보내_송장_${format.label}_${date}.${ext}`;
}
