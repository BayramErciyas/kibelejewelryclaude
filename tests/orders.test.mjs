// Siparişler: üye siparişi stoktan düşer, stok yetmezse sipariş alınmaz, iptalde stok geri eklenir,
// panelden site dışı satış kaydı stoktan düşer.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import assert from "node:assert/strict";
import { handleOrders } from "../lib/order-service.js";
import { handleMembers } from "../lib/member-service.js";
const sqlite = new DatabaseSync(":memory:");
for (const file of fs.readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort())
  sqlite.exec(fs.readFileSync("drizzle/" + file, "utf8"));
class Statement {
  constructor(sql, args = []) {
    this.sql = sql;
    this.args = args;
  }
  bind(...args) {
    return new Statement(this.sql, args);
  }
  async first() {
    return sqlite.prepare(this.sql).get(...this.args) || null;
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(...this.args) };
  }
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.args);
    return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
const env = {
  DB: {
    prepare: (sql) => new Statement(sql),
    async batch(stmts) {
      sqlite.exec("BEGIN");
      try {
        const out = [];
        for (const stmt of stmts) out.push(await stmt.run());
        sqlite.exec("COMMIT");
        return out;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  },
};
globalThis.fetch = async () =>
  new Response(JSON.stringify({ date: "2026-12-01", rates: { EUR: 0.02, USD: 0.025, JPY: 3.1, PLN: 0.08, CZK: 0.44, HUF: 6.6, RON: 0.1, SEK: 0.2, KRW: 26, THB: 0.66, CNY: 0.13, HKD: 0.15 } }));
const base = "https://shop.test";
const req = (handler, path, method = "GET", body, headers = {}) =>
  handler(
    new Request(base + path, {
      method,
      headers: { "Content-Type": "application/json", Origin: base, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  );
const call = async (...args) => {
  const res = await req(handleOrders, ...args);
  return { status: res.status, data: await res.json() };
};
// Yönetici: sahibin e-postasıyla oturum açmış üye.
const adminReg = await req(handleMembers, "/api/members/register", "POST", { email: "byrmerc@gmail.com", password: "Kibele2026" });
const admin = { Cookie: adminReg.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
const stock = (id) => sqlite.prepare("SELECT stock FROM products WHERE id = ?").get(id).stock;
// Üye oturumu
const reg = await req(handleMembers, "/api/members/register", "POST", { email: "ayse@example.com", password: "Kibele2026" });
const cookie = reg.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const customer = { name: "Ayşe Yılmaz", phone: "+90 555 000 00 00", address: "Cumhuriyet Cd. 1", city: "Nevşehir", country: "Türkiye" };
// Oturumsuz sipariş alınmaz
assert.equal((await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer })).status, 401);
// Eksik adres
assert.equal((await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer: { name: "A" } }, { Cookie: cookie })).status, 400);
// Sipariş: örnek katalog veritabanına aktarılır, fiyat sunucuda hesaplanır; ödeme alınmadan stok düşmez ("Ödeme bekliyor")
// Kaplama farkı: 7 altın kaplama gümüş; renk verilmezse kendi kaplaması (+$20), "silver" seçilirse fark yok.
let r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 2, size: "45 cm" }, { id: 7, qty: 1, size: "40 cm", color: "silver" }], customer, currency: "USD" }, { Cookie: cookie });
assert.equal(r.status, 201);
assert.equal(r.data.status, "new");
assert.equal(stock(7), 20);
assert.equal(r.data.currency, "USD");
assert.equal(r.data.total, 3 * Math.max(1, Math.round(1 * 0.025)) + 2 * 20);
const orderId = r.data.id;
// Stok yetmezse sipariş alınmaz ve diğer ürünlerin stoku da değişmez
r = await call("/api/orders", "POST", { items: [{ id: 8, qty: 2 }, { id: 7, qty: 15 }, { id: 7, qty: 6, size: "40 cm" }], customer }, { Cookie: cookie });
assert.equal(r.status, 409);
assert.equal(stock(7), 20);
assert.equal(stock(8), 20);
// Yayında olmayan ürün sipariş edilemez
sqlite.exec("UPDATE products SET active = 0 WHERE id = 8");
assert.equal((await call("/api/orders", "POST", { items: [{ id: 8, qty: 1 }], customer }, { Cookie: cookie })).status, 409);
// Üye kendi siparişlerini görür
r = await call("/api/orders/mine", "GET", null, { Cookie: cookie });
assert.equal(r.data.orders.length, 1);
assert.equal(r.data.orders[0].items[0].name, "Kapadokya balon kolye");
// Yönetici olmayan sipariş listesine erişemez
assert.equal((await call("/api/admin/orders")).status, 401);
// Panelden site dışı satış: taslak üründe de stok düşer, özel fiyat kaydedilir
r = await call("/api/admin/sales", "POST", { productId: 8, qty: 3, unitPriceTry: 6000, customerName: "Mağaza" }, admin);
assert.equal(r.status, 201);
assert.equal(stock(8), 17);
assert.equal(r.data.orders[0].channel, "manual");
assert.equal(r.data.orders[0].status, "confirmed");
assert.equal(r.data.orders[0].totalTry, 18000);
assert.equal((await call("/api/admin/sales", "POST", { productId: 8, qty: 50 }, admin)).status, 409);
assert.equal(stock(8), 17);
// Ödemesi alınmamış sipariş iptal edilince stok değişmez
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer }, { Cookie: cookie });
await call(`/api/admin/orders/${r.data.id}`, "PATCH", { status: "cancelled" }, admin);
assert.equal(stock(7), 20);
// Ödendi: stok o an düşer; tekrar "Ödeme bekliyor"a dönünce geri eklenir; kargoya verilince yine düşer
assert.equal((await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "confirmed" }, admin)).status, 200);
assert.equal(stock(7), 17);
await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "confirmed" }, admin);
assert.equal(stock(7), 17);
await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "new" }, admin);
assert.equal(stock(7), 20);
// İptal: stok geri eklenir, iki kez iptal stoku iki kez eklemez, iptal geri alınamaz
assert.equal((await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "shipped" }, admin)).status, 200);
assert.equal(stock(7), 17);
await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "cancelled" }, admin);
assert.equal(stock(7), 20);
await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "cancelled" }, admin);
assert.equal(stock(7), 20);
assert.equal((await call(`/api/admin/orders/${orderId}`, "PATCH", { status: "new" }, admin)).status, 409);
// Başka siteden istek reddedilir
assert.equal((await call("/api/admin/sales", "POST", { productId: 8, qty: 1 }, { ...admin, Origin: "https://evil.test" })).status, 403);
console.log("orders ok");
