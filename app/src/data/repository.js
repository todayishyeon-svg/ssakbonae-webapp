// 화면은 이 repo만 불러 데이터를 읽고 쓴다. 실제 저장소는 Firestore 하나다 (CLAUDE.md).
import * as store from './firestoreAdapter.js';

/** collection: 'customers' | 'products' | 'orders' | 'grades' | 'couriers' | 'settings' */
export const repo = {
  list: (col, query) => store.list(col, query),
  get: (col, id) => store.get(col, id),
  add: (col, data) => store.add(col, data),
  update: (col, id, patch) => store.update(col, id, patch),
  remove: (col, id) => store.remove(col, id),
  subscribe: (col, query, cb) => store.subscribe(col, query, cb), // 해제 함수 반환
  /** ops: [{type:'add'|'update'|'remove'|'replace', col, id?, data?, patch?, rows?}] */
  batch: (ops) => store.batch(ops),
  isInitialized: () => store.isInitialized(),
  markInitialized: () => store.markInitialized(),
};

export const COLLECTIONS = ['orders', 'customers', 'products', 'grades', 'couriers', 'settings'];
export const SETTINGS_ID = 'profile';
