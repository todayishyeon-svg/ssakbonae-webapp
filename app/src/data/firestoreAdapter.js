// 배포 단계 저장소: Cloud Firestore (users/{uid}/...). PRD 8-1의 7주차 작업.
// localAdapter.js와 같은 함수(list, get, add, update, remove, subscribe, batch)를 구현하면
// VITE_STORAGE=firestore 로 바꾸는 것만으로 화면 코드는 그대로 쓴다.

const notYet = () => {
  throw new Error('Firestore 저장소는 아직 연결하지 않았어요. .env의 VITE_STORAGE=local 로 실행해 주세요.');
};

export const list = notYet;
export const get = notYet;
export const add = notYet;
export const update = notYet;
export const remove = notYet;
export const subscribe = notYet;
export const batch = notYet;
export const isInitialized = notYet;
export const markInitialized = notYet;
