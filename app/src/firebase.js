// Firebase 초기화는 이 파일에서만 한다. 다른 파일은 여기서 app, auth, googleProvider, db를 import한다.
// 설정값은 app/.env 의 VITE_FIREBASE_* 에서만 읽는다 (.env.example 참고). 실제 키를 코드에 쓰지 않는다.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const ENV_NAMES = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
};

const missingKeys = Object.keys(ENV_NAMES)
  .filter((k) => !String(firebaseConfig[k] ?? '').trim())
  .map((k) => ENV_NAMES[k]);

/** 비어 있는 설정값이 있으면 { missing: ['VITE_FIREBASE_…'], message }, 모두 있으면 null */
export const firebaseConfigError = missingKeys.length
  ? { missing: missingKeys, message: `Firebase 설정값이 비어 있어요: ${missingKeys.join(', ')}` }
  : null;

// 설정값이 빠졌으면 초기화하지 않는다 (App이 안내 화면을 보여 준다).
export const app = firebaseConfigError ? null : initializeApp(firebaseConfig);
export const auth = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();
// 새로고침·오프라인에서도 데이터 유지, 여러 탭을 열어도 같이 쓴다 (PRD 7-9)
export const db = app
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null;
