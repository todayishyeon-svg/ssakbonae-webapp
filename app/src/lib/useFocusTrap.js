import { useEffect, useRef } from 'react';

// 열린 창 차례 (맨 뒤가 맨 위 창). 창 위에 또 창이 열리면 맨 위 창만 Tab을 맡는다
const stack = [];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * 창(시트·확인 창)을 키보드로 쓸 수 있게 한다.
 * - 열리면 창 안의 첫 칸(이미 창 안에 포커스가 있으면 그대로)으로 포커스를 옮긴다.
 * - Tab·Shift+Tab이 창 밖(뒤 화면)으로 나가지 않는다.
 * - 닫히면 창을 열었던 버튼으로 포커스를 돌려준다.
 * @param {{ prefer?: string }} [opts] 처음 포커스를 찾을 안쪽 영역 (예: '.sheet-b' → 닫기 버튼보다 목록·입력칸 먼저)
 */
export function useFocusTrap({ prefer } = {}) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const opener = document.activeElement;
    stack.push(box);
    const list = () => [...box.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
    if (!box.contains(document.activeElement)) {
      const area = prefer && box.querySelector(prefer);
      const inArea = area ? list().filter((el) => area.contains(el)) : [];
      const target = inArea[0] || list()[0] || box;
      target.focus({ preventScroll: false });
    }
    const onKey = (e) => {
      if (e.key !== 'Tab' || stack[stack.length - 1] !== box) return;
      const els = list();
      if (els.length === 0) {
        e.preventDefault();
        return;
      }
      const first = els[0];
      const last = els[els.length - 1];
      const inside = box.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const i = stack.lastIndexOf(box);
      if (i >= 0) stack.splice(i, 1);
      // 창을 연 버튼이 아직 화면에 있으면 그리로 돌아간다
      if (opener && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [prefer]);
  return ref;
}
