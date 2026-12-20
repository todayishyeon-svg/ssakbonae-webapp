import { forwardRef } from 'react';
import Icon from './Icon.jsx';

const VARIANT = {
  primary: 'btn-primary', // 기본: 검정 바탕 흰 글씨 (시안)
  secondary: 'btn-sub', // 보조: 흰 바탕 검정 테두리
  danger: 'btn-danger', // 위험: 빨강 바탕
  dangerLine: 'btn-dline', // 위험(테두리만)
  quiet: 'btn-quiet', // 조용한 버튼: 회색 테두리
};

/**
 * 버튼. 높이는 늘 56px 이상(--touch-min), 아이콘만 있는 버튼은 만들 수 없다(글자 필수).
 * <Button variant="primary" icon="plus" block onClick={…}>주문 등록</Button>
 */
const Button = forwardRef(function Button({ variant = 'primary', icon, block, small, type = 'button', className = '', children, ...rest }, ref) {
  const cls = ['btn', VARIANT[variant] || VARIANT.primary, block && 'btn-block', small && 'btn-sm', className].filter(Boolean).join(' ');
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} size={22} />}
      {children}
    </button>
  );
});

export default Button;
