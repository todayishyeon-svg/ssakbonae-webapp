import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { EmptyState } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useBreakpoint } from '../../hooks/useBreakpoint.js';
import { won } from '../../lib/format.js';

export default function ProductsPage() {
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const { products } = useData();
  const active = products.filter((p) => p.active).length;
  const cols = bp === 'desktop' ? 3 : bp === 'tablet' ? 2 : 1;

  return (
    <Page
      title="상품"
      fab={{ to: '/products/new', label: '상품' }}
      actions={
        <button type="button" className="btn btn-primary" onClick={() => navigate('/products/new')}>
          <Icon name="plus" size={22} />
          상품 등록
        </button>
      }
    >
      {products.length === 0 ? (
        <EmptyState sub="파는 상품을 등록하면 주문할 때 골라 담을 수 있어요.">
          <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/products/new')}>
            <Icon name="plus" size={22} />
            상품 등록
          </button>
        </EmptyState>
      ) : (
        <>
          <p className="sub">
            판매중 <b className="num">{active}</b>개 · 전체 <span className="num">{products.length}</span>개
          </p>
          <ul style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 12 }}>
            {products.map((p) => (
              <li key={p.id}>
                <button type="button" className={`pcard ${p.active ? '' : 'off'}`} onClick={() => navigate(`/products/${p.id}/edit`)}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', alignItems: 'center' }}>
                    <span className="pn">{p.name}</span>
                    {!p.active && <span className="bd bd-off">판매중지</span>}
                  </span>
                  <span className="ps">{p.spec || '규격 없음'}</span>
                  <span className="pp">
                    {won(p.price)}
                    <small style={{ fontSize: 18, marginLeft: 2 }}>원</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div style={{ height: 60 }} />
        </>
      )}
    </Page>
  );
}
