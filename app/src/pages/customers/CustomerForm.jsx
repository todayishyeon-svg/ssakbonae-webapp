// S10 고객 등록·수정 (/customers/new, /customers/:id/edit, CUS-01·02·08)
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import AddressField from '../../components/AddressField.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner, TextField } from '../../components/ui.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { add, update } from '../../data/repository.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { customerToForm, emptyCustomerForm, findDuplicatePhone, toCustomerDoc, validateCustomer } from '../../lib/customers.js';
import { formatPhone, todayKST } from '../../lib/format.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';
import { useCustomerData } from './CustomerParts.jsx';

export default function CustomerForm() {
  const { id } = useParams();
  const d = useCustomerData();
  const editing = id ? d.customers.find((c) => c.id === id) : null;
  const title = id ? '고객 정보 수정' : '고객 등록';

  if (d.loading || (id && !editing)) {
    return (
      <Page title={title} back={id ? `/customers/${id}` : '/customers'} narrow>
        <ErrorBanner error={d.error} onRetry={d.retry} />
        {d.loading ? <Spinner /> : !d.error && <EmptyState sub="고객을 찾을 수 없어요. 이미 지웠을 수 있어요." />}
      </Page>
    );
  }
  return <CustomerFields key={id || 'new'} editing={editing} d={d} title={title} />;
}

function CustomerFields({ editing, d, title }) {
  const navigate = useNavigate();
  const { run, busy } = useFirestoreAction();
  const { confirm } = useFeedback();
  const defaultGrade = d.grades.find((g) => g.isDefault) || d.grades[d.grades.length - 1];
  const [f, setF] = useState(() => (editing ? customerToForm(editing) : emptyCustomerForm(defaultGrade?.id || '')));
  const [errors, setErrors] = useState({});
  // 고친 칸의 오류 문구는 바로 지운다
  const up = (p) => {
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
  };
  const dup = findDuplicatePhone(d.customers, f.phone, editing?.id);

  // 등급을 늦게 불러왔으면(오류 뒤 다시 불러오기 등) 비어 있는 등급 칸에 기본 등급을 채운다
  useEffect(() => {
    if (!f.gradeId && defaultGrade) setF((x) => (x.gradeId ? x : { ...x, gradeId: defaultGrade.id }));
  }, [f.gradeId, defaultGrade]);

  const save = async () => {
    const e = validateCustomer(f);
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();

    // 같은 연락처 고객이 있으면 저장 전에 묻는다 (CUS-08)
    if (dup) {
      const go = await confirm({
        title: '같은 연락처 고객이 있어요',
        body: `${dup.name}님(${formatPhone(dup.phone)})이 이미 이 연락처로 등록돼 있어요. 그 고객 정보로 갈까요?`,
        ok: '그 고객 보기',
        cancel: '닫기',
      });
      if (go) return navigate(`/customers/${dup.id}`);
      const still = await confirm({
        title: '같은 연락처로 한 명 더 저장할까요?',
        body: '가족이 같은 번호를 쓰는 것처럼 꼭 필요할 때만 저장해 주세요.',
        ok: '그래도 저장',
        cancel: '저장 안 함',
      });
      if (!still) return;
    }

    const isNew = !editing;
    const doc = toCustomerDoc(f, { isNew });
    const { ok, result } = await run(() => (isNew ? add('customers', doc) : update('customers', editing.id, doc)), {
      success: isNew ? `${doc.name}님을 등록했어요` : '고객 정보를 저장했어요',
    });
    if (ok) navigate(`/customers/${isNew ? result : editing.id}`, { replace: true });
  };

  return (
    <Page
      title={title}
      back={editing ? `/customers/${editing.id}` : '/customers'}
      narrow
      footer={
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save} disabled={busy || !!d.error}>
          <Icon name="save" size={24} />
          {busy ? '저장하고 있어요' : '저장하기'}
        </button>
      }
    >
      <ErrorBanner error={d.error} onRetry={d.retry} />
      {d.error && (
        // 고객 목록을 못 불러오면 같은 연락처 고객을 찾을 수 없어서 저장을 막는다
        <p className="st-bad" role="alert" style={{ fontSize: '1.0625rem' }}>
          <Icon name="alert" size={20} />
          <span>고객 목록을 불러오지 못해서 같은 연락처 고객이 있는지 확인할 수 없어요. 위의 [다시 불러오기]를 누른 뒤 저장해 주세요.</span>
        </p>
      )}
      <section className="fsec">
        <TextField label="이름" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} maxLength={30} autoComplete="name" />
        <TextField
          label="연락처"
          required
          type="tel"
          inputMode="numeric"
          value={f.phone}
          onChange={(v) => up({ phone: formatPhone(v) })}
          error={errors.phone}
          hint={dup ? `이미 ${dup.name}님이 이 연락처로 등록돼 있어요.` : '숫자만 넣으면 - 는 저절로 들어가요.'}
          placeholder="010-0000-0000"
          autoComplete="tel"
        />
        <AddressField
          value={f}
          onChange={(p) => up(p)}
          required={false}
        />
        <div className="field">
          <span className="lb" id="cf-grade">
            회원등급
          </span>
          <div className="chips wrap" role="radiogroup" aria-labelledby="cf-grade">
            {d.grades.map((g) => (
              <button key={g.id} type="button" role="radio" className={`chip ${f.gradeId === g.id ? 'on' : ''}`} aria-checked={f.gradeId === g.id} onClick={() => up({ gradeId: g.id })}>
                {g.name}
              </button>
            ))}
          </div>
          <p className="hint">처음에는 기본 등급{defaultGrade ? `(${defaultGrade.name})` : ''}이 골라져 있어요.</p>
        </div>
        <TextField
          label="등록일"
          type="date"
          value={f.registeredAt}
          max={todayKST()}
          onChange={(v) => up({ registeredAt: v })}
          error={errors.registeredAt}
          hint="처음에는 오늘 날짜예요. 예전 고객이면 바꿔 주세요."
        />
        <div className="field">
          <label className="lb" htmlFor="cf-memo">
            메모<span className="opt">선택</span>
          </label>
          <textarea id="cf-memo" className="in tpl-text" rows={3} value={f.memo} onChange={(e) => up({ memo: e.target.value })} placeholder="예: 부재 시 경비실, 단단한 사과 선호" />
        </div>
      </section>
    </Page>
  );
}
