// S06 카페24 주문 가져오기 (/orders/import-cafe24)
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { Steps } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { autoMap, FIELD_LABELS, IGNORE, missingRequired, rowsToOrders } from '../../lib/cafe24Parser.js';
import { todayStr, won } from '../../lib/format.js';
import { orderSummary } from '../../lib/orders.js';

/** 카페24 주문 가져오기 (S06): 파일 고르기 → 칸 맞추기 → 확인하고 저장 */
export default function ImportWizard() {
  const navigate = useNavigate();
  const { orders, settings, actions } = useData();
  const { saved } = useFeedback();
  const inputRef = useRef(null);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [mapping, setMapping] = useState({});
  const [autoFields, setAutoFields] = useState({});
  const [guide, setGuide] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async (f) => {
    if (!f) return;
    setError('');
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) {
      setError('엑셀(.xlsx) 또는 .csv 파일만 가져올 수 있어요. 카페24에서 받은 파일을 골라 주세요');
      return;
    }
    try {
      const r = await readSheetRows(f);
      if (r.length < 2) {
        setError('파일에 주문 줄이 없어요. 기간을 넓혀서 다시 받아 주세요');
        return;
      }
      const m = autoMap(r[0], settings.cafe24Mapping || {});
      setFile(f);
      setRows(r);
      setMapping(m);
      setAutoFields(Object.fromEntries(Object.entries(m).filter(([, v]) => v)));
    } catch {
      setError('파일을 읽지 못했어요. 파일이 깨지지 않았는지 확인하고 다시 골라 주세요');
    }
  };

  const headers = rows ? rows[0].filter(Boolean) : [];
  const missing = rows ? missingRequired(mapping) : [];

  const parsed = useMemo(() => {
    if (step !== 2 || !rows) return null;
    const list = rowsToOrders(rows, mapping, todayStr());
    const existing = new Set(orders.map((o) => o.cafe24OrderNo).filter(Boolean));
    const fresh = list.filter((o) => !existing.has(o.cafe24OrderNo));
    return { fresh, dup: list.length - fresh.length };
  }, [step, rows, mapping, orders]);

  const next = async () => {
    if (step === 0) {
      if (!rows) return setError('먼저 파일을 골라 주세요');
      setStep(1);
    } else if (step === 1) {
      if (missing.length) return setError(`‘${missing.map((f) => FIELD_LABELS[f]).join('’, ‘')}’ 칸을 골라 주세요`);
      setError('');
      // 직접 고른 칸은 다음에도 쓰도록 저장 (C24-03)
      const manual = Object.fromEntries(Object.entries(mapping).filter(([h, v]) => v && autoFields[h] !== v));
      if (Object.keys(manual).length) await actions.saveSettings({ cafe24Mapping: { ...(settings.cafe24Mapping || {}), ...manual } });
      setStep(2);
    }
  };
  const prev = () => {
    setError('');
    if (step === 0) navigate(-1);
    else setStep(step - 1);
  };

  const doImport = async () => {
    if (!parsed?.fresh.length) return;
    setBusy(true);
    const { newCustomers } = await actions.importOrders(parsed.fresh);
    saved(`주문 ${parsed.fresh.length}건을 가져왔어요${newCustomers ? `. 새 고객 ${newCustomers}명도 등록했어요` : ''}`);
    navigate('/orders?period=all', { replace: true });
  };

  const used = new Set(Object.values(mapping).filter((v) => v && v !== IGNORE));

  return (
    <Page
      title="카페24 주문 가져오기"
      back="/orders"
      narrow
      footer={
        step < 2 ? (
          <div className="row-btns">
            <button type="button" className="btn btn-quiet" onClick={prev}>
              {step === 0 ? '취소' : '이전 단계'}
            </button>
            <button type="button" className="btn btn-primary" onClick={next}>
              다음
            </button>
          </div>
        ) : null
      }
    >
      <Steps labels={['파일 고르기', '칸 맞추기', '확인하고 저장']} current={step} />

      {step === 0 && (
        <div className="stack">
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => load(e.target.files?.[0])} />
          <button
            type="button"
            className={`drop ${over ? 'over' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              load(e.dataTransfer.files?.[0]);
            }}
          >
            <span className="dic">
              <Icon name="upload" size={34} />
            </span>
            <span>
              카페24에서 받은 주문 엑셀 파일을
              <br />
              여기에 놓거나 눌러서 고르세요
            </span>
            <span className="sub small" style={{ fontWeight: 600 }}>.xlsx, .csv 파일</span>
          </button>
          {file && (
            <p className="filerow">
              <Icon name="sheet" size={24} />
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                {file.name} <span className="sub small">({rows.length - 1}줄)</span>
              </span>
              <Icon name="check" size={24} stroke={3} style={{ color: 'var(--color-primary)' }} />
            </p>
          )}
          <button type="button" className="btn btn-quiet btn-block" onClick={() => setGuide((v) => !v)} aria-expanded={guide}>
            <Icon name={guide ? 'x' : 'info'} size={22} />
            {guide ? '방법 접기' : '카페24에서 파일 받는 방법 보기'}
          </button>
          {guide && (
            <ol className="card pad stack" style={{ gap: 14 }}>
              <li style={{ display: 'flex', gap: 12 }}><span className="step-n">1</span><span>카페24 관리자에 들어가요.</span></li>
              <li style={{ display: 'flex', gap: 12 }}><span className="step-n">2</span><span>왼쪽 메뉴에서 <b>주문</b> → <b>주문 조회</b>를 눌러요.</span></li>
              <li style={{ display: 'flex', gap: 12 }}><span className="step-n">3</span><span>기간을 고르고 <b>엑셀 다운로드</b>를 눌러요.</span></li>
              <li style={{ display: 'flex', gap: 12 }}><span className="step-n">4</span><span>받은 파일을 위 상자에 놓으면 끝이에요.</span></li>
            </ol>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="stack-sm" style={{ gap: 12 }}>
          <p style={{ fontSize: 18 }}>
            자동으로 칸을 맞췄어요. <b style={{ color: 'var(--color-amber-800)' }}>노란색 칸</b>만 골라 주세요.
          </p>
          <p className="sub small" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '0.625rem', padding: '0 0.875rem', fontWeight: 700 }}>
            <span>카페24 칸</span>
            <span />
            <span>싹보내 칸</span>
          </p>
          <ul className="stack-sm" style={{ gap: 8 }}>
            {headers.map((h) => {
              const to = mapping[h];
              const ok = !!autoFields[h] && to === autoFields[h];
              return (
                <li key={h} className={`map ${ok ? '' : 'miss'}`}>
                  <span className="from">{h}</span>
                  <Icon name="next" size={20} className="arrow" />
                  {ok ? (
                    <span className="to">
                      <Icon name="check" size={20} stroke={3} />
                      {FIELD_LABELS[to]}
                    </span>
                  ) : (
                    <div className="selw">
                      <select className="in" aria-label={`${h}을 넣을 칸`} value={to || ''} onChange={(e) => setMapping((m) => ({ ...m, [h]: e.target.value }))}>
                        <option value="">칸 고르기</option>
                        <option value={IGNORE}>가져오지 않기</option>
                        {Object.entries(FIELD_LABELS)
                          .filter(([k]) => !used.has(k) || k === to)
                          .map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                      </select>
                      <Icon name="down" size={20} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {missing.length > 0 && <p className="hint">꼭 있어야 하는 칸: {missing.map((f) => FIELD_LABELS[f]).join(', ')}</p>}
        </div>
      )}

      {step === 2 && parsed && (
        <div className="stack">
          <div className="bigsum">
            <div className="b new">
              <p className="t-label">새 주문</p>
              <p className="v">{parsed.fresh.length}<small>건</small></p>
            </div>
            <div className="b">
              <p className="t-label">이미 있는 주문</p>
              <p className="v" style={{ color: 'var(--color-slate-500)' }}>{parsed.dup}<small>건</small></p>
              <p className="sub small">건너뛰어요</p>
            </div>
          </div>
          {parsed.fresh.length > 0 ? (
            <>
              <h3 className="t-sec">미리보기</h3>
              <ul className="card list-card">
                {parsed.fresh.slice(0, 5).map((o) => (
                  <li key={o.cafe24OrderNo} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.625rem', padding: '0.75rem 1rem' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <b>{o.buyerName} → {o.receiverName}</b>
                      <span className="sub small">{orderSummary(o)}</span>
                    </span>
                    <span className="num" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{won(o.totalAmount)}원</span>
                  </li>
                ))}
                {parsed.fresh.length > 5 && <li className="sub small" style={{ padding: '0.75rem 1rem' }}>외 {parsed.fresh.length - 5}건</li>}
              </ul>
              <p className="hint">가져온 주문은 ‘입금 ✓’, ‘미발송’으로 들어가요.</p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={doImport} disabled={busy}>
                <Icon name="download" size={24} />
                {parsed.fresh.length}건 가져오기
              </button>
            </>
          ) : (
            <p className="mob-note">새로 가져올 주문이 없어요. 모두 이미 가져온 주문이에요.</p>
          )}
          <button type="button" className="btn btn-quiet btn-block" onClick={prev}>
            이전 단계
          </button>
        </div>
      )}

      {error && (
        <p className="err" role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
    </Page>
  );
}
