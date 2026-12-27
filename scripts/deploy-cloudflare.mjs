// CLOUDFLARE YAYINI: siteyi derler, üretim ayarlarını yazar, veritabanı geçişlerini uygular ve yayınlar.
//   node scripts/deploy-cloudflare.mjs            → derle + geçişler + yayınla
//   node scripts/deploy-cloudflare.mjs --no-build → mevcut dist/ ile yayınla
// Önce bir kez: npx wrangler login
// Ayarlar aşağıda (PRODUCTION). Fotoğraf deposu (R2) açık değilse R2_BUCKET boş bırakılır;
// o zaman panelden fotoğraf yükleme kapalı olur, geri kalan her şey çalışır.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PRODUCTION = {
  workerName: "kibele",
  d1Name: "kibele-db",
  d1Id: "224a63b5-f5ec-491b-9bd2-e915cad8b57f",
  r2Bucket: process.env.R2_BUCKET ?? "kibele-media",
  // Alan adları: Cloudflare'de bölge (zone) aktif olunca siteye bağlanır. NO_DOMAIN=1 ile atlanır.
  // ZİYARETÇİ ÖLÇÜMÜ: Google Analytics 4 ölçüm kimliği (G-XXXXXXX) ve Microsoft Clarity proje kimliği.
  // Boşsa çerez çubuğu görünmez ve hiçbir ölçüm scripti yüklenmez. Komut satırından da verilebilir:
  //   GA_MEASUREMENT_ID=G-XXXX CLARITY_PROJECT_ID=abcd node scripts/deploy-cloudflare.mjs
  gaMeasurementId: process.env.GA_MEASUREMENT_ID ?? "G-QP95ELFQZP",
  clarityProjectId: process.env.CLARITY_PROJECT_ID ?? "zw6afju44w",
  // KARTLA ÖDEME (lib/iyzico.js): "sandbox" = iyzico deneme ortamı, yalnızca yönetici hesaplarında açılır;
  // "live" = gerçek ödeme, tüm müşterilerde. Anahtarlar gizli değişkendir: npx wrangler secret put IYZICO_API_KEY / IYZICO_SECRET_KEY
  iyzicoMode: process.env.IYZICO_MODE ?? "sandbox",
  domains: process.env.NO_DOMAIN ? [] : (process.env.DOMAINS || "kibelejewelry.com,www.kibelejewelry.com").split(","),
};

const root = fileURLToPath(new URL("../", import.meta.url));
const wranglerBin = path.join(root, "node_modules/wrangler/bin/wrangler.js");
const configPath = path.join(root, "dist/server/wrangler.json");
const run = (cmd, args) => {
  console.log("\n$ " + [cmd, ...args].join(" "));
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (!process.argv.includes("--no-build")) {
  // Sitede gösterilen küçük fotoğraf kopyaları (public/assets/s, public/assets/m); yalnızca yeni/değişenler üretilir.
  run(process.execPath, ["scripts/make-thumbs.mjs"]);
  run(process.execPath, ["scripts/run-framework.mjs", "build"]);
}

// TARAYICI ÖNBELLEĞİ: fotoğraflar 1 gün tarayıcıda saklanır (sonra 1 hafta arka planda yenilenir).
// Aynı adla değiştirilen bir fotoğraf ziyaretçide en geç 1 gün sonra yenilenir.
const headersPath = path.join(root, "dist/client/_headers");
const assetCache = "\n/assets/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n";
const headers = fs.existsSync(headersPath) ? fs.readFileSync(headersPath, "utf8") : "";
if (!headers.includes("/assets/*")) fs.writeFileSync(headersPath, headers + assetCache);

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
config.name = config.topLevelName = PRODUCTION.workerName;
config.d1_databases = [
  {
    binding: "DB",
    database_name: PRODUCTION.d1Name,
    database_id: PRODUCTION.d1Id,
    migrations_dir: path.relative(path.dirname(configPath), path.join(root, "drizzle")),
  },
];
config.r2_buckets = PRODUCTION.r2Bucket ? [{ binding: "BUCKET", bucket_name: PRODUCTION.r2Bucket }] : [];
config.vars = {
  ...config.vars,
  GA_MEASUREMENT_ID: PRODUCTION.gaMeasurementId,
  CLARITY_PROJECT_ID: PRODUCTION.clarityProjectId,
  IYZICO_MODE: PRODUCTION.iyzicoMode,
};
config.keep_vars = true; // panelden eklenmiş başka değişkenler silinmesin
config.workers_dev = true;
config.routes = PRODUCTION.domains.map((pattern) => ({ pattern, custom_domain: true }));
fs.writeFileSync(configPath, JSON.stringify(config));
console.log(`Ayarlar yazıldı: worker=${config.name}, d1=${PRODUCTION.d1Name}, r2=${PRODUCTION.r2Bucket || "(yok)"}, ga=${PRODUCTION.gaMeasurementId || "(yok)"}, clarity=${PRODUCTION.clarityProjectId || "(yok)"}, iyzico=${PRODUCTION.iyzicoMode}`);

run(process.execPath, [wranglerBin, "d1", "migrations", "apply", "DB", "--remote", "--config", configPath]);
run(process.execPath, [wranglerBin, "deploy", "--config", configPath]);
