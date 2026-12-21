// KÜÇÜK FOTOĞRAFLAR: public/assets içindeki her ürün fotoğrafının sitede gösterilen küçük kopyalarını üretir.
//   public/assets/s/  → 720 px  (ürün kartları, şeritler, sepet, küçük resimler)
//   public/assets/m/  → 1600 px (ürün sayfasındaki büyük fotoğraf)
// Dosya adı aynı kalır; yalnızca .png → .webp olur (.jpg, .jpg olarak küçülür). Böylece "-ring-", "-white." ve
// "-gold-fit.jpg" gibi adlara bakan kurallar bozulmaz. Asıl fotoğraflara dokunulmaz.
// Yalnızca yeni ya da değişmiş fotoğraflar işlenir. Elle çalıştırma: node scripts/make-thumbs.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const assets = path.join(root, "public/assets");
const SIZES = [
  { dir: "s", width: 720, quality: 80 },
  { dir: "m", width: 1600, quality: 84 },
];

// sharp projenin pnpm deposunda bulunur (başka paketlerin bağımlılığı olarak).
function loadSharp() {
  const require = createRequire(import.meta.url);
  try {
    return require("sharp");
  } catch {}
  const store = path.join(root, "node_modules/.pnpm");
  const dir = fs.existsSync(store) && fs.readdirSync(store).find((d) => d.startsWith("sharp@"));
  if (dir) return require(path.join(store, dir, "node_modules/sharp"));
  throw new Error("sharp bulunamadı (node_modules/.pnpm/sharp@*)");
}
const sharp = loadSharp();

// .png → .webp; .jpg/.jpeg aynı uzantıyla kalır. public/app.js içindeki sizedImage() ile aynı kural.
const outName = (file) => file.replace(/\.png$/i, ".webp");

// Alt klasörler (ör. assets/br) dahil; küçük kopya klasörleri (s, m) atlanır.
const files = fs
  .readdirSync(assets, { recursive: true })
  .map((f) => f.split(path.sep).join("/"))
  .filter((f) => /\.(png|jpe?g)$/i.test(f) && !SIZES.some(({ dir }) => f.startsWith(dir + "/")));
let made = 0;
for (const file of files) {
  const src = path.join(assets, file);
  const srcTime = fs.statSync(src).mtimeMs;
  for (const { dir, width, quality } of SIZES) {
    const dst = path.join(assets, dir, outName(file));
    if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= srcTime) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const img = sharp(src).rotate().resize({ width, height: width, fit: "inside", withoutEnlargement: true });
    await (/\.png$/i.test(file) ? img.webp({ quality, effort: 5 }) : img.jpeg({ quality, mozjpeg: true })).toFile(dst);
    made++;
  }
}
// Asıl fotoğrafı silinmiş küçük kopyalar temizlenir.
const wanted = new Set(files.map(outName));
for (const { dir } of SIZES) {
  for (const f of fs.readdirSync(path.join(assets, dir), { recursive: true })) {
    const name = f.split(path.sep).join("/"), full = path.join(assets, dir, f);
    if (fs.statSync(full).isFile() && !wanted.has(name)) fs.rmSync(full);
  }
}
console.log(`Küçük fotoğraflar: ${files.length} fotoğraf, ${made} yeni kopya üretildi.`);
