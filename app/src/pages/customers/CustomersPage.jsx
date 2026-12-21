// S09 고객 목록 · S10 고객 상세 (/customers, /customers/:id)
// 고객·등급을 onSnapshot으로 구독해 메모리에 두고, 검색은 300ms 뒤 브라우저에서 거른다 (PRD 7-4)
import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { NoMatch, SearchBar, Spinner } from '../../components/ui.jsx';
import { useBreakpoint, useDebounced } from '../../lib/useBreakpoint.js';
import { CUSTOMER_SORTS, gradeClass, gradeName, matchCustomer, sortCustomers } from '../../lib/customers.js';
import { formatPhone, kDate, won } from '../../lib/format.js';
import { BackupBanner, CustomerCard, CustomerDetail, CustomerMissing, CustomersEmpty, thanksMessage, useCustomerData } from './CustomerParts.jsx';

function useCustomerList(customers, grades) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const grade = params.get('grade') || 'all';
  const sort = CUSTOMER_SORTS.some((s) => s.id === params.get('sort')) ? params.get('sort') : 'name';
  const dq = useDebounced(q, 300);
  const set = (k, v, dflt = 'all') =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v && v !== dflt) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );

  const matched = useMemo(() => customers.filter((c) => matchCustomer(c, dq)), [customers, dq]);
  const list = useMemo(() => sortCustomers(matched.filter((c) => grade === 'all' || c.gradeId === grade), sort), [matched, grade, sort]);
  const chips = [{ id: 'all', label: '전체', count: matched.length }, ...grades.map((g) => ({ id: g.id, label: g.name, count: matched.filter((c) => c.gradeId === g.id).length }))];

  return {
    q,
    grade,
    sort,
    list,
    chips,
    total: customers.length,
    setQ: (v) => set('q', v, ''),
    setGrade: (v) => set('grade', v),
    setSort: (v) => set('sort', v, 'name'),
    reset: () => setParams({}, { replace: true }),
    search: params.toString(),
  };
}

function Filters({ cl }) {
  return (
    <>
      <div className="chips" role="group" aria-label="등급으로 거르기">
        {cl.chips.map((g) => (
          <button key={g.id} type="button" className={`chip ${cl.grade === g.id ? 'on' : ''}`} aria-pressed={cl.grade === g.id} onClick={() => cl.setGrade(g.id)}>
            {g.label}
            <span className="n num">{g.count}</span>
          </button>
        ))}
      </div>
      <div className="chips sort-chips" role="group" aria-label="정렬">
        <span className="sort-lb">
          <Icon name="sort" size={18} />
          정렬
        </span>
        {CUSTOMER_SORTS.map((s) => (
          <button key={s.id} type="button" className={`chip ${cl.sort === s.id ? 'on' : ''}`} aria-pressed={cl.sort === s.id} onClick={() => cl.setSort(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
    </>
  );
}

function ListBody({ cl, d, activeId, onOpen }) {
  if (d.loading) return <Spinner />;
  if (cl.total === 0) return d.error ? null : <CustomersEmpty />;
  if (cl.list.length === 0) return <NoMatch title="찾는 고객이 없어요" sub="다른 검색어를 넣거나 등급을 [전체]로 바꿔 보세요." onReset={cl.reset} />;
  return (
    <>
      <p className="sub small">
        <span className="num">{cl.list.length.toLocaleString('ko-KR')}</span>명
      </p>
      <ul className="stack-sm" aria-label="고객 목록">
        {cl.list.map((c) => (
          <CustomerCard key={c.id} c={c} grades={d.grades} smsBody={thanksMessage(d.profile, c)} active={c.id === activeId} onOpen={() => onOpen(c)} />
        ))}
      </ul>
    </>
  );
}

export default function CustomersPage() {
  const bp = useBreakpoint();
  const { id } = useParams();
  const navigate = useNavigate();
  const d = useCustomerData();
  const cl = useCustomerList(d.customers, d.grades);
  const c = id && d.customers.find((x) => x.id === id);
  const qs = cl.search ? `?${cl.search}` : '';
  const toList = () => navigate(`/customers${qs}`, { replace: true });
  const detail = c ? <CustomerDetail c={c} grades={d.grades} profile={d.profile} onDeleted={toList} /> : d.loading ? <Spinner /> : <CustomerMissing />;
  const banner = <ErrorBanner error={d.error} onRetry={d.retry} />;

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
          {banner}
          {detail}
        </Page>
      );
    }
    return (
      <Page title="고객">
        {banner}
        <BackupBanner customers={d.customers} grades={d.grades} profile={d.profile} />
        <button type="button" className="btn btn-quiet btn-block" onClick={() => navigate('/customers/bulk')}>
          <Icon name="sheet" size={22} />
          일괄 등록 · 백업
        </button>
        <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소로 찾기" label="고객 검색" />
        <Filters cl={cl} />
        <ListBody cl={cl} d={d} onOpen={(x) => navigate(`/customers/${x.id}`)} />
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
            {banner}
            <BackupBanner customers={d.customers} grades={d.grades} profile={d.profile} />
            <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소" label="고객 검색" />
            <Filters cl={cl} />
            <ListBody cl={cl} d={d} activeId={id} onOpen={(x) => navigate(`/customers/${x.id}${qs}`, { replace: !!id })} />
          </div>
          <div className="split-pane scroll">
            {id ? (
              <div style={{ maxWidth: 640 }}>{detail}</div>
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

  // PC: 표(이름, 등급, 연락처, 주소, 등록일, 누적 구매액) + 오른쪽 상세 패널
  return (
    <>
      <div className="w-scroll scroll">
        <Page title="고객" actions={headerActions}>
          {banner}
          <BackupBanner customers={d.customers} grades={d.grades} profile={d.profile} />
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ width: '25rem' }}>
              <SearchBar value={cl.q} onChange={cl.setQ} placeholder="이름, 연락처, 주소로 찾기" label="고객 검색" />
            </div>
            <div className="stack-sm" style={{ flex: 1, minWidth: 0 }}>
              <Filters cl={cl} />
            </div>
          </div>
          {d.loading ? (
            <Spinner />
          ) : cl.total === 0 ? (
            !d.error && <CustomersEmpty />
          ) : cl.list.length === 0 ? (
            <NoMatch title="찾는 고객이 없어요" sub="다른 검색어를 넣거나 등급을 [전체]로 바꿔 보세요." onReset={cl.reset} />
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
                    <tr
                      key={x.id}
                      className={x.id === id ? 'on' : ''}
                      tabIndex={0}
                      aria-selected={x.id === id}
                      onClick={() => navigate(`/customers/${x.id}${qs}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/customers/${x.id}${qs}`)}
                    >
                      <td style={{ fontWeight: 800 }}>{x.name}</td>
                      <td>
                        <span className={`gb ${gradeClass(d.grades, x.gradeId)}`}>{gradeName(d.grades, x.gradeId)}</span>
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>{formatPhone(x.phone)}</td>
                      <td style={{ maxWidth: '22.5rem' }}>
                        <span className="ellipsis">{x.address ? `${x.address} ${x.addressDetail || ''}` : '없음'}</span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{x.registeredAt ? kDate(x.registeredAt) : '-'}</td>
                      <td className="r num" style={{ fontWeight: 800 }}>{won(x.totalAmount)}원</td>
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
            <button type="button" className="btn btn-quiet" onClick={toList}>
              <Icon name="x" size={20} />
              닫기
            </button>
          </div>
          <div className="drawer-b scroll">{detail}</div>
        </aside>
      )}
    </>
  );
}
