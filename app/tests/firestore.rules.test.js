// firestore.rules 검사 (PRD 7-2). Firestore 에뮬레이터가 켜져 있을 때만 돈다: npm run test:rules
// 규칙이 틀리면 규칙을 고친다. 테스트를 통과시키려고 규칙을 느슨하게 풀지 않는다.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const hasEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;
const COLS = ['customers', 'products', 'orders', 'grades', 'couriers'];

// 규칙을 통과하는 최소 문서
const customer = { name: '김영희', phoneDigits: '01012345678' };
const order = { shipStatus: 'unsent', totalAmount: 45000, receiverZip: '06236', receiverAddress: '서울 강남구 테헤란로 152', receiverAddressDetail: '101동 1203호' };
const valid = { customers: customer, orders: order, products: { name: '사과', price: 30000 }, grades: { name: '정회원', isDefault: false }, couriers: { name: 'CJ대한통운', active: true } };

describe.skipIf(!hasEmulator)('firestore.rules', () => {
  let env;
  const userA = () => env.authenticatedContext('userA').firestore();
  const guest = () => env.unauthenticatedContext().firestore();

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-ssakbonae',
      firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
    });
  });
  beforeEach(async () => {
    await env.clearFirestore();
    // A·B 둘 다 데이터를 미리 넣어 둔다 (규칙을 끈 채로)
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      for (const u of ['userA', 'userB']) {
        await setDoc(doc(db, `users/${u}`), { farmName: `${u} 농원` });
        for (const col of COLS) await setDoc(doc(db, `users/${u}/${col}/x1`), valid[col]);
      }
      await setDoc(doc(db, 'public/notice'), { text: '공지' });
    });
  });
  afterAll(async () => env?.cleanup());

  describe('로그인 안 한 사용자', () => {
    it('users 아래 모든 읽기를 거부한다', async () => {
      await assertFails(getDoc(doc(guest(), 'users/userA')));
      await assertFails(getDocs(collection(guest(), 'users')));
      for (const col of COLS) {
        await assertFails(getDoc(doc(guest(), `users/userA/${col}/x1`)));
        await assertFails(getDocs(collection(guest(), `users/userA/${col}`)));
      }
    });

    it('users 아래 모든 쓰기(만들기·고치기·지우기)를 거부한다', async () => {
      await assertFails(setDoc(doc(guest(), 'users/userA'), { farmName: 'x' }));
      await assertFails(setDoc(doc(guest(), 'users/guest'), { farmName: 'x' }));
      for (const col of COLS) {
        await assertFails(setDoc(doc(guest(), `users/userA/${col}/new`), valid[col]));
        await assertFails(updateDoc(doc(guest(), `users/userA/${col}/x1`), { memo: 'x' }));
        await assertFails(deleteDoc(doc(guest(), `users/userA/${col}/x1`)));
      }
    });
  });

  describe('사용자 A: 자기 데이터', () => {
    it('users/{A} 문서를 읽고 쓴다', async () => {
      await assertSucceeds(getDoc(doc(userA(), 'users/userA')));
      await assertSucceeds(setDoc(doc(userA(), 'users/userA'), { farmName: '햇살농원' }, { merge: true }));
    });

    for (const col of COLS) {
      it(`${col}: 읽기·목록·만들기·고치기·지우기를 허용한다`, async () => {
        await assertSucceeds(getDoc(doc(userA(), `users/userA/${col}/x1`)));
        await assertSucceeds(getDocs(collection(userA(), `users/userA/${col}`)));
        await assertSucceeds(setDoc(doc(userA(), `users/userA/${col}/new`), valid[col]));
        await assertSucceeds(updateDoc(doc(userA(), `users/userA/${col}/x1`), { memo: '고침' }));
        await assertSucceeds(deleteDoc(doc(userA(), `users/userA/${col}/x1`)));
      });
    }

    it('writeBatch로 여러 컬렉션을 한 번에 쓴다', async () => {
      const db = userA();
      const b = writeBatch(db);
      b.set(doc(db, 'users/userA/orders/b1'), order);
      b.update(doc(db, 'users/userA/customers/x1'), { totalAmount: 45000, orderCount: 1 });
      await assertSucceeds(b.commit());
    });
  });

  describe('사용자 A가 사용자 B 데이터', () => {
    it('읽기를 거부한다', async () => {
      await assertFails(getDoc(doc(userA(), 'users/userB')));
      for (const col of COLS) {
        await assertFails(getDoc(doc(userA(), `users/userB/${col}/x1`)));
        await assertFails(getDocs(collection(userA(), `users/userB/${col}`)));
      }
      await assertFails(getDocs(collection(userA(), 'users'))); // 모든 사용자 목록
    });

    it('쓰기를 거부한다', async () => {
      await assertFails(setDoc(doc(userA(), 'users/userB'), { farmName: '가로채기' }, { merge: true }));
      for (const col of COLS) {
        await assertFails(setDoc(doc(userA(), `users/userB/${col}/new`), valid[col]));
        await assertFails(updateDoc(doc(userA(), `users/userB/${col}/x1`), { memo: 'x' }));
        await assertFails(deleteDoc(doc(userA(), `users/userB/${col}/x1`)));
      }
    });

    it('B에게 쓰는 줄이 하나라도 섞인 writeBatch는 통째로 거부한다', async () => {
      const db = userA();
      const b = writeBatch(db);
      b.set(doc(db, 'users/userA/orders/ok'), order);
      b.set(doc(db, 'users/userB/orders/bad'), order);
      await assertFails(b.commit());
      await assertSucceeds(getDoc(doc(userA(), 'users/userA/orders/ok')).then((s) => {
        if (s.exists()) throw new Error('일부만 저장됨');
      }));
    });
  });

  describe('주문 저장 검사', () => {
    const put = (patch) => setDoc(doc(userA(), 'users/userA/orders/o9'), { ...order, ...patch });

    it('올바른 주문은 저장된다 (발송완료, 0원 주문도)', async () => {
      await assertSucceeds(put({}));
      await assertSucceeds(put({ shipStatus: 'sent', totalAmount: 0 }));
    });

    it('receiverZip이 5자리 숫자가 아니면 거부한다', async () => {
      for (const receiverZip of ['1234', '123456', '0623a', '06 236', '', 6236]) await assertFails(put({ receiverZip }));
      const { receiverZip, ...noZip } = order;
      await assertFails(setDoc(doc(userA(), 'users/userA/orders/o9'), noZip));
    });

    it('기본주소·상세주소가 비어 있으면 거부한다 (빈칸만 있어도)', async () => {
      await assertFails(put({ receiverAddress: '' }));
      await assertFails(put({ receiverAddress: '   ' }));
      await assertFails(put({ receiverAddressDetail: '' }));
      await assertFails(put({ receiverAddressDetail: '  ' }));
      await assertFails(put({ receiverAddress: null }));
      const { receiverAddressDetail, ...noDetail } = order;
      await assertFails(setDoc(doc(userA(), 'users/userA/orders/o9'), noDetail));
    });

    it('shipStatus가 정해진 값(unsent·sent)이 아니면 거부한다', async () => {
      for (const shipStatus of ['lost', 'SENT', '', null, 1]) await assertFails(put({ shipStatus }));
    });

    it('totalAmount가 음수이거나 정수가 아니면 거부한다', async () => {
      for (const totalAmount of [-1, -45000, 1000.5, '1000', null]) await assertFails(put({ totalAmount }));
    });

    it('배송비(shippingFee)가 음수이거나 소수이면 거부한다 (0원·정수는 저장, 없는 예전 주문도 저장)', async () => {
      await assertSucceeds(put({ shippingFee: 0 }));
      await assertSucceeds(put({ shippingFee: 4000, totalAmount: 49000 }));
      await assertSucceeds(put({})); // 배송비 칸이 없는 예전 주문
      for (const shippingFee of [-1, -4000, 0.5, 3500.5, -0.1]) await assertFails(put({ shippingFee }));
      for (const shippingFee of ['4000', null, true]) await assertFails(put({ shippingFee }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/orders/x1'), { shippingFee: -4000 }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/orders/x1'), { shippingFee: 3000.5 }));
      await assertSucceeds(updateDoc(doc(userA(), 'users/userA/orders/x1'), { shippingFee: 3000 }));
    });

    it('고칠 때도 같은 검사를 한다', async () => {
      await assertSucceeds(updateDoc(doc(userA(), 'users/userA/orders/x1'), { shipStatus: 'sent' }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/orders/x1'), { receiverZip: '123' }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/orders/x1'), { totalAmount: -10 }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/orders/x1'), { receiverAddressDetail: '' }));
    });
  });

  describe('고객 저장 검사', () => {
    const put = (data) => setDoc(doc(userA(), 'users/userA/customers/c9'), data);

    it('올바른 고객은 저장된다', async () => {
      await assertSucceeds(put({ name: '박', phoneDigits: '0212345678' }));
      await assertSucceeds(put({ name: '이순자', phoneDigits: '01012345678' }));
    });

    it('이름이 비어 있으면 거부한다 (빈칸만 있어도)', async () => {
      await assertFails(put({ name: '', phoneDigits: '01012345678' }));
      await assertFails(put({ name: '   ', phoneDigits: '01012345678' }));
      await assertFails(put({ phoneDigits: '01012345678' }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/customers/x1'), { name: '' }));
    });

    it('phoneDigits 형식(0으로 시작하는 숫자 9~11자리)이 아니면 거부한다', async () => {
      for (const phoneDigits of ['010-1234-5678', '1012345678', '01012', '010123456789', '', 1012345678]) await assertFails(put({ name: '이', phoneDigits }));
      await assertFails(put({ name: '이' }));
      await assertFails(updateDoc(doc(userA(), 'users/userA/customers/x1'), { phoneDigits: '12' }));
    });
  });

  describe('users/{uid} 밖의 경로', () => {
    it('로그인한 사용자도 거부한다', async () => {
      await assertFails(getDoc(doc(userA(), 'public/notice')));
      await assertFails(setDoc(doc(userA(), 'public/notice2'), { a: 1 }));
      await assertFails(setDoc(doc(userA(), 'customers/c1'), customer)); // users 아래가 아닌 같은 이름 컬렉션
      await assertFails(getDocs(collection(userA(), 'orders')));
    });

    it('정해진 5개 말고 다른 하위 컬렉션, 더 깊은 경로도 거부한다', async () => {
      await assertFails(setDoc(doc(userA(), 'users/userA/notes/n1'), { a: 1 }));
      await assertFails(getDoc(doc(userA(), 'users/userA/notes/n1')));
      await assertFails(setDoc(doc(userA(), 'users/userA/products/x1/sub/s1'), { a: 1 }));
      await assertFails(setDoc(doc(userA(), 'users/userA/orders/x1/items/i1'), { a: 1 }));
    });
  });
});
