/* KİBELE — Ürün ve fotoğraf API hizmeti
 * GET /api/catalog: Vitrinde yayınlanan ürünler
 * GET /api/admin/catalog: Yönetici kataloğu (taslaklar dahil)
 * POST/PUT/DELETE /api/admin/products: Ürün ekleme/düzenleme/silme
 * POST /api/admin/uploads: Fotoğraf yükleme
 * PATCH /api/admin/settings: Ana sayfa görseli
 * Kalıcı tablo yapıları: db/schema.ts
 */
import { seedProducts } from "./seed.js";
const OWNER_EMAIL = "byrmerc@gmail.com";
const LOCAL_DEV_USER_ID = "local_seedy";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const CATEGORIES = ["Rings", "Necklaces", "Earrings", "Bracelets"];
const MATERIALS = ["Gold", "Silver", "Gemstone"];
// Kaplama: ana madenden ayrı tutulur (altın kaplama gümüş, "Altın" ürünlerle karışmasın).
const PLATINGS = ["", "gold", "rose", "rhodium"];
const MAX_IMAGE = 5 * 1024 * 1024;
const now = () => new Date().toISOString();
// DÖVİZ KURU: Ana fiyat ₺'dir; diğer para birimleri güncel kurla hesaplanır (Avrupa Merkez Bankası verisi).
// Vitrin dili para birimini belirler (public/app.js: LANGUAGE_CURRENCY). Kur 6 saatte bir yenilenir ve
// store_settings tablosunda "fx_rates" anahtarıyla saklanır.
const FX_CURRENCIES = ["EUR", "USD", "PLN", "CZK", "HUF", "RON", "SEK", "JPY", "KRW", "THB", "CNY", "HKD"];
const FX_URL = "https://api.frankfurter.dev/v1/latest?base=TRY&symbols=" + FX_CURRENCIES.join(",");
const FX_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function db(env) {
  if (!env.DB) throw new ApiError("Ürün veritabanı kullanılamıyor.", 503);
  return env.DB;
}
function requireOrigin(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError("Bu kaynaktan işlem yapılamaz.", 403);
  const site = request.headers.get("Sec-Fetch-Site");
  if (site === "cross-site") throw new ApiError("Bu kaynaktan işlem yapılamaz.", 403);
}
// YETKİ: Doğrulanmış hesap, ardından kalıcı yönetici kimliği.
export async function authorize(request, env) {
  const id = request.headers.get("oai-authenticated-user-id");
  const email = request.headers.get("oai-authenticated-user-email");
  if (!id) throw new ApiError("Yönetim paneli için hesabınızla giriş yapın.", 401);
  // YEREL GELİŞTİRME: localhost'taki deneme girişi (build/sites-vite-plugin.ts) yönetici sayılır.
  // Yayındaki sitede adres localhost olmadığı için bu kural orada hiçbir zaman çalışmaz.
  if (id === LOCAL_DEV_USER_ID && LOCAL_HOSTS.has(new URL(request.url).hostname)) return id;
  const member = await db(env)
    .prepare("SELECT user_id FROM admin_members WHERE user_id = ?")
    .bind(id)
    .first();
  if (member) return id;
  // Bootstrap only the verified owner, then use the stable Site user ID.
  const exists = await db(env).prepare("SELECT user_id FROM admin_members LIMIT 1").first();
  if (!exists && email?.toLowerCase() === OWNER_EMAIL) {
    await db(env)
      .prepare("INSERT OR IGNORE INTO admin_members (user_id,created_at) VALUES (?,?)")
      .bind(id, now())
      .run();
    const allowed = await db(env)
      .prepare("SELECT user_id FROM admin_members WHERE user_id = ?")
      .bind(id)
      .first();
    if (allowed) return id;
  }
  throw new ApiError("Bu hesap ürün yönetimi için yetkili değil.", 403);
}
// VERİ DÖNÜŞÜMÜ: Veritabanındaki kuruş tutarlarını EUR ve TL fiyatına çevirir.
function productFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    detail: row.description,
    category: row.category,
    material: row.material,
    stone: row.stone,
    series: row.series || "",
    price: row.price_cents / 100,
    // Türkçe vitrin alanları; boşsa vitrin İngilizce alanı / EUR fiyatını gösterir.
    nameTr: row.name_tr || "",
    descriptionTr: row.description_tr || "",
    stoneTr: row.stone_tr || "",
    plating: row.plating || "",
    weight: row.weight || "",
    priceTry: (row.price_try_cents || 0) / 100,
    stock: row.stock,
    active: !!row.active,
    images: JSON.parse(row.images),
    image: JSON.parse(row.images)[0],
    tag: row.tag,
    updatedAt: row.updated_at,
  };
}
function demoProducts() {
  return seedProducts.map((p) => ({
    ...p,
    description: p.detail,
    images: p.images || [p.image],
    stock: p.stock ?? 10,
    active: p.active !== false,
    stone: p.stone || "",
    series: p.series || "",
    nameTr: p.nameTr || "",
    descriptionTr: p.descriptionTr || "",
    stoneTr: p.stoneTr || "",
    plating: p.plating || "",
    weight: p.weight || "",
    priceTry: p.priceTry || 0,
  }));
}
async function initialized(env) {
  return !!(await db(env)
    .prepare("SELECT value FROM store_settings WHERE key = ?")
    .bind("catalog_initialized")
    .first());
}
async function settings(env) {
  const rows = await db(env)
    .prepare("SELECT key,value FROM store_settings WHERE key NOT IN (?,?)")
    .bind("catalog_initialized", "fx_rates")
    .all();
  return Object.fromEntries(rows.results.map((r) => [r.key, r.value]));
}
// 1 ₺'nin karşılıkları: { EUR, USD, PLN, …, date, fetchedAt }. Servise ulaşılamazsa son kayıtlı kur kullanılır.
export async function exchangeRates(env) {
  const row = await db(env).prepare("SELECT value FROM store_settings WHERE key = ?").bind("fx_rates").first();
  let cached = null;
  try {
    cached = row ? JSON.parse(row.value) : null;
  } catch {}
  const complete = cached && FX_CURRENCIES.every((code) => cached[code] > 0);
  if (complete && Date.now() - Date.parse(cached.fetchedAt) < FX_MAX_AGE_MS) return cached;
  try {
    const res = await fetch(FX_URL, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const fresh = { date: String(data?.date || ""), fetchedAt: now() };
    for (const code of FX_CURRENCIES) {
      const rate = Number(data?.rates?.[code]);
      if (rate > 0) fresh[code] = rate;
    }
    if (!(fresh.EUR > 0 && fresh.USD > 0)) throw new Error("Geçersiz kur verisi");
    await db(env)
      .prepare(
        "INSERT INTO store_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      )
      .bind("fx_rates", JSON.stringify(fresh))
      .run();
    return fresh;
  } catch (e) {
    console.error("Exchange rate refresh failed:", e?.message);
    return cached;
  }
}
async function catalog(env, admin = false) {
  const init = await initialized(env);
  const rates = await exchangeRates(env);
  if (!init)
    return { products: demoProducts(), settings: await settings(env), initialized: false, rates };
  const rows = await db(env)
    .prepare("SELECT * FROM products" + (admin ? "" : " WHERE active = 1") + " ORDER BY id DESC")
    .all();
  return {
    products: rows.results.map(productFromRow),
    settings: await settings(env),
    initialized: true,
    rates,
  };
}
// İLK KATALOG: Örnek verileri yalnızca ilk yönetim işleminde kaydeder.
export async function seed(env, includeExamples = true) {
  if (await initialized(env)) return;
  const ops = [];
  if (includeExamples)
    for (const p of seedProducts)
      ops.push(
        db(env)
          .prepare(
            "INSERT OR IGNORE INTO products (id,name,description,category,material,stone,price_cents,stock,active,images,tag,updated_at,series,name_tr,description_tr,stone_tr,price_try_cents,plating,weight) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(
            p.id,
            p.name,
            p.detail,
            p.category,
            p.material,
            p.stone || "",
            Math.round(p.price * 100),
            p.stock ?? 10,
            p.active === false ? 0 : 1,
            JSON.stringify(p.images || [p.image]),
            p.tag,
            now(),
            p.series || "",
            p.nameTr || "",
            p.descriptionTr || "",
            p.stoneTr || "",
            Math.round((p.priceTry || 0) * 100),
            p.plating || "",
            p.weight || "",
          ),
      );
  ops.push(
    db(env)
      .prepare("INSERT OR IGNORE INTO store_settings (key,value) VALUES (?,?)")
      .bind("catalog_initialized", "true"),
  );
  await db(env).batch(ops);
}
async function validImage(url, env) {
  if (typeof url !== "string") return false;
  if (/^\/?assets\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/.test(url)) return true;
  const m = url.match(/^\/api\/media\/([a-f0-9-]{36})$/);
  return !!(
    m && (await db(env).prepare("SELECT id FROM image_files WHERE id = ?").bind(m[1]).first())
  );
}
// DOĞRULAMA: Güvenilmeyen form girdilerini kayıttan önce kontrol eder.
async function validateProduct(body, env) {
  const series = body?.series || "";
  if (!["", "cappadocia", "balloon", "turkish-eye", "men"].includes(series))
    throw new ApiError("Geçersiz koleksiyon.");
  if (typeof body !== "object" || !body) throw new ApiError("Ürün bilgileri geçersiz.");
  const name = String(body.name || "").trim(),
    description = String(body.description || "").trim(),
    stone = String(body.stone || "").trim(),
    tag = String(body.tag || "").trim(),
    nameTr = String(body.nameTr || "").trim(),
    descriptionTr = String(body.descriptionTr || "").trim(),
    stoneTr = String(body.stoneTr || "").trim(),
    weight = String(body.weight ?? "").trim(),
    priceTry = body.priceTry ?? 0;
  if (!name || name.length > 120) throw new ApiError("Ürün adı 1–120 karakter olmalı.");
  if (description.length > 5000 || stone.length > 100 || tag.length > 60)
    throw new ApiError("Açıklama veya etiket çok uzun.");
  if (nameTr.length > 120 || descriptionTr.length > 5000 || stoneTr.length > 100)
    throw new ApiError("Türkçe ad, açıklama veya taş çok uzun.");
  if (!CATEGORIES.includes(body.category) || !MATERIALS.includes(body.material))
    throw new ApiError("Kategori veya materyal geçersiz.");
  if (weight.length > 30) throw new ApiError("Ürün ağırlığı çok uzun.");
  const plating = body.plating || "";
  if (!PLATINGS.includes(plating)) throw new ApiError("Kaplama geçersiz.");
  // Ana fiyat ₺: kur varsa € fiyatı ₺'den hesaplanıp saklanır (kur alınamazsa gönderilen € kullanılır).
  if (typeof priceTry !== "number" || !Number.isFinite(priceTry) || priceTry < 0 || priceTry > 100000000)
    throw new ApiError("Geçerli bir ₺ fiyatı girin.");
  const rates = priceTry > 0 ? await exchangeRates(env) : null;
  const price = priceTry > 0 && rates?.EUR ? Math.max(1, Math.round(priceTry * rates.EUR)) : body.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0.01 || price > 1000000)
    throw new ApiError("Geçerli bir ₺ fiyatı girin.");
  if (!Number.isSafeInteger(body.stock) || body.stock < 0 || body.stock > 1000000)
    throw new ApiError("Stok sıfır veya pozitif tam sayı olmalı.");
  if (typeof body.active !== "boolean") throw new ApiError("Ürün yayın durumu geçersiz.");
  if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > 8)
    throw new ApiError("Ürün için 1–8 fotoğraf seçin.");
  for (const image of body.images)
    if (!(await validImage(image, env))) throw new ApiError("Geçersiz ürün fotoğrafı.");
  return {
    name,
    description,
    stone,
    tag,
    category: body.category,
    material: body.material,
    series,
    priceCents: Math.round(price * 100),
    nameTr,
    descriptionTr,
    stoneTr,
    priceTryCents: Math.round(priceTry * 100),
    plating,
    weight,
    stock: body.stock,
    active: body.active ? 1 : 0,
    images: JSON.stringify(body.images),
  };
}
async function bodyJson(request) {
  const raw = await request.text();
  if (raw.length > 40000) throw new ApiError("İstek çok büyük.", 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError("Geçersiz veri biçimi.");
  }
}
function imageType(bytes) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes.slice(0, 8).every((v, i) => v === [137, 80, 78, 71, 13, 10, 26, 10][i]))
    return "image/png";
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}
// İSTEK YÖNLENDİRME: Her yazma işleminden önce yetki kontrolü yapılır.
export async function handleCatalog(request, env) {
  try {
    const path = new URL(request.url).pathname,
      method = request.method;
    if (method === "GET" && path === "/api/catalog") return json(await catalog(env));
    const media = path.match(/^\/api\/media\/([a-f0-9-]{36})$/);
    if (method === "GET" && media) {
      const file = await db(env)
        .prepare("SELECT mime FROM image_files WHERE id = ?")
        .bind(media[1])
        .first();
      if (!file || !env.BUCKET) throw new ApiError("Fotoğraf bulunamadı.", 404);
      const obj = await env.BUCKET.get(media[1]);
      if (!obj) throw new ApiError("Fotoğraf bulunamadı.", 404);
      return new Response(obj.body, {
        headers: {
          "Content-Type": file.mime,
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (!path.startsWith("/api/admin/")) throw new ApiError("Sayfa bulunamadı.", 404);
    if (method !== "GET") requireOrigin(request);
    await authorize(request, env);
    if (method === "GET" && path === "/api/admin/catalog") return json(await catalog(env, true));
    if (method === "POST" && path === "/api/admin/initialize") {
      await seed(env);
      return json(await catalog(env, true));
    }
    if (method === "POST" && path === "/api/admin/uploads") {
      if (!env.BUCKET) throw new ApiError("Fotoğraf depolaması hazır değil.", 503);
      if (Number(request.headers.get("Content-Length")) > MAX_IMAGE + 100000)
        throw new ApiError("Fotoğraf en fazla 5 MB olabilir.", 413);
      const form = await request.formData(),
        file = form.get("file");
      if (!file || typeof file === "string" || file.size < 12 || file.size > MAX_IMAGE)
        throw new ApiError("5 MB altında JPG, PNG veya WebP fotoğraf seçin.");
      const bytes = new Uint8Array(await file.arrayBuffer()),
        mime = imageType(bytes);
      if (!mime) throw new ApiError("Dosya geçerli JPG, PNG veya WebP değil.");
      const id = crypto.randomUUID();
      await env.BUCKET.put(id, bytes, { httpMetadata: { contentType: mime } });
      try {
        await db(env)
          .prepare("INSERT INTO image_files (id,mime,size,created_at) VALUES (?,?,?,?)")
          .bind(id, mime, bytes.length, now())
          .run();
      } catch (e) {
        await env.BUCKET.delete(id);
        throw e;
      }
      return json({ url: "/api/media/" + id }, 201);
    }
    if (method === "PATCH" && path === "/api/admin/settings") {
      const body = await bodyJson(request);
      if (!(await validImage(body.heroImage, env)))
        throw new ApiError("Geçerli bir açılış fotoğrafı seçin.");
      await db(env)
        .prepare(
          "INSERT INTO store_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        )
        .bind("heroImage", body.heroImage)
        .run();
      return json({ saved: true });
    }
    const match = path.match(/^\/api\/admin\/products(?:\/(\d+))?$/);
    if (match && (method === "POST" || method === "PUT")) {
      const data = await validateProduct(await bodyJson(request), env);
      await seed(env);
      const vals = [
        data.name,
        data.description,
        data.category,
        data.material,
        data.stone,
        data.priceCents,
        data.stock,
        data.active,
        data.images,
        data.tag,
        now(),
        data.series,
        data.nameTr,
        data.descriptionTr,
        data.stoneTr,
        data.priceTryCents,
        data.plating,
        data.weight,
      ];
      if (method === "PUT") {
        if (!match[1]) throw new ApiError("Ürün numarası gerekli.");
        const result = await db(env)
          .prepare(
            "UPDATE products SET name=?,description=?,category=?,material=?,stone=?,price_cents=?,stock=?,active=?,images=?,tag=?,updated_at=?,series=?,name_tr=?,description_tr=?,stone_tr=?,price_try_cents=?,plating=?,weight=? WHERE id=?",
          )
          .bind(...vals, Number(match[1]))
          .run();
        if (!result.meta.changes) throw new ApiError("Ürün bulunamadı.", 404);
      } else {
        if (match[1]) throw new ApiError("Geçersiz adres.");
        await db(env)
          .prepare(
            "INSERT INTO products (name,description,category,material,stone,price_cents,stock,active,images,tag,updated_at,series,name_tr,description_tr,stone_tr,price_try_cents,plating,weight) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(...vals)
          .run();
      }
      return json(await catalog(env, true), method === "POST" ? 201 : 200);
    }
    if (match && method === "DELETE" && match[1]) {
      await seed(env);
      const result = await db(env)
        .prepare("DELETE FROM products WHERE id=?")
        .bind(Number(match[1]))
        .run();
      if (!result.meta.changes) throw new ApiError("Ürün bulunamadı.", 404);
      return json({ deleted: true });
    }
    throw new ApiError("İşlem bulunamadı.", 404);
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status);
    console.error("Catalog operation failed:", e?.message);
    return json({ error: "İşlem tamamlanamadı. Lütfen tekrar deneyin." }, 500);
  }
}

export async function canManageCatalog(request, env) {
  try {
    await authorize(request, env);
    return true;
  } catch {
    return false;
  }
}
