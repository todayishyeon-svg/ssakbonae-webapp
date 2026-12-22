// 개발 모드 전용: 설정 > [오류 메시지 시험]에서만 불러온다 (import.meta.env.DEV일 때만 동적 import → 배포 빌드에 들어가지 않는다).
// 오류 문구(lib/firebaseErrors.js)가 화면에 어떻게 보이는지 확인하려고 일부러 오류를 낸다.
import { doc, getDoc, FirestoreError } from 'firebase/firestore';
import { db } from '../firebase.js';

/** permission-denied: 남의 사용자 문서를 실제로 읽어 보안 규칙이 거절하게 한다 (아무것도 쓰지 않는다) */
export async function readOtherUsersDoc() {
  // __로 감싼 id는 Firestore가 막아서(invalid-argument) 보통 id를 쓴다
  await getDoc(doc(db, 'users', 'dev-error-test-someone-else'));
}

/** unavailable·resource-exhausted: 실제로 내기 어려우므로 Firestore가 내는 것과 같은 모양의 오류를 만든다 */
export async function fakeFirestoreError(code) {
  throw new FirestoreError(code, `개발 모드 오류 시험 (${code})`);
}
