// S13 설정 > 문자 템플릿 (/settings/templates)
// 발송 안내·입금 안내·감사 인사. 치환어 버튼을 누르면 커서 자리에 들어가고, 아래에 예시 주문으로 채운 미리보기를 보여 준다.
import { useRef, useState } from 'react';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { Spinner } from '../../components/ui.jsx';
import { updateProfile } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { useProfile } from '../../lib/useProfile.js';
import { SAMPLE_ORDER, TEMPLATE_TOKENS, fillTemplate } from '../../lib/sms.js';
import { COURIERS_Q } from './Couriers.jsx';

const TEMPLATES = [
  { key: 'shipped', label: '발송 안내', hint: '운송장번호를 저장한 뒤 [문자]를 누르면 이 내용이 들어가요.' },
  { key: 'payment', label: '입금 안내', hint: '아직 입금하지 않은 주문에서 [입금 안내 문자]를 누르면 들어가요.' },
  { key: 'thanks', label: '감사 인사', hint: '물건을 받은 고객에게 고마움을 전할 때 써요.' },
];

/** 미리보기용 택배사: 기본 택배사가 있으면 그 주소를, 없으면 CJ대한통운 예시를 쓴다 */
const SAMPLE_COURIER = { name: 'CJ대한통운', trackingUrl: 'https://trace.cjlogistics.com/next/tracking.html?wblNo={운송장번호}', homepageUrl: 'https://www.cjlogistics.com' };

export default function Templates() {
  const { profile, loading, error, retry } = useProfile();
  return (
    <Page title="문자 템플릿" back="/settings" narrow>
      <ErrorBanner error={error} onRetry={retry} />
      {loading ? <Spinner /> : <TemplateEditor key={JSON.stringify(profile.smsTemplates)} profile={profile} />}
    </Page>
  );
}

function TemplateEditor({ profile }) {
  const { run, busy } = useFirestoreAction();
  const couriers = useCollection(COURIERS_Q);
  const [tpls, setTpls] = useState(profile.smsTemplates);
  const refs = useRef({});

  const courier = couriers.data.find((c) => c.isDefault && c.active !== false) || SAMPLE_COURIER;
  const sample = { ...SAMPLE_ORDER, courierName: courier.name };
  const farmName = profile.farmName || '';
  const changed = TEMPLATES.some((t) => tpls[t.key] !== profile.smsTemplates[t.key]);

  /** 커서가 있던 자리(선택한 글자가 있으면 그 자리)에 치환어를 넣고, 커서를 치환어 뒤로 옮긴다 */
  const insert = (key, token) => {
    const el = refs.current[key];
    const text = tpls[key] || '';
    const start = el ? el.selectionStart : text.length;
    const end = el ? el.selectionEnd : text.length;
    const next = text.slice(0, start) + token + text.slice(end);
    setTpls((x) => ({ ...x, [key]: next }));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = async () => {
    await run(() => updateProfile({ smsTemplates: tpls }), { success: '문자 템플릿을 저장했어요' });
  };

  return (
    <>
      {/* 택배사를 못 불러오면 미리보기는 예시 택배사로 보여 주되, 그 사실을 알린다 */}
      <ErrorBanner error={couriers.error} onRetry={couriers.retry} />
      <p className="sub">아래 단어 버튼을 누르면 커서가 있는 자리에 들어가요. 보낼 때 실제 이름·번호로 바뀌어요.</p>
      {!farmName && <p className="hint">농가명이 아직 비어 있어요. 설정 &gt; 농가 정보에 넣으면 {'{농가명}'} 자리에 들어가요.</p>}

      {TEMPLATES.map((t) => (
        <section className="fsec" key={t.key} aria-labelledby={`tpl-${t.key}-h`}>
          <div>
            <h2 className="t-sec" id={`tpl-${t.key}-h`}>
              <label htmlFor={`tpl-${t.key}`}>{t.label}</label>
            </h2>
            <p className="hint" style={{ marginTop: 4 }}>{t.hint}</p>
          </div>
          <textarea
            id={`tpl-${t.key}`}
            ref={(el) => {
              refs.current[t.key] = el;
            }}
            className="in tpl-text"
            rows={4}
            value={tpls[t.key]}
            onChange={(e) => setTpls((x) => ({ ...x, [t.key]: e.target.value }))}
          />
          <div className="chips wrap" role="group" aria-label={`${t.label}에 넣을 단어`}>
            {TEMPLATE_TOKENS.map((k) => (
              // 누르는 순간 글상자의 커서가 사라지지 않도록 mousedown 기본 동작을 막는다
              <button key={k} type="button" className="chip token" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(t.key, k)}>
                {k}
              </button>
            ))}
          </div>
          <div className="tpl-preview" aria-live="polite">
            <span className="tpl-preview-h">
              <Icon name="sms" size={18} />
              미리보기 (예시 주문)
            </span>
            <p className="tpl-preview-b">{fillTemplate(tpls[t.key], sample, courier, farmName) || '내용이 비어 있어요'}</p>
          </div>
        </section>
      ))}

      <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save} disabled={busy || !changed}>
        <Icon name="save" size={24} />
        {busy ? '저장하고 있어요' : changed ? '저장하기' : '바뀐 내용이 없어요'}
      </button>
    </>
  );
}
