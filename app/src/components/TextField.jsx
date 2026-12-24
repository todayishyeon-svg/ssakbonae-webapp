import { useId } from 'react';
import Icon from './Icon.jsx';

/** 입력칸 틀: 라벨은 항상 위, 오류 문구는 아래 (PRD 4-1, 5-4). required면 '필수', optional이면 '선택' */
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

/** 글자 입력칸. 숫자는 inputMode="numeric"으로 숫자 키패드를 띄운다 */
export default function TextField({ id: givenId, label, required, optional, error, hint, value, onChange, inputMode, type = 'text', placeholder, maxLength, autoComplete = 'off', suffix, extra, ...rest }) {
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
    <Field label={label} required={required} optional={optional} error={error} hint={hint} htmlFor={id} extra={extra}>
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
