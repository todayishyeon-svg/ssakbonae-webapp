import { describe, expect, it } from 'vitest';
import { emptyProductForm, matchProduct, priceInput, productToForm, sortProducts, toProductDoc, validateProduct } from './products.js';

describe('상품', () => {
  it('가격 칸: 숫자만, 쉼표, 0도 받고 앞자리 0은 뺀다', () => {
    expect(priceInput('25000')).toBe('25,000');
    expect(priceInput('2만5천')).toBe('25');
    expect(priceInput('0')).toBe('0');
    expect(priceInput('007')).toBe('7');
    expect(priceInput('')).toBe('');
    expect(priceInput('1234567890')).toBe('123,456,789');
  });

  it('검사: 상품명 필수, 가격 필수(0 이상 정수)', () => {
    expect(validateProduct(emptyProductForm())).toEqual({ name: '상품명을 넣어 주세요', price: '가격을 숫자로 넣어 주세요. 무료면 0을 넣어 주세요' });
    expect(validateProduct({ name: '사과', spec: '', price: '0', active: true })).toEqual({});
    expect(validateProduct({ name: '  ', spec: '', price: '1,000', active: true }).name).toBeDefined();
  });

  it('문서: 가격은 원 단위 정수, searchText, active', () => {
    expect(toProductDoc({ name: ' 부사 사과 ', spec: ' 5kg ', price: '25,000', active: false })).toEqual({ name: '부사 사과', spec: '5kg', price: 25000, active: false, searchText: '부사 사과 5kg' });
    expect(productToForm({ name: '배', price: 30000 })).toEqual({ name: '배', spec: '', price: '30,000', active: true });
  });

  it('검색: 상품명·규격, 띄어쓰기·대소문자 무시', () => {
    const p = { name: '부사 사과', spec: '5kg (16~18과)' };
    expect(matchProduct(p, '부사사과')).toBe(true);
    expect(matchProduct(p, '5KG')).toBe(true);
    expect(matchProduct(p, '18과')).toBe(true);
    expect(matchProduct(p, '배')).toBe(false);
    expect(matchProduct(p, '')).toBe(true);
  });

  it('정렬: 판매중 먼저(가나다), 판매중지는 아래', () => {
    const list = [
      { name: '홍로', active: false },
      { name: '부사', spec: '10kg', active: true },
      { name: '감홍', active: true },
      { name: '부사', spec: '5kg', active: true },
      { name: '시나노골드', active: false },
    ];
    expect(sortProducts(list).map((p) => `${p.name}${p.spec || ''}`)).toEqual(['감홍', '부사10kg', '부사5kg', '시나노골드', '홍로']);
  });
});
