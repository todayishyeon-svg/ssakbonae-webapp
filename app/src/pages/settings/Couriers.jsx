// S16 택배사 관리 (/settings/couriers, CRR-01~05)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { EmptyState, Spinner } from '../../components/ui.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { batchWrite, count, remove, update } from '../../data/repository.js';
import { useCollection } from '../../lib/useCollection.js';
import { useFirestoreAction } from '../../lib/useFirestoreAction.js';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';
import { SLOT } from '../../lib/tracking.js';
import { josa } from '../../lib/format.js';

export const COURIERS_Q = { col: 'couriers', orderBy: [['order', 'asc']] };

export default function Couriers() {
  const navigate = useNavigate();
  const { data, loading, error, retry } = useCollection(COURIERS_Q);
  const { run, busy } = useFirestoreAction();
  const { confirm, toast } = useFeedback();
  const [checking, setChecking] = useState(false); // 보낸 주문 수를 세는 중 (두 번 눌러도 창이 한 번만 뜨게)
  const list = data.filter((c) => c.active !== false);

  /** 기본 택배사는 하나만: 지금 기본인 곳은 끄고 고른 곳만 켠다 (writeBatch 한 번) */
  const makeDefault = (c) => {
    const ops = data
      .filter((x) => (x.id === c.id) !== !!x.isDefault)
      .map((x) => ({ type: 'update', col: 'couriers', id: x.id, data: { isDefault: x.id === c.id } }));
    return run(() => batchWrite(ops), { success: `${josa(c.name, '을/를')} 기본 택배사로 정했어요` });
  };

  const askRemove = async (c) => {
    if (c.isDefault) {
      toast.info('기본 택배사는 지울 수 없어요. 다른 택배사를 기본으로 정한 뒤 지워 주세요.');
      return;
    }
    if (checking) return;
    let used;
    setChecking(true);
    try {
      used = await count({ col: 'orders', where: [['courierId', '==', c.id]] });
    } catch (e) {
      toast.error(`이 택배사로 보낸 주문이 있는지 확인하지 못했어요. ${toKoreanMessage(e)}`);
      return;
    } finally {
      setChecking(false);
    }
    if (used > 0) {
      const yes = await confirm({
        title: `보낸 주문이 ${used.toLocaleString('ko-KR')}건 있어요. 목록에서만 숨길까요?`,
        body: `${josa(c.name, '은/는')} 지난 주문에 쓰여서 지우지 않고 숨겨요. 지난 주문의 택배사 이름과 배송조회는 그대로 남아요.`,
        ok: '숨기기',
      });
      if (yes) await run(() => update('couriers', c.id, { active: false }), { success: `${josa(c.name, '을/를')} 목록에서 숨겼어요` });
      return;
    }
    const yes = await confirm({ title: `${josa(c.name, '을/를')} 지울까요?`, body: '이 택배사로 보낸 주문은 없어요. 지우면 되돌릴 수 없어요.', ok: '삭제', danger: true });
    if (yes) await run(() => remove('couriers', c.id), { success: `${josa(c.name, '을/를')} 지웠어요` });
  };

  const addBtn = (
    <button type="button" className="btn btn-primary" onClick={() => navigate('/settings/couriers/new')}>
      <Icon name="plus" size={22} />
      택배사 등록
    </button>
  );

  return (
    <Page title="택배사 관리" back="/settings" backMobileOnly narrow actions={addBtn}>
      <ErrorBanner error={error} onRetry={retry} />
      <p className="sub">배송조회 주소를 넣어 두면 주문 상세에서 [배송조회]를 눌러 바로 볼 수 있어요.</p>
      {loading ? (
        <Spinner />
      ) : list.length === 0 ? (
        <EmptyState sub="등록된 택배사가 없어요. [택배사 등록]을 눌러 추가해 주세요." />
      ) : (
        <ul className="stack-sm" aria-label="택배사 목록">
          {list.map((c) => {
            const hasTrk = (c.trackingUrl || '').includes(SLOT);
            return (
              <li key={c.id} className="card pad stack-sm">
                <div className="courier-head">
                  <b className="courier-name">{c.name}</b>
                  {c.isDefault && (
                    <span className="bd bd-acc">
                      <Icon name="star" size={14} />
                      기본 택배사
                    </span>
                  )}
                  <span className={`bd ${hasTrk ? 'bd-paid' : 'bd-none'}`}>{hasTrk ? '조회 주소 있음' : '조회 주소 없음'}</span>
                </div>
                <p className="sub small courier-url">{c.homepageUrl}</p>
                <div className="row-btns">
                  {!c.isDefault && (
                    <button type="button" className="btn btn-quiet" onClick={() => makeDefault(c)} disabled={busy}>
                      <Icon name="star" size={22} />
                      기본으로
                    </button>
                  )}
                  <button type="button" className="btn btn-quiet" onClick={() => navigate(`/settings/couriers/${c.id}/edit`)}>
                    <Icon name="edit" size={22} />
                    수정
                  </button>
                  <button type="button" className="btn btn-dline" onClick={() => askRemove(c)} disabled={busy || checking}>
                    <Icon name="trash" size={22} />
                    삭제
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/settings/couriers/new')}>
        <Icon name="plus" size={22} />
        택배사 등록
      </button>
    </Page>
  );
}
