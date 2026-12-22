// S08 운송장번호 일괄 입력 (/orders/tracking-input) — PRD 3-7 SHP-03·04·06·07
// 미발송 주문마다 택배사 + 운송장번호 → 저장하면 발송완료(5초 되돌리기) → 발송 안내 문자 목록
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Select, Spinner } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useOrderActions } from '../../features/orders/orderActions.js';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { matchTrackingRows } from '../../lib/trackingFile.js';
import { digits, shortDate } from '../../lib/format.js';
import { courierOptions, isShipped, orderSummary, sortOrders } from '../../lib/orders.js';
import { canOpenSms, fillTemplate } from '../../lib/sms.js';
import SmsButton from '../../components/SmsButton.jsx';
import { isValidTrackingNo } from '../../lib/tracking.js';

export default function TrackingBatch() {
  const navigate = useNavigate();
  const { orders, couriers, defaultCourier, courierById, settings, loading, error, retry } = useData();
  const { showToast, toast } = useFeedback();
  const act = useOrderActions();
  const fileRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [fileResult, setFileResult] = useState(null); // { file, filled, unmatched: [...] }

  const unsent = useMemo(() => sortOrders(orders.filter((o) => !isShipped(o)), 'date', 1), [orders]);
  const [entries, setEntries] = useState({}); // id → { courierId, no }
  const [done, setDone] = useState(null); // 저장한 주문들

  // 숨긴 택배사는 빼고, 기본 택배사를 맨 위에
  const active = courierOptions(couriers).map((c) => ({ value: c.id, label: c.name }));
  const entry = (id) => entries[id] || { courierId: defaultCourier?.id || '', no: '' };
  const set = (id, patch) => setEntries((e) => ({ ...e, [id]: { ...entry(id), ...patch } }));
  const filled = unsent.filter((o) => isValidTrackingNo(entry(o.id).no) && entry(o.id).courierId);
  // 번호를 넣었는데 자릿수가 맞지 않는 줄 (저장하지 않는다)
  const wrong = unsent.filter((o) => entry(o.id).no && !isValidTrackingNo(entry(o.id).no));

  const onKey = (e, i) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const inputs = document.querySelectorAll('input[data-trk]');
    inputs[i + 1]?.focus();
  };

  const save = async () => {
    if (saving) return;
    if (!active.length) return toast.error('쓸 수 있는 택배사가 없어요. 설정 > 택배사에서 택배사를 켜거나 추가해 주세요');
    if (!filled.length) {
      return toast.error(wrong.length ? `운송장번호 자릿수가 맞지 않아요(${wrong.length}건). 숫자 9~14자리로 넣어 주세요` : '운송장번호를 한 건 이상 넣어 주세요. 숫자 9~14자리예요');
    }
    const list = filled.map((o) => ({ id: o.id, courierId: entry(o.id).courierId, trackingNo: entry(o.id).no }));
    setSaving(true);
    const ok = await act.saveTracking(list, `${list.length}건을 발송완료로 바꿨어요${wrong.length ? `. 자릿수가 맞지 않는 ${wrong.length}건은 저장하지 않았어요` : ''}`);
    setSaving(false);
    if (!ok) return; // 실패하면 입력한 번호는 그대로 둔다 (오류 알림은 act가 띄운다)
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(30);
    setDone(list.map((x) => ({ ...orders.find((o) => o.id === x.id), ...x, trackingNo: x.trackingNo, courierName: courierById(x.courierId)?.name })));
    setEntries((e) => Object.fromEntries(Object.entries(e).filter(([id]) => !list.some((x) => x.id === id))));
    setFileResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** 택배사가 돌려준 파일로 번호 채우기 (SHP-04): 받는분 연락처 + 이름이 같은 미발송 주문을 찾는다 */
  const fillFromFile = async (file) => {
    if (!file) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return toast.error('엑셀(.xlsx)이나 .csv 파일만 올릴 수 있어요. 택배사에서 받은 파일을 골라 주세요');
    let rows;
    try {
      rows = await readSheetRows(file);
    } catch {
      return toast.error('파일을 읽지 못했어요. 엑셀(.xlsx)이나 .csv 파일인지 확인해 주세요');
    }
    const { matched, unmatched, missing } = matchTrackingRows(rows, unsent);
    if (missing.length) {
      setFileResult(null);
      return toast.error(`파일에서 ‘${missing.join('’, ‘')}’ 칸을 찾지 못했어요. 택배사가 돌려준 운송장 파일인지 확인해 주세요`);
    }
    setEntries((e) => {
      const next = { ...e };
      for (const m of matched) next[m.orderId] = { ...entry(m.orderId), ...(e[m.orderId] || {}), no: m.trackingNo };
      return next;
    });
    setFileResult({ file: file.name, filled: matched.length, unmatched });
    showToast(matched.length ? `${matched.length}건의 운송장번호를 채웠어요. 확인하고 저장해 주세요` : '맞는 주문을 찾지 못했어요. 아래 목록을 확인해 주세요');
  };

  return (
    <Page
      title="운송장번호 입력"
      back="/orders"
      narrow
      footer={
        unsent.length > 0 ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={save} disabled={saving}>
            <Icon name="save" size={24} />
            저장하기 (<span className="num">{filled.length}</span>건)
          </button>
        ) : null
      }
    >
      {done && (
        <section className="fsec ok-line" aria-label="발송 안내 문자 보내기">
          <p className="count-banner">
            <Icon name="check" size={24} stroke={3} />
            <span>
              <b>{done.length}</b>건을 발송완료로 바꿨어요
            </span>
          </p>
          <h2 className="t-sec">발송 안내 문자 보내기</h2>
          <p className="hint">{canOpenSms() ? '[문자]를 누르면 문자 앱이 열려요. 한 분씩 보내 주세요.' : '[문자 복사]를 누르면 연락처와 문자 내용이 복사돼요. 휴대폰 문자나 카카오톡에 붙여넣어 한 분씩 보내 주세요.'}</p>
          <ul className="done-list">
            {done.map((o) => (
              <li className="done-row" key={o.id}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <b>{o.buyerName}</b>
                  <span className="sub small num">
                    {o.courierName} {o.trackingNo}
                  </span>
                </span>
                <SmsButton className="btn btn-sub" iconSize={20} phone={o.buyerPhone} body={fillTemplate(settings.smsTemplates.shipped, o, courierById(o.courierId), settings.farm)} copyLabel="문자 복사" />
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-quiet btn-block" onClick={() => setDone(null)}>
            닫기
          </button>
        </section>
      )}

      <ErrorBanner error={error} onRetry={retry} />
      {loading ? (
        <Spinner />
      ) : orders.length === 0 ? (
        <EmptyState sub="주문을 등록하면 운송장번호를 여기서 한꺼번에 넣을 수 있어요.">
          <button type="button" className="btn btn-primary" onClick={() => navigate('/orders/new')}>
            <Icon name="plus" size={22} />
            주문 등록
          </button>
        </EmptyState>
      ) : unsent.length === 0 ? (
        !done && (
          <div className="card nomatch">
            <Icon name="check" size={40} stroke={3} style={{ color: 'var(--color-primary)' }} />
            <p className="t-sec">보낼 주문이 없어요</p>
            <p className="sub">미발송 주문을 모두 보냈어요.</p>
          </div>
        )
      ) : (
        <>
          <div className="stack-sm" style={{ gap: 12 }}>
            <p style={{ fontSize: 18 }}>
              미발송 주문 <b className="num">{unsent.length}</b>건 중 <b className="num" style={{ color: 'var(--color-primary)' }}>{filled.length}</b>건을 넣었어요. 번호를 넣고 <b>엔터</b>를 치면 다음 줄로 가요.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              hidden
              onChange={(e) => {
                fillFromFile(e.target.files?.[0]);
                e.target.value = ''; // 같은 파일을 다시 골라도 읽는다
              }}
            />
            <button type="button" className="btn btn-sub btn-block" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={22} />
              택배사 파일 올리기 (자동 채우기)
            </button>
            <p className="hint">택배사가 돌려준 엑셀에서 받는 분 연락처와 이름이 같은 주문을 찾아 번호를 채워요.</p>
            {fileResult && (
              <div className="stack-sm" aria-live="polite">
                <p className="mob-note">
                  {fileResult.file}: <b className="num">{fileResult.filled}</b>건 채웠어요{fileResult.unmatched.length ? `, ${fileResult.unmatched.length}줄은 주문을 찾지 못했어요` : ''}.
                </p>
                {fileResult.unmatched.length > 0 && (
                  <div className="warn-note" role="alert">
                    <div className="stack-sm">
                      <p>주문을 찾지 못한 줄이에요. 직접 넣어 주세요.</p>
                      <ul className="stack-sm">
                        {fileResult.unmatched.map((u) => (
                          <li key={u.line}>
                            {u.line}번째 줄 · {u.name || '이름 없음'} {u.phone} · <span className="num">{u.trackingNo || '번호 없음'}</span>
                            <br />
                            <span style={{ fontWeight: 600 }}>{u.reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <ul className="stack-sm">
            {unsent.map((o, i) => {
              const e = entry(o.id);
              return (
                <li key={o.id} className={`trow ${isValidTrackingNo(e.no) ? 'ok' : ''}`}>
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <b style={{ fontSize: 19 }}>
                      {i + 1}. {o.receiverName}
                    </b>
                    <span className="sub small num">{shortDate(o.orderDate)}</span>
                  </p>
                  <p className="sub small">{orderSummary(o)}</p>
                  <div className="trow-in">
                    <Select value={e.courierId} onChange={(v) => set(o.id, { courierId: v })} options={active} label={`${o.receiverName} 택배사`} />
                    <input
                      className="in num"
                      data-trk="1"
                      type="text"
                      inputMode="numeric"
                      aria-label={`${o.receiverName} 운송장번호`}
                      placeholder="운송장번호"
                      value={e.no}
                      onChange={(ev) => set(o.id, { no: digits(ev.target.value).slice(0, 14) })}
                      onKeyDown={(ev) => onKey(ev, i)}
                    />
                  </div>
                  {e.no && !isValidTrackingNo(e.no) && <p className="err">숫자 9~14자리로 넣어 주세요 (지금 {e.no.length}자리)</p>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Page>
  );
}
