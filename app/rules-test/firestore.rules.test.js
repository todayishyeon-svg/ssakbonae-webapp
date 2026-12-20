// firestore.rules 검사 (PRD 7-2). Firestore 에뮬레이터가 켜져 있을 때만 돈다: npm run test:rules
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';

const hasEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;

describe.skipIf(!hasEmulator)('firestore.rules', () => {
  let env;
  const me = () => env.authenticatedContext('me').firestore();
  const other = () => env.authenticatedContext('other').firestore();
  const guest = () => env.unauthenticatedContext().firestore();
  const customer = { name: '김영희', phoneDigits: '01012345678' };
  const order = { shipStatus: 'unsent', totalAmount: 45000 };

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-ssakbonae',
      firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
    });
  });
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users/me'), { displayName: '나' });
      await setDoc(doc(db, 'users/me/customers/c1'), customer);
      await setDoc(doc(db, 'users/me/orders/o1'), order);
      await setDoc(doc(db, 'users/me/products/p1'), { name: '사과', price: 30000 });
    });
  });
  afterAll(async () => env?.cleanup());

  it('본인은 users/{uid}와 5개 컬렉션을 읽고 쓴다', async () => {
    await assertSucceeds(getDoc(doc(me(), 'users/me')));
    await assertSucceeds(updateDoc(doc(me(), 'users/me'), { farmName: '햇살농원' }));
    for (const col of ['customers', 'products', 'orders', 'grades', 'couriers']) {
      await assertSucceeds(getDoc(doc(me(), `users/me/${col}/x`)));
    }
    await assertSucceeds(setDoc(doc(me(), 'users/me/products/p2'), { name: '배', price: 20000 }));
    await assertSucceeds(setDoc(doc(me(), 'users/me/grades/g1'), { name: '정회원', isDefault: false }));
    await assertSucceeds(setDoc(doc(me(), 'users/me/couriers/cr-cj'), { name: 'CJ대한통운' }));
    await assertSucceeds(deleteDoc(doc(me(), 'users/me/products/p1')));
  });

  it('다른 사람·로그인 안 한 사람은 읽지도 쓰지도 못한다', async () => {
    await assertFails(getDoc(doc(other(), 'users/me')));
    await assertFails(getDoc(doc(other(), 'users/me/customers/c1')));
    await assertFails(setDoc(doc(other(), 'users/me/products/p9'), { name: 'x' }));
    await assertFails(deleteDoc(doc(other(), 'users/me/orders/o1')));
    await assertFails(getDoc(doc(guest(), 'users/me')));
    await assertFails(getDoc(doc(guest(), 'users/me/orders/o1')));
  });

  it('정해진 컬렉션 말고는 모두 거부한다', async () => {
    await assertFails(setDoc(doc(me(), 'users/me/notes/n1'), { a: 1 }));
    await assertFails(getDoc(doc(me(), 'users/me/notes/n1')));
    await assertFails(setDoc(doc(me(), 'users/me/products/p1/sub/s1'), { a: 1 }));
    await assertFails(setDoc(doc(me(), 'other/x'), { a: 1 }));
    await assertFails(getDocs(collection(me(), 'users'))); // 남의 것까지 목록으로 보기
  });

  it('고객: 이름과 연락처(숫자 9~11자리, 0으로 시작)를 검사한다', async () => {
    await assertSucceeds(setDoc(doc(me(), 'users/me/customers/c2'), { name: '박', phoneDigits: '0212345678' }));
    await assertFails(setDoc(doc(me(), 'users/me/customers/c3'), { name: '', phoneDigits: '01012345678' }));
    await assertFails(setDoc(doc(me(), 'users/me/customers/c3'), { name: '이', phoneDigits: '010-1234-5678' }));
    await assertFails(setDoc(doc(me(), 'users/me/customers/c3'), { name: '이', phoneDigits: '1012345678' }));
    await assertFails(setDoc(doc(me(), 'users/me/customers/c3'), { name: '이' }));
    await assertFails(updateDoc(doc(me(), 'users/me/customers/c1'), { phoneDigits: '12' }));
    await assertSucceeds(updateDoc(doc(me(), 'users/me/customers/c1'), { memo: '단골' }));
  });

  it('주문: 발송 상태와 총액(0 이상 정수)을 검사한다', async () => {
    await assertSucceeds(setDoc(doc(me(), 'users/me/orders/o2'), { shipStatus: 'sent', totalAmount: 0 }));
    await assertFails(setDoc(doc(me(), 'users/me/orders/o3'), { shipStatus: 'lost', totalAmount: 1000 }));
    await assertFails(setDoc(doc(me(), 'users/me/orders/o3'), { shipStatus: 'unsent', totalAmount: 1000.5 }));
    await assertFails(setDoc(doc(me(), 'users/me/orders/o3'), { shipStatus: 'unsent', totalAmount: -1 }));
    await assertFails(setDoc(doc(me(), 'users/me/orders/o3'), { shipStatus: 'unsent', totalAmount: '1000' }));
    await assertSucceeds(updateDoc(doc(me(), 'users/me/orders/o1'), { shipStatus: 'sent' }));
  });
});
