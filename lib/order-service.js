/* KİBELE — Sipariş ve satış API hizmeti
 * POST  /api/orders              Oturum açmış üyenin sitedeki siparişi: "Ödeme bekliyor" (new) olarak kaydedilir; stok yalnızca kontrol edilir, düşülmez
 * ÖDEME KURALI: Ödemesi alınmamış sipariş satış sayılmaz. Yönetici "Ödendi · Onaylandı" (confirmed) ya da "Kargoda" (shipped)
 *               seçince stok düşülür ve satış olur; buradan "İptal" ya da "Ödeme bekliyor"a dönünce stok geri eklenir.
 * GET   /api/orders/mine         Oturumdaki üyenin siparişleri
 * GET   /api/admin/orders        Tüm siparişler ve satışlar (yönetici)
 * PATCH /api/admin/orders/:id    Sipariş durumu; ödendi/kargoda olunca stok düşer, iptal olunca stok geri eklenir (yönetici)
 * POST  /api/admin/sales         Site dışı satış kaydı (mağaza, Instagram vb.): stok düşülür (yönetici)
 * KARTLA ÖDEME (lib/iyzico.js): iyzico anahtarları tanımlıysa POST /api/orders iyzico ödeme sayfası adresini de döner;
 *   POST /api/orders/iyzico/callback ödeme sonucunu iyzico'dan doğrular, başarılıysa sipariş "Ödendi · Onaylandı" olur ve stok düşer.
 *   GET  /api/orders/payment       Oturumdaki üye için kartla ödeme açık mı ({ online })
 * Anahtar yoksa siparişin ödemesi mağaza sahibi tarafından takip edilir.
 * Kalıcı tablo yapısı: db/schema.ts (orders)
 */
import { authorize, seed, exchangeRates, isAdminEmail } from "./catalog-service.js";
import { iyzicoReady, iyzicoMode, startPayment, paymentResult } from "./iyzico.js";
import { getMember } from "./member-service.js";

const STATUSES = ["new", "confirmed", "shipped", "cancelled"];
// Satış sayılan (ödemesi alınmış) durumlar; yalnızca bunlarda ürünler stoktan düşülmüş olur.
const PAID = ["confirmed", "shipped"];
const CURRENCIES = ["TRY", "EUR", "USD", "PLN", "CZK", "HUF", "RON", "SEK", "JPY", "KRW", "THB", "CNY", "HKD"];
const MAX_LINES = 20;
const MAX_QTY = 20;
const now = () => new Date().toISOString();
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
  if (!env.DB) throw new ApiError("Sipariş veritabanı kullanılamıyor.", 503);
  return env.DB;
}
function requireOrigin(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError("Bu kaynaktan işlem yapılamaz.", 403);
  if (request.headers.get("Sec-Fetch-Site") === "cross-site")
    throw new ApiError("Bu kaynaktan işlem yapılamaz.", 403);
}
async function bodyJson(request) {
  const raw = await request.text();
  if (raw.length > 20000) throw new ApiError("İstek çok büyük.", 413);
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Error();
    return body;
  } catch {
    throw new ApiError("Geçersiz veri biçimi.");
  }
}
const text = (value, max) => String(value ?? "").trim().slice(0, max);
// FİYAT: Ana fiyat ₺; diğer para birimleri vitrindekiyle aynı kuralla hesaplanır (tam sayıya yuvarlanır).
function unitTry(product, rates) {
  if (product.price_try_cents > 0) return product.price_try_cents / 100;
  return rates?.EUR ? Math.round((product.price_cents / 100 / rates.EUR) * 100) / 100 : 0;
}
function unitIn(tl, currency, rates) {
  if (currency === "TRY") return tl;
  return Math.max(1, Math.round(tl * rates[currency]));
}
// KAPLAMA FARKI: Gümüş ürünün Altın veya Rose kaplaması ₺2.000 ($20) fazladır; diğer para birimlerinde ₺2.000 kurla çevrilir.
// Vitrindeki hesapla aynıdır (public/app.js "KAPLAMA FARKI"). Renk gönderilmezse ürünün kendi kaplaması esas alınır.
const PLATING_EXTRA_TRY = 2000,
  PLATING_EXTRA_USD = 20;
