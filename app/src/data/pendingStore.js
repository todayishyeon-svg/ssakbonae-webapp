// 화면 연결 전 임시 저장소. DataContext(지금의 화면들)만 쓴다.
// 읽으면 빈 목록, 저장하면 한국어 오류를 돌려줘서 화면이 멈추지 않게 한다.
// 실제 Firestore 함수는 repository.js에 있고, 다음 단계에서 화면을 repository.js로 옮기면 이 파일은 지운다.

const NOT_CONNECTED = '아직 화면을 저장소(Firestore)에 연결하지 않아서 저장할 수 없어요. 다음 단계에서 연결해요.';
const notYet = async () => {
  throw new Error(NOT_CONNECTED);
};

export const SETTINGS_ID = 'profile';

export const repo = {
  get: async () => null,
  add: notYet,
  update: notYet,
  remove: notYet,
  batch: notYet,
  /** 해제 함수를 돌려준다 */
  subscribe(col, query, cb) {
    cb([]);
    return () => {};
  },
};
