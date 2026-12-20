// 인터넷이 끊기면 화면 맨 위에 고정 띠를 보여 준다.
// 띠 높이를 --offline-h로 알려 주어, 위에 붙는 머리글·화면이 띠에 가려지지 않게 한다 (layouts.css).
import { useLayoutEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { useOnline } from '../lib/useOnline.js';

export default function OfflineBanner() {
  const online = useOnline();
  const ref = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (online || !ref.current) {
      root.style.removeProperty('--offline-h');
      return undefined;
    }
    const el = ref.current;
    const apply = () => root.style.setProperty('--offline-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--offline-h');
    };
  }, [online]);

  if (online) return null;
  return (
    <div ref={ref} className="offline-banner" role="status" aria-live="polite">
      <Icon name="alert" size={22} />
      <span>인터넷이 끊겼어요. 입력한 내용은 연결되면 저장돼요</span>
    </div>
  );
}
