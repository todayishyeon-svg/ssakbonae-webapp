// S07 송장 파일 내보내기 (/orders/export-invoice) — PRD 3-7 SHP-01·02, 7-6
// 주문 목록 선택 바의 [송장 파일]이 고른 주문 id를 location.state.ids로 넘긴다. 없으면 미발송 주문 전부.
import { useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useOrderActions } from '../../features/orders/orderActions.js';
import { formatById, formatForCourier, INVOICE_FORMATS, invoiceCsv, invoiceFileName, invoiceRows } from '../../lib/invoiceFormats.js';
import { downloadText } from '../../lib/csv.js';
import { isShipped } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';

export default function ExportLabels() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { orders, settings, defaultCourier, loading, error, retry } = useData();
  const { confirm, toast } = useFeedback();
  const act = useOrderActions();
  const busy = useRef(false);

  const ids = state?.ids;
  const list = useMemo(() => (ids?.length ? orders.filter((o) => ids.includes(o.id)) : orders.filter((o) => !isShipped(o))), [orders, ids]);

  // 처음 고를 양식은 기본 택배사로 정한다. 사용자가 고르면 그 값을 쓴다
  const [picked, setPicked] = useState(null);
  const tpl = picked || formatForCourier(defaultCourier?.name);
  // 보내는 사람: 설정의 농가 정보를 그대로 쓰다가, 화면에서 고치면 고친 값을 쓴다 (설정이 늦게 와도 채워진다)
  const [farmEdit, setFarmEdit] = useState(null);
  const farm = farmEdit || settings.farm;
  const editFarm = (patch) => setFarmEdit((f) => ({ ...(f || settings.farm), ...patch }));
  const format = formatById(tpl);

  const afterDownload = async () => {
    const unsent = list.filter((o) => !isShipped(o));
    if (!unsent.length) return;
    const ok = await confirm({
      title: '내보낸 주문을 발송완료로 바꿀까요?',
      body: `${unsent.length}건이 ‘발송완료’로 바뀌어요. 택배사에 파일을 올린 뒤에 바꿔 주세요. 아직이면 [아니요]를 눌러요.`,
      ok: '발송완료로 바꾸기',
      cancel: '아니요',
      focusCancel: true, // 기본은 아니요
    });
    if (ok) await act.bulkShip(unsent.map((o) => o.id));
  };

  const download = async (kind) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (kind === 'xlsx') {
        const { utils, writeFile } = await import('xlsx');
        const wb = utils.book_new();
        utils.book_append_sheet(wb, utils.aoa_to_sheet(invoiceRows(format, list, farm)), '송장');
        writeFile(wb, invoiceFileName(format, 'xlsx'));
      } else {
        downloadText(invoiceCsv(format, list, farm), invoiceFileName(format, 'csv'));
      }
    } catch {
      busy.current = false;
      toast.error('파일을 만들지 못했어요. 화면을 새로 고친 뒤 다시 눌러 주세요.');
      return;
    }
    busy.current = false;
    toast.success('송장 파일을 받았어요. 다운로드 폴더를 확인해 주세요.');
    await afterDownload();
  };

  if (loading) {
    return (
      <Page title="송장 파일 내보내기" back="/orders" narrow>
        <Spinner />
      </Page>
    );
  }

  if (!list.length) {
    return (
      <Page title="송장 파일 내보내기" back="/orders" narrow>
        <ErrorBanner error={error} onRetry={retry} />
        <EmptyState sub={ids?.length ? '고른 주문을 찾지 못했어요. 이미 지운 주문일 수 있어요.' : '송장 파일로 내보낼 미발송 주문이 없어요.'}>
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
        <ErrorBanner error={error} onRetry={retry} />
        <div className="stack-sm">
          <p className="count-banner">
            <Icon name="file" size={24} />
            <span>
              {ids?.length ? '선택한 주문' : '미발송 주문'} <b>{list.length}</b>건
            </span>
          </p>
          <p className="sub">{names}</p>
        </div>

        <section className="stack-sm" style={{ gap: 12 }} aria-labelledby="ex-t">
          <h2 className="t-sec" id="ex-t">택배사 양식</h2>
          <div role="radiogroup" aria-labelledby="ex-t" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {INVOICE_FORMATS.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={tpl === t.id} className={`radio ${tpl === t.id ? 'on' : ''}`} onClick={() => setPicked(t.id)}>
                <span className="rn">
                  <span className="dot" />
                  {t.title}
                </span>
                <span className="rd">{t.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="fsec" aria-label="보내는 사람">
          <div>
            <h2 className="t-sec">보내는 사람</h2>
            <p className="hint" style={{ marginTop: 4 }}>
              {settings.farm.name || settings.farm.phone || settings.farm.addr
                ? '설정에 적은 농가 정보를 넣었어요. 여기서 고쳐도 돼요. 여기서 고친 값은 이번 파일에만 써요.'
                : '설정 > 농가 정보에 적어 두면 다음부터 자동으로 들어가요.'}
            </p>
          </div>
          <TextField label="농가명" value={farm.name} onChange={(v) => editFarm({ name: v })} />
          <TextField label="연락처" type="tel" inputMode="numeric" className="in num" value={farm.phone} onChange={(v) => editFarm({ phone: phoneFmt(v) })} />
          <TextField label="주소" value={farm.addr} onChange={(v) => editFarm({ addr: v })} />
        </section>

        <p className="sub small" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Icon name="file" size={18} />
          <span style={{ overflowWrap: 'anywhere' }}>{invoiceFileName(format, 'csv')}</span>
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
