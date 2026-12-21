// S09 고객 목록 > 일괄 등록·백업 (/customers/bulk): ① 양식 받기 ② 고객 파일 올리기 ③ 백업 받기
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { Section, Spinner } from '../../components/ui.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { batchWrite } from '../../data/repository.js';
import { useBreakpoint } from '../../lib/useBreakpoint.js';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { classifyCustomerFile, importOps, templateRows } from '../../lib/customerCsv.js';
import { downloadCsv } from '../../lib/csv.js';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';
import { gradeName } from '../../lib/customers.js';
import { kDate } from '../../lib/format.js';
import { useCustomerBackup, useCustomerData } from './CustomerParts.jsx';

const CHUNK = 400; // 한 번에 저장하는 고객 수 (writeBatch 한 번)
const SHOW = 100; // 미리보기에 그리는 줄 수

const MODES = [
  { id: 'skip', label: '건너뛰기', desc: '이미 있는 고객 정보는 그대로 둬요' },
  { id: 'overwrite', label: '덮어쓰기', desc: '파일에 값이 있는 칸만 새 값으로 바꿔요' },
];

const FILTERS = [
  { id: 'all', label: '전체' },
  { id: 'error', label: '오류' },
  { id: 'warn', label: '경고' },
];

/** 줄의 색: 오류 빨강, 경고 노랑, 정상 초록, 이미 있는 고객(건너뜀) 회색 */
function tone(r, mode) {
  if (r.state === 'error') return 'bad';
  if (r.warnings.length) return 'warn';
  if (r.state === 'exist' && mode === 'skip') return 'dup';
  return 'ok';
}

function StatusText({ r, mode }) {
  if (r.state === 'error')
    return (
      <span className="st-bad">
        <Icon name="alert" size={18} />
        <span>오류: {r.errors.join(' · ')}</span>
      </span>
    );
  const main =
    r.state === 'new' ? (
      <span className="st-ok">
        <Icon name="check" size={18} stroke={3} />새 고객
      </span>
    ) : (
      <span className="st-dup">
        <Icon name="users" size={18} />
        이미 있는 고객 · {mode === 'skip' ? '건너뛰어요' : '덮어써요'}
      </span>
    );
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {main}
      {r.warnings.map((w) => (
        <span key={w} className="st-warn">
          <Icon name="info" size={18} />
          <span>{w}</span>
        </span>
      ))}
    </span>
  );
}

/** 덮어쓰기에서 파일이 비워 둔 칸은 기존 값을 그대로 둔다 → 미리보기에도 '그대로'로 보여 준다 */
function keepOld(r, mode, field) {
  return r.state === 'exist' && (mode === 'skip' || !r.provided.has(field));
}

