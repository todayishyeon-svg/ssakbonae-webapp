// S11 상품 목록 (/products), PC는 표 + 오른쪽 수정 패널 (/products/:id)
import { useEffect, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, NoMatch, SearchBar, Spinner } from '../../components/ui.jsx';
import { useBreakpoint, useDebounced } from '../../lib/useBreakpoint.js';
import { won } from '../../lib/format.js';
import { matchProduct, sortProducts } from '../../lib/products.js';
import { useProductData, useProductEditor } from './ProductParts.jsx';

/** 검색어는 주소창 ?q= 에 둔다 (오른쪽 패널을 열고 닫아도 남게) */
function useProductList(products) {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const dq = useDebounced(q, 300);
  const setQ = (v) => {
    const next = new URLSearchParams(sp);
    if (v) next.set('q', v);
    else next.delete('q');
    setSp(next, { replace: true });
  };
  const list = useMemo(() => sortProducts(products.filter((p) => matchProduct(p, dq))), [products, dq]);
  return { q, setQ, list, search: sp.toString(), activeCount: products.filter((p) => p.active !== false).length };
}

function Price({ value }) {
  return (
    <>
      {won(value)}
      <small style={{ fontSize: '1.125rem', marginLeft: 2 }}>원</small>
    </>
  );
}

function ProductsEmpty() {
  const navigate = useNavigate();
  return (
    <EmptyState sub="파는 상품을 등록하면 주문할 때 골라 담을 수 있어요.">
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/products/new')}>
        <Icon name="plus" size={22} />
        상품 등록
      </button>
    </EmptyState>
  );
}

/** PC 오른쪽 수정 패널 */
function EditPanel({ product, onClose }) {
  const { fields, buttons } = useProductEditor(product, { onSaved: onClose, onDeleted: onClose });
  return (
    <aside className="drawer" aria-label="상품 수정">
      <div className="drawer-h">
        <h2 className="t-sec">상품 수정</h2>
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          <Icon name="x" size={20} />
          닫기
        </button>
      </div>
      <div className="drawer-b scroll stack" style={{ gap: '1rem' }}>
        {fields}
        {buttons}
      </div>
    </aside>
  );
}

/** PC: 주소의 상품이 없을 때 (이미 지웠거나 주소가 틀림) */
function MissingPanel({ onClose }) {
  return (
    <aside className="drawer" aria-label="상품 수정">
      <div className="drawer-h">
        <h2 className="t-sec">상품 수정</h2>
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          <Icon name="x" size={20} />
          닫기
        </button>
      </div>
      <div className="drawer-b scroll">
        <EmptyState title="상품을 찾을 수 없어요" sub="이미 지웠을 수 있어요. [닫기]를 눌러 목록으로 돌아가 주세요." />
      </div>
    </aside>
  );
}

export default function ProductsPage() {
  const bp = useBreakpoint();
  const { id } = useParams();
  const navigate = useNavigate();
  const d = useProductData();
  const pl = useProductList(d.products);
  const qs = pl.search ? `?${pl.search}` : '';
  const selected = id ? d.products.find((p) => p.id === id) : null;
  const desktop = bp === 'desktop';

  // 오른쪽 패널(/products/:id)은 PC 전용: 휴대폰·태블릿에서는 수정 화면으로 보낸다
  useEffect(() => {
    if (id && !desktop) navigate(`/products/${id}/edit`, { replace: true });
  }, [id, desktop, navigate]);

  const open = (p) => navigate(desktop ? `/products/${p.id}${qs}` : `/products/${p.id}/edit`, { replace: desktop && !!id });
  const closePanel = () => navigate(`/products${qs}`, { replace: true });

  const addBtn = (
    <button type="button" className="btn btn-primary" onClick={() => navigate('/products/new')}>
      <Icon name="plus" size={22} />
      상품 등록
    </button>
  );
  const count = (
    <p className="sub">
      판매중 <b className="num">{pl.activeCount}</b>개 · 전체 <span className="num">{d.products.length}</span>개
    </p>
  );
  const search = <SearchBar value={pl.q} onChange={pl.setQ} placeholder="상품명, 규격으로 찾기" label="상품 검색" />;

  let body;
  if (d.loading) body = <Spinner />;
  else if (d.products.length === 0) body = !d.error && <ProductsEmpty />;
  else if (pl.list.length === 0) body = <NoMatch title="찾는 상품이 없어요" sub="상품명이나 규격의 다른 글자로 찾아보세요." onReset={() => pl.setQ('')} />;
  else if (desktop)
    body = (
      <div className="tbox">
        <table className="t">
          <thead>
            <tr>
              <th scope="col">상품명</th>
              <th scope="col">규격</th>
              <th scope="col" className="r">가격</th>
              <th scope="col">상태</th>
            </tr>
          </thead>
          <tbody>
            {pl.list.map((p) => (
              <tr
                key={p.id}
                className={`${p.id === id ? 'on' : ''} ${p.active === false ? 'off' : ''}`}
                tabIndex={0}
                aria-selected={p.id === id}
                onClick={() => open(p)}
                onKeyDown={(e) => e.key === 'Enter' && open(p)}
              >
                <td style={{ fontWeight: 800 }}>{p.name}</td>
                <td>{p.spec || '-'}</td>
                <td className="r num" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{won(p.price)}원</td>
                <td>{p.active === false ? <span className="bd bd-off">판매중지</span> : <span className="bd bd-sale">판매중 ✓</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  else
    body = (
      <ul style={{ display: 'grid', gridTemplateColumns: `repeat(${bp === 'tablet' ? 2 : 1}, minmax(0, 1fr))`, gap: 12 }}>
        {pl.list.map((p) => (
          <li key={p.id}>
            <button type="button" className={`pcard ${p.active === false ? 'off' : ''}`} onClick={() => open(p)}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', width: '100%', alignItems: 'center' }}>
                <span className="pn">{p.name}</span>
                {p.active === false && <span className="bd bd-off">판매중지</span>}
              </span>
              <span className="ps">{p.spec || '규격 없음'}</span>
              <span className="pp">
                <Price value={p.price} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    );

  const page = (
    <Page title="상품" actions={addBtn}>
      <ErrorBanner error={d.error} onRetry={d.retry} />
      {d.products.length > 0 && (
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 20rem', maxWidth: desktop ? '25rem' : 'none' }}>{search}</div>
          {count}
        </div>
      )}
      {body}
      <div style={{ height: 60 }} />
    </Page>
  );

  // 라우트가 split이라 화면이 스크롤을 직접 맡는다 (휴대폰 레이아웃은 split을 쓰지 않음)
  if (bp === 'mobile') return page;
  if (!desktop) return <div className="w-scroll scroll">{page}</div>;
  return (
    <>
      <div className="w-scroll scroll">{page}</div>
      {id && (selected ? <EditPanel key={id} product={selected} onClose={closePanel} /> : !d.loading && !d.error && <MissingPanel onClose={closePanel} />)}
    </>
  );
}
