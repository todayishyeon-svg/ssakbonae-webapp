// S07 송장 파일 내보내기 (/orders/export-invoice)
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { EmptyState, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { EXPORT_TEMPLATES, exportRows } from '../../lib/couriers.js';
import { downloadCsv } from '../../lib/csv.js';
import { compactDate } from '../../lib/format.js';
import { isShipped } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';

/** 송장 파일 내보내기 (S08, SHP-01·02) */
export default function ExportLabels() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { orders, settings, defaultCourier, actions } = useData();
  const { confirm, showToast } = useFeedback();

  // 고른 주문이 없으면 미발송 주문 전부
  const list = useMemo(() => {
    const ids = state?.ids;
    return ids?.length ? orders.filter((o) => ids.includes(o.id)) : orders.filter((o) => !isShipped(o));
  }, [orders, state]);

  const defaultTpl = EXPORT_TEMPLATES.find((t) => t.label && defaultCourier?.name?.startsWith(t.label))?.id || 'basic';
  const [tpl, setTpl] = useState(defaultTpl);
  const [farm, setFarm] = useState(settings.farm);
  const template = EXPORT_TEMPLATES.find((t) => t.id === tpl);
  const fileBase = `싹보내_송장_${template.fileLabel}_${compactDate()}`;

  const afterDownload = async () => {
    const unsent = list.filter((o) => !isShipped(o));
    if (!unsent.length) return;
    const ok = await confirm({
      title: '내보낸 주문을 발송완료로 바꿀까요?',
      body: `${unsent.length}건이 ‘발송완료’로 바뀌어요. 택배사에 파일을 올린 뒤라면 바꿔 주세요.`,
      ok: '발송완료로 바꾸기',
      cancel: '아니요',
    });
    if (!ok) return;
    const undo = await actions.setShipped(unsent.map((o) => o.id), true);
    showToast(`${unsent.length}건을 발송완료로 바꿨어요`, { undo });
  };

  const download = async (kind) => {
    const rows = exportRows(template, list, { ...farm, phone: phoneFmt(farm.phone) });
    if (kind === 'xlsx') {
      const { utils, writeFile } = await import('xlsx');
      const wb = utils.book_new();
      utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), '송장');
      writeFile(wb, `${fileBase}.xlsx`);
    } else {
      downloadCsv(rows, `${fileBase}.csv`);
    }
    await afterDownload();
  };

  if (!list.length) {
    return (
      <Page title="송장 파일 내보내기" back="/orders" narrow>
        <EmptyState sub="송장 파일로 내보낼 주문이 없어요. 주문을 먼저 등록해 주세요.">
          <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/new')}>
            <Icon name="plus" size={22} />
            주문 등록
          </button>
        </EmptyState>
      </Page>
    );
  }

  const names = list.slice(0, 6).map((o) => o.receiverName).join(', ') + (list.length > 6 ? ` 외 ${list.length - 6}명` : '');

  return (
    <Page title="송장 파일 내보내기" back="/orders" narrow>
      <div className="stack" style={{ gap: 20 }}>
        <div className="stack-sm">
          <p className="count-banner">
            <Icon name="file" size={24} />
            <span>
              {state?.ids?.length ? '선택한 주문' : '미발송 주문'} <b>{list.length}</b>건
            </span>
          </p>
          <p className="sub">{names}</p>
        </div>

        <section className="stack-sm" style={{ gap: 12 }} aria-labelledby="ex-t">
          <h2 className="t-sec" id="ex-t">택배사 양식</h2>
          <div role="radiogroup" aria-labelledby="ex-t" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {EXPORT_TEMPLATES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={tpl === t.id} className={`radio ${tpl === t.id ? 'on' : ''}`} onClick={() => setTpl(t.id)}>
                <span className="rn">
                  <span className="dot" />
                  {t.label}
                </span>
                <span className="rd">{t.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="fsec" aria-label="보내는 사람">
          <div>
            <h2 className="t-sec">보내는 사람</h2>
            <p className="hint" style={{ marginTop: 4 }}>설정에 적은 농가 정보를 넣었어요. 여기서 고쳐도 돼요.</p>
          </div>
          <TextField label="농가명" value={farm.name} onChange={(v) => setFarm((f) => ({ ...f, name: v }))} />
          <TextField label="연락처" type="tel" inputMode="numeric" className="in num" value={farm.phone} onChange={(v) => setFarm((f) => ({ ...f, phone: phoneFmt(v) }))} />
          <TextField label="주소" value={farm.addr} onChange={(v) => setFarm((f) => ({ ...f, addr: v }))} />
        </section>

        <p className="sub small" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Icon name="file" size={18} />
          <span style={{ overflowWrap: 'anywhere' }}>{fileBase}.csv</span>
        </p>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => download('csv')}>
          <Icon name="download" size={24} />
          송장 파일 받기
        </button>
        <button type="button" className="btn btn-quiet btn-block" onClick={() => download('xlsx')}>
          <Icon name="sheet" size={22} />
          엑셀 파일(.xlsx)로 받기
        </button>
      </div>
    </Page>
  );
}
