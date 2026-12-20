// S16 택배사 등록·수정 (/settings/couriers/new, /settings/couriers/:id/edit)
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { EmptyState, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { SLOT, trackingLink, validateCourier } from '../../lib/tracking.js';
import { scrollToFirstError } from '../orders/OrderForm.jsx';

export default function CourierForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { couriers, actions } = useData();
  const { saved, showToast } = useFeedback();
  const editing = id ? couriers.find((c) => c.id === id) : null;
  const [f, setF] = useState(() => ({ name: editing?.name || '', homepageUrl: editing?.homepageUrl || 'https://', trackingUrl: editing?.trackingUrl || '' }));
  const [errors, setErrors] = useState({});
  const up = (p) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    const e = validateCourier(f);
    if (!e.name && couriers.some((c) => c.active && c.id !== id && c.name === f.name.trim())) e.name = '같은 이름의 택배사가 이미 있어요';
    setErrors(e);
    if (Object.keys(e).length) return scrollToFirstError();
    await actions.saveCourier({ name: f.name.trim(), homepageUrl: f.homepageUrl.trim(), trackingUrl: f.trackingUrl.trim() }, id);
    saved();
    navigate('/settings/couriers', { replace: true });
  };

  const test = () => {
    const e = validateCourier(f);
    if (e.trackingUrl || e.homepageUrl) {
      setErrors(e);
      return;
    }
    const { url, needsCopy } = trackingLink(f, '123456789012');
    if (!url) return showToast('홈페이지 주소를 먼저 넣어 주세요');
    window.open(url, '_blank', 'noopener');
    if (needsCopy) showToast('배송조회 주소가 없어서 홈페이지를 열었어요');
  };

  if (id && !editing) {
    return (
      <Page title="택배사 수정" back="/settings/couriers">
        <EmptyState sub="택배사를 찾을 수 없어요." />
      </Page>
    );
  }

  return (
    <Page
      title={editing ? '택배사 수정' : '택배사 등록'}
      back="/settings/couriers"
      narrow
      footer={
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save}>
          <Icon name="save" size={24} />
          저장하기
        </button>
      }
    >
      <section className="fsec">
        <TextField label="택배사명" required value={f.name} onChange={(v) => up({ name: v })} error={errors.name} placeholder="예: 경동택배" />
        <TextField label="홈페이지 주소" required type="url" inputMode="url" value={f.homepageUrl} onChange={(v) => up({ homepageUrl: v.trim() })} error={errors.homepageUrl} hint="https://로 시작해요." />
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
      </section>
    </Page>
  );
}
