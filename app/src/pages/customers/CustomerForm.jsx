// S10 고객 등록·수정 (/customers/new, /customers/:id/edit)
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { AddressFields } from '../../components/AddressSearch.jsx';
import { EmptyState, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { digits } from '../../lib/format.js';
import { isValidPhone, phoneFmt, PHONE_ERROR } from '../../lib/phone.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';

export default function CustomerForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { customers, grades, orders, actions } = useData();
  const { saved, confirm, showToast } = useFeedback();
  const editing = id ? customers.find((c) => c.id === id) : null;

  const [f, setF] = useState(() =>
    editing
      ? { name: editing.name, phone: phoneFmt(editing.phone), zipcode: editing.zipcode || '', address: editing.address || '', addressDetail: editing.addressDetail || '', gradeId: editing.gradeId, memo: editing.memo || '' }
      : { name: '', phone: '', zipcode: '', address: '', addressDetail: '', gradeId: grades[grades.length - 1]?.id || '', memo: '' },
  );
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const up = (p) => setF((x) => ({ ...x, ...p }));

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = '이름을 넣어 주세요';
    if (!isValidPhone(f.phone)) e.phone = PHONE_ERROR;
    else {
      const dup = customers.find((c) => c.id !== id && (c.phoneDigits || digits(c.phone)) === digits(f.phone));
      if (dup) e.phone = `이미 등록된 연락처예요 (${dup.name}님). 고객 목록에서 찾아 주세요`;
    }
    return e;
  };
  useEffect(() => {
    if (tried) setErrors(validate());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, tried]);

  const save = async () => {
    setTried(true);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    const row = await actions.saveCustomer({ ...f, name: f.name.trim(), phone: phoneFmt(f.phone), addressDetail: f.addressDetail.trim(), memo: f.memo.trim() }, id);
    saved();
    navigate(`/customers/${id || row.id}`, { replace: true });
  };

  const remove = async () => {
    const n = orders.filter((o) => o.customerId === id).length;
    const ok = await confirm({
      title: `${editing.name}님을 고객 목록에서 지울까요?`,
      body: n ? `주문 ${n}건은 그대로 남아요. 고객 정보만 지워져요.` : '지운 고객은 되살릴 수 없어요.',
      ok: '삭제',
      danger: true,
    });
    if (!ok) return;
    await actions.deleteCustomer(id);
    showToast('고객을 지웠어요');
    navigate('/customers', { replace: true });
  };

  if (id && !editing) {
    return (
      <Page title="고객 수정" back="/customers">
        <EmptyState sub="고객을 찾을 수 없어요." />
      </Page>
    );
  }

  return (
    <Page
      title={editing ? '고객 정보 수정' : '고객 등록'}
      back={editing ? `/customers/${id}` : '/customers'}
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
        <TextField label="이름" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} />
        <TextField label="연락처" required type="tel" inputMode="numeric" value={f.phone} onChange={(v) => up({ phone: phoneFmt(v) })} error={errors.phone} placeholder="010-0000-0000" />
        <AddressFields
          idPrefix="cf"
          required={false}
          zip={f.zipcode}
          address={f.address}
          detail={f.addressDetail}
          onChange={(p) => up({ ...(p.zip !== undefined && { zipcode: p.zip, address: p.address }), ...(p.detail !== undefined && { addressDetail: p.detail }) })}
        />
        <div className="field">
          <span className="lb" id="cf-grade">회원등급</span>
          <div className="chips wrap" role="group" aria-labelledby="cf-grade">
            {grades.map((g) => (
              <button key={g.id} type="button" className={`chip ${f.gradeId === g.id ? 'on' : ''}`} aria-pressed={f.gradeId === g.id} onClick={() => up({ gradeId: g.id })}>
                {g.name}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="lb" htmlFor="cf-memo">
            메모<span className="opt">선택</span>
          </label>
          <textarea id="cf-memo" className="in" value={f.memo} onChange={(e) => up({ memo: e.target.value })} placeholder="예: 부재 시 경비실, 단단한 사과 선호" />
        </div>
      </section>
    </Page>
  );
}
