// 디자인 단계 저장소: localStorage. 화면은 repository.js만 부른다.
// 키에 버전(v1)을 붙여 구조가 바뀌면 변환 코드를 넣는다 (PRD 6-3).

const KEY = (col) => `ssakbonae:v1:${col}`;
const EVENT = 'ssak:change';

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

function read(col) {
  try {
    return JSON.parse(localStorage.getItem(KEY(col)) || '[]');
  } catch {
    return [];
  }
}
function write(col, rows) {
  localStorage.setItem(KEY(col), JSON.stringify(rows));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: col }));
}
function applyQuery(rows, query) {
  return query?.where ? rows.filter(query.where) : rows;
}

export async function list(col, query) {
  return applyQuery(read(col), query);
}
export async function get(col, id) {
  return read(col).find((r) => r.id === id) || null;
}
export async function add(col, data) {
  const now = new Date().toISOString();
  const row = { id: data.id || newId(), ...data, createdAt: now, updatedAt: now };
  write(col, [...read(col), row]);
  return row;
}
export async function update(col, id, patch) {
  const now = new Date().toISOString();
  let updated = null;
  const rows = read(col).map((r) => (r.id === id ? (updated = { ...r, ...patch, updatedAt: now }) : r));
  if (!updated) throw new Error(`${col}/${id} 문서를 찾을 수 없어요`);
  write(col, rows);
  return updated;
}
export async function remove(col, id) {
  write(col, read(col).filter((r) => r.id !== id));
}
/** 해제 함수 반환. 같은 탭('ssak:change')과 다른 탭('storage') 변경을 모두 받는다 */
export function subscribe(col, query, cb) {
  const emit = () => cb(applyQuery(read(col), query));
  const onLocal = (e) => { if (e.detail === col) emit(); };
  const onStorage = (e) => { if (e.key === KEY(col)) emit(); };
  window.addEventListener(EVENT, onLocal);
  window.addEventListener('storage', onStorage);
  emit();
  return () => {
    window.removeEventListener(EVENT, onLocal);
    window.removeEventListener('storage', onStorage);
  };
}

/* ---- 여러 건 한 번에 (Firestore 단계에서는 writeBatch 500건 단위) ---- */
export async function batch(ops) {
  const now = new Date().toISOString();
  const touched = new Map();
  const rowsOf = (col) => {
    if (!touched.has(col)) touched.set(col, read(col));
    return touched.get(col);
  };
  const results = [];
  for (const op of ops) {
    const rows = rowsOf(op.col);
    if (op.type === 'add') {
      const row = { createdAt: now, ...op.data, id: op.data.id || newId(), updatedAt: now };
      rows.push(row);
      results.push(row);
    } else if (op.type === 'update') {
      const i = rows.findIndex((r) => r.id === op.id);
      if (i >= 0) rows[i] = { ...rows[i], ...op.patch, updatedAt: now };
    } else if (op.type === 'remove') {
      const i = rows.findIndex((r) => r.id === op.id);
      if (i >= 0) rows.splice(i, 1);
    } else if (op.type === 'replace') {
      touched.set(op.col, op.rows.map((r) => ({ createdAt: now, updatedAt: now, ...r, id: r.id || newId() })));
    }
  }
  for (const [col, rows] of touched) write(col, rows);
  return results;
}

export function isInitialized() {
  return localStorage.getItem(KEY('meta')) !== null;
}
export function markInitialized() {
  localStorage.setItem(KEY('meta'), JSON.stringify({ initializedAt: new Date().toISOString() }));
}
