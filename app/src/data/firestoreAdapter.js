// Firestore 저장소 (users/{uid}/...). 다음 단계(Google 로그인 + Firestore 연결)에서 채운다.
// 그 전까지는 읽으면 빈 목록, 저장하면 한국어 오류를 돌려줘서 화면이 멈추지 않게 한다.

const NOT_CONNECTED = '아직 저장소(Firestore)를 연결하지 않아서 저장할 수 없어요. 다음 단계에서 연결해요.';
const notYet = async () => {
  throw new Error(NOT_CONNECTED);
};

export const list = async () => [];
export const get = async () => null;
export const add = notYet;
export const update = notYet;
export const remove = notYet;
export const batch = notYet;
/** 해제 함수를 돌려준다 */
export function subscribe(col, query, cb) {
  cb([]);
  return () => {};
}
export const isInitialized = () => false;
export const markInitialized = () => {};
