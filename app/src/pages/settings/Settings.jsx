import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Page from '../../components/Page.jsx';
import Icon from '../../components/Icon.jsx';
import { SelectField, TextField } from '../../components/ui.jsx';
import { useData } from '../../data/DataContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import { TEMPLATE_TOKENS } from '../../lib/sms.js';
import { compactDate } from '../../lib/format.js';
import { orderSummary, receiverAddress } from '../../lib/orders.js';
import { phoneFmt } from '../../lib/phone.js';

const SIZES = [
  { v: 1, label: '보통' },
  { v: 1.12, label: '크게' },
  { v: 1.25, label: '아주 크게' },
];
const TEMPLATES = [
  { key: 'ship', label: '발송 안내' },
  { key: 'pay', label: '입금 안내' },
  { key: 'thanks', label: '감사 인사' },
];

export default function Settings() {
  const navigate = useNavigate();
  const { settings, couriers, grades, customers, orders, products, defaultCourier, actions } = useData();
  const { saved, confirm, showToast } = useFeedback();

  const [farm, setFarm] = useState(settings.farm);
  const [courierId, setCourierId] = useState(defaultCourier?.id || '');
  const [tpls, setTpls] = useState(settings.smsTemplates);
  const [glist, setGlist] = useState(() => grades.map((g) => ({ id: g.id, name: g.name })));
  const [removed, setRemoved] = useState([]);
  const [newGrade, setNewGrade] = useState('');
  const [err, setErr] = useState('');

  const countOf = (gid) => customers.filter((c) => c.gradeId === gid).length;

  const removeGrade = async (g) => {
    if (glist.length <= 1) return showToast('등급은 하나 이상 있어야 해요');
    const rest = glist.filter((x) => x.id !== g.id);
    const n = countOf(g.id);
    const ok = await confirm({
      title: `‘${g.name}’ 등급을 지울까요?`,
      body: n ? `이 등급 고객 ${n}명은 ‘${rest[rest.length - 1].name}’ 등급으로 옮겨져요. [저장하기]를 눌러야 반영돼요.` : '[저장하기]를 눌러야 반영돼요.',
      ok: '삭제',
      danger: true,
    });
    if (!ok) return;
    setGlist(rest);
    if (!g.isNew) setRemoved((r) => [...r, g.id]);
  };

  const addGrade = () => {
    const name = newGrade.trim();
    if (!name) return;
    if (glist.some((g) => g.name === name)) return showToast('같은 이름의 등급이 이미 있어요');
    setGlist((l) => [...l, { id: `g-${Date.now().toString(36)}`, name, isNew: true }]);
    setNewGrade('');
  };

  const save = async () => {
    if (!farm.name.trim()) {
      setErr('농가명을 넣어 주세요. 송장의 보내는 사람에 들어가요');
      return document.getElementById('st-farm')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    if (glist.some((g) => !g.name.trim())) return showToast('비어 있는 등급 이름을 채워 주세요');
    setErr('');
    await actions.saveSettings({ farm: { ...farm, phone: phoneFmt(farm.phone) }, smsTemplates: tpls });
    if (courierId && courierId !== defaultCourier?.id) await actions.setDefaultCourier(courierId);
    await actions.saveGrades(glist.map((g) => ({ ...g, name: g.name.trim() })), removed);
    setRemoved([]);
    setGlist((l) => l.map(({ isNew, ...g }) => g));
    saved();
  };

  const exportAll = async () => {
    const { utils, writeFile } = await import('xlsx');
    const wb = utils.book_new();
    const gname = (id) => grades.find((g) => g.id === id)?.name || '';
    utils.book_append_sheet(
      wb,
      utils.aoa_to_sheet([
        ['주문일', '주문자', '주문자 연락처', '입금자명', '받는사람', '받는사람 연락처', '주소', '상품', '배송비', '총금액', '입금', '발송', '택배사', '운송장번호', '출처', '카페24 주문번호'],
        ...orders.map((o) => [o.orderDate, o.buyerName, phoneFmt(o.buyerPhone), o.payerName || o.buyerName, o.receiverName, phoneFmt(o.receiverPhone), receiverAddress(o), orderSummary(o), o.shippingFee, o.totalAmount, o.paid ? '입금' : '미입금', o.shipStatus === 'sent' ? '발송완료' : '미발송', o.courierName, o.trackingNo, o.source === 'cafe24' ? '카페24' : '직접', o.cafe24OrderNo]),
      ]),
      '주문',
    );
    utils.book_append_sheet(wb, utils.aoa_to_sheet([['이름', '연락처', '우편번호', '주소', '상세주소', '등급', '메모', '등록일'], ...customers.map((c) => [c.name, phoneFmt(c.phone), c.zipcode, c.address, c.addressDetail, gname(c.gradeId), c.memo, c.registeredAt])]), '고객');
    utils.book_append_sheet(wb, utils.aoa_to_sheet([['상품명', '규격', '가격', '판매'], ...products.map((p) => [p.name, p.spec, p.price, p.active ? '판매중' : '판매중지'])]), '상품');
    writeFile(wb, `싹보내_전체데이터_${compactDate()}.xlsx`);
  };

  const clearAll = async () => {
    const ok = await confirm({ title: '주문·고객·상품을 모두 지울까요?', body: '지운 데이터는 되살릴 수 없어요. 먼저 [전체 데이터를 엑셀로 받기]로 보관해 두세요.', ok: '모두 지우기', danger: true });
    if (!ok) return;
    await actions.clearAll();
    showToast('모두 지웠어요');
  };

  return (
    <Page title="설정" back="/more" backMobileOnly narrow footer={
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={save}>
        <Icon name="save" size={24} />
        저장하기
      </button>
    }>
      <section className="fsec" aria-label="농가 정보">
        <div>
          <h2 className="t-sec">농가 정보</h2>
          <p className="hint" style={{ marginTop: 4 }}>송장의 보내는 사람에 들어가요.</p>
        </div>
        <TextField id="st-farm" label="농가명" value={farm.name} onChange={(v) => setFarm((f) => ({ ...f, name: v }))} error={err} />
        <TextField label="대표 연락처" type="tel" inputMode="numeric" className="in num" value={farm.phone} onChange={(v) => setFarm((f) => ({ ...f, phone: phoneFmt(v) }))} />
        <TextField label="주소" value={farm.addr} onChange={(v) => setFarm((f) => ({ ...f, addr: v }))} />
      </section>

      <section className="fsec" aria-label="택배사 · 글씨">
        <h2 className="t-sec">택배사 · 글씨</h2>
        <SelectField label="기본 택배사" value={courierId} onChange={setCourierId} options={couriers.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))} />
        <button type="button" className="btn btn-quiet btn-block" onClick={() => navigate('/couriers')}>
          <Icon name="truck" size={22} />
          택배사 관리
        </button>
        <div className="field">
          <span className="lb" id="st-size">글씨 크기</span>
          <div className="segs" role="group" aria-labelledby="st-size">
            {SIZES.map((z) => (
              <button key={z.v} type="button" className={`seg ${settings.fontScale === z.v ? 'on' : ''}`} aria-pressed={settings.fontScale === z.v} onClick={() => actions.saveSettings({ fontScale: z.v })}>
                {z.label}
              </button>
            ))}
          </div>
          <p className="hint">누르면 바로 바뀌어요.</p>
        </div>
      </section>

      <section className="fsec" aria-label="회원등급">
        <h2 className="t-sec">회원등급</h2>
        <ul className="stack-sm">
          {glist.map((g, i) => (
            <li key={g.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="in" style={{ flex: 1, minWidth: 0 }} aria-label="등급 이름" value={g.name} onChange={(e) => setGlist((l) => l.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
              <span className="sub small num" style={{ whiteSpace: 'nowrap', minWidth: 52 }}>{countOf(g.id)}명</span>
              <button type="button" className="btn btn-dline" style={{ padding: '0 14px' }} onClick={() => removeGrade(g)}>
                삭제
              </button>
            </li>
          ))}
        </ul>
        <div className="withbtn">
          <input className="in" aria-label="새 등급 이름" placeholder="새 등급 이름" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGrade()} />
          <button type="button" className="btn btn-sub" onClick={addGrade}>
            <Icon name="plus" size={22} />
            추가
          </button>
        </div>
        <p className="hint">위에 있을수록 높은 등급이에요. 등급을 지우면 그 고객은 맨 아래 등급으로 옮겨져요.</p>
      </section>

      <section className="fsec" aria-label="문자 템플릿">
        <div>
          <h2 className="t-sec">문자 템플릿</h2>
          <p className="hint" style={{ marginTop: 4 }}>아래 단어 버튼을 누르면 글 끝에 들어가요. 보낼 때 실제 이름·번호로 바뀌어요.</p>
        </div>
        {TEMPLATES.map((t) => (
          <div className="field" key={t.key}>
            <label className="lb" htmlFor={`tpl-${t.key}`}>{t.label}</label>
            <textarea id={`tpl-${t.key}`} className="in" value={tpls[t.key]} onChange={(e) => setTpls((x) => ({ ...x, [t.key]: e.target.value }))} />
            <div className="chips wrap">
              {TEMPLATE_TOKENS.map((k) => (
                <button key={k} type="button" className="chip token" onClick={() => setTpls((x) => ({ ...x, [t.key]: `${x[t.key]}${x[t.key].endsWith(' ') || !x[t.key] ? '' : ' '}${k}` }))}>
                  {k}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="fsec" aria-label="데이터">
        <h2 className="t-sec">데이터</h2>
        <button type="button" className="btn btn-sub btn-block" onClick={exportAll}>
          <Icon name="sheet" size={22} />
          전체 데이터를 엑셀로 받기
        </button>
        <div className="row-btns">
          <button type="button" className="btn btn-quiet" onClick={async () => { await actions.fillSample(); showToast('샘플을 넣었어요'); }}>
            <Icon name="box" size={22} />
            샘플 넣기
          </button>
          <button type="button" className="btn btn-dline" onClick={clearAll}>
            <Icon name="trash" size={22} />
            모두 지우기
          </button>
        </div>
        <p className="hint">시안 검토용이에요. 모두 지우면 목록의 빈 화면을 볼 수 있어요.</p>
      </section>
    </Page>
  );
}
