// KOLYE ÇİZGİSİ: kolye ucunun alt kenarı 1122x1402 karede %78'de, yatay ortada; zincir kesilmez.
//   node scripts/necklace-line.mjs kaynak.png public/assets/<ad>-line.jpg [kaynak2 hedef2 ...]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const store = path.join(root, "node_modules/.pnpm");
const sharp = require(path.join(store, fs.readdirSync(store).find((d) => d.startsWith("sharp@")), "node_modules/sharp"));
const W = 1122, H = 1402, LINE = Math.round(0.78 * H);
const args = process.argv.slice(2);
for (let k = 0; k < args.length; k += 2) {
  const [src, dst] = [args[k], args[k + 1]];
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (x, y, c) => data[(y * w + x) * 3 + c];
  const bg = [0, 1, 2].map((c) => Math.round((px(2, 2, c) + px(w - 3, 2, c) + px(2, h - 3, c) + px(w - 3, h - 3, c)) / 4));
  // En alttaki takı satırı ve kolye ucunun yatay ortası (alt %40'taki takı pikselleri).
  let bottom = 0, xs = 0, n = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.max(...[0, 1, 2].map((c) => Math.abs(px(x, y, c) - bg[c])));
      if (d > 30) {
        bottom = Math.max(bottom, y);
        if (y > h * 0.6) { xs += x; n++; }
      }
    }
  // Zincir kesilmez: fotoğraf, kolye ucu %78 çizgisine gelecek kadar ölçeklenir ve üst kenardan başlar
  // (zincir yine üst kenara ulaşır). Dar kalırsa yanlar zemin rengiyle doldurulur, genişse yanlardan kırpılır.
  const scale = LINE / bottom;
  const sw = Math.round(w * scale), sh = Math.round(h * scale);
  const cx = (xs / n) * scale;
  const left = Math.round(W / 2 - cx);
  const scaled = await sharp(src).removeAlpha().resize(sw, sh).toBuffer();
  const cropLeft = Math.max(0, -left), visW = Math.min(sw - cropLeft, W - Math.max(0, left)), visH = Math.min(sh, H);
  const piece = await sharp(scaled).extract({ left: cropLeft, top: 0, width: visW, height: visH }).toBuffer();
  await sharp({ create: { width: W, height: H, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } } })
    .composite([{ input: piece, left: Math.max(0, left), top: 0 }])
    .jpeg({ quality: 95 })
    .toFile(dst);
  console.log(dst, "kaynak zemin", bg, "kolye ucu", bottom, "/", h);
}
