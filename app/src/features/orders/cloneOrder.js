// 주문 복제 (PRD 7-10, ORD-10·11·13, S15).
// 원본 주문에서 주문자·상품·배송비·총금액만 깊은 복사한 초안을 만들고, 받는 사람을 한 명씩 넣어 저장할 때마다 주문 1건을 만든다.
// 원본 주문은 읽기만 하고 절대 바꾸지 않는다. 저장은 data/orderStore.js의 saveOrder(주문 + 주문자 누적값을 writeBatch 한 번에)로 한다.
import { saveOrder, deleteOrders } from '../../data/orderStore.js';
import { formatPhone, todayKST } from '../../lib/format.js';
import { orderSearchText, validateOrderForm } from '../../lib/orders.js';

/** 그대로 가져오는 칸 */
export const KEEP = ['customerId', 'buyerName', 'buyerPhone', 'items', 'shippingFee', 'totalAmount'];

/** 받는 사람 빈칸 (화면 입력값) */
export const BLANK_RECEIVER = { receiverName: '', receiverPhone: '', receiverZip: '', receiverAddress: '', receiverAddressDetail: '', deliveryMemo: '' };

/** 원본 주문 → 복제 초안. 원본 객체는 건드리지 않는다 */
export function makeCloneDraft(src, today = todayKST()) {
  const kept = Object.fromEntries(KEEP.map((k) => [k, structuredClone(src[k] ?? null)]));
  return {
    ...kept,
    customerId: kept.customerId || '',
    items: kept.items || [],
    shippingFee: kept.shippingFee || 0,
    totalAmount: kept.totalAmount || 0,
    ...BLANK_RECEIVER,
    orderDate: today,
    shipStatus: 'unsent',
    shippedAt: null,
    paid: false,
    paidAt: null,
    courierId: '',
    courierName: '',
    trackingNo: '',
    source: 'manual',
    cafe24OrderNo: '',
    payerName: src.payerName || src.buyerName || '',
    copiedFrom: src.id,
  };
}

/** 받는 사람 칸 검사 (일반 주문 폼과 같은 문구). 이름·연락처(9~11자리)·주소·상세주소 필수, 입금자명 1~20자 */
export function validateCloneReceiver(receiver, payerName) {
  const e = validateOrderForm({ buyerName: '-', buyerPhone: '01000000000', sameAsBuyer: false, ...BLANK_RECEIVER, ...receiver, items: [{}], payerName, orderDate: '2000-01-01' });
  const keys = ['receiverName', 'receiverPhone', 'receiverAddress', 'receiverAddressDetail', 'payerName'];
  return Object.fromEntries(Object.entries(e).filter(([k]) => keys.includes(k)));
}

/** 초안 + 받는 사람 + 입금 여부 → 저장할 주문 문서 (searchText 포함). 초안은 그대로 둔다 */
export function cloneOrderDoc(draft, receiver, { paid = false, payerName } = {}) {
  const order = {
    ...structuredClone(draft),
    receiverName: (receiver.receiverName || '').trim(),
    receiverPhone: formatPhone(receiver.receiverPhone || ''),
    receiverZip: receiver.receiverZip || '',
    receiverAddress: (receiver.receiverAddress || '').trim(),
    receiverAddressDetail: (receiver.receiverAddressDetail || '').trim(),
    deliveryMemo: (receiver.deliveryMemo || '').trim(),
    payerName: (payerName ?? draft.payerName ?? '').trim() || draft.buyerName,
    paid: !!paid,
  };
  return { ...order, searchText: orderSearchText(order) };
}

/**
 * [저장하고 다음 받는사람] 한 번 = 주문 1건 저장 + 주문자 누적 구매액·횟수(increment)·최근 주문일.
 * receiverCustomer: "받는 사람을 고객으로도 저장"을 켰으면 toCustomerDoc 결과(같은 batch로 등록).
 * → { id, alsoCustomerId }  (id로 [취소])
 */
export async function saveOneClone({ draft, receiver, paid, payerName, receiverCustomer, orders, customers }) {
  const doc = cloneOrderDoc(draft, receiver, { paid, payerName });
  const { id, alsoCustomerId } = await saveOrder({ doc, alsoCustomer: receiverCustomer || null, orders, customers });
  return { id, alsoCustomerId, doc };
}

/** [취소] = 방금 저장한 복제 주문 삭제 + 주문자 누적값 되돌리기 */
export async function cancelClone(order, { orders, customers }) {
  await deleteOrders([order], { orders, customers });
}
