// Firestore 데이터 계층 (PRD 7-1). 로그인한 사람의 users/{uid}/{collection}만 다룬다.
// 화면은 firebase/firestore를 직접 부르지 않고 이 함수들만 쓴다 (CLAUDE.md).
//
//   listOnce(query)                     한 번 읽기 → [{ id, ...필드 }]
//   get(col, id)                        문서 하나 → { id, ...필드 } | null
//   add(col, data)                      새 문서 → id (createdAt·updatedAt 자동)
//   update(col, id, patch)              고치기 (updatedAt 자동)
//   remove(col, id)                     지우기
//   subscribe(query, onData, onError)   실시간 구독 → 해제 함수
//   count(query)                        개수만 서버에서 센다 (온라인 필요)
//   batchWrite(ops)                     여러 쓰기를 한 번에 (writeBatch, 500건씩). update에 inc: { 필드: 더할 수 }를 주면 increment
//   newId(col)                          저장 전에 새 문서 번호를 만든다 (같은 batch에서 서로 가리킬 때)
//   subscribeProfile / updateProfile    users/{uid} 문서 (농가 정보, 글씨 크기, 문자 템플릿)
//
// query는 컬렉션 이름('orders') 또는
//   { col: 'orders', where: [['shipStatus', '==', 'unsent']], orderBy: [['orderDate', 'desc']], limit: 50 }
//
// 오프라인이면 쓰기는 이 기기에 먼저 반영되고 연결되면 Firestore가 알아서 올린다(persistentLocalCache).
// 그래서 오프라인일 때는 서버 응답을 기다리지 않고 바로 돌려준다. 나중에 실패하면 'ssakbonae:sync-error' 이벤트를 보낸다.
import {
  collection,
  deleteDoc,
  getCountFromServer,
  doc,
  getDoc,
  getDocs,
  increment,
  limit as limitTo,
  onSnapshot,
  orderBy,
  query as makeQuery,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase.js';

export const COLLECTIONS = ['customers', 'products', 'orders', 'grades', 'couriers'];
export const SYNC_ERROR_EVENT = 'ssakbonae:sync-error';

/** Firebase 오류처럼 code를 가진 오류 */
export class RepoError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RepoError';
    this.code = code;
  }
}

function currentUid() {
  const uid = auth?.currentUser?.uid;
  if (!uid) throw new RepoError('unauthenticated', '로그인하지 않아서 요청하지 않았어요');
  return uid;
}

function colRef(col) {
  if (!COLLECTIONS.includes(col)) throw new RepoError('invalid-argument', `모르는 컬렉션이에요: ${col}`);
  return collection(db, 'users', currentUid(), col);
}

function toQuery(q) {
  const spec = typeof q === 'string' ? { col: q } : q || {};
  const parts = [
    ...(spec.where || []).map(([field, op, value]) => where(field, op, value)),
    ...(spec.orderBy || []).map(([field, dir = 'asc']) => orderBy(field, dir)),
  ];
  if (spec.limit) parts.push(limitTo(spec.limit));
  return makeQuery(colRef(spec.col), ...parts);
}

/** 문서 id: 비어 있거나 '/'가 들어가면 경로가 바뀌므로 막는다 */
function docRef(col, id) {
  const ref = colRef(col);
  if (typeof id !== 'string' || !id.trim() || id.includes('/')) throw new RepoError('invalid-argument', `문서 번호가 올바르지 않아요: ${id}`);
  return doc(ref, id);
}

const toRow = (snap) => ({ id: snap.id, ...snap.data() });
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** 온라인이면 서버 저장까지 기다리고, 오프라인이면 기다리지 않는다 */
async function settle(write) {
  if (!isOffline()) return write;
  write.catch((error) => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(SYNC_ERROR_EVENT, { detail: error }));
  });
  return undefined;
}

/** id·createdAt처럼 사용자가 바꾸면 안 되는 필드는 뺀다 */
function clean(data) {
  const { id, createdAt, updatedAt, ...rest } = data || {};
  return rest;
}

export async function listOnce(q) {
  const snap = await getDocs(toQuery(q));
  return snap.docs.map(toRow);
}

