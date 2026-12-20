// S09 고객 목록 · S10 고객 상세 (/customers, /customers/:id)
import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { NoMatch, SearchBar } from '../../components/ui.jsx';
import { useBreakpoint, useDebounced } from '../../lib/useBreakpoint.js';
import { useData, gradeClass } from '../../data/DataContext.jsx';
import { BackupBanner, CustomerCard, CustomerDetail, CustomerMissing, CustomersEmpty, gradeName } from './CustomerParts.jsx';
import { digits, kDate, won } from '../../lib/format.js';
import { phoneFmt } from '../../lib/phone.js';

function useCustomerList() {
  const { customers, grades, stats } = useData();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const grade = params.get('grade') || 'all';
  const dq = useDebounced(q);
  const set = (k, v) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v && v !== 'all') n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );

  const matched = useMemo(() => {
    const t = dq.trim();
    const d = digits(t);
    return customers.filter((c) => !t || c.name.includes(t) || (c.address || '').includes(t) || (d.length >= 3 && (c.phoneDigits || digits(c.phone)).includes(d)));
  }, [customers, dq]);

  const list = useMemo(
    () =>
      matched
        .filter((c) => grade === 'all' || c.gradeId === grade)
        .sort((a, b) => (stats.get(b.id)?.amount || 0) - (stats.get(a.id)?.amount || 0) || a.name.localeCompare(b.name, 'ko')),
    [matched, grade, stats],
  );

  const chips = [{ id: 'all', label: '전체', count: matched.length }, ...grades.map((g) => ({ id: g.id, label: g.name, count: matched.filter((c) => c.gradeId === g.id).length }))];
  return { q, grade, list, chips, total: customers.length, setQ: (v) => set('q', v), setGrade: (v) => set('grade', v), reset: () => setParams({}, { replace: true }), search: params.toString() };
}

function GradeChips({ cl }) {
  return (
    <div className="chips" role="group" aria-label="등급">
      {cl.chips.map((g) => (
        <button key={g.id} type="button" className={`chip ${cl.grade === g.id ? 'on' : ''}`} aria-pressed={cl.grade === g.id} onClick={() => cl.setGrade(g.id)}>
          {g.label}
          <span className="n num">{g.count}</span>
        </button>
      ))}
    </div>
  );
}

function ListBody({ cl, activeId, onOpen }) {
  if (cl.total === 0) return <CustomersEmpty />;
  if (cl.list.length === 0) return <NoMatch title="찾는 고객이 없어요" onReset={cl.reset} />;
  return (
    <>
      <p className="sub small">
        <span className="num">{cl.list.length}</span>명
      </p>
      <ul className="stack-sm">
        {cl.list.map((c) => (
          <CustomerCard key={c.id} c={c} active={c.id === activeId} onOpen={() => onOpen(c)} />
        ))}
      </ul>
    </>
  );
}

export default function CustomersPage() {
  const bp = useBreakpoint();
  const { id } = useParams();
  const navigate = useNavigate();
  const { customers, grades, stats } = useData();
  const cl = useCustomerList();
  const c = id && customers.find((x) => x.id === id);
  const qs = cl.search ? `?${cl.search}` : '';

  const headerActions = (
    <>
      <button type="button" className="btn btn-quiet" onClick={() => navigate('/customers/bulk')}>
        <Icon name="sheet" size={22} />
        일괄 등록 · 백업
      </button>
      <button type="button" className="btn btn-primary" onClick={() => navigate('/customers/new')}>
        <Icon name="plus" size={22} />
        고객 등록
      </button>
    </>
  );

  if (bp === 'mobile') {
    if (id) {
      return (
        <Page title="고객 상세" back="/customers">
          {c ? <CustomerDetail c={c} /> : <CustomerMissing />}
        </Page>
      );
    }
    return (
      <Page title="고객">
        <BackupBanner />
        <button type="button" className="btn btn-quiet btn-block" onClick={() => navigate('/customers/bulk')}>
          <Icon name="sheet" size={22} />
          일괄 등록 · 백업
        </button>
        <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소로 찾기" label="고객 검색" />
        <GradeChips cl={cl} />
        <ListBody cl={cl} onOpen={(x) => navigate(`/customers/${x.id}`)} />
        <div style={{ height: 60 }} />
      </Page>
    );
  }

  if (bp === 'tablet') {
    return (
      <>
        <div className="w-titlebar">
          <h1 className="t-title">고객</h1>
          <div className="acts">{headerActions}</div>
        </div>
        <div className="split">
          <div className="split-list scroll">
            <BackupBanner />
            <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소" label="고객 검색" />
            <GradeChips cl={cl} />
            <ListBody cl={cl} activeId={id} onOpen={(x) => navigate(`/customers/${x.id}${qs}`, { replace: !!id })} />
          </div>
          <div className="split-pane scroll">
            {c ? (
              <div style={{ maxWidth: 640 }}>
                <CustomerDetail c={c} />
              </div>
            ) : id ? (
              <CustomerMissing />
            ) : (
              <div className="empty" style={{ height: '100%', justifyContent: 'center' }}>
                <Icon name="back" size={40} style={{ color: 'var(--color-slate-400)' }} />
                <p className="empty-t">왼쪽에서 고객을 골라 주세요</p>
                <p className="empty-s">고객을 누르면 여기에 자세히 보여 드려요.</p>
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  const close = () => navigate(`/customers${qs}`);
  return (
    <>
      <div className="w-scroll scroll">
        <Page title="고객" actions={headerActions}>
          <BackupBanner />
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 400 }}>
              <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소로 찾기" label="고객 검색" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <GradeChips cl={cl} />
            </div>
          </div>
          {cl.total === 0 ? (
            <CustomersEmpty />
          ) : cl.list.length === 0 ? (
            <NoMatch title="찾는 고객이 없어요" onReset={cl.reset} />
          ) : (
            <div className="tbox">
              <table className="t">
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    <th scope="col">등급</th>
                    <th scope="col">연락처</th>
                    <th scope="col">주소</th>
                    <th scope="col">등록일</th>
                    <th scope="col" className="r">누적 구매액</th>
                  </tr>
                </thead>
                <tbody>
                  {cl.list.map((x) => (
                    <tr key={x.id} className={x.id === id ? 'on' : ''} onClick={() => navigate(`/customers/${x.id}${qs}`)}>
                      <td style={{ fontWeight: 800 }}>{x.name}</td>
                      <td><span className={`gb ${gradeClass(grades, x.gradeId)}`}>{gradeName(grades, x.gradeId)}</span></td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{phoneFmt(x.phone)}</td>
                      <td style={{ maxWidth: 360 }}><span className="ellipsis">{x.address ? `${x.address} ${x.addressDetail || ''}` : '없음'}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{x.registeredAt ? kDate(x.registeredAt) : '-'}</td>
                      <td className="r num" style={{ fontWeight: 800 }}>{won(stats.get(x.id)?.amount || 0)}원</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Page>
      </div>
      {id && (
        <aside className="drawer" aria-label="고객 상세">
          <div className="drawer-h">
            <h2 className="t-sec">고객 상세</h2>
            <button type="button" className="btn btn-quiet btn-sm" onClick={close}>
              <Icon name="x" size={20} />
              닫기
            </button>
          </div>
          <div className="drawer-b scroll">{c ? <CustomerDetail c={c} /> : <CustomerMissing />}</div>
        </aside>
      )}
    </>
  );
}
