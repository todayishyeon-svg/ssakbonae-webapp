// 공통 주소 입력 (고객은 선택, 주문은 필수)
// [주소 검색] → 카카오(다음) 우편번호 서비스(react-daum-postcode). 모바일은 전체 화면 레이어, 태블릿·PC는 가운데 창.
// 우편번호·기본주소는 검색 결과로만 채우는 읽기 전용이고, 검색하면 바로 상세주소 칸으로 커서가 간다.
//
//   <AddressField value={{ zipcode, address, addressDetail }} onChange={(patch) => …} required={false} />
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DaumPostcodeEmbed } from 'react-daum-postcode';
import Icon from './Icon.jsx';
import { Modal } from './BottomSheet.jsx';
import { useBreakpoint } from '../lib/useBreakpoint.js';
import { useFocusTrap } from '../lib/useFocusTrap.js';

export const NO_DETAIL = '없음';

const LOAD_ERROR = (
  <p className="err" role="alert" style={{ padding: '1rem' }}>
    <Icon name="alert" size={18} />
    주소 검색을 불러오지 못했어요. 인터넷 연결을 확인하고 닫았다가 다시 눌러 주세요.
  </p>
);

/** 검색 결과에서 우편번호와 기본주소(도로명 우선)를 꺼낸다 */
export function pickAddress(d) {
  return { zipcode: d.zonecode || '', address: d.roadAddress || d.address || d.jibunAddress || '' };
}

function PostcodeLayer({ onPick, onClose }) {
  const bp = useBreakpoint();
  const fullRef = useFocusTrap({ prefer: '.postcode-full-b' }); // 모바일 전체 화면일 때만 붙는다 (넓은 화면은 Modal이 맡음)
  const embed = (
    <DaumPostcodeEmbed
      className="postcode-embed"
      style={{ height: '100%' }}
      onComplete={(d) => onPick(pickAddress(d))}
      errorMessage={LOAD_ERROR}
      autoClose={false}
    />
  );

  // 모바일: 화면 전체를 덮는 레이어 (Esc·[닫기]로 닫는다)
  useEffect(() => {
    if (bp !== 'mobile') return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [bp, onClose]);

  if (bp === 'mobile') {
    return createPortal(
      <div className="postcode-full" role="dialog" aria-modal="true" aria-label="주소 검색" ref={fullRef} tabIndex={-1}>
        <div className="postcode-full-h">
          <h2 className="t-sec">주소 검색</h2>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            <Icon name="x" size={22} />
            닫기
          </button>
        </div>
        <p className="hint postcode-full-hint">도로명, 건물 이름, 동 이름으로 찾아 보세요. 예) 사과길 27</p>
        <div className="postcode-full-b">{embed}</div>
      </div>,
      document.body,
    );
  }
  return (
    <Modal title="주소 검색" onClose={onClose}>
      <p className="hint">도로명, 건물 이름, 동 이름으로 찾아 보세요. 예) 사과길 27</p>
      <div className="postcode">{embed}</div>
    </Modal>
  );
}

export default function AddressField({ value, onChange, required = false, error, detailError, label = '주소' }) {
  const uid = useId();
  const detailRef = useRef(null);
  const [open, setOpen] = useState(false);
  const { zipcode = '', address = '', addressDetail = '' } = value || {};
  const mark = required ? <span className="req">필수</span> : <span className="opt">선택</span>;

  const pick = (p) => {
    onChange(p);
    setOpen(false);
    // 레이어가 닫힌 뒤 상세주소 칸으로 커서를 옮긴다
    setTimeout(() => detailRef.current?.focus(), 50);
  };

  return (
    <>
      <div className="field">
        <span className="lb" id={`${uid}-lb`}>
          {label}
          {mark}
        </span>
        <div className="addr-row">
          <input className={`in ro num ${error ? 'bad' : ''}`} value={zipcode} readOnly placeholder="우편번호" aria-label="우편번호" tabIndex={-1} onClick={() => setOpen(true)} />
          <button type="button" className="btn btn-sub" onClick={() => setOpen(true)}>
            <Icon name="search" size={22} />
            주소 검색
          </button>
        </div>
        <input
          className={`in ro ${error ? 'bad' : ''}`}
          value={address}
          readOnly
          aria-label="기본주소"
          aria-invalid={!!error}
          placeholder="[주소 검색]을 누르면 채워져요"
          tabIndex={-1}
          onClick={() => setOpen(true)}
        />
        {error && (
          <p className="err" role="alert">
            <Icon name="alert" size={18} />
            {error}
          </p>
        )}
        {!error && <p className="hint">우편번호와 기본주소는 [주소 검색]으로만 넣을 수 있어요.</p>}
        {!required && (zipcode || address) && (
          <button type="button" className="btn btn-quiet" onClick={() => onChange({ zipcode: '', address: '', addressDetail: '' })}>
            <Icon name="x" size={20} />
            주소 지우기
          </button>
        )}
      </div>
      <div className="field">
        <label className="lb" htmlFor={`${uid}-det`}>
          상세주소{mark}
        </label>
        <div className="withbtn">
          <input
            ref={detailRef}
            id={`${uid}-det`}
            className={`in ${detailError ? 'bad' : ''}`}
            value={addressDetail}
            onChange={(e) => onChange({ addressDetail: e.target.value })}
            placeholder="예: 101동 202호"
            aria-invalid={!!detailError}
            autoComplete="off"
          />
          <button type="button" className={`btn btn-quiet ${addressDetail === NO_DETAIL ? 'on' : ''}`} aria-pressed={addressDetail === NO_DETAIL} onClick={() => onChange({ addressDetail: NO_DETAIL })}>
            상세주소 없음
          </button>
        </div>
        {detailError && (
          <p className="err" role="alert">
            <Icon name="alert" size={18} />
            {detailError}
          </p>
        )}
      </div>
      {open && <PostcodeLayer onPick={pick} onClose={() => setOpen(false)} />}
    </>
  );
}