function platingTone(product, color) {
  if (product.material !== "Silver") return "";
  const tone = ["silver", "gold", "rose"].includes(color) ? color : product.plating === "gold" || product.plating === "rose" ? product.plating : "silver";
  return tone === "gold" || tone === "rose" ? tone : "";
}
function platingExtraIn(currency, rates) {
  if (currency === "TRY") return PLATING_EXTRA_TRY;
  if (currency === "USD") return PLATING_EXTRA_USD;
  return Math.max(1, Math.round(PLATING_EXTRA_TRY * rates[currency]));
}
function orderFromRow(row) {
  let items = [];
  try {
    items = JSON.parse(row.items);
  } catch {}
  return {
    id: row.id,
    channel: row.channel,
    status: row.status,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    city: row.city,
    postalCode: row.postal_code,
    country: row.country,
    note: row.note,
    paymentRef: row.payment_ref || "",
    items,
    currency: row.currency,
    total: row.total_cents / 100,
    totalTry: row.total_try_cents / 100,
    createdAt: row.created_at,
  };
}
// STOK: Her ürün için "stok yeterliyse düş" güncellemesi tek seferde çalışır. Biri yetmezse
// düşülen diğerleri geri eklenir ve sipariş alınmaz; böylece stok hiçbir zaman eksiye inmez.
async function takeStock(env, lines, { activeOnly }) {
  const time = now();
  const results = await db(env).batch(
    lines.map((line) =>
      db(env)
        .prepare(
          `UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ? AND stock >= ?${activeOnly ? " AND active = 1" : ""}`,
        )
        .bind(line.qty, time, line.productId, line.qty),
    ),
  );
  const failed = lines.filter((_, i) => !results[i].meta.changes);
  if (failed.length) {
    const taken = lines.filter((_, i) => results[i].meta.changes);
    if (taken.length) await returnStock(env, taken);
    throw new ApiError(
      `Yeterli stok yok: ${failed.map((l) => l.name).join(", ")}. Lütfen sepetinizi güncelleyin.`,
      409,
    );
  }
}
// Sipariş anında stok düşülmez; yalnızca istenen adet şu an stokta var mı diye bakılır.
async function checkStock(env, lines) {
  const failed = [];
  for (const line of lines) {
    const row = await db(env).prepare("SELECT stock FROM products WHERE id = ? AND active = 1").bind(line.productId).first();
    if (!row || row.stock < line.qty) failed.push(line);
  }
  if (failed.length)
    throw new ApiError(`Yeterli stok yok: ${failed.map((l) => l.name).join(", ")}. Lütfen sepetinizi güncelleyin.`, 409);
}
// Kayıtlı siparişin stok satırları (aynı ürün birleştirilir; hediye kutusu satırı stok tutmaz).
function stockLinesOf(row) {
  const lines = new Map();
  for (const item of orderFromRow(row).items) {
    if (!(item.productId > 0)) continue;
    const line = lines.get(item.productId) || { productId: item.productId, name: item.name, qty: 0 };
    line.qty += item.qty;
    lines.set(item.productId, line);
  }
  return [...lines.values()];
}
async function returnStock(env, lines) {
  const time = now();
  await db(env).batch(
    lines.map((line) =>
      db(env)
        .prepare("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?")
        .bind(line.qty, time, line.productId),
    ),
  );
}
// Sepet satırlarını doğrular, aynı ürünün satırlarını stok için birleştirir ve fiyatları sunucuda hesaplar.
async function priceLines(env, rawItems, currency) {
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > MAX_LINES)
    throw new ApiError("Sepetiniz boş veya geçersiz.");
  const rates = currency === "TRY" ? await exchangeRates(env).catch(() => null) : await exchangeRates(env);
  if (currency !== "TRY" && !(rates?.[currency] > 0)) currency = "TRY";
  const items = [];
  const perProduct = new Map();
  for (const raw of rawItems) {
    // Hediyeni Tasarla kutusu: katalogda ürün değildir, stok düşülmez; fiyatı mağaza sahibi sonradan bildirir.
    if (raw?.gift) {
      const g = raw.gift,
        qty = Number(raw.qty);
      const charms = Array.isArray(g.charms) ? g.charms.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0) : [];
      if (!charms.length || charms.length > 5 || !Number.isInteger(qty) || qty < 1 || qty > 5)
        throw new ApiError("Hediye kutusu tasarımı geçersiz.");
      items.push({
        productId: 0,
        name: "Hediyeni Tasarla · KİBELE hediye kutusu",
        size: text(g.label, 400) || "Uçlar: " + charms.join(", "),
        gift: { charms, length: Number(g.length) || 45, metal: text(g.metal, 20), message: text(g.message, 160) },
        qty,
        unitPriceTry: 0,
        unitPrice: 0,
      });
      continue;
    }
    const productId = Number(raw?.id),
      qty = Number(raw?.qty);
    if (!Number.isSafeInteger(productId) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY)
      throw new ApiError("Sepetinizde geçersiz bir ürün var.");
    const product = await db(env).prepare("SELECT * FROM products WHERE id = ?").bind(productId).first();
    if (!product || !product.active) throw new ApiError("Sepetinizdeki bir ürün artık satışta değil.", 409);
    const tl = unitTry(product, rates);
    if (!(tl > 0)) throw new ApiError("Ürün fiyatı hesaplanamadı. Lütfen daha sonra tekrar deneyin.", 503);
    const plated = platingTone(product, raw?.color);
    items.push({
      productId,
      name: product.name_tr || product.name,
      size: text(raw?.size, 40),
      qty,
      unitPriceTry: tl + (plated ? PLATING_EXTRA_TRY : 0),
      unitPrice: unitIn(tl, currency, rates) + (plated ? platingExtraIn(currency, rates) : 0),
    });
    const line = perProduct.get(productId) || { productId, name: product.name_tr || product.name, qty: 0 };
    line.qty += qty;
    perProduct.set(productId, line);
  }
  const totalTry = items.reduce((a, x) => a + x.unitPriceTry * x.qty, 0);
  const total = items.reduce((a, x) => a + x.unitPrice * x.qty, 0);
  return { items, stockLines: [...perProduct.values()], currency, total, totalTry };
}
async function insertOrder(env, order) {
  const time = now();
  const result = await db(env)
    .prepare(
      "INSERT INTO orders (channel,status,member_id,customer_name,email,phone,address,city,postal_code,country,note,items,currency,total_cents,total_try_cents,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(
      order.channel,
      order.status || "new",
      order.memberId ?? null,
      order.customerName || "",
      order.email || "",
      order.phone || "",
      order.address || "",
      order.city || "",
      order.postalCode || "",
      order.country || "",
      order.note || "",
      JSON.stringify(order.items),
      order.currency,
      Math.round(order.total * 100),
      Math.round(order.totalTry * 100),
      time,
      time,
    )
    .run();
  return result.meta.last_row_id;
}
// DURUM DEĞİŞİMİ: Ödeme alındı (ödendi/kargoda) olunca stok düşer, ödenmemiş ya da iptale dönünce geri eklenir.
async function changeStatus(env, row, status, extra = {}) {
  if (row.status === status) return false;
  const lines = stockLinesOf(row);
  const wasPaid = PAID.includes(row.status), nowPaid = PAID.includes(status);
  // Ödeme alındı: ürünler şimdi stoktan düşülür (stok yetmezse durum değişmez).
  if (!wasPaid && nowPaid && lines.length) await takeStock(env, lines, { activeOnly: false });
  // Durum yalnızca hâlâ eski durumdaysa değişir; aynı anda iki işlem stoku iki kez değiştirmez.
  const updated = await db(env)
    .prepare("UPDATE orders SET status = ?, payment_ref = COALESCE(?, payment_ref), note = COALESCE(?, note), updated_at = ? WHERE id = ? AND status = ?")
    .bind(status, extra.paymentRef ?? null, extra.note ?? null, now(), row.id, row.status)
    .run();
  if (!updated.meta.changes) {
    if (!wasPaid && nowPaid && lines.length) await returnStock(env, lines);
    return false;
  }
  if (wasPaid && !nowPaid && lines.length) await returnStock(env, lines);
  return true;
}
// Kartla ödeme bu üyede açık mı: anahtarlar tanımlı ve canlı modda herkes; deneme (sandbox) modunda yalnızca yöneticiler.
const onlinePayment = (env, member) =>
  Boolean(member) && iyzicoReady(env) && (iyzicoMode(env) === "live" || isAdminEmail(env, member.email));
