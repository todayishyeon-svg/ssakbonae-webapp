import { RouterProvider } from 'react-router-dom';
import { firebaseConfigError } from '../firebase.js';
import { AuthProvider } from './AuthProvider.jsx';
import { DataProvider } from '../data/DataContext.jsx';
import { FeedbackProvider } from '../components/Feedback.jsx';
import { ToastProvider } from '../components/Toast.jsx';
import { router } from './routes.jsx';
import UpdatePrompt from '../components/UpdatePrompt.jsx';

/** Firebase 설정값이 없을 때 보이는 안내 화면 */
function ConfigMissing({ missing }) {
  return (
    <main className="config-missing" role="alert">
      <img src="/icons/logo-wordmark.png" alt="싹보내" width="200" />
      <h1 className="t-title">Firebase 설정값이 없어요. .env.example을 복사해 .env를 만들고 값을 넣어 주세요</h1>
      <p className="sub">비어 있는 값</p>
      <ul className="config-missing-list">
        {missing.map((k) => (
          <li key={k}>
            <code>{k}</code>
          </li>
        ))}
      </ul>
      <p className="sub">값을 넣은 뒤 개발 서버를 껐다가 다시 켜 주세요(npm run dev).</p>
    </main>
  );
}

export default function App() {
  if (firebaseConfigError) return <ConfigMissing missing={firebaseConfigError.missing} />;
  return (
    <AuthProvider>
      <DataProvider>
        <ToastProvider>
          <FeedbackProvider>
            <UpdatePrompt />
            <RouterProvider router={router} />
          </FeedbackProvider>
        </ToastProvider>
      </DataProvider>
    </AuthProvider>
  );
}
