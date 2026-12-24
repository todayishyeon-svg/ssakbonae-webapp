// 첫 로그인 때 넣는 기본값: 설정, 회원등급 2개, 택배사 5곳 (GRD-01, CRR-03)
import { DEFAULT_COURIERS } from '../lib/couriers.js';

export const DEFAULT_SETTINGS = {
  id: 'profile',
  farm: { name: '', phone: '', addr: '' },
  owner: { name: '' },
  defaultCourierId: 'cr-cj',
  defaultShippingFee: 0, // 기본은 무료배송. 배송비를 받는 주문만 주문 화면에서 적는다
  fontScale: 1,
  lastCustomerBackupAt: '',
  cafe24Mapping: {},
  // 키 이름은 PRD 7-1(shipped·payment·thanks), 발송 안내 문구는 PRD 7-7
  smsTemplates: {
    shipped: '{주문자}님, {농가명}입니다. 주문하신 상품을 {택배사}로 보냈어요.\n운송장번호 {운송장번호} / 배송조회 {조회링크}',
    payment: '{주문자}님, {농가명}입니다. 주문 금액 {금액}원 입금 부탁드려요.',
    thanks: '{주문자}님, {농가명}입니다. 늘 찾아 주셔서 고마워요. 맛있게 드시고 또 찾아 주세요.',
  },
};

// 새 고객은 isDefault 등급(일반회원)으로 등록한다
export const DEFAULT_GRADES = [
  { id: 'g-regular', name: '정회원', order: 0, isDefault: false },
  { id: 'g-basic', name: '일반회원', order: 1, isDefault: true },
];

export function defaultCouriers() {
  return DEFAULT_COURIERS.map((c, i) => ({
    id: `cr-${c.code}`,
    name: c.name,
    homepageUrl: c.homepageUrl,
    trackingUrl: c.trackingUrl,
    isDefault: i === 0,
    active: true,
    order: i,
  }));
}
