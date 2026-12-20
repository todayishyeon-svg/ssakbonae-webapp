/** 상태 배지: 색 + 글자 (PRD 4-4). status: 'unsent' | 'sent' | 'unpaid' | 'paid' */
const STATUS = {
  unsent: { cls: 'bd-wait', text: '미발송' },
  sent: { cls: 'bd-ship', text: '발송완료 ✓' },
  unpaid: { cls: 'bd-unpaid', text: '미입금' },
  paid: { cls: 'bd-paid', text: '입금 ✓' },
};

export default function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.unsent;
  return <span className={`bd ${s.cls}`}>{s.text}</span>;
}

export function ShipBadge({ on }) {
  return <StatusBadge status={on ? 'sent' : 'unsent'} />;
}

export function PayBadge({ on }) {
  return <StatusBadge status={on ? 'paid' : 'unpaid'} />;
}
