// 첫 로그인 처리 (PRD 7-3): users/{uid} 문서가 없으면 기본값을 한 번의 writeBatch로 만든다.
//  - users/{uid}: displayName, email, createdAt, smsTemplates
//  - grades: 일반회원(isDefault), 정회원
//  - couriers: PRD 7-7의 5곳, CJ대한통운 isDefault
import { doc, getDoc, getDocFromServer, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { DEFAULT_GRADES, DEFAULT_SETTINGS, defaultCouriers } from './defaults.js';

const TIMEOUT_MS = 15000;

function withTimeout(promise) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'deadline-exceeded' })), TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function setup(user) {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  // 앞서 시간이 넘은 쓰기가 이 기기 캐시에만 남아 있으면, 서버에 정말 있는지 다시 본다
  if (snap.exists() && !snap.metadata.hasPendingWrites) return false;
  if (snap.exists()) {
    const server = await getDocFromServer(userRef);
    if (server.exists()) return false;
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.set(userRef, {
    displayName: user.displayName || '',
    email: user.email || '',
    createdAt: now,
    smsTemplates: { ...DEFAULT_SETTINGS.smsTemplates },
  });
  DEFAULT_GRADES.forEach(({ id, name, order, isDefault }) => {
    batch.set(doc(db, 'users', user.uid, 'grades', id), { name, order, isDefault, createdAt: now });
  });
  defaultCouriers().forEach(({ id, ...c }) => {
    batch.set(doc(db, 'users', user.uid, 'couriers', id), { ...c, createdAt: now });
  });
  await batch.commit();
  return true;
}

/** 처음이면 기본값을 만들고 true, 이미 있으면 false. 실패하면 Firestore 오류를 그대로 던진다 */
export function ensureUserSetup(user) {
  return withTimeout(setup(user));
}