function Preview({ rows, grades, mode, mobile }) {
  const [filter, setFilter] = useState('all');
  const counts = { all: rows.length, error: rows.filter((r) => r.state === 'error').length, warn: rows.filter((r) => r.state !== 'error' && r.warnings.length).length };
  const list = rows.filter((r) => filter === 'all' || (filter === 'error' ? r.state === 'error' : r.state !== 'error' && r.warnings.length));
  const shown = list.slice(0, SHOW);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="chips" role="group" aria-label="미리보기 줄 거르기">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={`chip ${filter === f.id ? 'on' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} <span className="num">{counts[f.id]}</span>
          </button>
        ))}
      </div>
      {mobile ? (
        <ul className="stack-sm" style={{ gap: 8 }}>
          {shown.map((r) => (
            <li key={r.line} className={`bcard ${tone(r, mode)}`}>
              <p style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: '1.125rem' }}>{r.data.name || '(이름 없음)'}</b>
                <span className="sub small num">{r.line}번째 줄</span>
              </p>
              <p className="num" style={{ fontSize: '1rem', color: 'var(--color-slate-700)' }}>
                {r.data.phone || '(연락처 없음)'}
                {r.data.address && ` · ${r.data.address}`}
              </p>
              <p style={{ fontSize: '1rem' }}>
                <StatusText r={r} mode={mode} />
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ptable-wrap">
          <table className="t ptable">
            <thead>
              <tr>
                <th>줄</th>
                <th>이름</th>
                <th>연락처</th>
                <th>주소</th>
                <th>회원등급</th>
                <th>등록일</th>
                <th>결과</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.line} className={`pr-${tone(r, mode)}`}>
                  <td className="num">{r.line}</td>
                  <td>{r.data.name || '(이름 없음)'}</td>
                  <td className="num" style={{ whiteSpace: 'nowrap' }}>{r.data.phone || '-'}</td>
                  <td>{keepOld(r, mode, 'address') && keepOld(r, mode, 'addressDetail') ? <span className="sub">그대로</span> : [r.data.address, r.data.addressDetail].filter(Boolean).join(' ') || '-'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{keepOld(r, mode, 'grade') ? <span className="sub">그대로</span> : gradeName(grades, r.data.gradeId) || '-'}</td>
                  <td className="num" style={{ whiteSpace: 'nowrap' }}>{keepOld(r, mode, 'registeredAt') ? <span className="sub">그대로</span> : r.data.registeredAt || '-'}</td>
                  <td>
                    <StatusText r={r} mode={mode} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > SHOW && <p className="sub small">외 {(list.length - SHOW).toLocaleString('ko-KR')}줄은 저장할 때 함께 처리해요.</p>}
      {!list.length && <p className="sub small">해당하는 줄이 없어요.</p>}
    </div>
  );
}

/** 고객 일괄 등록 · 백업 */
export default function CustomerBulk() {
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const { showToast, saved } = useFeedback();
  const d = useCustomerData();
  const backup = useCustomerBackup(d.customers, d.grades, d.profile);
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [sheet, setSheet] = useState(null); // 파일에서 읽은 2차원 배열
  const [mode, setMode] = useState('skip');
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [failure, setFailure] = useState(null); // { done, total, message }

  // 고객 목록이 바뀌면(저장 뒤 등) 다시 나눈다: 저장된 고객은 '이미 있는 고객'이 된다
  const result = useMemo(() => (sheet ? classifyCustomerFile(sheet, d.customers, d.grades) : null), [sheet, d.customers, d.grades]);
  const rows = result?.rows || [];
  const nNew = rows.filter((r) => r.state === 'new').length;
  const nExist = rows.filter((r) => r.state === 'exist').length;
  const nErr = rows.filter((r) => r.state === 'error').length;
  const willSave = nNew + (mode === 'overwrite' ? nExist : 0);
  const saving = progress !== null;
  // PC에서 파일을 올리면 미리보기 표가 넓게 보이도록 페이지 폭 제한을 풀고, ①·③ 카드만 원래 폭으로 둔다
  const wide = bp === 'desktop' && !!file;
  const col = wide ? 'bk-col' : '';
  // 고객 목록을 못 불러오면 이미 있는 고객도 '새 고객'으로 보여 중복이 생기므로 저장을 막는다
  const blocked = !!d.error;

  const reset = () => {
    setFile(null);
    setSheet(null);
    setFailure(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const load = async (f) => {
    if (!f || saving) return;
    if (!/\.(csv|xlsx|xls)$/i.test(f.name)) return showToast('엑셀(.xlsx)이나 .csv 파일만 올릴 수 있어요');
    try {
      const r = await readSheetRows(f, { keepBlank: true });
      if (!r.slice(1).some((row) => row.some(Boolean))) return showToast('파일에 고객 줄이 없어요. 양식에 한 줄에 한 명씩 적어 주세요');
      setFile(f);
      setSheet(r);
      setFailure(null);
    } catch {
      showToast('파일을 읽지 못했어요. 1번에서 받은 양식(.csv)이나 엑셀 파일로 다시 올려 주세요');
    }
  };

  const submit = async () => {
    if (!willSave || saving || blocked) return;
    const ops = importOps(rows, mode);
    const total = ops.length;
    let done = 0;
    setFailure(null);
    setProgress({ done, total });
    try {
      for (let i = 0; i < total; i += CHUNK) {
        const part = ops.slice(i, i + CHUNK);
        await batchWrite(part);
        done += part.length;
        setProgress({ done, total });
      }
    } catch (e) {
      setProgress(null);
      setFailure({ done, total, message: toKoreanMessage(e) });
      return;
    }
    setProgress(null);
    const nAdd = ops.filter((o) => o.type === 'set').length;
    const nUpd = total - nAdd;
    saved(`고객 ${nAdd.toLocaleString('ko-KR')}명을 등록했어요${nUpd ? `, ${nUpd.toLocaleString('ko-KR')}명을 바꿨어요` : ''}`);
    navigate('/customers', { replace: true });
  };

  const template = () => downloadCsv(templateRows(), '싹보내_고객양식.csv');

  if (d.loading) {
    return (
      <Page title="고객 일괄 등록·백업" back="/customers" narrow>
        <Spinner />
      </Page>
    );
  }

  return (
    <Page title="고객 일괄 등록·백업" back="/customers" narrow={!wide}>
      {d.error && <ErrorBanner error={d.error} onRetry={d.retry} />}
      {bp === 'mobile' && (
        <p className="mob-note">
          <Icon name="info" size={22} />
          <span>휴대폰에서도 할 수 있지만, 파일을 고르고 표를 보기에는 PC에서 하시면 더 편해요.</span>
        </p>
      )}

      <Section n="1" title="양식 받기" className={col}>
        <p style={{ fontSize: '1.125rem' }}>엑셀에서 열어 고객을 한 줄에 한 명씩 적어 주세요. 예시 2줄은 지우고 쓰면 돼요.</p>
        <p className="hint">이름과 연락처는 꼭 적어 주세요. 나머지 칸(우편번호, 주소, 상세주소, 회원등급, 등록일, 메모, 누적구매액, 구매횟수)은 비워도 돼요.</p>
        <button type="button" className="btn btn-sub btn-block" onClick={template}>
          <Icon name="download" size={22} />
          양식 받기 (싹보내_고객양식.csv)
        </button>
      </Section>

      <Section n="2" title="고객 파일 올리기">
        <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => load(e.target.files?.[0])} />
        {!file ? (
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
              고객 파일(엑셀·CSV)을
              <br />
              여기에 놓거나 눌러서 고르세요
            </span>
            <span className="sub small" style={{ fontWeight: 600 }}>1번 양식이 아니어도 "고객명", "휴대폰" 같은 열 이름을 알아봐요</span>
          </button>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            <div className="filerow">
              <Icon name="sheet" size={24} />
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</span>
              <button type="button" className="btn btn-quiet" onClick={reset} disabled={saving}>
                다른 파일
              </button>
            </div>

            {result.missing.length > 0 ? (
              <p className="st-bad" role="alert" style={{ fontSize: '1.0625rem' }}>
                <Icon name="alert" size={20} />
                <span>
                  {result.missing.join('·')} 열을 찾지 못했어요. 첫 줄에 "이름", "연락처"처럼 열 이름을 적어 주세요. 1번 양식을 쓰면 편해요.
                </span>
              </p>
            ) : (
              <>
                <div className="bsum" role="group" aria-label={`새 고객 ${nNew}명, 이미 있는 고객 ${nExist}명, 오류 ${nErr}줄`}>
                  <div className="new">
                    <span className="k">새 고객</span>
                    <span className="v">
                      {nNew.toLocaleString('ko-KR')}
                      <small>명</small>
                    </span>
                  </div>
                  <div className="dup">
                    <span className="k">이미 있는 고객</span>
                    <span className="v">
                      {nExist.toLocaleString('ko-KR')}
                      <small>명</small>
                    </span>
                  </div>
                  <div className="bad">
                    <span className="k">오류</span>
                    <span className="v">
                      {nErr.toLocaleString('ko-KR')}
                      <small>줄</small>
                    </span>
                  </div>
                </div>
                <p className="sub small" style={{ fontWeight: 700 }}>
                  새 고객 {nNew.toLocaleString('ko-KR')}명, 이미 있는 고객 {nExist.toLocaleString('ko-KR')}명, 오류 {nErr.toLocaleString('ko-KR')}줄
                </p>
                {nErr > 0 && <p className="hint">오류 줄은 저장하지 않아요. 파일을 고쳐서 다시 올리면 돼요.</p>}

                <h3 className="t-sec" style={{ fontSize: '1.125rem' }}>미리보기</h3>
                <Preview rows={rows} grades={d.grades} mode={mode} mobile={bp === 'mobile'} />

                {nExist > 0 && (
                  <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                    <legend className="lb" style={{ padding: 0, marginBottom: 10 }}>이미 있는 고객(같은 연락처)은 어떻게 할까요?</legend>
                    <div role="radiogroup" style={{ display: 'grid', gridTemplateColumns: bp === 'mobile' ? '1fr' : '1fr 1fr', gap: 10 }}>
                      {MODES.map((m) => (
                        <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`radio ${mode === m.id ? 'on' : ''}`} style={{ minHeight: 84 }} onClick={() => setMode(m.id)} disabled={saving}>
                          <span className="rn">
                            <span className="dot" />
                            {m.label}
                          </span>
                          <span className="rd">{m.desc}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}

                {blocked && (
                  <p className="st-bad" role="alert" style={{ fontSize: '1.0625rem' }}>
                    <Icon name="alert" size={20} />
                    <span>지금 있는 고객 목록을 불러오지 못해서 저장할 수 없어요. 위의 [다시 불러오기]를 눌러 주세요. 그대로 저장하면 같은 고객이 두 번 생길 수 있어요.</span>
                  </p>
                )}
                {failure && (
                  <div className="bk-fail" role="alert">
                    <p style={{ fontWeight: 800 }}>
                      {failure.total.toLocaleString('ko-KR')}명 중 {failure.done.toLocaleString('ko-KR')}명까지 저장하고 멈췄어요.
                    </p>
                    <p>{failure.message}</p>
                    <p>저장된 고객은 다시 저장해도 건너뛰어요. 연결을 확인하고 [이어서 저장하기]를 누르거나 같은 파일을 다시 올려 주세요.</p>
                  </div>
                )}

                {saving && (
                  <div className="stack-sm" role="status" aria-live="polite">
                    <p style={{ fontWeight: 800 }}>
                      저장하는 중… {progress.done.toLocaleString('ko-KR')} / {progress.total.toLocaleString('ko-KR')}명
                    </p>
                    <progress className="bar" max={progress.total} value={progress.done} aria-label="저장 진행률" />
                  </div>
                )}

                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={!willSave || saving || blocked}>
                  <Icon name="save" size={24} />
                  {saving ? '저장하는 중이에요' : willSave ? `고객 ${willSave.toLocaleString('ko-KR')}명 ${failure ? '이어서 저장하기' : '저장하기'}` : '저장할 고객이 없어요'}
                </button>
              </>
            )}
          </div>
        )}
      </Section>

      <Section n="3" title="백업 받기" className={col}>
        <p style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '1.125rem', fontWeight: 700, flexWrap: 'wrap' }}>
          <Icon name="shield" size={22} />
          <span>마지막 백업: {backup.last ? kDate(backup.last) : '아직 없어요'}</span>
          {backup.last && <span className="sub small" style={{ fontWeight: 600 }}>({backup.days === 0 ? '오늘' : `${backup.days}일 전`})</span>}
        </p>
        <p className="hint">
          고객 <span className="num">{d.customers.length.toLocaleString('ko-KR')}</span>명을 등록일 순으로 양식과 같은 열(이름, 연락처, 주소, 회원등급, 누적구매액 등)로 받아요. 30일이 지나면 고객 목록에서 알려 드려요.
        </p>
        <button type="button" className="btn btn-sub btn-block" onClick={backup.run} disabled={!d.customers.length}>
          <Icon name="download" size={22} />
          고객 전체 백업 받기
        </button>
      </Section>
    </Page>
  );
}
