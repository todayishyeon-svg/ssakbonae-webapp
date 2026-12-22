// 개발 모드 전용 (S13 설정 아래): [오류 메시지 시험]. Settings.jsx가 import.meta.env.DEV일 때만 lazy로 불러온다.
// 세 가지 오류를 일부러 내서 ① 저장 버튼에서 보이는 빨간 알림(useFirestoreAction)과 ② 목록 위 빨간 띠(ErrorBanner)를 확인한다.
import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Button from '../../components/Button.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { fakeFirestoreError, readOtherUsersDoc } from '../../data/devErrorProbe.js';

const CASES = [
  { code: 'permission-denied', label: '권한 없음', sub: '남의 데이터를 실제로 읽어 봐요', task: readOtherUsersDoc },
  { code: 'unavailable', label: '인터넷 끊김', sub: '같은 모양의 오류를 만들어요', task: () => fakeFirestoreError('unavailable') },
  { code: 'resource-exhausted', label: '사용량 초과', sub: '같은 모양의 오류를 만들어요', task: () => fakeFirestoreError('resource-exhausted') },
];

export default function ErrorTester() {
  const { run, busy } = useFirestoreAction();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState(null); // { code, error }

  const fire = async (c) => {
    const { ok, error } = await run(c.task, { success: '오류가 나지 않았어요. Firestore 보안 규칙이 아직 배포되지 않았을 수 있어요 (firebase deploy --only firestore:rules)' });
    setLast(ok ? null : { code: c.code, error });
  };

  return (
    <section className="fsec" aria-labelledby="st-dev-h">
      <div>
        <h2 className="t-sec" id="st-dev-h">개발 모드 전용</h2>
        <p className="hint" style={{ marginTop: 4 }}>배포한 앱에는 보이지 않아요. 오류가 났을 때 나오는 한국어 안내를 확인해요.</p>
      </div>
      <Button variant="secondary" icon="alert" block aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        오류 메시지 시험
      </Button>
      {open && (
        <div className="stack-sm" role="group" aria-label="일부러 낼 오류">
          {CASES.map((c) => (
            <button key={c.code} type="button" className="menu-row card" disabled={busy} onClick={() => fire(c)} data-code={c.code}>
              <span className="mi">
                <Icon name="alert" size={24} />
              </span>
              <span className="mt" style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
                {c.label}
                <span className="sub" style={{ fontSize: '1rem', fontWeight: 600 }}>
                  {c.sub} ({c.code})
                </span>
              </span>
            </button>
          ))}
          {last && (
            <>
              <p className="hint">목록을 불러오지 못했을 때는 이렇게 보여요 ({last.code}):</p>
              <ErrorBanner error={last.error} onRetry={() => setLast(null)} />
            </>
          )}
        </div>
      )}
    </section>
  );
}
