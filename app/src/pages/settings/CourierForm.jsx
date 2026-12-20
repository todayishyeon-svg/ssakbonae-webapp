// S16 택배사 등록·수정 (/settings/couriers/new, /settings/couriers/:id/edit, CRR-01·02)
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner, TextField } from '../../components/ui.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { add, update } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { SAMPLE_TRACKING_NO, SLOT, trackingLink, validateCourier } from '../../lib/tracking.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';
import { COURIERS_Q } from './Couriers.jsx';

export default function CourierForm() {
  const { id } = useParams();
  const { data, loading, error, retry } = useCollection(COURIERS_Q);
  const editing = id ? data.find((c) => c.id === id) : null;
  const title = id ? '택배사 수정' : '택배사 등록';

  if (loading || error || (id && !editing)) {
    return (
      <Page title={title} back="/settings/couriers" narrow>
        <ErrorBanner error={error} onRetry={retry} />
        {loading ? <Spinner /> : !error && <EmptyState sub="택배사를 찾을 수 없어요. 이미 지웠을 수 있어요." />}
      </Page>
    );
  }
  return <CourierFields key={id || 'new'} editing={editing} couriers={data} title={title} />;
}

function CourierFields({ editing, couriers, title }) {
  const navigate = useNavigate();
  const { run, busy } = useFirestoreAction();
  const { toast } = useFeedback();
  const [f, setF] = useState(() => ({
    name: editing?.name || '',
    homepageUrl: editing?.homepageUrl || 'https://',
    trackingUrl: editing?.trackingUrl || '',
  }));
  const [errors, setErrors] = useState({});
  // 고친 칸의 오류 문구는 바로 지운다
  const up = (p) => {
    setF((x) => ({ ...x, ...p }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p))));
  };

  const check = () => {
    const e = validateCourier(f);
    if (!e.name && couriers.some((c) => c.active !== false && c.id !== editing?.id && c.name.trim() === f.name.trim())) e.name = '같은 이름의 택배사가 이미 있어요';
    return e;
  };

  const save = async () => {
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    const data = { name: f.name.trim(), homepageUrl: f.homepageUrl.trim(), trackingUrl: f.trackingUrl.trim() };
    const task = editing
      ? () => update('couriers', editing.id, data)
      : () => {
          const order = couriers.reduce((max, c) => Math.max(max, c.order ?? 0), -1) + 1;
          const hasDefault = couriers.some((c) => c.isDefault && c.active !== false);
          return add('couriers', { ...data, active: true, isDefault: !hasDefault, order });
        };
    const { ok } = await run(task, { success: editing ? '택배사를 고쳤어요' : '택배사를 등록했어요' });
    if (ok) navigate('/settings/couriers', { replace: true });
  };

  /** [조회 시험] 예시 번호를 넣은 조회 페이지를 새 창으로 연다 */
  const test = () => {
    const e = validateCourier(f);
    const bad = { homepageUrl: e.homepageUrl, trackingUrl: e.trackingUrl };
    if (bad.homepageUrl || bad.trackingUrl) {
      setErrors((x) => ({ ...x, ...bad }));
      return scrollToFirstError();
    }
    setErrors((x) => ({ ...x, homepageUrl: undefined, trackingUrl: undefined }));
    const { url, needsCopy } = trackingLink(f, SAMPLE_TRACKING_NO);
    window.open(url, '_blank', 'noopener');
    if (needsCopy) toast.info('배송조회 주소가 없어서 홈페이지를 열었어요.');
  };

  return (
    <Page
      title={title}
      back="/settings/couriers"
      narrow
      footer={
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save} disabled={busy}>
          <Icon name="save" size={24} />
          {busy ? '저장하고 있어요' : '저장하기'}
        </button>
      }
    >
      <section className="fsec">
        <TextField label="택배사명" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} placeholder="예: 경동택배" maxLength={30} />
        <TextField
          label="홈페이지 주소"
          required
          type="url"
          inputMode="url"
          value={f.homepageUrl}
          onChange={(v) => up({ homepageUrl: v.trim() })}
          error={errors.homepageUrl}
          hint="https://로 시작해요. 배송조회 주소가 없을 때 이 주소를 열어요."
        />
        <TextField
          label="배송조회 주소"
          optional
          type="url"
          inputMode="url"
          value={f.trackingUrl}
          onChange={(v) => up({ trackingUrl: v.trim() })}
          error={errors.trackingUrl}
          placeholder={`https://…${SLOT}`}
          hint={`운송장번호가 들어갈 자리에 ${SLOT}라고 적어 주세요. 비워 두면 [배송조회]를 누를 때 홈페이지를 열고 번호를 복사해 드려요.`}
        />
        <button type="button" className="btn btn-quiet btn-block" onClick={test}>
          <Icon name="link" size={22} />
          조회 시험 (새 창)
        </button>
        <p className="hint">예시 번호 {SAMPLE_TRACKING_NO}를 넣어 조회 페이지를 열어요. 택배사 화면이 뜨면 주소가 맞아요.</p>
      </section>
    </Page>
  );
}
