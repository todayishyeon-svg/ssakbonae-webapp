import { useId } from 'react';
import Icon from './Icon.jsx';
import { Field } from './TextField.jsx';
import { canOpenSms, sendSms, smsHref, telHref } from '../lib/sms.js';
import { useToast } from './Toast.jsx';
import { won } from '../lib/format.js';

// 공통 부품은 각자 파일에 있다. 예전 import 경로(./ui.jsx)도 그대로 쓸 수 있게 다시 내보낸다.
export { default as TextField, Field } from './TextField.jsx';
export { default as SearchBar } from './SearchBar.jsx';
export { default as Toggle, ShipToggle, PayToggle } from './Toggle.jsx';
export { default as StatusBadge, ShipBadge, PayBadge } from './StatusBadge.jsx';
export { default as EmptyState, EMPTY_MSG } from './EmptyState.jsx';
export { default as Button } from './Button.jsx';
export { default as Spinner } from './Spinner.jsx';

export function SelectField({ label, value, onChange, options, required, optional, error, hint }) {
  const id = useId();
  return (
    <Field label={label} required={required} optional={optional} error={error} hint={hint} htmlFor={id}>
      <Select id={id} value={value} onChange={onChange} options={options} bad={!!error} />
    </Field>
  );
}

export function Select({ id, value, onChange, options, bad, label }) {
  return (
    <div className="selw">
      <select id={id} className={`in ${bad ? 'bad' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="down" size={22} />
    </div>
  );
}

export function Checkbox({ checked, onChange, label }) {
  return (
    <label className="ck">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="box">
        <Icon name="check" size={18} stroke={3.5} />
      </span>
    </label>
  );
}

export function Money({ value, className = '' }) {
  return (
    <span className={`num ${className}`}>
      {won(value)}
      <small>원</small>
    </span>
  );
}

export function NoMatch({ title, sub = '검색어나 기간을 바꿔 보세요.', onReset }) {
  return (
    <div className="card nomatch">
      <Icon name="search" size={40} style={{ color: 'var(--color-slate-400)' }} />
      <p className="t-sec">{title}</p>
      <p className="sub">{sub}</p>
      {onReset && (
        <button type="button" className="btn btn-quiet" onClick={onReset}>
          <Icon name="x" size={20} />
          조건 지우기
        </button>
      )}
    </div>
  );
}

/** 전화 · 문자 둥근 버튼 (CUS-06) */
export function CallSmsButtons({ phone, body }) {
  const toast = useToast();
  return (
    <div className="rbtns">
      <a className="rbtn" href={telHref(phone)}>
        <span className="c">
          <Icon name="phone" size={24} />
        </span>
        전화
      </a>
      {canOpenSms() ? (
        <a className="rbtn sms" href={smsHref(phone, body)}>
          <span className="c">
            <Icon name="sms" size={24} />
          </span>
          문자
        </a>
      ) : (
        <button type="button" className="rbtn sms" onClick={() => sendSms(phone, body, (msg, result) => (result === 'failed' ? toast.error(msg) : toast.success(msg)))}>
          <span className="c">
            <Icon name="copy" size={24} />
          </span>
          {body ? '문자 복사' : '연락처 복사'}
        </button>
      )}
    </div>
  );
}

export function Steps({ labels, current }) {
  return (
    <ol className="steps" aria-label="진행 단계">
      {labels.map((l, i) => (
        <li key={l} className={`step ${i === current ? 'on' : i < current ? 'done' : ''}`} aria-current={i === current ? 'step' : undefined}>
          <i />
          {i + 1}. {l}
        </li>
      ))}
    </ol>
  );
}

export function Section({ n, title, children, className = '', aside }) {
  const id = useId();
  return (
    <section className={`fsec ${className}`} aria-labelledby={id}>
      <div className="fsec-h">
        {n && <span className="step-n">{n}</span>}
        <h2 className="t-sec" id={id} style={{ flex: 1 }}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
