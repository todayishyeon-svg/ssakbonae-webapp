// S06 카페24 주문 가져오기 (/orders/import-cafe24) — PRD 3-6(C24-01~06), 7-5
// ① 파일 고르기 → ② 칸 맞추기(지난번 연결이 다 맞으면 건너뜀) → ③ 확인하고 저장(400건씩 writeBatch)
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { Spinner, Steps } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { useFeedback } from '../../components/Feedback.jsx';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { autoMap, FIELD_LABELS, IGNORE, ignoredKnownColumns, mappingComplete, mappingToSave, missingRequired, orderProblem, rowsToOrders, splitDuplicates } from '../../lib/cafe24Parser.js';
import { josa, todayKST, won } from '../../lib/format.js';
import { feeText, needsAddressCheck, orderSummary } from '../../lib/orders.js';
import { AddressCheck } from './OrderParts.jsx';

const SAMPLE_URL = '/samples/sample-cafe24-orders.csv';

/** 카페24 주문 가져오기 (S06): 파일 고르기 → 칸 맞추기 → 확인하고 저장 */
export default function ImportWizard() {
  const navigate = useNavigate();
  const { orders, settings, actions, loading, error: loadError, retry } = useData();
  const { run, busy } = useFirestoreAction();
  const { toast } = useFeedback();
  const inputRef = useRef(null);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [mapping, setMapping] = useState({});
  const [autoFields, setAutoFields] = useState({});
  const [guide, setGuide] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const [skippedMap, setSkippedMap] = useState(false); // 지난번 칸 연결을 그대로 써서 ②를 건너뛰었는지
  const [progress, setProgress] = useState(null); // { done, total }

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
      setAutoFields(Object.fromEntries(Object.entries(m).filter(([, v]) => v && v !== IGNORE)));
      setSkippedMap(false);
    } catch {
      setError('파일을 읽지 못했어요. 파일이 깨지지 않았는지 확인하고 다시 골라 주세요');
    }
  };

  const headers = rows ? rows[0].filter(Boolean) : [];
  const missing = rows ? missingRequired(mapping) : [];

  const parsed = useMemo(() => {
    if (step !== 2 || !rows || loading) return null;
    const list = rowsToOrders(rows, mapping, todayKST());
    const { fresh, dup } = splitDuplicates(list, orders);
    const bad = fresh.map((o) => ({ o, why: orderProblem(o) })).filter((x) => x.why);
    const ok = fresh.filter((o) => !orderProblem(o));
    return { ok, dup: dup.length, bad, addrCheck: ok.filter((o) => needsAddressCheck({ ...o, source: 'cafe24' })).length };
  }, [step, rows, mapping, orders, loading]);

  const next = async () => {
    if (step === 0) {
      if (!rows) return setError('먼저 파일을 골라 주세요');
      setError('');
      // 지난번에 저장한 칸 연결로 모든 칸이 정해지면 ②를 건너뛴다 (S06)
      const hasSaved = Object.keys(settings.cafe24Mapping || {}).length > 0;
      if (hasSaved && mappingComplete(rows[0], mapping)) {
        setSkippedMap(true);
        setStep(2);
      } else setStep(1);
    } else if (step === 1) {
      if (missing.length) return setError(`‘${missing.map((f) => FIELD_LABELS[f]).join('’, ‘')}’ 칸을 골라 주세요`);
      setError('');
      // 칸 연결을 users/{uid}.cafe24Mapping에 저장해서 다음엔 이 단계를 건너뛴다 (C24-03)
      const next = { ...(settings.cafe24Mapping || {}), ...mappingToSave(rows[0], mapping) };
      const { ok } = await run(() => actions.saveSettings({ cafe24Mapping: next }), { success: '칸 맞춤을 저장했어요. 다음부터는 이 단계를 건너뛰어요' });
      if (!ok) return;
      setSkippedMap(false);
      setStep(2);
    }
  };
  const prev = () => {
    setError('');
    if (step === 0) navigate(-1);
    else setStep(step - 1);
  };

  const doImport = async () => {
    if (!parsed?.ok.length || busy) return;
    setProgress({ done: 0, total: parsed.ok.length });
    const { ok, result, error: saveError } = await run(() => actions.importOrders(parsed.ok, { onProgress: (done, total) => setProgress({ done, total }) }), {
      success: (r) => `주문 ${r.saved}건을 가져왔어요${r.newCustomers ? `. 새 고객 ${r.newCustomers}명도 등록했어요` : ''}`,
    });
    setProgress(null);
    if (!ok && saveError?.savedSoFar > 0) {
      toast.info(`${saveError.savedSoFar}건은 저장했어요. 나머지는 저장하지 못했어요. [가져오기]를 다시 누르면 남은 주문만 가져와요.`);
    }
    if (ok && result) navigate('/orders?period=all', { replace: true });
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
      <ErrorBanner error={loadError} onRetry={retry} />
      <Steps labels={['파일 고르기', '칸 맞추기', '확인하고 저장']} current={step} />

      {step === 0 && (
        <div className="stack">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            hidden
            onChange={(e) => {
              load(e.target.files?.[0]);
              e.target.value = ''; // 같은 파일을 고쳐서 다시 골라도 읽는다
            }}
          />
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
          <a className="btn btn-quiet btn-block" href={SAMPLE_URL} download="카페24_주문_예시.csv">
            <Icon name="download" size={22} />
            예시 파일 받기
          </a>
          <p className="hint">예시 파일로 먼저 연습해 볼 수 있어요. 이름·연락처·주소는 모두 가짜예요.</p>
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

      {step === 2 && !parsed && <Spinner />}
      {step === 2 && parsed && (
        <div className="stack">
          {skippedMap && (
            <p className="mob-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span>
                지난번에 맞춘 칸을 그대로 썼어요.
                {ignoredKnownColumns(rows?.[0] || [], mapping).map(({ header, field }) => (
                  <span key={header} style={{ display: 'block', fontWeight: 700 }}>
                    ‘{header}’ 칸은 가져오지 않게 저장돼 있어요. {josa(FIELD_LABELS[field], '을/를')} 가져오려면 칸을 다시 맞춰 주세요.
                  </span>
                ))}
              </span>
              <button type="button" className="link" onClick={() => { setSkippedMap(false); setStep(1); }}>
                칸 다시 맞추기
              </button>
            </p>
          )}
          <div className="bigsum">
            <div className="b new">
              <p className="t-label">새 주문</p>
              <p className="v">{parsed.ok.length}<small>건</small></p>
            </div>
            <div className="b">
              <p className="t-label">이미 있는 주문</p>
              <p className="v" style={{ color: 'var(--color-slate-500)' }}>{parsed.dup}<small>건</small></p>
              <p className="sub small">건너뛰어요</p>
            </div>
          </div>
          {parsed.bad.length > 0 && (
            <div className="warn-note" role="alert">
              <div className="stack-sm">
              <p><b>가져올 수 없는 주문 {parsed.bad.length}건</b>은 빼고 가져와요. 카페24에서 고친 뒤 다시 받아 주세요.</p>
              <ul>
                {parsed.bad.slice(0, 5).map(({ o, why }) => (
                  <li key={o.cafe24OrderNo}>
                    주문번호 {o.cafe24OrderNo}: {why}
                  </li>
                ))}
              </ul>
              </div>
            </div>
          )}
          {parsed.ok.length > 0 ? (
            <>
              <h3 className="t-sec">미리보기</h3>
              <ul className="card list-card">
                {parsed.ok.slice(0, 5).map((o) => (
                  <li key={o.cafe24OrderNo} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.625rem', padding: '0.75rem 1rem' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <b>{o.buyerName === o.receiverName ? o.buyerName : `${o.buyerName} → ${o.receiverName}`}</b>
                      <span className="sub small">{orderSummary(o)}</span>
                      <span className="sub small">
                        {o.orderDate} · 입금자 {o.payerName} <AddressCheck o={{ ...o, source: 'cafe24' }} />
                      </span>
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
                      <span className="num" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{won(o.totalAmount)}원</span>
                      <span className="cell-fee">{feeText(o.shippingFee)}</span>
                    </span>
                  </li>
                ))}
                {parsed.ok.length > 5 && <li className="sub small" style={{ padding: '0.75rem 1rem' }}>외 {parsed.ok.length - 5}건</li>}
              </ul>
              <p className="hint">가져온 주문은 ‘입금 ✓’, ‘미발송’으로 들어가요. 처음 보는 주문자는 고객으로도 등록해요.</p>
              {parsed.addrCheck > 0 && (
                <p className="hint">
                  주소가 한 칸으로 온 주문 {parsed.addrCheck}건은 상세주소에 ‘카페24 원본’이 들어가고, 목록에 노란 ‘주소 확인’이 붙어요. 송장 보내기 전에 한 번 봐 주세요.
                </p>
              )}
              {progress && (
                <p className="mob-note" role="status">
                  저장하는 중이에요… {progress.done}/{progress.total}건
                </p>
              )}
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={doImport} disabled={busy}>
                <Icon name="download" size={24} />
                {parsed.ok.length}건 가져오기
              </button>
            </>
          ) : (
            <p className="mob-note">{parsed.bad.length > 0 ? '새로 가져올 수 있는 주문이 없어요. 위 주문을 카페24에서 고친 뒤 다시 받아 주세요.' : '새로 가져올 주문이 없어요. 모두 이미 가져온 주문이에요.'}</p>
          )}
          <button type="button" className="btn btn-quiet btn-block" onClick={() => setStep(skippedMap ? 0 : 1)} disabled={busy}>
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
