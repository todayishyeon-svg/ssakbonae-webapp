import { createContext, useContext, useEffect, useMemo, useState } from 'react';
// 모든 컬렉션과 users/{uid} 문서를 repository.js로 구독해서 화면에 나눠 준다.
// 주문 쓰기는 orderStore.js(고객 누적값을 같은 writeBatch에서 함께 고침)로 한다.
import * as repo from './repository.js';
import * as orderStore from './orderStore.js';
import { saveOneClone, cancelClone } from '../features/orders/cloneOrder.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { useAuth } from '../app/AuthProvider.jsx';
import { customerStats } from '../lib/stats.js';
import { reportIfAuthLost } from '../lib/authLost.js';
import { digits, todayKST } from '../lib/format.js';

const DataCtx = createContext(null);

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
const COLS = ['orders', 'customers', 'products', 'grades', 'couriers'];

export function DataProvider({ children }) {
  const uid = useAuth()?.user?.uid;
  const [rows, setRows] = useState({});
  const [profile, setProfile] = useState(null);
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) {
      setRows({});
      setProfile(null);
      setErrors({});
      return undefined;
    }
    const fail = (key) => (error) => {
      reportIfAuthLost(error);
      setErrors((e) => ({ ...e, [key]: error }));
    };
    const ok = (key) => setErrors((e) => (e[key] ? { ...e, [key]: null } : e));
    try {
      const offs = COLS.map((col) =>
        repo.subscribe(
          col,
          (data) => {
            ok(col);
            setRows((r) => ({ ...r, [col]: col === 'orders' || col === 'customers' ? data : [...data].sort(byOrder) }));
          },
          fail(col),
        ),
      );
      offs.push(
        repo.subscribeProfile((p) => {
          ok('profile');
          setProfile(p || {});
        }, fail('profile')),
      );
      return () => offs.forEach((off) => off());
    } catch (error) {
      reportIfAuthLost(error);
      setErrors({ all: error });
      return undefined;
    }
  }, [uid, attempt]);

  const orders = rows.orders || [];
  const customers = rows.customers || [];
  const products = rows.products || [];
  const grades = rows.grades || [];
  const couriers = rows.couriers || [];
  const loading = !!uid && !errors.all && COLS.some((c) => !rows[c] && !errors[c]);
  const error = errors.all || COLS.map((c) => errors[c]).find(Boolean) || errors.profile || null;

  const settings = useMemo(() => {
    const p = profile || {};
    return {
      ...DEFAULT_SETTINGS,
      farm: { name: p.farmName || '', phone: p.ownerPhone || '', addr: p.address || '' },
      defaultShippingFee: Number.isInteger(p.defaultShippingFee) ? p.defaultShippingFee : DEFAULT_SETTINGS.defaultShippingFee,
      cafe24Mapping: p.cafe24Mapping || {},
      smsTemplates: { ...DEFAULT_SETTINGS.smsTemplates, ...(p.smsTemplates || {}) },
    };
  }, [profile]);

  const stats = useMemo(() => customerStats(orders), [orders]);

  const value = useMemo(() => {
    const courierById = (id) => couriers.find((c) => c.id === id);
    const defaultCourier = couriers.find((c) => c.isDefault && c.active !== false) || couriers.find((c) => c.active !== false);
    const byIds = (ids) => ids.map((id) => orders.find((o) => o.id === id)).filter(Boolean);

    const actions = {
      /* ---- 설정 ---- */
      saveSettings: (patch) => repo.updateProfile(patch),

      /* ---- 주문 ---- */
      /** 주문 저장 + 고객 누적값 (ORD-01·02·09). → { id, customerId } */
      saveOrder: ({ doc, prev, newCustomer }) => orderStore.saveOrder({ doc, prev, newCustomer, orders, customers }),
      /** 여러 주문 상태를 한 번에. 되돌리기 함수를 돌려준다 */
      patchOrders: (ids, patchFn) => orderStore.patchOrders(byIds(ids).map((o) => ({ order: o, patch: patchFn(o) }))),
      setShipped(ids, on) {
        return actions.patchOrders(ids, (o) => (on ? { shipStatus: 'sent', shippedAt: o.shippedAt || todayKST() } : { shipStatus: 'unsent', shippedAt: null }));
      },
      setPaid(ids, on) {
        return actions.patchOrders(ids, (o) => (on ? { paid: true, paidAt: o.paidAt || todayKST() } : { paid: false, paidAt: null }));
      },
      /** 운송장번호 저장 = 발송완료 (SHP-03) */
      saveTracking(entries) {
        return actions.patchOrders(entries.map((e) => e.id), (o) => {
          const e = entries.find((x) => x.id === o.id);
          const c = courierById(e.courierId);
          return { courierId: e.courierId, courierName: c?.name || '', trackingNo: digits(e.trackingNo), shipStatus: 'sent', shippedAt: o.shippedAt || todayKST() };
        });
      },
      deleteOrders: (ids) => orderStore.deleteOrders(byIds(ids), { orders, customers }),
      /** 주문 복제 1건 저장 (PRD 7-10). 원본은 바꾸지 않는다 → { id, alsoCustomerId, doc } */
      saveClone: (args) => saveOneClone({ ...args, orders, customers }),
      /** 방금 복제한 주문 [취소]: 삭제 + 주문자 누적값 되돌리기 */
      cancelClone: (id) => {
        const o = orders.find((x) => x.id === id);
        if (!o) return Promise.resolve(); // 이미 지워졌으면 할 일 없음
        return cancelClone(o, { orders, customers });
      },
      /** 카페24 주문 가져오기 (C24-04~06): 중복 건너뜀, 입금완료, 고객 연결·새 고객, 400건씩 → { saved, skipped, newCustomers } */
      importOrders: (list, { onProgress } = {}) => orderStore.importCafe24Orders(list, { orders, customers, grades, onProgress }),
    };

    return { orders, customers, products, grades, couriers, settings, stats, courierById, defaultCourier, actions, loading, error, retry: () => setAttempt((n) => n + 1) };
  }, [orders, customers, products, grades, couriers, settings, stats, loading, error]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const v = useContext(DataCtx);
  if (!v) throw new Error('DataProvider 안에서만 쓸 수 있어요');
  return v;
}

/** 등급 배지 색: 첫 등급 = 진한 남색, 마지막 = 회색, 그 사이 = 초록 */
export function gradeClass(grades, gradeId) {
  const i = grades.findIndex((g) => g.id === gradeId);
  if (i < 0) return 'gr-c';
  if (i === grades.length - 1) return 'gr-c';
  return i === 0 ? 'gr-a' : 'gr-b';
}
