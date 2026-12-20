// 목록을 불러오지 못했을 때 화면 위에 띄우는 빨간 안내 띠 + [다시 불러오기]
//   const { data, error, retry } = useCollection('customers');
//   <ErrorBanner error={error} onRetry={retry} />
import Icon from './Icon.jsx';
import Button from './Button.jsx';
import { toKoreanMessage } from '../lib/firebaseErrors.js';

export default function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="err-banner" role="alert">
      <p className="err-banner-msg">
        <Icon name="alert" size={24} />
        <span>
          <b>정보를 불러오지 못했어요.</b> {toKoreanMessage(error)}
        </span>
      </p>
      {onRetry && (
        <Button variant="dangerLine" icon="refresh" onClick={onRetry}>
          다시 불러오기
        </Button>
      )}
    </div>
  );
}
