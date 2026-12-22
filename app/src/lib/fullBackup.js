// 전체 데이터 백업 (설정 > 데이터 백업): 고객·상품·주문을 시트별로 담은 .xlsx 하나.
// 고객 시트는 고객 백업 CSV(lib/customerCsv.js backupRows)와 같은 열이라 [고객 일괄 등록]에 그대로 다시 올릴 수 있다.
import { backupRows } from './customerCsv.js';
import { compactDate, formatPhone, toKSTDate } from './format.js';

export const PRODUCT_COLUMNS = ['상품명', '규격', '가격', '판매 상태', '등록일'];
export const ORDER_COLUMNS = [
  '주문날짜', '주문자', '주문자 연락처', '받는 분', '받는 분 연락처', '우편번호', '주소', '상세주소', '배송 메모',
  '상품', '상품 금액', '배송비', '총금액', '입금자명', '입금', '입금일', '발송', '택배사', '운송장번호', '발송일',
  '들어온 곳', '카페24 주문번호',
];

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** 고객: CSV 백업과 같은 열. 누적구매액·구매횟수만 엑셀에서 계산할 수 있게 숫자로 */
export function customerSheetRows(customers, grades) {
  const [head, ...rows] = backupRows(customers, grades);
  return [head, ...rows.map((r) => [...r.slice(0, 8), num(r[8]), num(r[9])])];
}

/** 상품: 판매중 먼저, 이름 가나다 */
export function productSheetRows(products) {
  const sorted = [...products].sort((a, b) => (a.active === false) - (b.active === false) || (a.name || '').localeCompare(b.name || '', 'ko'));
  return [PRODUCT_COLUMNS, ...sorted.map((p) => [p.name || '', p.spec || '', num(p.price), p.active === false ? '판매중지' : '판매중', toKSTDate(p.createdAt)])];
}

/** 주문 상품 한 칸: "부사사과 5kg × 2" 여러 개는 ", "로 */
export function itemsText(items = []) {
  return items.map((it) => `${[it.name, it.spec].filter(Boolean).join(' ')} × ${num(it.qty) || 1}`).join(', ');
}

/** 주문: 최근 주문날짜 먼저. 한 줄에 주문 한 건 */
export function orderSheetRows(orders) {
  const sorted = [...orders].sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || '') || toKSTDate(b.createdAt).localeCompare(toKSTDate(a.createdAt)));
  return [
    ORDER_COLUMNS,
    ...sorted.map((o) => {
      const goods = (o.items || []).reduce((s, it) => s + num(it.price) * (num(it.qty) || 0), 0);
      return [
        o.orderDate || '',
        o.buyerName || '',
        formatPhone(o.buyerPhone || ''),
        o.receiverName || '',
        formatPhone(o.receiverPhone || ''),
        o.receiverZip || '',
        o.receiverAddress || '',
        o.receiverAddressDetail || '',
        o.deliveryMemo || '',
        itemsText(o.items),
        goods,
        num(o.shippingFee),
        num(o.totalAmount),
        o.payerName || '',
        o.paid ? '입금' : '미입금',
        o.paid ? toKSTDate(o.paidAt) : '',
        o.shipStatus === 'sent' ? '발송완료' : '미발송',
        o.courierName || '',
        o.trackingNo || '',
        o.shipStatus === 'sent' ? toKSTDate(o.shippedAt) : '',
        o.source === 'cafe24' ? '카페24' : '직접 입력',
        o.cafe24OrderNo || '',
      ];
    }),
  ];
}

export const fullBackupFileName = (date) => `싹보내_전체백업_${compactDate(date)}.xlsx`;

/** 시트 이름 → 2차원 배열 */
export function fullBackupSheets({ customers = [], products = [], orders = [], grades = [] }) {
  return { 고객: customerSheetRows(customers, grades), 상품: productSheetRows(products), 주문: orderSheetRows(orders) };
}

/** .xlsx로 받기 (엑셀 라이브러리는 누를 때만 불러온다). 연락처·우편번호는 글자로 둬서 앞자리 0을 지킨다 */
export async function downloadFullBackup(data, date) {
  const { utils, writeFile } = await import('xlsx');
  const wb = utils.book_new();
  for (const [name, rows] of Object.entries(fullBackupSheets(data))) {
    const ws = utils.aoa_to_sheet(rows);
    ws['!cols'] = rows[0].map((h, i) => ({ wch: Math.min(40, Math.max(String(h).length * 2 + 2, ...rows.slice(1).map((r) => String(r[i] ?? '').length + 2))) }));
    utils.book_append_sheet(wb, ws, name);
  }
  const fileName = fullBackupFileName(date);
  writeFile(wb, fileName, { compression: true });
  return fileName;
}
