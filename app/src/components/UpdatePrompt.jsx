// 새 버전 알림 (PWA). 서비스 워커가 새 앱 파일을 받아 두면 "새 버전이 있어요 [새로고침]" 토스트를 띄운다.
// [새로고침]을 누르기 전에는 지금 쓰던 화면을 그대로 둔다(입력 중인 내용을 잃지 않게).
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useToast } from './Toast.jsx';

const CHECK_MS = 60 * 60 * 1000; // 켜 둔 채로 오래 쓰는 경우 한 시간마다 새 버전 확인

export default function UpdatePrompt() {
  const toast = useToast();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (reg) setInterval(() => reg.update().catch(() => {}), CHECK_MS);
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    toast.info('새 버전이 있어요. 눌러서 바꿔 주세요', {
      duration: null, // 누를 때까지 둔다
      action: { label: '새로고침', icon: 'refresh', onClick: () => updateServiceWorker(true) },
    });
  }, [needRefresh, toast, updateServiceWorker]);

  return null;
}
