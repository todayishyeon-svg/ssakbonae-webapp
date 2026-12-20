import { EmptyArt } from './Icon.jsx';

export const EMPTY_MSG = '아직 기록한 내용이 없어요';

/** 빈 화면: 그림 + 안내 + 다음 행동 버튼 (PRD 5-4) */
export default function EmptyState({ title = EMPTY_MSG, sub, children }) {
  return (
    <div className="card">
      <div className="empty">
        <EmptyArt />
        <p className="empty-t">{title}</p>
        {sub && <p className="empty-s">{sub}</p>}
        {children && <div className="btns">{children}</div>}
      </div>
    </div>
  );
}
