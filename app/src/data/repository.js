import * as local from './localAdapter.js';
import * as remote from './firestoreAdapter.js';

// VITE_STORAGE=local|firestore 하나로 어느 쪽을 쓸지 고른다 (PRD 6-3)
const impl = import.meta.env.VITE_STORAGE === 'firestore' ? remote : local;

/** collection: 'customers' | 'products' | 'orders' | 'grades' | 'couriers' | 'settings' */
export const repo = {
  list: (col, query) => impl.list(col, query),
  get: (col, id) => impl.get(col, id),
  add: (col, data) => impl.add(col, data),
  update: (col, id, patch) => impl.update(col, id, patch),
  remove: (col, id) => impl.remove(col, id),
  subscribe: (col, query, cb) => impl.subscribe(col, query, cb), // 해제 함수 반환
  /** ops: [{type:'add'|'update'|'remove'|'replace', col, id?, data?, patch?, rows?}] */
  batch: (ops) => impl.batch(ops),
  isInitialized: () => impl.isInitialized(),
  markInitialized: () => impl.markInitialized(),
};

export const COLLECTIONS = ['orders', 'customers', 'products', 'grades', 'couriers', 'settings'];
export const SETTINGS_ID = 'profile';
