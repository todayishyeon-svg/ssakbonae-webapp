import { describe, expect, it } from 'vitest';
import { backupRows, classifyCustomerFile, CUSTOMER_COLUMNS, importOps, mapCustomerHeaders, normalizePhone, parseCustomerRow, parseDate, templateRows } from './customerCsv.js';
import { toCsv } from './csv.js';

const grades = [
  { id: 'g-regular', name: '정회원', isDefault: false },
  { id: 'g-basic', name: '일반회원', isDefault: true },
];
const opts = { grades, today: '2026-12-22' };
const row = (p) => ({ name: '김영희', phone: '010-1234-5678', ...p });

describe('parseCustomerRow', () => {
  it('엑셀이 앞자리 0을 지운 연락처를 되살리고 경고한다', () => {
    const r = parseCustomerRow(row({ phone: '1012345678' }), opts);
    expect(r.errors).toEqual([]);
    expect(r.data).toMatchObject({ phone: '010-1234-5678', phoneDigits: '01012345678' });
    expect(r.warnings[0]).toContain('앞자리 0');
    expect(normalizePhone('212345678')).toEqual({ digits: '0212345678', fixed: true });
    expect(parseCustomerRow(row({ phone: '010-12' }), opts).errors[0]).toContain('자리 수');
  });

  it('날짜 형식 3가지(2026-01-15, 2026.1.15, 2026/01/15)와 20260115·엑셀 날짜 숫자를 읽는다', () => {
    for (const s of ['2026-01-15', '2026.1.15', '2026. 1. 15.', '2026/01/15', '20260115', '46037']) {
      expect(parseCustomerRow(row({ registeredAt: s }), opts).data.registeredAt).toBe('2026-01-15');
    }
    expect(parseDate('2026-02-30')).toBe('');
    expect(parseCustomerRow(row({ registeredAt: '어제' }), opts).errors[0]).toContain('등록일');
    expect(parseCustomerRow(row({}), opts).data.registeredAt).toBe('2026-12-22'); // 비면 오늘
  });

  it('없는 등급은 경고하고 기본 등급(일반회원)으로 넣는다', () => {
    const r = parseCustomerRow(row({ grade: 'VIP' }), opts);
    expect(r.errors).toEqual([]);
    expect(r.data.gradeId).toBe('g-basic');
    expect(r.warnings[0]).toBe('‘VIP’ 등급이 없어서 일반회원으로 넣어요');
    expect(parseCustomerRow(row({ grade: 'VIP' }), { grades: [{ id: 'g', name: '새싹', isDefault: true }] }).warnings[0]).toBe('‘VIP’ 등급이 없어서 새싹으로 넣어요');
    expect(parseCustomerRow(row({ grade: '정회원' }), opts).data.gradeId).toBe('g-regular');
  });

  it('빈 이름은 오류', () => {
    expect(parseCustomerRow(row({ name: '  ' }), opts).errors).toContain('이름이 비어 있어요');
  });

  it('누적구매액·구매횟수는 쉼표를 빼고 정수로, 숫자가 아니면 오류', () => {
    expect(parseCustomerRow(row({ totalAmount: '125,000원', orderCount: '3' }), opts).data).toMatchObject({ totalAmount: 125000, orderCount: 3 });
    expect(parseCustomerRow(row({ totalAmount: '많음' }), opts).errors[0]).toContain('누적구매액');
    expect(parseCustomerRow(row({}), opts).data).toMatchObject({ totalAmount: 0, orderCount: 0 });
  });
});

describe('파일 검사', () => {
  it('열 이름 별칭을 알아본다', () => {
    const idx = mapCustomerHeaders(['고객명', '휴대폰', '기본 주소', '누적 구매액', '이름(필수)']);
    expect(idx).toMatchObject({ name: 0, phone: 1, address: 2, totalAmount: 3 });
    expect(mapCustomerHeaders(['성명', '전화번호']).phone).toBe(1);
  });

  it('새 고객 · 이미 있는 고객 · 오류 · 파일 안 중복(아래 줄 오류)', () => {
    const rows = [
      ['성명', '전화번호', '회원등급'],
      ['김새로', '010-1111-2222', ''],
      ['이있음', '01033334444', '정회원'],
      ['', '010-5555-6666', ''],
      ['김또', '010-1111-2222', ''],
      ['', '', ''],
    ];
    const r = classifyCustomerFile(rows, [{ id: 'c1', name: '이있음', phoneDigits: '01033334444' }], grades, '2026-12-22');
    expect(r.missing).toEqual([]);
    expect(r.rows.map((x) => x.state)).toEqual(['new', 'exist', 'error', 'error']);
    expect(r.rows[3].errors[0]).toBe('2번째 줄과 연락처가 같아요');
    expect(r.rows[1].existingId).toBe('c1');
  });

  it('이름·연락처 열이 없으면 missing', () => {
    expect(classifyCustomerFile([['주소']], [], grades).missing).toEqual(['이름', '연락처']);
  });

  it('덮어쓰기는 파일에 값이 있는 칸만 바꾸고, 새 고객은 PRD 7-1 문서로', () => {
    const existing = { id: 'c1', name: '이있음', phoneDigits: '01033334444', address: '옛 주소', memo: '그대로', totalAmount: 9 };
    const { rows } = classifyCustomerFile([['이름', '연락처', '주소', '메모'], ['이있음', '010-3333-4444', '새 주소', ''], ['김새로', '010-1111-2222', '', '']], [existing], grades, '2026-12-22');
    expect(importOps(rows, 'skip')).toHaveLength(1);
    const ops = importOps(rows, 'overwrite');
    expect(ops[0].data).toMatchObject({ name: '김새로', phoneDigits: '01011112222', totalAmount: 0, orderCount: 0, lastOrderDate: '', gradeId: 'g-basic' });
    expect(ops[1]).toMatchObject({ type: 'update', id: 'c1' });
    expect(ops[1].data).toEqual({ name: '이있음', address: '새 주소', searchText: '이있음 01033334444 새 주소' });
  });
});

