// S13 설정 > 회원등급 관리 (/settings/grades, GRD-02·03)
// 목록·추가·이름 수정·삭제. 기본 등급(isDefault)은 지울 수 없고, 고객이 쓰는 등급은 다른 등급으로 옮긴 뒤 지운다.
import { useMemo, useState } from 'react';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import BottomSheet from '../../components/BottomSheet.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner, TextField } from '../../components/ui.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { add, batchWrite, remove, update } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';

const GRADES_Q = { col: 'grades', orderBy: [['order', 'asc']] };

/** 등급 이름 검사: 비었거나 같은 이름이 있으면 문구를 돌려준다 */
function nameError(name, grades, exceptId) {
  const n = name.trim();
  if (!n) return '등급 이름을 넣어 주세요';
  if (n.length > 20) return '등급 이름은 20자까지 넣을 수 있어요';
  if (grades.some((g) => g.id !== exceptId && g.name.trim() === n)) return '같은 이름의 등급이 이미 있어요';
  return '';
}

export default function Grades() {
  const grades = useCollection(GRADES_Q);
  const customers = useCollection('customers');
  const { run, busy } = useFirestoreAction();
  const { confirm } = useFeedback();
  const [newName, setNewName] = useState('');
  const [newErr, setNewErr] = useState('');
  const [editing, setEditing] = useState(null); // 이름을 고치는 등급
  const [moving, setMoving] = useState(null); // 고객을 옮긴 뒤 지울 등급

  const list = grades.data;
  const countBy = useMemo(() => {
    const m = new Map();
    for (const c of customers.data) m.set(c.gradeId, (m.get(c.gradeId) || 0) + 1);
    return m;
  }, [customers.data]);
  const countOf = (id) => countBy.get(id) || 0;

  const addGrade = async () => {
    const err = nameError(newName, list);
    setNewErr(err);
    if (err) return;
    const order = list.reduce((max, g) => Math.max(max, g.order ?? 0), -1) + 1;
    const { ok } = await run(() => add('grades', { name: newName.trim(), order, isDefault: false }), { success: '등급을 추가했어요' });
    if (ok) setNewName('');
  };

  // 고객 목록을 못 불러왔으면 몇 명이 쓰는지 모르니 지우지 않는다 (고객이 없는 등급을 가리키게 될 수 있음)
  const canRemove = !customers.loading && !customers.error;

  const askRemove = async (g) => {
    if (g.isDefault || !canRemove) return;
    const n = countOf(g.id);
    if (n > 0) return setMoving(g); // 먼저 옮길 등급을 고른다
    const yes = await confirm({ title: `‘${g.name}’ 등급을 지울까요?`, body: '이 등급을 쓰는 고객은 없어요. 지우면 되돌릴 수 없어요.', ok: '삭제', danger: true });
    if (yes) await run(() => remove('grades', g.id), { success: `‘${g.name}’ 등급을 지웠어요` });
  };

  /** 고객 N명을 target 등급으로 옮기고, 같은 writeBatch의 맨 끝에서 등급을 지운다 */
  const moveAndRemove = async (g, target) => {
    const targets = customers.data.filter((c) => c.gradeId === g.id);
    const yes = await confirm({
      title: `‘${g.name}’ 등급을 지울까요?`,
      body: `이 등급 고객 ${targets.length}명을 ‘${target.name}’ 등급으로 옮기고 지워요. 지우면 되돌릴 수 없어요.`,
      ok: '옮기고 삭제',
      danger: true,
    });
    if (!yes) return;
    const ops = [
      ...targets.map((c) => ({ type: 'update', col: 'customers', id: c.id, data: { gradeId: target.id } })),
      { type: 'delete', col: 'grades', id: g.id },
    ];
    const { ok } = await run(() => batchWrite(ops), { success: `고객 ${targets.length}명을 ‘${target.name}’ 등급으로 옮기고 지웠어요` });
    if (ok) setMoving(null);
  };

  const loading = grades.loading || customers.loading;

  return (
    <Page title="회원등급 관리" back="/settings" narrow>
      <ErrorBanner error={grades.error || customers.error} onRetry={() => {
          if (grades.error) grades.retry();
          if (customers.error) customers.retry();
        }} />
      <p className="sub">고객마다 등급을 정해 두면 고객 목록에서 등급별로 볼 수 있어요.</p>

      {loading ? (
        <Spinner />
      ) : list.length === 0 ? (
        <EmptyState sub="등급이 없어요. 아래에서 추가해 주세요." />
      ) : (
        <ul className="card list-card" aria-label="회원등급 목록">
          {list.map((g) => (
            <li key={g.id} className="grade-row">
              <div className="grade-main">
                <b className="grade-name">{g.name}</b>
                <span className="grade-meta">
                  <span className="sub small num">고객 {countOf(g.id).toLocaleString('ko-KR')}명</span>
                  {g.isDefault && <span className="bd bd-none">기본 등급</span>}
                </span>
              </div>
              <div className="row-btns">
                <button type="button" className="btn btn-quiet" onClick={() => setEditing(g)}>
                  <Icon name="edit" size={22} />
                  이름 수정
                </button>
                {!g.isDefault && (
                  <button type="button" className="btn btn-dline" onClick={() => askRemove(g)} disabled={busy || !canRemove}>
                    <Icon name="trash" size={22} />
                    삭제
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="hint">기본 등급은 새 고객에게 처음 붙는 등급이라 지울 수 없어요.</p>
      {customers.error && <p className="hint">고객 목록을 불러오지 못해서 지금은 등급을 지울 수 없어요. [다시 불러오기]를 눌러 주세요.</p>}

      <section className="fsec" aria-labelledby="gr-add-h">
        <h2 className="t-sec" id="gr-add-h">등급 추가</h2>
        <TextField
          label="새 등급 이름"
          value={newName}
          onChange={(v) => {
            setNewName(v);
            if (newErr) setNewErr('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && addGrade()}
          error={newErr}
          placeholder="예: VIP"
          maxLength={20}
        />
        <button type="button" className="btn btn-sub btn-block" onClick={addGrade} disabled={busy}>
          <Icon name="plus" size={22} />
          등급 추가하기
        </button>
      </section>

      {editing && <RenameSheet grade={editing} grades={list} onClose={() => setEditing(null)} />}
      {moving && (
        <MoveSheet
          grade={moving}
          count={countOf(moving.id)}
          options={list.filter((g) => g.id !== moving.id)}
          busy={busy}
          onClose={() => setMoving(null)}
          onConfirm={(target) => moveAndRemove(moving, target)}
        />
      )}
    </Page>
  );
}

function RenameSheet({ grade, grades, onClose }) {
  const { run, busy } = useFirestoreAction();
  const [name, setName] = useState(grade.name);
  const [err, setErr] = useState('');
  const save = async () => {
    const e = nameError(name, grades, grade.id);
    setErr(e);
    if (e) return;
    if (name.trim() === grade.name) return onClose();
    const { ok } = await run(() => update('grades', grade.id, { name: name.trim() }), { success: '등급 이름을 바꿨어요' });
    if (ok) onClose();
  };
  return (
    <BottomSheet
      title="등급 이름 수정"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary btn-block" onClick={save} disabled={busy}>
          <Icon name="save" size={22} />
          저장하기
        </button>
      }
    >
      <TextField label="등급 이름" value={name} onChange={setName} error={err} maxLength={20} autoFocus onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && save()} />
    </BottomSheet>
  );
}

function MoveSheet({ grade, count, options, busy, onClose, onConfirm }) {
  const [targetId, setTargetId] = useState(() => (options.find((g) => g.isDefault) || options[0])?.id);
  const target = options.find((g) => g.id === targetId);
  return (
    <BottomSheet
      title="고객 옮기기"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-danger btn-block" onClick={() => target && onConfirm(target)} disabled={!target || busy}>
          <Icon name="trash" size={22} />
          옮기고 삭제하기
        </button>
      }
    >
      <p className="move-q">
        이 등급 고객 <b className="num">{count.toLocaleString('ko-KR')}명</b>을 어느 등급으로 옮길까요?
      </p>
      <p className="hint">‘{grade.name}’ 등급을 지우기 전에 고객을 다른 등급으로 옮겨요.</p>
      <div className="stack-sm" role="radiogroup" aria-label="옮길 등급">
        {options.map((g) => (
          <button key={g.id} type="button" role="radio" aria-checked={g.id === targetId} className={`radio ${g.id === targetId ? 'on' : ''}`} onClick={() => setTargetId(g.id)}>
            <span className="rn">
              <span className="dot" aria-hidden="true" />
              {g.name}
              {g.isDefault && <span className="bd bd-none">기본 등급</span>}
            </span>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
