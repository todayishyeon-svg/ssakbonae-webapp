// data/repository.js를 Firestore 에뮬레이터 + firestore.rules 위에서 실제로 돌려 본다: npm run test:rules
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const hasEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;

// firebase.js 대신: 로그인한 사람(auth.currentUser)과 에뮬레이터에 붙은 db
const fake = vi.hoisted(() => ({ auth: { currentUser: null }, db: null }));
vi.mock('../src/firebase.js', () => fake);

describe.skipIf(!hasEmulator)('repository.js (에뮬레이터)', () => {
  let env;
  let repo;

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-ssakbonae',
      firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
    });
    fake.db = env.authenticatedContext('me').firestore();
    repo = await import('../src/data/repository.js');
  });
  beforeEach(async () => {
    await env.clearFirestore();
    fake.auth.currentUser = { uid: 'me' };
  });
  afterAll(async () => env?.cleanup());

  it('add → get: createdAt·updatedAt을 서버 시각으로 넣고 users/{uid}/products에 저장한다', async () => {
    const id = await repo.add('products', { name: '사과 5kg', price: 30000, id: 'ignored', createdAt: 'x' });
    const row = await repo.get('products', id);
    expect(row).toMatchObject({ id, name: '사과 5kg', price: 30000 });
    expect(typeof row.createdAt.toMillis).toBe('function');
    expect(row.updatedAt.toMillis()).toBe(row.createdAt.toMillis());
  });

  it('update는 updatedAt만 새로 하고 createdAt은 그대로 둔다', async () => {
    const id = await repo.add('products', { name: '배', price: 20000 });
    const before = await repo.get('products', id);
    await new Promise((r) => setTimeout(r, 20));
    await repo.update('products', id, { price: 25000, createdAt: 'x' });
    const after = await repo.get('products', id);
    expect(after.price).toBe(25000);
    expect(after.createdAt.toMillis()).toBe(before.createdAt.toMillis());
    expect(after.updatedAt.toMillis()).toBeGreaterThan(before.updatedAt.toMillis());
  });

  it('listOnce: where·orderBy·limit', async () => {
    await repo.add('products', { name: 'A', price: 3000, active: true });
    await repo.add('products', { name: 'B', price: 1000, active: true });
    await repo.add('products', { name: 'C', price: 2000, active: false });
    const rows = await repo.listOnce({ col: 'products', where: [['active', '==', true]], orderBy: [['price', 'asc']] });
    expect(rows.map((r) => r.name)).toEqual(['B', 'A']);
    const one = await repo.listOnce({ col: 'products', orderBy: [['price', 'desc']], limit: 1 });
    expect(one.map((r) => r.name)).toEqual(['A']);
    expect(await repo.listOnce('products')).toHaveLength(3);
  });

  it('remove → get은 null', async () => {
    const id = await repo.add('grades', { name: '정회원', order: 0 });
    await repo.remove('grades', id);
    expect(await repo.get('grades', id)).toBeNull();
  });

  it('subscribe: 바뀔 때마다 새 목록을 받고, 해제 함수를 돌려준다', async () => {
    const seen = [];
    let resolveTwo;
    const two = new Promise((r) => (resolveTwo = r));
    const off = repo.subscribe({ col: 'couriers', orderBy: [['order', 'asc']] }, (rows) => {
      seen.push(rows.map((r) => r.name));
      if (rows.length === 2) resolveTwo();
    });
    await repo.add('couriers', { name: 'CJ대한통운', order: 0 });
    await repo.add('couriers', { name: '우체국택배', order: 1 });
    await two;
    off();
    expect(seen.length).toBeGreaterThanOrEqual(2); // 처음 목록 + 바뀐 목록
    expect(seen.at(-1)).toEqual(['CJ대한통운', '우체국택배']);
  });

  it('보안 규칙에 걸리면 permission-denied 오류를 그대로 돌려준다 (고객 연락처 형식)', async () => {
    await expect(repo.add('customers', { name: '김영희', phoneDigits: '010-1234' })).rejects.toMatchObject({ code: 'permission-denied' });
    const id = await repo.add('customers', { name: '김영희', phoneDigits: '01012345678' });
    expect(await repo.get('customers', id)).toMatchObject({ name: '김영희' });
  });

  it('subscribe의 onError로 권한 오류가 온다', async () => {
    fake.auth.currentUser = { uid: 'someone-else' }; // 다른 사람 경로를 구독하면 거절된다
    const err = await new Promise((resolveErr) => {
      repo.subscribe('orders', () => {}, resolveErr);
    });
    expect(err.code).toBe('permission-denied');
  });

  it('로그인하지 않았으면 요청하지 않고 unauthenticated 오류를 던진다', async () => {
    fake.auth.currentUser = null;
    await expect(repo.listOnce('orders')).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(repo.get('orders', 'x')).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(repo.add('orders', {})).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(repo.update('orders', 'x', {})).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(repo.remove('orders', 'x')).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(() => repo.subscribe('orders', () => {})).toThrow(expect.objectContaining({ code: 'unauthenticated' }));
  });

  it('정해진 5개 말고 다른 컬렉션, 잘못된 문서 번호는 invalid-argument', async () => {
    await expect(repo.add('notes', { a: 1 })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(repo.get('products', '')).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(repo.update('products', 'a/b', { x: 1 })).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(repo.remove('products', undefined)).rejects.toMatchObject({ code: 'invalid-argument' });
  });
  it('batchWrite: 등급을 지우기 전에 고객을 옮기는 일을 한 번에 한다', async () => {
    await repo.batchWrite([
      { type: 'set', col: 'grades', id: 'g-old', data: { name: '옛등급', order: 2 } },
      { type: 'set', col: 'grades', id: 'g-basic', data: { name: '일반회원', order: 1, isDefault: true } },
      { type: 'set', col: 'customers', id: 'c1', data: { name: '김영희', phoneDigits: '01012345678', gradeId: 'g-old' } },
      { type: 'set', col: 'customers', id: 'c2', data: { name: '박철수', phoneDigits: '01098765432', gradeId: 'g-old' } },
    ]);
    await repo.batchWrite([
      { type: 'update', col: 'customers', id: 'c1', data: { gradeId: 'g-basic' } },
      { type: 'update', col: 'customers', id: 'c2', data: { gradeId: 'g-basic' } },
      { type: 'delete', col: 'grades', id: 'g-old' },
    ]);
    expect(await repo.get('grades', 'g-old')).toBeNull();
    const moved = await repo.listOnce({ col: 'customers', where: [['gradeId', '==', 'g-basic']] });
    expect(moved.map((c) => c.id).sort()).toEqual(['c1', 'c2']);
    expect(typeof moved[0].updatedAt.toMillis).toBe('function');
  });

  it('batchWrite: 하나라도 규칙에 걸리면 전부 저장하지 않는다', async () => {
    await repo.add('grades', { name: '남을 등급' });
    await expect(
      repo.batchWrite([
        { type: 'set', col: 'grades', data: { name: '새 등급' } },
        { type: 'set', col: 'customers', data: { name: '연락처틀림', phoneDigits: '123' } },
      ]),
    ).rejects.toMatchObject({ code: 'permission-denied' });
    expect((await repo.listOnce('grades')).map((g) => g.name)).toEqual(['남을 등급']);
  });

  it('count: 이 택배사로 보낸 주문 수', async () => {
    const order = (courierId) => ({ shipStatus: 'sent', totalAmount: 1000, courierId, receiverZip: '06236', receiverAddress: '서울 중구 세종대로 110', receiverAddressDetail: '1층' });
    await repo.batchWrite([order('cr-cj'), order('cr-cj'), order('cr-hanjin')].map((data) => ({ type: 'set', col: 'orders', data })));
    expect(await repo.count({ col: 'orders', where: [['courierId', '==', 'cr-cj']] })).toBe(2);
    expect(await repo.count({ col: 'orders', where: [['courierId', '==', 'cr-logen']] })).toBe(0);
  });

  it('updateProfile·getProfile·subscribeProfile: users/{uid} 문서의 고친 칸만 바꾼다', async () => {
    await repo.updateProfile({ farmName: '햇살농원', fontScale: 1, smsTemplates: { shipped: 'A', payment: 'B', thanks: 'C' } });
    await repo.updateProfile({ fontScale: 1.25, smsTemplates: { payment: 'B2' } });
    const p = await repo.getProfile();
    expect(p).toMatchObject({ farmName: '햇살농원', fontScale: 1.25, smsTemplates: { shipped: 'A', payment: 'B2', thanks: 'C' } });
    const seen = [];
    const stop = repo.subscribeProfile((d) => seen.push(d?.farmName));
    await vi.waitFor(() => expect(seen).toContain('햇살농원'));
    stop();
  });
  it('고객 등록·수정: toCustomerDoc()이 만든 문서가 보안 규칙을 통과하고 누적값 0으로 시작한다', async () => {
    const { toCustomerDoc, emptyCustomerForm } = await import('../src/lib/customers.js');
    const f = { ...emptyCustomerForm('g-basic', '2026-12-21'), name: '김영희', phone: '010-1234-5678', address: '경북 청송군 사과길 27' };
    const id = await repo.add('customers', toCustomerDoc(f, { isNew: true }));
    expect(await repo.get('customers', id)).toMatchObject({ phoneDigits: '01012345678', totalAmount: 0, orderCount: 0, lastOrderDate: '', registeredAt: '2026-12-21' });
    await repo.update('customers', id, toCustomerDoc({ ...f, phone: '02-123-4567' }, { isNew: false }));
    expect(await repo.get('customers', id)).toMatchObject({ phone: '02-123-4567', phoneDigits: '021234567', totalAmount: 0 });
  });
  it('고객 일괄 등록: importOps()의 새 고객·덮어쓰기가 보안 규칙을 통과한다', async () => {
    const { classifyCustomerFile, importOps } = await import('../src/lib/customerCsv.js');
    const grades = [{ id: 'g-basic', name: '일반회원', isDefault: true }];
    const sheet = [['이름', '연락처', '메모'], ['일괄하나', '010-7000-0001', ''], ['일괄둘', '1070000002', '두 번째']];
    const ids = await repo.batchWrite(importOps(classifyCustomerFile(sheet, [], grades, '2026-12-22').rows, 'skip'));
    expect(ids).toHaveLength(2);
    const saved = await repo.get('customers', ids[1]);
    expect(saved).toMatchObject({ phoneDigits: '01070000002', totalAmount: 0, orderCount: 0, gradeId: 'g-basic' });
    const again = classifyCustomerFile([['이름', '연락처', '메모'], ['일괄둘', '010-7000-0002', '바꾼 메모']], [{ ...saved, id: ids[1] }], grades, '2026-12-22');
    expect(importOps(again.rows, 'skip')).toHaveLength(0); // 이미 저장된 고객은 건너뜀
    await repo.batchWrite(importOps(again.rows, 'overwrite'));
    expect(await repo.get('customers', ids[1])).toMatchObject({ memo: '바꾼 메모', name: '일괄둘', registeredAt: '2026-12-22' });
  });
  it('상품: toProductDoc()으로 등록·수정·삭제한다 (가격 정수, 판매중지)', async () => {
    const { toProductDoc } = await import('../src/lib/products.js');
    const id = await repo.add('products', toProductDoc({ name: '부사 사과', spec: '5kg', price: '25,000', active: true }));
    expect(await repo.get('products', id)).toMatchObject({ name: '부사 사과', price: 25000, active: true, searchText: '부사 사과 5kg' });
    await repo.update('products', id, toProductDoc({ name: '부사 사과', spec: '5kg', price: '0', active: false }));
    expect(await repo.get('products', id)).toMatchObject({ price: 0, active: false });
    await repo.remove('products', id);
    expect(await repo.get('products', id)).toBeNull();
  });
  it('주문: saveOrder·deleteOrders가 고객 누적값을 같은 batch에서 increment로 고친다', async () => {
    const store = await import('../src/data/orderStore.js');
    const { toCustomerDoc } = await import('../src/lib/customers.js');
    const cid = await repo.add('customers', toCustomerDoc({ name: '김영희', phone: '010-1234-5678', registeredAt: '2026-12-01' }, { isNew: true }));
    const cust = () => repo.get('customers', cid);
    const doc = (total, date) => ({ customerId: cid, buyerName: '김영희', buyerPhone: '010-1234-5678', receiverName: '김영희', receiverPhone: '010-1234-5678', receiverZip: '06236', receiverAddress: '서울 강남구 테헤란로 1', receiverAddressDetail: '101호', deliveryMemo: '', items: [{ productId: 'p1', name: '사과', spec: '5kg', price: total - 4000, qty: 1 }], shippingFee: 4000, totalAmount: total, orderDate: date, payerName: '김영희', paid: false, searchText: '' });

    // 새 주문 2건
    const a = await store.saveOrder({ doc: doc(34000, '2026-12-10'), orders: [], customers: [{ id: cid }] });
    let orders = await repo.listOnce('orders');
    const b = await store.saveOrder({ doc: doc(54000, '2026-12-20'), orders, customers: [{ id: cid }] });
    expect(await cust()).toMatchObject({ totalAmount: 88000, orderCount: 2, lastOrderDate: '2026-12-20' });
    const saved = await repo.get('orders', a.id);
    expect(saved).toMatchObject({ source: 'manual', shipStatus: 'unsent', totalAmount: 34000, customerId: cid });

    // 수정: 금액 차이만큼만 더한다 (34000 → 40000)
    orders = await repo.listOnce('orders');
    await store.saveOrder({ doc: doc(40000, '2026-12-10'), prev: orders.find((o) => o.id === a.id), orders, customers: [{ id: cid }] });
    expect(await cust()).toMatchObject({ totalAmount: 94000, orderCount: 2 });

    // 삭제: 빼고, 최근 주문일은 남은 주문에서 다시 구한다 → 되돌리기
    orders = await repo.listOnce('orders');
    const undo = await store.deleteOrders(orders.filter((o) => o.id === b.id), { orders, customers: [{ id: cid }] });
    expect(await cust()).toMatchObject({ totalAmount: 40000, orderCount: 1, lastOrderDate: '2026-12-10' });
    await undo();
    expect(await cust()).toMatchObject({ totalAmount: 94000, orderCount: 2, lastOrderDate: '2026-12-20' });
    expect(await repo.get('orders', b.id)).toMatchObject({ totalAmount: 54000 });
  });

  it('주문: 처음 보는 주문자를 고객으로도 등록하면 새 고객과 주문을 한 번에 저장한다', async () => {
    const store = await import('../src/data/orderStore.js');
    const { toCustomerDoc } = await import('../src/lib/customers.js');
    const newCustomer = toCustomerDoc({ name: '박새봄', phone: '010-5555-6666', registeredAt: '2026-12-22' }, { isNew: true });
    const doc = { customerId: '', buyerName: '박새봄', buyerPhone: '010-5555-6666', receiverName: '박새봄', receiverPhone: '010-5555-6666', receiverZip: '06236', receiverAddress: '서울 중구 세종대로 110', receiverAddressDetail: '없음', deliveryMemo: '', items: [], shippingFee: 0, totalAmount: 30000, orderDate: '2026-12-22', payerName: '박새봄', paid: true, searchText: '' };
    const { id, customerId } = await store.saveOrder({ doc, newCustomer, orders: [], customers: [] });
    expect(await repo.get('customers', customerId)).toMatchObject({ name: '박새봄', totalAmount: 30000, orderCount: 1, lastOrderDate: '2026-12-22' });
    expect(await repo.get('orders', id)).toMatchObject({ customerId, paid: true, paidAt: expect.any(String) });
  });

  it('주문 복제: 10명 연속 등록 → 주문 10건·주문자 누적값, [취소]는 되돌리고 원본은 그대로 (PRD 7-10)', async () => {
    const store = await import('../src/data/orderStore.js');
    const clone = await import('../src/features/orders/cloneOrder.js');
    const { toCustomerDoc } = await import('../src/lib/customers.js');
    const cid = await repo.add('customers', toCustomerDoc({ name: '김영희', phone: '010-1234-5678', registeredAt: '2026-12-01' }, { isNew: true }));
    const srcDoc = { customerId: cid, buyerName: '김영희', buyerPhone: '010-1234-5678', receiverName: '김영희', receiverPhone: '010-1234-5678', receiverZip: '06236', receiverAddress: '서울 강남구 테헤란로 1', receiverAddressDetail: '101호', deliveryMemo: '', items: [{ productId: 'p1', name: '사과', spec: '5kg', price: 30000, qty: 1 }], shippingFee: 4000, totalAmount: 34000, orderDate: '2026-12-01', payerName: '김입금', paid: true, searchText: '' };
    const { id: srcId } = await store.saveOrder({ doc: srcDoc, orders: [], customers: [{ id: cid }] });
    const src = await repo.get('orders', srcId);
    const draft = clone.makeCloneDraft({ ...src, id: srcId }, '2026-12-22');

    const ids = [];
    for (let n = 0; n < 10; n++) {
      const orders = await repo.listOnce('orders');
      const receiver = { receiverName: `받는이${n}`, receiverPhone: `0107000000${n}`, receiverZip: '06236', receiverAddress: '서울 중구 세종대로 110', receiverAddressDetail: '없음', deliveryMemo: '' };
      const r = await clone.saveOneClone({ draft, receiver, paid: false, payerName: draft.payerName, receiverCustomer: n === 0 ? toCustomerDoc({ name: '받는이0', phone: '01070000000', registeredAt: '2026-12-22' }, { isNew: true }) : null, orders, customers: [{ id: cid }] });
      ids.push(r.id);
      if (n === 0) expect(await repo.get('customers', r.alsoCustomerId)).toMatchObject({ name: '받는이0', totalAmount: 0, orderCount: 0 });
    }
    expect((await repo.listOnce({ col: 'orders', where: [['copiedFrom', '==', srcId]] })).length).toBe(10);
    expect(await repo.get('customers', cid)).toMatchObject({ totalAmount: 34000 * 11, orderCount: 11, lastOrderDate: '2026-12-22' });
    expect(await repo.get('orders', ids[3])).toMatchObject({ copiedFrom: srcId, shipStatus: 'unsent', paid: false, courierId: '', trackingNo: '', source: 'manual', payerName: '김입금', receiverName: '받는이3', orderDate: '2026-12-22' });

    // [취소] 1건: 삭제 + 누적값 되돌리기
    const orders = await repo.listOnce('orders');
    await clone.cancelClone(orders.find((o) => o.id === ids[9]), { orders, customers: [{ id: cid }] });
    expect(await repo.get('orders', ids[9])).toBeNull();
    expect(await repo.get('customers', cid)).toMatchObject({ totalAmount: 34000 * 10, orderCount: 10 });

    // 원본 주문은 한 글자도 바뀌지 않았다
    expect(await repo.get('orders', srcId)).toEqual(src);
  });

  it('카페24 가져오기: 400건씩 저장, 입금완료·cafe24, 고객 연결·새 고객·누적값, 중복 건너뜀 (C24-04~06)', async () => {
    const store = await import('../src/data/orderStore.js');
    const { toCustomerDoc } = await import('../src/lib/customers.js');
    const old = await repo.add('customers', toCustomerDoc({ name: '단골', phone: '010-8000-0001', registeredAt: '2026-01-01' }, { isNew: true }));
    await repo.update('customers', old, { totalAmount: 100000, orderCount: 2, lastOrderDate: '2026-11-01' }); // 고객 파일로 올린 누적값
    const mk = (n, phone, name, date) => ({ cafe24OrderNo: `C-${n}`, orderDate: date, buyerName: name, buyerPhone: phone, payerName: name, receiverName: name, receiverPhone: phone, receiverZip: '06236', receiverAddress: '서울 강남구 테헤란로 152', receiverAddressDetail: '카페24 원본', deliveryMemo: '', items: [{ productId: '', name: '사과', spec: '5kg', price: 10000, qty: 1 }], shippingFee: 0, totalAmount: 10000 });
    // 250건: 새 주문자 '신규'가 두 묶음(200 + 50)에 걸쳐 나온다
    const list = Array.from({ length: 250 }, (_, n) => (n % 5 === 0 ? mk(n, '010-8000-0001', '단골', '2026-12-10') : mk(n, '010-8000-0002', '신규', n === 249 ? '2026-12-21' : '2026-12-19')));
    const progress = [];
    const r = await store.importCafe24Orders(list, { orders: [], customers: await repo.listOnce('customers'), grades: [{ id: 'g-basic', isDefault: true }], today: '2026-12-22', onProgress: (d, t) => progress.push(`${d}/${t}`) });
    expect(r).toEqual({ saved: 250, skipped: 0, newCustomers: 1 });
    expect(progress).toEqual(['200/250', '250/250']);
    const cs = await repo.listOnce('customers');
    expect(cs.find((c) => c.id === old)).toMatchObject({ totalAmount: 100000 + 50 * 10000, orderCount: 52, lastOrderDate: '2026-12-10' });
    expect(cs.find((c) => c.name === '신규')).toMatchObject({ phoneDigits: '01080000002', gradeId: 'g-basic', totalAmount: 200 * 10000, orderCount: 200, lastOrderDate: '2026-12-21', address: '서울 강남구 테헤란로 152', addressDetail: '' });
    const o = (await repo.listOnce({ col: 'orders', where: [['cafe24OrderNo', '==', 'C-3']] }))[0];
    expect(o).toMatchObject({ source: 'cafe24', paid: true, paidAt: '2026-12-19', shipStatus: 'unsent', customerId: cs.find((c) => c.name === '신규').id });
    expect(o.searchText).toContain('01080000002');

    // 같은 파일을 다시 가져오면 모두 건너뛴다
    const again = await store.importCafe24Orders(list.slice(0, 3), { orders: await repo.listOnce('orders'), customers: cs, grades: [] });
    expect(again).toEqual({ saved: 0, skipped: 3, newCustomers: 0 });
    expect((await repo.listOnce('orders')).length).toBe(250);
  }, 30000); // 250건이라 기본 5초보다 오래 걸릴 수 있다
});
