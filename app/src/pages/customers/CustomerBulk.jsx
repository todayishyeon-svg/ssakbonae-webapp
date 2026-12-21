// S09 고객 목록 > 일괄 등록·백업 (/customers/bulk)
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { Section } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { useBreakpoint } from '../../lib/useBreakpoint.js';
import { readSheetRows } from '../../lib/spreadsheet.js';
import { classifyCustomerRows, CUSTOMER_TEMPLATE_HEADERS } from '../../lib/customerImport.js';
import { downloadCsv } from '../../lib/csv.js';
import { kDate } from '../../lib/format.js';
import { useCustomerBackup, useCustomerData } from './CustomerParts.jsx';

const MODES = [
  { id: 'skip', label: '건너뛰기', desc: '이미 있는 고객 정보는 그대로 둬요' },
  { id: 'overwrite', label: '새 정보로 바꾸기', desc: '파일에 적은 주소·등급·메모로 바꿔요' },
];

/** 고객 일괄 등록 · 백업 (S17) */
export default function CustomerBulk() {
  const bp = useBreakpoint();
  const navigate = useNavigate();
  const { customers, grades, actions } = useData();
  const { saved, showToast } = useFeedback();
  // 백업은 Firestore의 진짜 고객으로 받는다 (일괄 등록은 아직 연결 전)
  const real = useCustomerData();
  const backup = useCustomerBackup(real.customers, real.grades, real.profile);
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [mode, setMode] = useState('skip');
  const [over, setOver] = useState(false);

  const result = useMemo(() => (rows ? classifyCustomerRows(rows, customers) : []), [rows, customers]);
  const nNew = result.filter((r) => r.state === 'ok').length;
  const nDup = result.filter((r) => r.state === 'dup').length;
  const nErr = result.filter((r) => r.state === 'bad').length;
  const willSave = nNew + (mode === 'overwrite' ? nDup : 0);

  const load = async (f) => {
    if (!f) return;
    try {
      const r = await readSheetRows(f);
      if (r.length < 2) return showToast('파일에 고객 줄이 없어요. 양식에 한 줄에 한 명씩 적어 주세요');
      setFile(f);
      setRows(r);
    } catch {
      showToast('파일을 읽지 못했어요. 1번에서 받은 양식(.csv)에 적어 주세요');
    }
  };

  const gradeIdOf = (name) => grades.find((g) => g.name === name)?.id || grades[grades.length - 1]?.id || '';

  const submit = async () => {
    if (!willSave) return showToast('등록할 고객이 없어요');
    const toFields = (r) => ({ name: r.name, phone: r.phone, address: r.address, addressDetail: r.addressDetail, zipcode: '', gradeId: gradeIdOf(r.gradeName), memo: r.memo });
    const adds = result.filter((r) => r.state === 'ok').map((r) => ({ ...toFields(r) }));
    const updates = mode === 'overwrite' ? result.filter((r) => r.state === 'dup').map((r) => ({ id: r.existingId, patch: toFields(r) })) : [];
    await actions.importCustomers(adds, updates);
    saved(`고객 ${adds.length}명을 등록했어요${updates.length ? `, ${updates.length}명을 바꿨어요` : ''}`);
    navigate('/customers', { replace: true });
  };

  const template = () => downloadCsv([CUSTOMER_TEMPLATE_HEADERS, ['김영희', '010-1234-5678', '서울 강남구 테헤란로 152', '101동 1203호', grades[grades.length - 1]?.name || '', '배송 전 전화 주세요']], '싹보내_고객등록_양식.csv');

  return (
    <Page title="고객 일괄 등록·백업" back="/customers" narrow>
      <Section n="1" title="양식 내려받기">
        <p style={{ fontSize: 18 }}>엑셀에서 열어 고객을 한 줄에 한 명씩 적어 주세요.</p>
        <p className="hint">이름과 연락처는 꼭 적어 주세요. 주소, 상세주소, 등급, 메모는 비워도 돼요.</p>
        <button type="button" className="btn btn-sub btn-block" onClick={template}>
          <Icon name="download" size={22} />
          양식 받기
        </button>
      </Section>

      <Section n="2" title="고객 파일 올리기">
        {bp === 'mobile' && (
          <p className="mob-note">
            <Icon name="info" size={22} />
            <span>휴대폰에서는 파일 고르기가 어려울 수 있어요. PC에서 하시면 더 편해요.</span>
          </p>
        )}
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
              고객 파일(CSV)을
              <br />
              여기에 놓거나 눌러서 고르세요
            </span>
            <span className="sub small" style={{ fontWeight: 600 }}>1번에서 받은 양식에 적은 파일</span>
          </button>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            <div className="filerow">
              <Icon name="sheet" size={24} />
              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</span>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setFile(null);
                  setRows(null);
                  inputRef.current.value = '';
                }}
              >
                다른 파일
              </button>
            </div>
            <h3 className="t-sec" style={{ fontSize: 18 }}>미리보기</h3>
            <ul className="stack-sm" style={{ gap: 8 }}>
              {result.slice(0, 8).map((r) => (
                <li key={r.line} className={`bcard ${r.state}`}>
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <b style={{ fontSize: 18 }}>{r.name || '(이름 없음)'}</b>
                    <span className="sub small num">{r.line}번째 줄</span>
                  </p>
                  <p className="num" style={{ fontSize: '1rem', color: 'var(--color-slate-700)' }}>{r.phone || '(연락처 없음)'}</p>
                  <p style={{ fontSize: 16 }}>
                    {r.state === 'ok' && (
                      <span className="st-ok">
                        <Icon name="check" size={18} stroke={3} />
                        {r.reason}
                      </span>
                    )}
                    {r.state === 'dup' && (
                      <span className="st-dup">
                        <Icon name="users" size={18} />
                        {r.reason}
                      </span>
                    )}
                    {r.state === 'bad' && (
                      <span className="st-bad">
                        <Icon name="alert" size={18} />
                        <span>오류: {r.reason}</span>
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            {result.length > 8 && <p className="sub small">외 {result.length - 8}줄</p>}
            <div className="bsum" role="group" aria-label={`새 고객 ${nNew}명, 이미 있는 고객 ${nDup}명, 오류 ${nErr}줄`}>
              <div className="new">
                <span className="k">새 고객</span>
                <span className="v">{nNew}<small>명</small></span>
              </div>
              <div className="dup">
                <span className="k">이미 있는 고객</span>
                <span className="v">{nDup}<small>명</small></span>
              </div>
              <div className="bad">
                <span className="k">오류</span>
                <span className="v">{nErr}<small>줄</small></span>
              </div>
            </div>
            {nErr > 0 && <p className="hint">오류 줄은 등록하지 않아요. 파일을 고쳐서 다시 올리면 돼요.</p>}
            {nDup > 0 && (
              <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="lb" style={{ padding: 0, marginBottom: 10 }}>이미 있는 고객은 어떻게 할까요?</legend>
                <div role="radiogroup" style={{ display: 'grid', gridTemplateColumns: bp === 'mobile' ? '1fr' : '1fr 1fr', gap: 10 }}>
                  {MODES.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`radio ${mode === m.id ? 'on' : ''}`} style={{ minHeight: 84 }} onClick={() => setMode(m.id)}>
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
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={!willSave}>
              <Icon name="save" size={24} />
              {willSave ? `고객 ${willSave}명 저장하기` : '저장할 고객이 없어요'}
            </button>
          </div>
        )}
      </Section>

      <Section n="3" title="백업 받기">
        <p style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '1.125rem', fontWeight: 700, flexWrap: 'wrap' }}>
          <Icon name="shield" size={22} />
          <span>마지막 백업: {backup.last ? kDate(backup.last) : '아직 없어요'}</span>
          {backup.last && <span className="sub small" style={{ fontWeight: 600 }}>({backup.days}일 전)</span>}
        </p>
        <p className="hint">
          고객 <span className="num">{real.customers.length.toLocaleString('ko-KR')}</span>명의 이름, 연락처, 주소, 등급, 메모를 파일로 받아요. 30일이 지나면 고객 목록에서 알려 드려요.
        </p>
        <button type="button" className="btn btn-sub btn-block" onClick={backup.run} disabled={!real.customers.length}>
          <Icon name="download" size={22} />
          고객 전체 백업 받기
        </button>
      </Section>
    </Page>
  );
}
