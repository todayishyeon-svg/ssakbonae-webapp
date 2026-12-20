// S08 운송장번호 일괄 입력 (/orders/tracking-input)
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { EmptyState, Select } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { digits, shortDate } from '../../lib/format.js';
import { isShipped, orderSummary, sortOrders } from '../../lib/orders.js';
import { fillTemplate, smsHref } from '../../lib/sms.js';
import { isValidTrackingNo } from '../../lib/tracking.js';

/** 운송장번호 일괄 입력 (S09, SHP-04) */
export default function TrackingBatch() {
  const navigate = useNavigate();
  const { orders, couriers, defaultCourier, courierById, settings, actions } = useData();
  const { showToast, saved } = useFeedback();
  const fileRef = useRef(null);

  const unsent = useMemo(() => sortOrders(orders.filter((o) => !isShipped(o)), 'date', 1), [orders]);
  const [entries, setEntries] = useState({}); // id → { courierId, no }
  const [done, setDone] = useState(null); // 저장한 주문들

  const active = couriers.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }));
  const entry = (id) => entries[id] || { courierId: defaultCourier?.id || '', no: '' };
  const set = (id, patch) => setEntries((e) => ({ ...e, [id]: { ...entry(id), ...patch } }));
  const filled = unsent.filter((o) => isValidTrackingNo(entry(o.id).no));

  const onKey = (e, i) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const inputs = document.querySelectorAll('input[data-trk]');
    inputs[i + 1]?.focus();
  };

  const save = async () => {
    if (!filled.length) return showToast('운송장번호를 한 건 이상 넣어 주세요. 숫자 9자리 이상이에요');
    const list = filled.map((o) => ({ id: o.id, courierId: entry(o.id).courierId, trackingNo: entry(o.id).no }));
    await actions.saveTracking(list);
    saved(`${list.length}건을 발송완료로 바꿨어요`);
    setDone(list.map((x) => ({ ...orders.find((o) => o.id === x.id), ...x, courierName: courierById(x.courierId)?.name })));
    setEntries({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** 택배사에서 받은 결과 파일로 번호 채우기: 주문번호 → 받는분 전화 순으로 맞춘다 */
  const fillFromFile = async (file) => {
    if (!file) return;
    try {
      const rows = await readSheetRows(file);
      const h = rows[0].map((x) => x.replace(/\s+/g, ''));
      const iNo = h.findIndex((x) => /운송장|송장번호/.test(x));
      const iOrder = h.findIndex((x) => /주문번호/.test(x));
      const iPhone = h.findIndex((x) => /받는분.*(전화|연락처|휴대)|수하인.*(전화|연락처)/.test(x));
      if (iNo < 0) return showToast('파일에서 ‘운송장번호’ 칸을 찾지 못했어요. 택배사 결과 파일인지 확인해 주세요');
      let n = 0;
      const next = { ...entries };
      for (const r of rows.slice(1)) {
        const no = digits(r[iNo]);
        if (!no) continue;
        const o = unsent.find((x) => (iOrder >= 0 && r[iOrder] && (r[iOrder] === x.cafe24OrderNo || r[iOrder] === x.id)) || (iPhone >= 0 && digits(r[iPhone]) && digits(r[iPhone]) === digits(x.receiverPhone)));
        if (!o) continue;
        next[o.id] = { ...entry(o.id), no };
        n += 1;
      }
      setEntries(next);
      showToast(n ? `${n}건의 운송장번호를 채웠어요. 확인하고 저장해 주세요` : '맞는 주문을 찾지 못했어요. 주문번호나 받는분 전화가 있는 파일인지 확인해 주세요');
    } catch {
      showToast('파일을 읽지 못했어요. 엑셀(.xlsx)이나 .csv 파일을 골라 주세요');
    }
  };

  return (
    <Page
      title="운송장번호 입력"
      back="/orders"
      narrow
      footer={
        unsent.length > 0 && !done ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={save}>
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
          <p className="hint">문자 앱이 열려요. 한 분씩 보내 주세요.</p>
          <ul className="done-list">
            {done.map((o) => (
              <li className="done-row" key={o.id}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <b>{o.buyerName}</b>
                  <span className="sub small num">
                    {o.courierName} {o.trackingNo}
                  </span>
                </span>
                <a className="btn btn-sub btn-sm" href={smsHref(o.buyerPhone, fillTemplate(settings.smsTemplates.shipped, o, courierById(o.courierId), settings.farm))}>
                  <Icon name="sms" size={20} />
                  문자
                </a>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-quiet btn-block" onClick={() => setDone(null)}>
            닫기
          </button>
        </section>
      )}

      {orders.length === 0 ? (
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
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => fillFromFile(e.target.files?.[0])} />
            <button type="button" className="btn btn-sub btn-block" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={22} />
              택배사 파일 올리기 (자동 채우기)
            </button>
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
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Page>
  );
}
