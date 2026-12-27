// Kartla ödeme (iyzico): ödeme sayfası açılır, sonuç iyzico'dan doğrulanır, yalnızca başarılı ödeme satış olur.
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
import crypto from "node:crypto";
// iyzico taklidi: imza doğrulanır, istekler kaydedilir, ödeme sonucu teste göre döner.
env.IYZICO_MODE = "sandbox";
const calls = [];
let detail = {};
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (!url.startsWith("https://sandbox-api.iyzipay.com") && !url.startsWith("https://api.iyzipay.com"))
    return new Response(JSON.stringify({ date: "2026-12-01", rates: { EUR: 0.02, USD: 0.025, JPY: 3.1, PLN: 0.08, CZK: 0.44, HUF: 6.6, RON: 0.1, SEK: 0.2, KRW: 26, THB: 0.66, CNY: 0.13, HKD: 0.15 } }));
  const path = new URL(url).pathname, rnd = init.headers["x-iyzi-rnd"];
  const auth = Buffer.from(init.headers.Authorization.replace("IYZWSv2 ", ""), "base64").toString();
  const sig = crypto.createHmac("sha256", "sk-test").update(rnd + path + init.body).digest("hex");
  assert.equal(auth, `apiKey:ak-test&randomKey:${rnd}&signature:${sig}`);
  const body = JSON.parse(init.body);
  calls.push({ url, path, body });
  if (path.endsWith("/initialize/auth/ecom"))
    return Response.json({ status: "success", token: "tok-" + body.basketId + "-abcdef", paymentPageUrl: "https://sandbox-cpp.iyzipay.com?token=x" });
  return Response.json({ status: "success", token: body.token, ...detail });
};
const base = "https://shop.test";
const req = (handler, path, method = "GET", body, headers = {}) =>
  handler(new Request(base + path, { method, headers: { "Content-Type": "application/json", Origin: base, ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
const call = async (...args) => {
  const res = await req(handleOrders, ...args);
  return { status: res.status, data: await res.json() };
};
const login = async (email) =>
  (await req(handleMembers, "/api/members/register", "POST", { email, password: "Kibele2026" })).headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const admin = { Cookie: await login("byrmerc@gmail.com") };
const member = { Cookie: await login("ayse@example.com") };
const stock = (id) => sqlite.prepare("SELECT stock FROM products WHERE id = ?").get(id).stock;
const order = (id) => sqlite.prepare("SELECT * FROM orders WHERE id = ?").get(id);
const customer = { name: "Ayşe Nur Yılmaz", phone: "0555 000 00 00", address: "Cumhuriyet Cd. 1", city: "Nevşehir", country: "Türkiye" };
const callback = (id, token, origin = "https://sandbox-api.iyzipay.com") =>
  handleOrders(new Request(`${base}/api/orders/iyzico/callback?order=${id}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: origin }, body: "token=" + token }), env);

// Anahtar yokken kartla ödeme kapalı; sipariş "Ödeme bekliyor" kalır
assert.equal((await call("/api/orders/payment", "GET", null, admin)).data.online, false);
let r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer }, admin);
assert.equal(r.status, 201);
assert.equal(r.data.paymentPageUrl, undefined);
assert.equal(calls.length, 0);
// Anahtar var, deneme modu: yalnızca yönetici kartla öder
env.IYZICO_API_KEY = "ak-test";
env.IYZICO_SECRET_KEY = "sk-test";
assert.equal((await call("/api/orders/payment", "GET", null, member)).data.online, false);
assert.equal((await call("/api/orders/payment", "GET", null, admin)).data.online, true);
assert.equal((await call("/api/orders/payment")).data.online, false);
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer }, member);
assert.equal(r.data.paymentPageUrl, undefined);
// Yönetici siparişi: iyzico ödeme sayfası açılır; tutar TL, sepet toplamı tutara eşit, hediye kutusu (0 TL) sepete girmez
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 2 }, { gift: { charms: [1333], label: "x" }, qty: 1 }], customer, currency: "USD", language: "en" }, admin);
assert.equal(r.status, 201);
assert.equal(r.data.paymentPageUrl, "https://sandbox-cpp.iyzipay.com?token=x");
const init = calls.at(-1).body;
const paidId = r.data.id;
assert.equal(init.currency, "TRY");
assert.equal(init.locale, "en");
assert.equal(init.basketId, String(paidId));
assert.equal(Number(init.price), order(paidId).total_try_cents / 100);
assert.equal(init.basketItems.length, 1);
assert.equal(init.basketItems.reduce((a, x) => a + Number(x.price), 0), Number(init.price));
assert.equal(init.callbackUrl, `${base}/api/orders/iyzico/callback?order=${paidId}`);
assert.equal(init.buyer.name, "Ayşe Nur");
assert.equal(init.buyer.surname, "Yılmaz");
assert.equal(init.buyer.gsmNumber, "+905550000000");
assert.equal(stock(7), 20);
const price = Number(init.price);
// Başarısız ödeme: sipariş iptal, stok aynı, müşteri sepete döner
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer }, admin);
const failId = r.data.id;
detail = { paymentStatus: "FAILURE", basketId: String(failId), currency: "TRY", price: 1 };
let res = await callback(failId, "tok-fail-abcdef");
assert.equal(res.status, 303);
assert.equal(res.headers.get("Location"), `/cart?payment=fail&order=${failId}`);
assert.equal(order(failId).status, "cancelled");
assert.equal(stock(7), 20);
// Tutar eksik ya da başka siparişin ödemesi: ödendi sayılmaz
detail = { paymentStatus: "SUCCESS", basketId: String(paidId), currency: "TRY", price: price - 1, paymentId: "p1" };
assert.equal((await callback(paidId, "tok-a-abcdef")).headers.get("Location"), `/cart?payment=fail&order=${paidId}`);
assert.equal(order(paidId).status, "cancelled");
assert.equal(stock(7), 20);
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 2 }], customer }, admin);
const okId = r.data.id;
detail = { paymentStatus: "SUCCESS", basketId: String(failId), currency: "TRY", price: 999999, paymentId: "p2" };
assert.equal((await callback(okId, "tok-b-abcdef")).headers.get("Location"), `/cart?payment=fail&order=${okId}`);
assert.equal(stock(7), 20);
// Başarılı ödeme: "Ödendi · Onaylandı", stok düşer, iyzico ödeme numarası kaydedilir; ikinci dönüş stoku tekrar düşmez
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 2 }], customer }, admin);
const goodId = r.data.id;
detail = { paymentStatus: "SUCCESS", basketId: String(goodId), currency: "TRY", price, paymentId: "p3" };
res = await callback(goodId, "tok-c-abcdef");
assert.equal(res.headers.get("Location"), `/cart?payment=ok&order=${goodId}`);
assert.equal(order(goodId).status, "confirmed");
assert.equal(order(goodId).payment_ref, "iyzico:p3");
assert.equal(stock(7), 18);
await callback(goodId, "tok-c-abcdef");
assert.equal(stock(7), 18);
// Müşteri kendi siparişinde ödeme bilgisini görür
assert.equal((await call("/api/orders/mine", "GET", null, admin)).data.orders.find((o) => o.id === goodId).paymentRef, "iyzico:p3");
// Ödeme alındı ama stok tükendi: sipariş "Ödeme bekliyor"da kalır, ödeme kaydı ve not düşülür
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 2 }], customer }, admin);
const lateId = r.data.id;
sqlite.exec("UPDATE products SET stock = 1 WHERE id = 7");
detail = { paymentStatus: "SUCCESS", basketId: String(lateId), currency: "TRY", price, paymentId: "p4" };
assert.equal((await callback(lateId, "tok-d-abcdef")).headers.get("Location"), `/cart?payment=ok&order=${lateId}`);
assert.equal(order(lateId).status, "new");
assert.equal(order(lateId).payment_ref, "iyzico:p4");
assert.match(order(lateId).note, /ÖDEME ALINDI/);
assert.equal(stock(7), 1);
sqlite.exec("UPDATE products SET stock = 18 WHERE id = 7");
// Geçersiz token / sipariş
assert.equal((await callback(goodId, "<x>")).headers.get("Location"), `/cart?payment=fail&order=${goodId}`);
assert.equal((await callback(999, "tok-e-abcdef")).headers.get("Location"), "/cart?payment=fail&order=999");
// Canlı mod: tüm üyelerde açık ve gerçek iyzico adresi kullanılır
env.IYZICO_MODE = "live";
assert.equal((await call("/api/orders/payment", "GET", null, member)).data.online, true);
r = await call("/api/orders", "POST", { items: [{ id: 7, qty: 1 }], customer }, member);
assert.ok(r.data.paymentPageUrl);
assert.ok(calls.at(-1).url.startsWith("https://api.iyzipay.com/"));
console.log("iyzico ok");
