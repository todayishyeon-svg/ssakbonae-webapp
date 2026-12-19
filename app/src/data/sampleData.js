// 시안 검토용 샘플: 고객 20명, 상품 8개, 주문 60건, 택배사 5곳 (PRD 8-1 1단계)
import { DEFAULT_COURIERS } from '../lib/couriers.js';
import { addDays, todayKST, ymd, digits } from '../lib/format.js';
import { calcTotal, makeSearchText } from '../lib/orders.js';

export const DEFAULT_SETTINGS = {
  id: 'profile',
  farm: { name: '햇살농원', phone: '054-833-1234', addr: '경북 청송군 청송읍 사과길 27' },
  owner: { name: '김햇살' },
  defaultCourierId: 'cr-cj',
  defaultShippingFee: 4000,
  fontScale: 1,
  lastBackup: '',
  cafe24Mapping: {},
  smsTemplates: {
    ship: '{주문자}님, 햇살농원이에요. 주문하신 상품을 {택배사}로 보냈어요. 운송장번호는 {운송장번호}예요. 배송 조회: {조회링크}',
    pay: '{주문자}님, 햇살농원이에요. 주문 금액 {금액}원 입금 부탁드려요. 농협 351-1234-5678-12 (김햇살)',
    thanks: '{주문자}님, 늘 찾아 주셔서 고마워요. 맛있게 드시고 또 찾아 주세요. 햇살농원 드림',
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

/* ---------- 샘플 ---------- */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SAMPLE_GRADES = [
  { id: 'g1', name: 'VIP', order: 0 },
  { id: 'g2', name: '단골', order: 1 },
  { id: 'g3', name: '일반', order: 2 },
];

const SAMPLE_PRODUCTS = [
  ['부사 사과', '5kg (14~16과)', 45000],
  ['부사 사과', '10kg (28~32과)', 80000],
  ['부사 사과 가정용', '5kg (흠과 포함)', 30000],
  ['신고 배', '7.5kg (9~11과)', 55000],
  ['사과 선물세트', '사과 3kg + 배 3kg', 62000],
  ['꿀사과', '3kg (9~11과)', 35000],
  ['사과즙', '110ml × 50포', 38000],
  ['배즙', '110ml × 50포', 40000],
];

const NAMES = ['김영희', '이순자', '박정호', '최미경', '정대현', '강은주', '조성민', '윤혜숙', '장민수', '임경자', '한상철', '오미란', '서정훈', '신옥순', '권태영', '황보람', '안재석', '송명희', '전기순', '홍길자'];
const ADDRS = [
  ['06236', '서울 강남구 테헤란로 152'], ['48058', '부산 해운대구 센텀중앙로 79'], ['41940', '대구 중구 동성로 12'],
  ['21554', '인천 남동구 예술로 198'], ['61475', '광주 동구 금남로 245'], ['35233', '대전 서구 둔산로 100'],
  ['44677', '울산 남구 삼산로 274'], ['16490', '경기 수원시 팔달구 효원로 241'], ['13529', '경기 성남시 분당구 판교역로 166'],
  ['24341', '강원 춘천시 중앙로 1'], ['28501', '충북 청주시 상당구 상당로 82'], ['31156', '충남 천안시 동남구 만남로 43'],
  ['54999', '전북 전주시 완산구 홍산로 245'], ['58613', '전남 목포시 영산로 75'], ['37754', '경북 포항시 북구 중앙로 290'],
  ['51430', '경남 창원시 성산구 중앙대로 151'], ['63122', '제주 제주시 문연로 6'], ['10403', '경기 고양시 일산동구 중앙로 1286'],
  ['04524', '서울 중구 세종대로 110'], ['07335', '서울 영등포구 여의대로 108'],
];
const DETAILS = ['101동 1203호', '2층', '302호', '없음', '상가 1층 과일가게', '5동 501호'];
const MEMOS = ['', '', '', '배송 전 전화 주세요', '경비실에 맡겨 주세요', '문 앞에 놓아 주세요', ''];
const CUSTOMER_MEMOS = ['', '', '해마다 추석 선물 주문', '사과는 꼭 큰 걸로', '', '회사 단체 주문 담당', ''];

export function buildSample() {
  const r = rng(20251219);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const today = todayKST();

  const products = SAMPLE_PRODUCTS.map(([name, spec, price], i) => ({ id: `p${i + 1}`, name, spec, price, active: name !== '배즙', order: i }));
  const couriers = defaultCouriers().map((c) => (c.id === 'cr-hanjin' ? { ...c, trackingUrl: '' } : c));

  const customers = NAMES.map((name, i) => {
    const mid = String(1000 + Math.floor(r() * 9000));
    const end = String(1000 + Math.floor(r() * 9000));
    const phone = `010-${mid}-${end}`;
    const [zipcode, address] = ADDRS[i];
    return {
      id: `c${i + 1}`,
      name,
      phone,
      phoneDigits: digits(phone),
      zipcode,
      address,
      addressDetail: pick(DETAILS),
      memo: pick(CUSTOMER_MEMOS),
      gradeId: i < 4 ? 'g1' : i < 10 ? 'g2' : 'g3',
      registeredAt: ymd(addDays(today, -200 + i * 6)),
    };
  });

  const orders = [];
  for (let n = 0; n < 60; n++) {
    // 앞쪽 고객이 더 자주 산다
    const ci = Math.min(19, Math.floor(Math.pow(r(), 1.6) * 20));
    const c = customers[ci];
    const gift = r() < 0.25;
    const recv = gift ? customers[(ci + 1 + Math.floor(r() * 18)) % 20] : c;
    const daysAgo = n < 6 ? 0 : n < 14 ? Math.floor(r() * 4) : Math.floor(r() * 75);
    const date = ymd(addDays(today, -daysAgo));
    const lines = r() < 0.3 ? 2 : 1;
    const items = [];
    for (let k = 0; k < lines; k++) {
      const p = products[Math.floor(r() * 7)];
      if (items.some((x) => x.productId === p.id)) continue;
      items.push({ productId: p.id, name: p.name, spec: p.spec, price: p.price, qty: 1 + (r() < 0.3 ? 1 : 0) });
    }
    const shippingFee = r() < 0.2 ? 0 : 4000;
    const old = daysAgo > 3;
    const shipped = old ? r() < 0.92 : r() < 0.25;
    const paid = old ? r() < 0.9 : r() < 0.55;
    const courier = couriers[r() < 0.7 ? 0 : Math.floor(r() * 5)];
    const cafe24 = r() < 0.3;
    const o = {
      id: `o${n + 1}`,
      orderDate: date,
      source: cafe24 ? 'cafe24' : 'manual',
      cafe24OrderNo: cafe24 ? `${date.replace(/-/g, '')}-${String(1000000 + n * 7919).slice(-7)}` : '',
      customerId: c.id,
      buyerName: c.name,
      buyerPhone: c.phone,
      payerName: r() < 0.12 ? `${c.name.slice(0, 1)}${pick(['철수', '민정', '상회'])}` : c.name,
      receiverName: recv.name,
      receiverPhone: recv.phone,
      receiverZip: recv.zipcode,
      receiverAddress: recv.address,
      receiverAddressDetail: recv.addressDetail,
      deliveryMemo: pick(MEMOS),
      items,
      shippingFee,
      totalAmount: calcTotal(items, shippingFee),
      shipStatus: shipped ? 'sent' : 'unsent',
      paid,
      courierId: shipped ? courier.id : '',
      courierName: shipped ? courier.name : '',
      trackingNo: shipped ? String(Math.floor(r() * 9e11) + 1e11) : '',
      shippedAt: shipped ? date : '',
      copiedFrom: '',
      createdAt: `${date}T0${Math.floor(r() * 9)}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00.000Z`,
    };
    o.searchText = makeSearchText(o);
    orders.push(o);
  }

  return { grades: SAMPLE_GRADES, products, couriers, customers, orders };
}
