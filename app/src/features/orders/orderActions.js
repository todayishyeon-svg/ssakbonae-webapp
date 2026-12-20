import { useNavigate } from 'react-router-dom';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { isShipped } from '../../lib/orders.js';

/** 상태 바꾸기 + 5초 되돌리기 (PRD 4-3, ORD-05) */
export function useOrderActions() {
  const { actions, orders } = useData();
  const { showToast, confirm } = useFeedback();
  const navigate = useNavigate();

  return {
    async toggleShip(o) {
      const on = !isShipped(o);
      const undo = await actions.setShipped([o.id], on);
      showToast(`${o.buyerName}님 주문을 ${on ? '발송완료' : '미발송'}로 바꿨어요`, { undo });
    },
    async togglePay(o) {
      const on = !o.paid;
      const undo = await actions.setPaid([o.id], on);
      showToast(`${o.buyerName}님 주문을 ${on ? '입금 완료' : '미입금'}로 바꿨어요`, { undo });
    },
    async bulkShip(ids) {
      const undo = await actions.setShipped(ids, true);
      showToast(`${ids.length}건을 발송완료로 바꿨어요`, { undo });
    },
    async bulkPay(ids) {
      const undo = await actions.setPaid(ids, true);
      showToast(`${ids.length}건을 입금 완료로 바꿨어요`, { undo });
    },
    bulkExport(ids) {
      navigate('/orders/export-invoice', { state: { ids } });
    },
    async remove(ids, after) {
      const one = ids.length === 1 ? orders.find((o) => o.id === ids[0]) : null;
      const ok = await confirm({
        title: one ? `${one.buyerName}님 주문을 지울까요?` : `주문 ${ids.length}건을 지울까요?`,
        body: '지운 주문은 오늘 현황과 고객 구매 기록에서도 빠져요.',
        ok: '삭제',
        danger: true,
      });
      if (!ok) return false;
      const undo = await actions.deleteOrders(ids);
      showToast(one ? '주문을 지웠어요' : `${ids.length}건을 지웠어요`, { undo });
      after?.();
      return true;
    },
  };
}