export async function get(col, id) {
  const snap = await getDoc(docRef(col, id));
  return snap.exists() ? toRow(snap) : null;
}

export async function add(col, data) {
  const ref = doc(colRef(col)); // id를 먼저 만들어 오프라인에서도 바로 돌려준다
  const now = serverTimestamp();
  await settle(setDoc(ref, { ...clean(data), createdAt: now, updatedAt: now }));
  return ref.id;
}

export async function update(col, id, patch) {
  await settle(updateDoc(docRef(col, id), { ...clean(patch), updatedAt: serverTimestamp() }));
}

export async function remove(col, id) {
  await settle(deleteDoc(docRef(col, id)));
}

/**
 * 실시간 구독. onData(rows, { fromCache, hasPendingWrites }), onError(error).
 * 로그인하지 않았으면 요청하지 않고 'unauthenticated' 오류를 던진다.
 */
export function subscribe(q, onData, onError) {
  const ref = toQuery(q);
  return onSnapshot(
    ref,
    (snap) => onData(snap.docs.map(toRow), { fromCache: snap.metadata.fromCache, hasPendingWrites: snap.metadata.hasPendingWrites }),
    (error) => onError?.(error),
  );
}

/** 조건에 맞는 문서 개수 (예: 이 택배사로 보낸 주문 수) */
export async function count(q) {
  const snap = await getCountFromServer(toQuery(q));
  return snap.data().count;
}

const BATCH_LIMIT = 500;

function incFields(inc) {
  return Object.fromEntries(
    Object.entries(inc || {})
      .filter(([, n]) => Number.isFinite(n) && n !== 0)
      .map(([k, n]) => [k, increment(n)]),
  );
}

/** 저장하기 전에 새 문서 번호를 만든다 (예: 새 고객과 그 고객의 주문을 한 batch로 저장) */
export function newId(col) {
  return doc(colRef(col)).id;
}

/**
 * 여러 쓰기를 writeBatch로 한 번에. ops: [{ type: 'set'|'update'|'delete', col, id, data, inc }]
 * update의 inc: { totalAmount: 5000, orderCount: 1 }은 서버 값에 더한다(increment, 음수면 뺀다).
 * set은 createdAt·updatedAt, update는 updatedAt을 넣는다. 500건이 넘으면 500건씩 나눠 차례로 저장한다.
 * 그래서 "옮긴 뒤 지우기"처럼 순서가 있는 일은 지우기를 맨 끝에 둔다.
 */
export async function batchWrite(ops) {
  const now = serverTimestamp();
  const refs = ops.map((op) => (op.type === 'set' && !op.id ? doc(colRef(op.col)) : docRef(op.col, op.id)));
  // 나눠진 묶음은 차례로 저장한다: 앞 묶음이 실패하면 뒤 묶음(예: 맨 끝의 삭제)은 실행하지 않는다
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((op, k) => {
      const ref = refs[i + k];
      if (op.type === 'set') batch.set(ref, { ...clean(op.data), createdAt: now, updatedAt: now });
      else if (op.type === 'update') batch.update(ref, { ...clean(op.data), ...incFields(op.inc), updatedAt: now });
      else if (op.type === 'delete') batch.delete(ref);
      else throw new RepoError('invalid-argument', `모르는 쓰기 종류예요: ${op.type}`);
    });
    await settle(batch.commit());
  }
  return refs.map((ref) => ref.id);
}

/* ---- users/{uid} 문서: 농가 정보(farmName, ownerPhone, address), fontScale, smsTemplates ---- */
const profileRef = () => doc(db, 'users', currentUid());

export async function getProfile() {
  const snap = await getDoc(profileRef());
  return snap.exists() ? snap.data() : null;
}

/** 고칠 필드만 넣는다 (merge). smsTemplates 같은 묶음도 보낸 칸만 바뀌고 나머지 칸은 남는다 */
export async function updateProfile(patch) {
  await settle(setDoc(profileRef(), { ...clean(patch), updatedAt: serverTimestamp() }, { merge: true }));
}

export function subscribeProfile(onData, onError) {
  return onSnapshot(
    profileRef(),
    (snap) => onData(snap.exists() ? snap.data() : null, { fromCache: snap.metadata.fromCache }),
    (error) => onError?.(error),
  );
}
