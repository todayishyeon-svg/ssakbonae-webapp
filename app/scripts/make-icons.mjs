// 앱 아이콘 만들기: node scripts/make-icons.mjs  (app/에서)
// 원본: 저장소의 image/log/ssakbonae-logo-1.png (세로형 로고: 위 상자 심벌 + 아래 글자). 원본은 읽기만 한다.
// 결과: public/pwa-192.png, pwa-512.png, pwa-maskable-512.png, apple-touch-icon.png(180), favicon-48.png, favicon.ico
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(here, '../../image/log/ssakbonae-logo-1.png');
const OUT = resolve(here, '../public');
const BG = { r: 0xf7, g: 0xf6, b: 0xf1, alpha: 1 }; // background_color #F7F6F1
const TEXT_TOP = 1100; // 이 줄 아래는 글자(농가 고객·주문… / 싹보내)라서 심벌을 찾을 때 뺀다

/** 글자 위쪽에서 배경과 다른 픽셀이 있는 범위 = 상자 심벌 */
async function symbolBox() {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const ref = [data[0], data[1], data[2]]; // 왼쪽 위 = 배경색
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < TEXT_TOP; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3;
      const diff = Math.abs(data[i] - ref[0]) + Math.abs(data[i + 1] - ref[1]) + Math.abs(data[i + 2] - ref[2]);
      if (diff > 60) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** 정사각형 size 안에 심벌을 scale 비율 크기로 가운데 놓는다 */
async function icon(box, size, scale) {
  const inner = Math.round(size * scale);
  const sym = await sharp(SRC).extract(box).resize(inner, inner, { fit: 'contain', background: BG }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: sym, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** PNG 하나를 담은 .ico (Vista 이후 브라우저·윈도가 읽는다) */
function pngToIco(png, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); // ICO, 1장
  head.writeUInt8(size >= 256 ? 0 : size, 6); head.writeUInt8(size >= 256 ? 0 : size, 7);
  head.writeUInt8(0, 8); head.writeUInt8(0, 9); head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

const box = await symbolBox();
console.log('심벌 범위', box);
const files = {
  'pwa-192.png': await icon(box, 192, 0.86),
  'pwa-512.png': await icon(box, 512, 0.86),
  'pwa-maskable-512.png': await icon(box, 512, 0.62), // 안전 영역(가운데 80% 원) 안에 들어가게
  'apple-touch-icon.png': await icon(box, 180, 0.8),
  'favicon-48.png': await icon(box, 48, 0.94),
};
for (const [name, buf] of Object.entries(files)) writeFileSync(resolve(OUT, name), buf);
writeFileSync(resolve(OUT, 'favicon.ico'), pngToIco(await icon(box, 32, 0.94), 32));
console.log('만든 파일', [...Object.keys(files), 'favicon.ico'].join(', '));
