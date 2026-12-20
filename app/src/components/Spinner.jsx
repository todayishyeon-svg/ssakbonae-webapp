/** 불러오는 중 표시. 글자를 함께 보여 준다(아이콘만 두지 않기) */
export default function Spinner({ label = '불러오고 있어요' }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner-ring" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
