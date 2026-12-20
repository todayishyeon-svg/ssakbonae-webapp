// S12 상품 등록·수정 (/products/new, /products/:id/edit)
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { EmptyState, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { digits, moneyInput, won } from '../../lib/format.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, actions } = useData();
  const { saved, confirm, showToast } = useFeedback();
  const editing = id ? products.find((p) => p.id === id) : null;
  const [f, setF] = useState(() => (editing ? { name: editing.name, spec: editing.spec || '', price: won(editing.price), active: editing.active } : { name: '', spec: '', price: '', active: true }));
  const [errors, setErrors] = useState({});
  const up = (p) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    const e = {};
    if (!f.name.trim()) e.name = '상품명을 넣어 주세요';
    if (!Number(digits(f.price))) e.price = '가격을 숫자로 넣어 주세요';
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    // 상품을 고쳐도 지난 주문은 그대로예요 (주문에 상품 정보를 복사해 둠)
    await actions.saveProduct({ name: f.name.trim(), spec: f.spec.trim(), price: Number(digits(f.price)), active: f.active }, id);
    saved();
    navigate('/products', { replace: true });
  };

  const remove = async () => {
    const ok = await confirm({
      title: `‘${editing.name}’ 상품을 지울까요?`,
      body: '지난 주문 기록은 그대로 남아요. 잠깐 안 파는 거라면 지우지 말고 ‘판매중지’로 바꿔 주세요.',
      ok: '삭제',
      danger: true,
    });
    if (!ok) return;
    await actions.deleteProduct(id);
    showToast('상품을 지웠어요');
    navigate('/products', { replace: true });
  };

  if (id && !editing) {
    return (
      <Page title="상품 수정" back="/products">
        <EmptyState sub="상품을 찾을 수 없어요." />
      </Page>
    );
  }

  return (
    <Page
      title={editing ? '상품 수정' : '상품 등록'}
      back="/products"
      narrow
      footer={
        <div className="row-btns">
          {editing && (
            <button type="button" className="btn btn-dline" onClick={remove}>
              <Icon name="trash" size={22} />
              삭제
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={save}>
            <Icon name="save" size={22} />
            저장하기
          </button>
        </div>
      }
    >
      <section className="fsec">
        <TextField label="상품명" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} placeholder="예: 부사 사과" />
        <TextField label="규격" optional value={f.spec} onChange={(v) => up({ spec: v })} placeholder="예: 5kg (16~18과)" />
        <TextField label="가격" required inputMode="numeric" suffix="원" value={f.price} onChange={(v) => up({ price: moneyInput(v) })} error={errors.price} placeholder="0" hint="쉼표는 자동으로 넣어 드려요." />
        {editing && (
          <div className="field">
            <span className="lb">판매 상태</span>
            <button type="button" className={`tg big wide ${f.active ? 'tg-pay on' : 'tg-plain'}`} aria-pressed={f.active} onClick={() => up({ active: !f.active })}>
              <span>{f.active ? '판매중 ✓' : '판매중지'}</span>
              <Icon name="refresh" size={16} className="sw" />
            </button>
            <p className="hint">판매중지하면 주문 등록에서 안 보여요.</p>
          </div>
        )}
      </section>
    </Page>
  );
}
