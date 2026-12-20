import { useEffect, useRef, useState } from 'react';
import Sheet from './BottomSheet.jsx';
import Icon from './Icon.jsx';
import { digits } from '../lib/format.js';

// 다음(카카오) 우편번호 서비스: 키 없이 무료로 쓸 수 있다 (PRD 2-5)
const SRC = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
let loading = null;
function loadPostcode() {
  if (window.daum?.Postcode) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.onload = resolve;
      s.onerror = () => {
        loading = null;
        reject(new Error('load'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** 주소 검색 시트. onPick({ zip, address }) */
export default function AddressSearch({ onPick, onClose }) {
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  const [zip, setZip] = useState('');
  const [addr, setAddr] = useState('');
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    let alive = true;
    loadPostcode()
      .then(() => {
        if (!alive || !box.current) return;
        new window.daum.Postcode({
          width: '100%',
          height: '100%',
          oncomplete: (d) => pickRef.current({ zip: d.zonecode, address: d.roadAddress || d.jibunAddress || d.address }),
        }).embed(box.current);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Sheet title="주소 검색" onClose={onClose}>
      {!failed ? (
        <>
          <p className="hint">도로명, 건물 이름, 동 이름으로 찾아 보세요. 예) 사과길 27</p>
          <div ref={box} className="postcode" />
        </>
      ) : (
        <div className="stack">
          <p className="mob-note">주소 검색을 불러오지 못했어요. 인터넷 연결을 확인하거나, 아래에 직접 적어 주세요.</p>
          <div className="field">
            <label className="lb" htmlFor="pc-zip">우편번호</label>
            <input id="pc-zip" className="in" inputMode="numeric" maxLength={5} value={zip} onChange={(e) => setZip(digits(e.target.value))} />
          </div>
          <div className="field">
            <label className="lb" htmlFor="pc-addr">주소</label>
            <input id="pc-addr" className="in" value={addr} onChange={(e) => setAddr(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary btn-block" disabled={!addr.trim()} onClick={() => onPick({ zip, address: addr.trim() })}>
            이 주소 쓰기
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** 우편번호 칸 + [주소 검색] + 기본주소(검색으로만) + 상세주소 */
export function AddressFields({ zip, address, detail, onChange, error, detailError, idPrefix, required = true }) {
  const [open, setOpen] = useState(false);
  const mark = required ? <span className="req">필수</span> : <span className="opt">선택</span>;
  const Err = ({ msg }) => (
    <p className="err" role="alert">
      <Icon name="alert" size={18} />
      {msg}
    </p>
  );
  return (
    <>
      <div className="field" data-err={`${idPrefix}-addr`}>
        <span className="lb">주소{mark}</span>
        <div className="addr-row">
          <input className={`in ro num ${error ? 'bad' : ''}`} value={zip} readOnly placeholder="우편번호" aria-label="우편번호" onClick={() => setOpen(true)} />
          <button type="button" className="btn btn-sub" onClick={() => setOpen(true)}>
            <Icon name="search" size={22} />
            주소 검색
          </button>
        </div>
        <input id={`${idPrefix}-addr`} className={`in ro ${error ? 'bad' : ''}`} value={address} readOnly aria-label="기본주소" placeholder="[주소 검색]을 누르면 채워져요" onClick={() => setOpen(true)} />
        {error && <Err msg={error} />}
        <p className="hint">우편번호와 기본주소는 [주소 검색]으로만 넣을 수 있어요.</p>
      </div>
      <div className="field" data-err={`${idPrefix}-det`}>
        <label className="lb" htmlFor={`${idPrefix}-det`}>
          상세주소{mark}
        </label>
        <input id={`${idPrefix}-det`} className={`in ${detailError ? 'bad' : ''}`} value={detail} onChange={(e) => onChange({ detail: e.target.value })} placeholder='예: 101동 202호, 없으면 "없음"' autoComplete="off" />
        {detailError && <Err msg={detailError} />}
      </div>
      {open && (
        <AddressSearch
          onClose={() => setOpen(false)}
          onPick={({ zip: z, address: a }) => {
            onChange({ zip: z, address: a });
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
