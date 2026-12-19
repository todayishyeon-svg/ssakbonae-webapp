import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { repo, SETTINGS_ID } from './repository.js';
import { DEFAULT_SETTINGS, DEFAULT_GRADES, defaultCouriers, buildSample } from './sampleData.js';
import { customerStats } from '../lib/stats.js';
import { digits, todayStr } from '../lib/format.js';
import { calcTotal, makeSearchText } from '../lib/orders.js';

const DataCtx = createContext(null);

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

/** 첫 로그인: 설정 문서, 기본 등급 2개, 기본 택배사 5곳 (AUTH-02, CRR-03) */
export async function ensureInitialized() {
  if (repo.isInitialized()) return;
  await repo.batch([
    { type: 'replace', col: 'settings', rows: [DEFAULT_SETTINGS] },
    { type: 'replace', col: 'grades', rows: DEFAULT_GRADES },
    { type: 'replace', col: 'couriers', rows: defaultCouriers() },
  ]);
  repo.markInitialized();
}

export function DataProvider({ children }) {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [grades, setGrades] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [settingsRows, setSettingsRows] = useState([]);

  useEffect(() => {
    const offs = [
      repo.subscribe('orders', null, setOrders),
      repo.subscribe('customers', null, setCustomers),
      repo.subscribe('products', null, (rows) => setProducts([...rows].sort(byOrder))),
      repo.subscribe('grades', null, (rows) => setGrades([...rows].sort(byOrder))),
      repo.subscribe('couriers', null, (rows) => setCouriers([...rows].sort(byOrder))),
      repo.subscribe('settings', null, setSettingsRows),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  const settings = useMemo(() => {
    const s = settingsRows.find((r) => r.id === SETTINGS_ID) || {};
    return { ...DEFAULT_SETTINGS, ...s, farm: { ...DEFAULT_SETTINGS.farm, ...s.farm }, smsTemplates: { ...DEFAULT_SETTINGS.smsTemplates, ...s.smsTemplates } };
  }, [settingsRows]);

  const stats = useMemo(() => customerStats(orders), [orders]);

  const value = useMemo(() => {
    const courierById = (id) => couriers.find((c) => c.id === id);
    const defaultCourier = courierById(settings.defaultCourierId) || couriers.find((c) => c.isDefault && c.active) || couriers.find((c) => c.active);

    const withSearch = (o) => ({ ...o, searchText: makeSearchText(o) });

    const actions = {
      /* ---- 설정 ---- */
      // 늘 저장소의 최신 값 위에 덮어쓴다 (연달아 저장해도 앞의 변경이 사라지지 않게)
      async saveSettings(patch) {
        const cur = (await repo.get('settings', SETTINGS_ID)) || DEFAULT_SETTINGS;
        return repo.batch([{ type: 'replace', col: 'settings', rows: [{ ...cur, ...patch, id: SETTINGS_ID }] }]);
      },

      /* ---- 주문 ---- */
      /** 주문 저장. 새 연락처면 고객도 같이 만든다 (ORD-01) */
      async saveOrder(form, id) {
        const ops = [];
        let customerId = form.customerId;
        const pd = digits(form.buyerPhone);
        if (!customerId) {
          const ex = customers.find((c) => (c.phoneDigits || digits(c.phone)) === pd);
          if (ex) customerId = ex.id;
        }
        let newCustomer = null;
        if (!customerId) {
          newCustomer = {
            id: `c-${Date.now().toString(36)}`,
            name: form.buyerName,
            phone: form.buyerPhone,
            phoneDigits: pd,
            zipcode: form.sameAsBuyer ? form.receiverZip : '',
            address: form.sameAsBuyer ? form.receiverAddress : '',
            addressDetail: form.sameAsBuyer ? form.receiverAddressDetail : '',
            memo: '',
            gradeId: grades[grades.length - 1]?.id || '',
            registeredAt: todayStr(),
          };
          customerId = newCustomer.id;
          ops.push({ type: 'add', col: 'customers', data: newCustomer });
        }
        const { sameAsBuyer, ...rest } = form;
        const data = withSearch({ ...rest, customerId, totalAmount: calcTotal(form.items, form.shippingFee) });
        if (id) ops.push({ type: 'update', col: 'orders', id, patch: data });
        else ops.push({ type: 'add', col: 'orders', data: { source: 'manual', shipStatus: 'unsent', courierId: '', courierName: '', trackingNo: '', shippedAt: '', copiedFrom: '', cafe24OrderNo: '', ...data } });
        const res = await repo.batch(ops);
        return { order: id ? { id } : res[res.length - 1], newCustomer };
      },
      addOrders: (list) => repo.batch(list.map((o) => ({ type: 'add', col: 'orders', data: withSearch(o) }))),
      /** 카페24 주문 가져오기 (C24-04): 연락처로 고객을 잇고, 처음 보는 분은 고객으로 등록 */
      async importOrders(list) {
        const byPhone = new Map(customers.map((c) => [c.phoneDigits || digits(c.phone), c.id]));
        const ops = [];
        let newCustomers = 0;
        list.forEach((o, i) => {
          const pd = digits(o.buyerPhone);
          let cid = byPhone.get(pd);
          if (!cid && pd) {
            cid = `c-${Date.now().toString(36)}-${i}`;
            byPhone.set(pd, cid);
            newCustomers += 1;
            const same = digits(o.receiverPhone) === pd;
            ops.push({
              type: 'add',
              col: 'customers',
              data: { id: cid, name: o.buyerName, phone: o.buyerPhone, phoneDigits: pd, zipcode: same ? o.receiverZip : '', address: same ? o.receiverAddress : '', addressDetail: '', memo: '', gradeId: grades[grades.length - 1]?.id || '', registeredAt: todayStr() },
            });
          }
          ops.push({
            type: 'add',
            col: 'orders',
            data: withSearch({ source: 'cafe24', payerName: o.buyerName, shipStatus: 'unsent', paid: true, courierId: '', courierName: '', trackingNo: '', shippedAt: '', copiedFrom: '', ...o, customerId: cid || '' }),
          });
        });
        await repo.batch(ops);
        return { newCustomers };
      },
      updateOrder: (id, patch) => repo.update('orders', id, patch),
      /** 여러 주문 상태를 한 번에. 되돌리기용으로 바꾸기 전 값을 돌려준다 */
      async patchOrders(ids, patchFn) {
        const before = [];
        const ops = [];
        for (const id of ids) {
          const o = orders.find((x) => x.id === id);
          if (!o) continue;
          const patch = patchFn(o);
          before.push({ id, patch: Object.fromEntries(Object.keys(patch).map((k) => [k, o[k]])) });
          ops.push({ type: 'update', col: 'orders', id, patch });
        }
        await repo.batch(ops);
        return () => repo.batch(before.map((b) => ({ type: 'update', col: 'orders', id: b.id, patch: b.patch })));
      },
      setShipped(ids, on) {
        return actions.patchOrders(ids, (o) => (on ? { shipStatus: 'sent', shippedAt: o.shippedAt || todayStr() } : { shipStatus: 'unsent' }));
      },
      setPaid(ids, on) {
        return actions.patchOrders(ids, () => ({ paid: on }));
      },
      /** 운송장번호 저장 = 발송완료 (SHP-03) */
      saveTracking(entries) {
        return actions.patchOrders(entries.map((e) => e.id), (o) => {
          const e = entries.find((x) => x.id === o.id);
          const c = courierById(e.courierId);
          return { courierId: e.courierId, courierName: c?.name || '', trackingNo: digits(e.trackingNo), shipStatus: 'sent', shippedAt: o.shippedAt || todayStr() };
        });
      },
      async deleteOrders(ids) {
        const removed = orders.filter((o) => ids.includes(o.id));
        await repo.batch(ids.map((id) => ({ type: 'remove', col: 'orders', id })));
        return () => repo.batch(removed.map((o) => ({ type: 'add', col: 'orders', data: o })));
      },

      /* ---- 고객 ---- */
      async saveCustomer(form, id) {
        const data = { ...form, phoneDigits: digits(form.phone) };
        if (id) return repo.update('customers', id, data);
        return repo.add('customers', { registeredAt: todayStr(), ...data });
      },
      deleteCustomer: (id) => repo.remove('customers', id),
      importCustomers: (adds, updates) =>
        repo.batch([
          ...adds.map((data) => ({ type: 'add', col: 'customers', data: { registeredAt: todayStr(), ...data, phoneDigits: digits(data.phone) } })),
          ...updates.map(({ id, patch }) => ({ type: 'update', col: 'customers', id, patch: { ...patch, phoneDigits: digits(patch.phone) } })),
        ]),

      /* ---- 상품 ---- */
      async saveProduct(form, id) {
        if (id) return repo.update('products', id, form);
        return repo.add('products', { active: true, order: products.length, ...form });
      },
      deleteProduct: (id) => repo.remove('products', id),

      /* ---- 등급 ---- */
      async saveGrades(list, removedIds) {
        const fallback = list[list.length - 1]?.id;
        const ops = list.map((g, i) => (g.isNew ? { type: 'add', col: 'grades', data: { id: g.id, name: g.name, order: i } } : { type: 'update', col: 'grades', id: g.id, patch: { name: g.name, order: i } }));
        for (const rid of removedIds) {
          ops.push({ type: 'remove', col: 'grades', id: rid });
          for (const c of customers.filter((x) => x.gradeId === rid)) ops.push({ type: 'update', col: 'customers', id: c.id, patch: { gradeId: fallback } });
        }
        return repo.batch(ops);
      },

      /* ---- 택배사 ---- */
      async saveCourier(form, id) {
        if (id) return repo.update('couriers', id, form);
        return repo.add('couriers', { isDefault: false, active: true, order: couriers.length, ...form });
      },
      async setDefaultCourier(id) {
        await repo.batch(couriers.map((c) => ({ type: 'update', col: 'couriers', id: c.id, patch: { isDefault: c.id === id } })));
        await actions.saveSettings({ defaultCourierId: id });
      },
      /** 주문에 쓰인 택배사는 지우지 않고 숨긴다 (CRR-02) */
      async removeCourier(id) {
        const used = orders.some((o) => o.courierId === id);
        if (used) await repo.update('couriers', id, { active: false, isDefault: false });
        else await repo.remove('couriers', id);
        return used ? 'hidden' : 'deleted';
      },

      /* ---- 데이터 ---- */
      async fillSample() {
        const s = buildSample();
        await repo.batch([
          { type: 'replace', col: 'grades', rows: s.grades },
          { type: 'replace', col: 'products', rows: s.products },
          { type: 'replace', col: 'couriers', rows: s.couriers },
          { type: 'replace', col: 'customers', rows: s.customers },
          { type: 'replace', col: 'orders', rows: s.orders },
          { type: 'replace', col: 'settings', rows: [{ ...settings, defaultCourierId: 'cr-cj', lastBackup: '' }] },
        ]);
      },
      async clearAll() {
        await repo.batch([
          { type: 'replace', col: 'orders', rows: [] },
          { type: 'replace', col: 'customers', rows: [] },
          { type: 'replace', col: 'products', rows: [] },
        ]);
      },
    };

    return { orders, customers, products, grades, couriers, settings, stats, courierById, defaultCourier, actions };
  }, [orders, customers, products, grades, couriers, settings, stats]);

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
