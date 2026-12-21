
/** CSV 바이트가 UTF-8로 올바른지 확인하고, 아니면 EUC-KR(cp949)로 읽는다 (PRD 7-5) */
export function decodeCsv(buf) {
  const bytes = new Uint8Array(buf);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('euc-kr').decode(bytes);
  }
}

/** .xlsx / .xls / .csv 파일을 2차원 배열로 읽는다. 첫 줄은 열 이름.
 *  keepBlank: 빈 줄도 남겨서 배열 위치가 엑셀 줄 번호와 맞게 한다 (고객 일괄 등록) */
export async function readSheetRows(file, { keepBlank = false } = {}) {
  // 엑셀 라이브러리는 커서 파일을 고를 때만 불러온다
  const { read, utils } = await import('xlsx');
  const buf = await file.arrayBuffer();
  const isCsv = /\.csv$/i.test(file.name) || file.type === 'text/csv';
  const wb = isCsv ? read(decodeCsv(buf), { type: 'string', raw: true }) : read(buf, { type: 'array', dateNF: 'yyyy-mm-dd' }); // 엑셀 날짜 칸은 2026-01-15 모양 글자로
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: keepBlank });
  return rows.map((r) => r.map((c) => String(c ?? '').trim()));
}
