// S11·S12 상품 화면 부품: 데이터는 repository 구독(useCollection), 쓰기는 useFirestoreAction
import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { TextField } from '../../components/ui.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { add, remove, update } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { josa } from '../../lib/format.js';
import { emptyProductForm, PRODUCT_NAME_MAX, priceInput, productToForm, toProductDoc, validateProduct } from '../../lib/products.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';

export function useProductData() {
  const { data, loading, error, retry } = useCollection('products');
  return { products: data, loading, error, retry };
}

/** 판매중 ✓ / 판매중지 토글 (색 + 글자) */
function ActiveToggle({ value, onChange }) {
  return (
    <div className="field">
      <span className="lb">판매 상태</span>
      <button type="button" className={`tg big wide ${value ? 'tg-pay on' : 'tg-plain'}`} aria-pressed={value} onClick={() => onChange(!value)}>
        <span>{value ? '판매중 ✓' : '판매중지'}</span>
        <Icon name="refresh" size={16} className="sw" />
      </button>
      <p className="hint">{value ? '눌러서 판매중지로 바꾸면 주문 등록에서 안 보여요.' : '판매중지라서 주문 등록에서 안 보여요. 누르면 다시 판매중이 돼요.'}</p>
    </div>
  );
}

/**
 * 상품 등록·수정 입력 칸과 버튼. 화면(ProductForm)과 PC 오른쪽 패널이 같이 쓴다.
 * → { fields, buttons } : 화면은 buttons를 바닥 고정 줄에, 패널은 칸 아래에 둔다
 */
export function useProductEditor(editing, { onSaved, onDeleted }) {
  const { run, busy } = useFirestoreAction();
  const { confirm } = useFeedback();
  const [f, setF] = useState(() => (editing ? productToForm(editing) : emptyProductForm()));
  const [errors, setErrors] = useState({});
  const up = (p) => {
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
  };

  const save = async () => {
    const e = validateProduct(f);
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    // 상품을 고쳐도 지난 주문은 그대로예요 (주문에 상품 정보를 복사해 둠, PRD-02)
    const doc = toProductDoc(f);
    const { ok, result } = await run(() => (editing ? update('products', editing.id, doc) : add('products', doc)), {
      success: editing ? '상품을 저장했어요' : `${josa(doc.name, '을/를')} 등록했어요`,
    });
    if (ok) onSaved?.(editing ? editing.id : result);
  };

  const askDelete = async () => {
    const yes = await confirm({
      title: `‘${editing.name}’ 상품을 지울까요?`,
      body: '지난 주문은 주문할 때의 상품명·규격·가격을 따로 적어 두어서, 상품을 지워도 지난 주문 기록과 금액은 그대로예요. 잠깐 안 파는 거라면 지우지 말고 ‘판매중지’로 바꿔 주세요. 지운 상품은 되살릴 수 없어요.',
      ok: '삭제',
      cancel: '취소',
      danger: true,
    });
    if (!yes) return;
    const { ok } = await run(() => remove('products', editing.id), { success: `${josa(editing.name, '을/를')} 지웠어요` });
    if (ok) onDeleted?.();
  };

  const fields = (
    <section className="fsec">
      <TextField label="상품명" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} placeholder="예: 부사 사과" maxLength={PRODUCT_NAME_MAX} />
      <TextField label="규격" optional value={f.spec} onChange={(v) => up({ spec: v })} placeholder="예: 5kg (16~18과)" maxLength={40} />
      <TextField
        label="가격"
        required
        inputMode="numeric"
        suffix="원"
        value={f.price}
        onChange={(v) => up({ price: priceInput(v) })}
        error={errors.price}
        placeholder="0"
        hint="숫자만 넣으면 쉼표는 저절로 들어가요."
      />
      <ActiveToggle value={f.active} onChange={(v) => up({ active: v })} />
    </section>
  );

  const buttons = (
    <div className="row-btns">
      {editing && (
        <button type="button" className="btn btn-dline" onClick={askDelete} disabled={busy}>
          <Icon name="trash" size={22} />
          삭제
        </button>
      )}
      <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
        <Icon name="save" size={22} />
        {busy ? '저장하고 있어요' : '저장하기'}
      </button>
    </div>
  );

  return { fields, buttons };
}
