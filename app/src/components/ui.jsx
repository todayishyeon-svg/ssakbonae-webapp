import { useId } from 'react';
import Icon, { EmptyArt } from './Icon.jsx';
import { smsHref, telHref } from '../lib/sms.js';
import { won } from '../lib/format.js';

export const EMPTY_MSG = '아직 기록한 데이터가 존재하지 않습니다.';

/** 라벨은 항상 입력칸 위 (PRD 4-1). required면 '필수', optional이면 '선택' */
export function Field({ label, required, optional, error, hint, htmlFor, children, extra }) {
  return (
    <div className="field">
      <label className="lb" htmlFor={htmlFor}>
        {label}
        {required && <span className="req">필수</span>}
        {optional && <span className="opt">선택</span>}
        {extra}
      </label>
      {children}
      {error && (
        <p className="err" role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
      {hint && !error && <p className="hint">{hint}</p>}
    </div>
  );
}

export function TextField({ id: givenId, label, required, optional, error, hint, value, onChange, inputMode, type = 'text', placeholder, maxLength, autoComplete = 'off', suffix, ...rest }) {
  const genId = useId();
  const id = givenId || genId;
  const input = (
    <input
      id={id}
      className={`in ${error ? 'bad' : ''} ${inputMode === 'numeric' && suffix ? 'in-num' : ''}`}
      type={type}
      value={value}
      inputMode={inputMode}
      placeholder={placeholder}
      maxLength={maxLength}
      autoComplete={autoComplete}
      aria-invalid={!!error}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  );
  return (
    <Field label={label} required={required} optional={optional} error={error} hint={hint} htmlFor={id}>
      {suffix ? (
        <div className="suffix">
          {input}
          <span>{suffix}</span>
        </div>
      ) : (
        input
      )}
    </Field>
  );
}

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

export function SearchBar({ value, onChange, placeholder, label = '검색', autoFocus }) {
  const id = useId();
  return (
    <div className="search">
      <label className="vh" htmlFor={id}>
        {label}
      </label>
      <Icon name="search" size={22} className="s-ic" />
      <input id={id} className="in" type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" autoFocus={autoFocus} />
      {value && (
        <button type="button" className="s-x" onClick={() => onChange('')}>
          <Icon name="x" size={18} />
          지우기
        </button>
      )}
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

/* ---- 상태: 색 + 글자 함께 (PRD 4-1) ---- */
export function ShipToggle({ on, onClick, big, wide, sm }) {
  return (
    <button type="button" className={`tg tg-ship ${on ? 'on' : ''} ${big ? 'big' : ''} ${wide ? 'wide' : ''} ${sm ? 'sm' : ''}`} aria-pressed={on} onClick={onClick}>
      {on ? '발송완료 ✓' : '미발송'}
      {!sm && <Icon name="refresh" size={16} className="sw" />}
    </button>
  );
}
export function PayToggle({ on, onClick, big, wide, sm }) {
  return (
    <button type="button" className={`tg tg-pay ${on ? 'on' : ''} ${big ? 'big' : ''} ${wide ? 'wide' : ''} ${sm ? 'sm' : ''}`} aria-pressed={on} onClick={onClick}>
      {on ? '입금 ✓' : '미입금'}
      {!sm && <Icon name="refresh" size={16} className="sw" />}
    </button>
  );
}
export function ShipBadge({ on }) {
  return <span className={`bd ${on ? 'bd-ship' : 'bd-wait'}`}>{on ? '발송완료 ✓' : '미발송'}</span>;
}
export function PayBadge({ on }) {
  return <span className={`bd ${on ? 'bd-paid' : 'bd-unpaid'}`}>{on ? '입금 ✓' : '미입금'}</span>;
}

export function Money({ value, className = '' }) {
  return (
    <span className={`num ${className}`}>
      {won(value)}
      <small>원</small>
    </span>
  );
}

export function EmptyState({ sub, children }) {
  return (
    <div className="card">
      <div className="empty">
        <EmptyArt />
        <p className="empty-t">{EMPTY_MSG}</p>
        {sub && <p className="empty-s">{sub}</p>}
        {children && <div className="btns">{children}</div>}
      </div>
    </div>
  );
}

export function NoMatch({ title, onReset }) {
  return (
    <div className="card nomatch">
      <Icon name="search" size={40} style={{ color: '#94A3B8' }} />
      <p className="t-sec">{title}</p>
      <p className="sub">검색어나 기간을 바꿔 보세요.</p>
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
  return (
    <div className="rbtns">
      <a className="rbtn" href={telHref(phone)}>
        <span className="c">
          <Icon name="phone" size={24} />
        </span>
        전화
      </a>
      <a className="rbtn sms" href={smsHref(phone, body)}>
        <span className="c">
          <Icon name="sms" size={24} />
        </span>
        문자
      </a>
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
