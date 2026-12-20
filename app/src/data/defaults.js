// 첫 로그인 때 넣는 기본값: 설정, 회원등급 2개, 택배사 5곳 (GRD-01, CRR-03)
import { DEFAULT_COURIERS } from '../lib/couriers.js';

export const DEFAULT_SETTINGS = {
  id: 'profile',
  farm: { name: '', phone: '', addr: '' },
  owner: { name: '' },
  defaultCourierId: 'cr-cj',
  defaultShippingFee: 4000,
  fontScale: 1,
  lastBackup: '',
  cafe24Mapping: {},
  smsTemplates: {
    ship: '{주문자}님, 주문하신 상품을 {택배사}로 보냈어요. 운송장번호는 {운송장번호}예요. 배송 조회: {조회링크}',
    pay: '{주문자}님, 주문 금액 {금액}원 입금 부탁드려요.',
    thanks: '{주문자}님, 늘 찾아 주셔서 고마워요. 맛있게 드시고 또 찾아 주세요.',
  },
};

export const DEFAULT_GRADES = [
  { id: 'g-regular', name: '정회원', order: 0 },
  { id: 'g-basic', name: '일반회원', order: 1 },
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
