// [문자] 버튼: 휴대폰은 기본 문자앱을 열고(sms: 링크), PC는 문자앱이 없어서 "문자 내용 복사"로 바뀐다 (PRD 7-7)
import Icon from './Icon.jsx';
import { useToast } from './Toast.jsx';
import { canOpenSms, sendSms, smsHref } from '../lib/sms.js';

export default function SmsButton({ phone, body = '', className = 'btn btn-sub', iconSize = 22, children = '문자', copyLabel = '문자 내용 복사' }) {
  const toast = useToast();
  if (canOpenSms()) {
    return (
      <a className={className} href={smsHref(phone, body)}>
        <Icon name="sms" size={iconSize} />
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={className} onClick={() => sendSms(phone, body, (msg, result) => (result === 'failed' ? toast.error(msg) : toast.success(msg)))}>
      <Icon name="copy" size={iconSize} />
      {copyLabel}
    </button>
  );
}
