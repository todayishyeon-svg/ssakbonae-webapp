// S17 없는 주소 (404)
import { useNavigate } from 'react-router-dom';
import Page from '../components/Page.jsx';
import Button from '../components/Button.jsx';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <Page title="찾는 화면이 없어요" narrow>
      <p className="sub">주소가 바뀌었거나 잘못 들어왔어요. 오늘 현황으로 돌아가 주세요.</p>
      <Button icon="home" block onClick={() => navigate('/', { replace: true })}>
        오늘 현황으로 가기
      </Button>
    </Page>
  );
}
