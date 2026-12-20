import Icon from './Icon.jsx';

/**
 * 상태 전환 알약 버튼. 색과 글자를 함께 바꾼다(색맹 대응).
 * kind: 'ship'(미발송 ⇄ 발송완료) | 'pay'(미입금 ⇄ 입금)
 */
export default function Toggle({ kind, on, onLabel, offLabel, onClick, big, wide, sm }) {
  const cls = ['tg', `tg-${kind}`, on && 'on', big && 'big', wide && 'wide', sm && 'sm'].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} aria-pressed={on} onClick={onClick}>
      {on ? onLabel : offLabel}
      {!sm && <Icon name="refresh" size={16} className="sw" />}
    </button>
  );
}

export function ShipToggle(props) {
  return <Toggle kind="ship" onLabel="발송완료 ✓" offLabel="미발송" {...props} />;
}

export function PayToggle(props) {
  return <Toggle kind="pay" onLabel="입금 ✓" offLabel="미입금" {...props} />;
}
