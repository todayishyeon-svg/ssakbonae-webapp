// S12 상품 등록·수정 (/products/new, /products/:id/edit)
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner } from '../../components/ui.jsx';
import { useProductData, useProductEditor } from './ProductParts.jsx';

export default function ProductForm() {
  const { id } = useParams();
  const d = useProductData();
  const editing = id ? d.products.find((p) => p.id === id) : null;
  const title = id ? '상품 수정' : '상품 등록';

  if (id && !editing) {
    return (
      <Page title={title} back="/products" narrow>
        <ErrorBanner error={d.error} onRetry={d.retry} />
        {d.loading ? <Spinner /> : !d.error && <EmptyState sub="상품을 찾을 수 없어요. 이미 지웠을 수 있어요." />}
      </Page>
    );
  }
  return <ProductFields key={id || 'new'} editing={editing} title={title} error={d.error} retry={d.retry} />;
}

function ProductFields({ editing, title, error, retry }) {
  const navigate = useNavigate();
  const toList = () => navigate('/products', { replace: true });
  const { fields, buttons } = useProductEditor(editing, { onSaved: toList, onDeleted: toList });
  return (
    <Page title={title} back="/products" narrow footer={buttons}>
      <ErrorBanner error={error} onRetry={retry} />
      {fields}
    </Page>
  );
}
