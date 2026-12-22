import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { isShipped } from '../../lib/orders.js';
import { toKoreanMessage } from '../../lib/firebaseErrors.js';

const QUEUED = ' 인터넷이 끊겨서 이 기기에 먼저 저장했어요. 연결되면 자동으로 올라가요.';
const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** 상태 바꾸기 + 5초 되돌리기 (PRD 4-3, ORD-04·05·07). 실패하면 한국어 오류 알림 */
export function useOrderActions() {
  const { actions, orders } = useData();
  const { showToast, confirm, toast } = useFeedback();
  const navigate = useNavigate();
  const running = useRef(false); // 빠르게 두 번 눌러도 한 번만 실행

  // 작업 실행 → 성공하면 되돌리기 토스트, 실패하면 오류 토스트. 되돌리기도 실패하면 알린다
  const withUndo = async (task, msg) => {
    if (running.current) return false;
    running.current = true;
    try {
      const undo = await task();
      const safeUndo = async () => {
        try {
          await undo();
          showToast('되돌렸어요', { ok: true });
        } catch (error) {
          toast.error(`되돌리지 못했어요. ${toKoreanMessage(error)}`);
        }
      };
      showToast(offline() ? msg + QUEUED : msg, { undo: safeUndo });
      return true;
    } catch (error) {
      toast.error(toKoreanMessage(error));
      return false;
    } finally {
      running.current = false;
    }
  };

  return {
    toggleShip(o) {
      const on = !isShipped(o);
      return withUndo(() => actions.setShipped([o.id], on), `${o.buyerName}님 주문을 ${on ? '발송완료' : '미발송'}로 바꿨어요`);
    },
    togglePay(o) {
      const on = !o.paid;
      return withUndo(() => actions.setPaid([o.id], on), `${o.buyerName}님 주문을 ${on ? '입금' : '미입금'}으로 바꿨어요`);
    },
    bulkShip(ids) {
      return withUndo(() => actions.setShipped(ids, true), `${ids.length}건을 발송완료로 바꿨어요`);
    },
    bulkPay(ids) {
      return withUndo(() => actions.setPaid(ids, true), `${ids.length}건을 입금으로 바꿨어요`);
    },
    saveTracking(entries, msg) {
      return withUndo(() => actions.saveTracking(entries), msg);
    },
    bulkExport(ids) {
      navigate('/orders/export-invoice', { state: { ids } });
    },
    async remove(ids, after) {
      const one = ids.length === 1 ? orders.find((o) => o.id === ids[0]) : null;
      const ok = await confirm({
        title: one ? `${one.buyerName}님 주문을 지울까요?` : `주문 ${ids.length}건을 지울까요?`,
        body: '지운 주문은 오늘 현황과 고객 구매 기록(누적 구매액·구매 횟수)에서도 빠져요. 잘못 지웠다면 바로 뜨는 알림에서 되돌릴 수 있어요.',
        ok: '삭제',
        danger: true,
      });
      if (!ok) return false;
      const done = await withUndo(() => actions.deleteOrders(ids), one ? '주문을 지웠어요' : `${ids.length}건을 지웠어요`);
      if (done) after?.();
      return done;
    },
  };
}
