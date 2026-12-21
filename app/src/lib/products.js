// 상품 (PRD 3-4 PRD-01~04, 7-1 products: name, spec, price, active, searchText)
import { makeSearchText, onlyDigits, won } from './format.js';

export const PRODUCT_NAME_MAX = 40;
export const PRICE_MAX = 100000000; // 1억 원 미만 (9자리)

export const emptyProductForm = () => ({ name: '', spec: '', price: '', active: true });

/** 저장된 상품 → 입력 칸 값 (가격은 쉼표 넣은 글자) */
export const productToForm = (p) => ({ name: p.name || '', spec: p.spec || '', price: Number.isInteger(p.price) ? won(p.price) : '', active: p.active !== false });

/** 가격 칸: 숫자만 남기고 쉼표를 넣는다. 빈 칸은 빈 칸 그대로 ("0"은 0원) */
export function priceInput(v) {
  const d = onlyDigits(v).replace(/^0+(?=\d)/, '').slice(0, 9);
  return d === '' ? '' : won(Number(d));
}

/** 입력 칸 검사 → { name?, price? } 오류 문구 */
export function validateProduct(f) {
  const e = {};
  if (!f.name.trim()) e.name = '상품명을 넣어 주세요';
  else if (f.name.trim().length > PRODUCT_NAME_MAX) e.name = `상품명은 ${PRODUCT_NAME_MAX}자까지 넣을 수 있어요`;
  const d = onlyDigits(f.price);
  if (String(f.price).trim() === '' || d === '') e.price = '가격을 숫자로 넣어 주세요. 무료면 0을 넣어 주세요';
  else if (Number(d) >= PRICE_MAX) e.price = '가격이 너무 커요. 1억 원보다 적게 넣어 주세요';
  return e;
}

/** 저장할 문서 (가격은 0 이상 정수 원) */
export function toProductDoc(f) {
  const name = f.name.trim();
  const spec = f.spec.trim();
  return { name, spec, price: Number(onlyDigits(f.price)) || 0, active: !!f.active, searchText: makeSearchText(name, spec) };
}

/** 검색: 상품명·규격 (띄어쓰기 무시, 대소문자 무시) */
export function matchProduct(p, q) {
  const k = (q || '').replace(/\s+/g, '').toLowerCase();
  if (!k) return true;
  return `${p.name || ''}${p.spec || ''}`.replace(/\s+/g, '').toLowerCase().includes(k);
}

/** 판매중 먼저, 판매중지는 아래. 같은 무리 안에서는 상품명 가나다순 */
export function sortProducts(list) {
  return [...list].sort((a, b) => (a.active === false) - (b.active === false) || (a.name || '').localeCompare(b.name || '', 'ko') || (a.spec || '').localeCompare(b.spec || '', 'ko'));
}
