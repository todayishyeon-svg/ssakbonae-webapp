import { useId } from 'react';
import Icon from './Icon.jsx';

/** 검색창: 왼쪽 돋보기, 글자가 있으면 오른쪽 [지우기] (PRD 5-4) */
export default function SearchBar({ value, onChange, placeholder, label = '검색', autoFocus, id: givenId }) {
  const genId = useId();
  const id = givenId || genId;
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