// iyzico DÖNÜŞÜ: Ödeme iyzico'dan sorgulanır; tutar, sipariş numarası ve para birimi tutarsa sipariş ödendi olur.
async function iyzicoCallback(request, env) {
  const url = new URL(request.url);
  const orderId = Number(url.searchParams.get("order"));
  const back = (state) =>
    new Response(null, { status: 303, headers: { Location: `/cart?payment=${state}&order=${orderId || ""}`, "Cache-Control": "no-store" } });
  if (!Number.isSafeInteger(orderId) || orderId < 1 || !iyzicoReady(env)) return back("fail");
  const form = await request.formData().catch(() => null);
  const token = String(form?.get("token") || "");
  if (!/^[\w-]{8,200}$/.test(token)) return back("fail");
  const row = await db(env).prepare("SELECT * FROM orders WHERE id = ? AND channel = 'web'").bind(orderId).first();
  if (!row) return back("fail");
  if (PAID.includes(row.status)) return back("ok"); // aynı dönüş ikinci kez geldi
  const result = await paymentResult(env, token, orderId);
  const expected = row.total_try_cents / 100;
  const ok = result.paid && result.basketId === String(orderId) && result.currency === "TRY" && result.price >= expected - 0.01;
  if (!ok) {
    if (row.status === "new" && !row.payment_ref)
      await changeStatus(env, row, "cancelled", { note: [row.note, "Kartla ödeme tamamlanmadı (iyzico)"].filter(Boolean).join(" · ") });
    return back("fail");
  }
  const ref = "iyzico:" + result.paymentId;
  try {
    await changeStatus(env, row, "confirmed", { paymentRef: ref });
  } catch (e) {
    // Ödeme alındı ama stok o arada tükendi: sipariş "Ödeme bekliyor"da kalır, not düşülür; mağaza sahibi iade ya da tedarik eder.
    if (e?.status !== 409) throw e;
    await db(env)
      .prepare("UPDATE orders SET payment_ref = ?, note = ?, updated_at = ? WHERE id = ?")
      .bind(ref, [row.note, "ÖDEME ALINDI (iyzico) · stok yetersiz, stoğu düzeltip 'Ödendi' seçin ya da iade edin"].filter(Boolean).join(" · "), now(), row.id)
      .run();
  }
  return back("ok");
}
async function listOrders(env, memberId = null) {
  const rows = await db(env)
    .prepare(
      "SELECT * FROM orders" + (memberId ? " WHERE member_id = ? AND channel = 'web'" : "") + " ORDER BY id DESC LIMIT 500",
    )
    .bind(...(memberId ? [memberId] : []))
    .all();
  return rows.results.map(orderFromRow);
}
// İSTEK YÖNLENDİRME
export async function handleOrders(request, env) {
  try {
    const path = new URL(request.url).pathname,
      method = request.method;
    // iyzico ödeme dönüşü başka siteden (iyzico) gelen form gönderimidir; kaynak denetimi yerine sonuç iyzico'dan doğrulanır.
    if (path === "/api/orders/iyzico/callback" && method === "POST") return await iyzicoCallback(request, env);
    if (method !== "GET") requireOrigin(request);
    if (path === "/api/orders/payment" && method === "GET")
      return json({ online: onlinePayment(env, await getMember(request, env)) });
    // ÜYE SİPARİŞİ: Kötüye kullanımla stok tüketilmesin diye yalnızca oturum açmış üyeler sipariş verebilir.
    if (path === "/api/orders" && method === "POST") {
      const member = await getMember(request, env);
      if (!member) throw new ApiError("Sipariş vermek için oturum açın.", 401);
      const body = await bodyJson(request);
      const c = body.customer || {};
      const customer = {
        customerName: text(c.name, 120),
        phone: text(c.phone, 30),
        address: text(c.address, 300),
        city: text(c.city, 80),
        postalCode: text(c.postalCode, 20),
        country: text(c.country, 80),
        note: text(c.note, 500),
      };
      if (!customer.customerName || !customer.phone || !customer.address || !customer.city || !customer.country)
        throw new ApiError("Lütfen ad soyad, telefon ve teslimat adresini eksiksiz girin.");
      const currency = CURRENCIES.includes(body.currency) ? body.currency : "TRY";
      await seed(env); // Örnek katalog henüz veritabanına aktarılmadıysa stok satırları oluşturulur.
      const priced = await priceLines(env, body.items, currency);
      await checkStock(env, priced.stockLines);
      const id = await insertOrder(env, {
        channel: "web",
        memberId: member.id,
        email: member.email,
        ...customer,
        items: priced.items,
        currency: priced.currency,
        total: priced.total,
        totalTry: priced.totalTry,
      });
      const reply = { id, total: priced.total, currency: priced.currency, status: "new" };
      // KARTLA ÖDEME: Ödenecek tutar varsa iyzico ödeme sayfası açılır; açılamazsa sipariş "Ödeme bekliyor" olarak kalır.
      if (onlinePayment(env, member) && priced.totalTry > 0) {
        const pay = await startPayment(env, {
          order: { id, memberId: member.id, email: member.email, ...customer, items: priced.items },
          origin: new URL(request.url).origin,
          ip: request.headers.get("CF-Connecting-IP") || "",
          locale: body.language,
        }).catch((e) => (console.error("iyzico start failed:", e?.message), null));
        if (pay) {
          reply.paymentPageUrl = pay.url;
          reply.totalTry = pay.price;
        }
      }
      return json(reply, 201);
    }
    if (path === "/api/orders/mine" && method === "GET") {
      const member = await getMember(request, env);
      if (!member) throw new ApiError("Oturum açmanız gerekiyor.", 401);
      return json({ orders: await listOrders(env, member.id) });
    }
    // YÖNETİCİ İŞLEMLERİ
    if (path.startsWith("/api/admin/")) {
      await authorize(request, env);
      if (path === "/api/admin/orders" && method === "GET") return json({ orders: await listOrders(env) });
      const match = path.match(/^\/api\/admin\/orders\/(\d+)$/);
      if (match && method === "PATCH") {
        const status = (await bodyJson(request)).status;
        if (!STATUSES.includes(status)) throw new ApiError("Geçersiz sipariş durumu.");
        const row = await db(env).prepare("SELECT * FROM orders WHERE id = ?").bind(Number(match[1])).first();
        if (!row) throw new ApiError("Sipariş bulunamadı.", 404);
        if (row.status === "cancelled" && status !== "cancelled")
          throw new ApiError("İptal edilen sipariş yeniden açılamaz; yeni bir satış kaydı oluşturun.", 409);
        await changeStatus(env, row, status);
        return json({ orders: await listOrders(env) });
      }
      if (path === "/api/admin/sales" && method === "POST") {
        const body = await bodyJson(request);
        await seed(env);
        // Site dışı satış: taslak (yayında olmayan) ürünler de satılabilir; fiyat girilmezse ₺ liste fiyatı kullanılır.
        const product = await db(env).prepare("SELECT * FROM products WHERE id = ?").bind(Number(body.productId)).first();
        if (!product) throw new ApiError("Ürün bulunamadı.", 404);
        const qty = Number(body.qty);
        if (!Number.isInteger(qty) || qty < 1 || qty > 1000) throw new ApiError("Geçerli bir adet girin.");
        const custom = body.unitPriceTry !== undefined && body.unitPriceTry !== null && body.unitPriceTry !== "";
        const unit = custom ? Number(body.unitPriceTry) : unitTry(product, await exchangeRates(env));
        if (!Number.isFinite(unit) || unit < 0 || unit > 100000000) throw new ApiError("Geçerli bir satış fiyatı girin.");
        const name = product.name_tr || product.name;
        const stockLines = [{ productId: product.id, name, qty }];
        await takeStock(env, stockLines, { activeOnly: false });
        try {
          await insertOrder(env, {
            channel: "manual",
            status: "confirmed", // site dışı satış ödemesi alınmış satıştır
            customerName: text(body.customerName, 120),
            note: text(body.note, 500),
            items: [{ productId: product.id, name, size: text(body.size, 40), qty, unitPriceTry: unit, unitPrice: unit }],
            currency: "TRY",
            total: unit * qty,
            totalTry: unit * qty,
          });
        } catch (e) {
          await returnStock(env, stockLines);
          throw e;
        }
        return json({ orders: await listOrders(env) }, 201);
      }
    }
    throw new ApiError("İşlem bulunamadı.", 404);
  } catch (e) {
    if (e instanceof ApiError || e?.status) return json({ error: e.message }, e.status || 400);
    console.error("Order operation failed:", e?.message);
    return json({ error: "İşlem tamamlanamadı. Lütfen tekrar deneyin." }, 500);
  }
}
