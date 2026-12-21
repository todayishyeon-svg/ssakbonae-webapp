// 주문 화면들이 쓰는 예전 이름(AddressFields). 속은 공통 AddressField다.
// 주문 화면을 Firestore에 연결할 때 AddressField를 직접 쓰도록 바꾸고 이 파일은 지운다.
import AddressField from './AddressField.jsx';

export function AddressFields({ zip, address, detail, onChange, error, detailError, required = true }) {
  return (
    <AddressField
      required={required}
      value={{ zipcode: zip, address, addressDetail: detail }}
      error={error}
      detailError={detailError}
      onChange={(p) => onChange({ ...(p.zipcode !== undefined && { zip: p.zipcode, address: p.address }), ...(p.addressDetail !== undefined && { detail: p.addressDetail }) })}
    />
  );
}
