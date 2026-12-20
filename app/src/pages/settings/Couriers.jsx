// S16 택배사 관리 (/settings/couriers)
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { SLOT } from '../../lib/tracking.js';

/** 택배사 관리 (S16, CRR-01~05) */
export default function Couriers() {
  const navigate = useNavigate();
  const { couriers, defaultCourier, orders, actions } = useData();
  const { confirm, showToast, saved } = useFeedback();
  const list = couriers.filter((c) => c.active);

  const remove = async (c) => {
    const used = orders.filter((o) => o.courierId === c.id).length;
    const ok = await confirm({
      title: `${c.name}을(를) 지울까요?`,
      body: used ? `이 택배사로 보낸 주문이 ${used}건 있어서 목록에서 숨겨요. 지난 주문의 배송조회는 그대로 돼요.` : '목록에서 지워요.',
      ok: used ? '숨기기' : '삭제',
      danger: true,
    });
    if (!ok) return;
    const r = await actions.removeCourier(c.id);
    showToast(r === 'hidden' ? `${c.name}을(를) 목록에서 숨겼어요` : `${c.name}을(를) 지웠어요`);
  };

  return (
    <Page
      title="택배사 관리"
      back="/more" backMobileOnly
      narrow
      actions={
        <button type="button" className="btn btn-primary" onClick={() => navigate('/settings/couriers/new')}>
          <Icon name="plus" size={22} />
          택배사 등록
        </button>
      }
    >
      <p className="sub">배송조회 주소를 넣어 두면 주문 상세에서 [배송조회]를 눌러 바로 볼 수 있어요.</p>
      <ul className="stack-sm">
        {list.map((c) => {
          const isDefault = c.id === defaultCourier?.id;
          const hasTrk = (c.trackingUrl || '').includes(SLOT);
          return (
            <li key={c.id} className="card pad stack-sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <b style={{ fontSize: 20 }}>{c.name}</b>
                {isDefault && (
                  <span className="bd bd-acc">
                    <Icon name="star" size={14} />
                    기본 택배사
                  </span>
                )}
                <span className={`bd ${hasTrk ? 'bd-paid' : 'bd-none'}`}>{hasTrk ? '조회 주소 있음' : '조회 주소 없음'}</span>
              </div>
              <p className="sub small" style={{ overflowWrap: 'anywhere' }}>{c.homepageUrl}</p>
              <div className="row-btns">
                {!isDefault && (
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={async () => {
                      await actions.setDefaultCourier(c.id);
                      saved(`${c.name}을(를) 기본 택배사로 정했어요`);
                    }}
                  >
                    <Icon name="star" size={22} />
                    기본으로
                  </button>
                )}
                <button type="button" className="btn btn-quiet" onClick={() => navigate(`/settings/couriers/${c.id}/edit`)}>
                  <Icon name="edit" size={22} />
                  수정
                </button>
                <button type="button" className="btn btn-dline" onClick={() => remove(c)}>
                  <Icon name="trash" size={22} />
                  삭제
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/settings/couriers/new')}>
        <Icon name="plus" size={22} />
        택배사 등록
      </button>
    </Page>
  );
}