describe('양식 · 백업', () => {
  it('양식은 10개 열 + 예시 2줄, UTF-8 BOM', () => {
    const t = templateRows();
    expect(t[0]).toEqual(['이름', '연락처', '우편번호', '주소', '상세주소', '회원등급', '등록일', '메모', '누적구매액', '구매횟수']);
    expect(t).toHaveLength(3);
    expect(toCsv(t).charCodeAt(0)).toBe(0xfeff);
  });
  it('백업은 등록일 순, 연락처 010-0000-0000, 같은 열', () => {
    const rows = backupRows(
      [
        { name: '늦게', phoneDigits: '01022223333', registeredAt: '2026-05-01', gradeId: 'g-regular', totalAmount: 5000, orderCount: 1 },
        { name: '먼저', phone: '01011112222', registeredAt: '2025-01-01' },
      ],
      grades,
    );
    expect(rows[0]).toEqual(CUSTOMER_COLUMNS);
    expect(rows[1].slice(0, 2)).toEqual(['먼저', '010-1111-2222']);
    expect(rows[2]).toEqual(['늦게', '010-2222-3333', '', '', '', '정회원', '2026-05-01', '', '5000', '1']);
  });
});

describe('파일 읽기 (SheetJS)', () => {
  it('EUC-KR CSV와 .xlsx를 읽어 별칭 열로 검사한다', async () => {
    const { readSheetRows } = await import('./spreadsheet.js');
    // "이름,연락처\n김,1012345678" 을 EUC-KR 바이트로
    const euc = new Uint8Array([0xc0, 0xcc, 0xb8, 0xa7, 0x2c, 0xbf, 0xac, 0xb6, 0xf4, 0xc3, 0xb3, 0x0a, 0xb1, 0xe8, 0x2c, ...new TextEncoder().encode('1012345678')]);
    const csvRows = await readSheetRows(new File([euc], '고객.csv', { type: 'text/csv' }));
    expect(csvRows).toEqual([['이름', '연락처'], ['김', '1012345678']]);
    expect(classifyCustomerFile(csvRows, [], grades, '2026-12-22').rows[0].data.phone).toBe('010-1234-5678');

    const { utils, write } = await import('xlsx');
    const wb = utils.book_new();
    utils.book_append_sheet(wb, utils.aoa_to_sheet([['고객명', '휴대폰', '가입일'], ['박철수', '010-9876-5432', '2025/11/03'], ['최날짜', '010-2222-3333', new Date(Date.UTC(2024, 2, 9))]]), '고객');
    const buf = write(wb, { type: 'array', bookType: 'xlsx' });
    const xRows = await readSheetRows(new File([buf], '고객.xlsx'));
    const r = classifyCustomerFile(xRows, [], grades, '2026-12-22').rows[0];
    expect(r.state).toBe('new');
    expect(r.data).toMatchObject({ name: '박철수', phoneDigits: '01098765432', registeredAt: '2025-11-03' });
    // 엑셀이 날짜로 바꾼 칸도 읽는다
    expect(classifyCustomerFile(xRows, [], grades, '2026-12-22').rows[1].data.registeredAt).toBe('2024-03-09');

    // 중간에 빈 줄이 있어도 줄 번호가 엑셀과 같다
    const gap = new TextEncoder().encode('이름,연락처\n김하나,010-1111-2222\n,\n\n김셋,010-1\n');
    const gRows = await readSheetRows(new File([gap], '빈줄.csv', { type: 'text/csv' }), { keepBlank: true });
    const lines = classifyCustomerFile(gRows, [], grades, '2026-12-22').rows.map((x) => [x.line, x.state]);
    expect(lines).toEqual([[2, 'new'], [5, 'error']]);
  });
});
