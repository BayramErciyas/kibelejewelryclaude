// Club üyeliği: kayıt, oturum çerezi, giriş, profil/ilgi alanı güncelleme, e-posta ve çıkış.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import assert from "node:assert/strict";
import { handleMembers, getMember } from "../lib/member-service.js";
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
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.args);
    return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
}
const sent = [];
globalThis.fetch = async (url, init) => {
  sent.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization });
  return new Response("{}", { status: 200 });
};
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
const base = "https://kibele.test";
const call = (path, method = "POST", body, cookie = "", headers = {}) =>
  handleMembers(
    new Request(base + "/api/members/" + path, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: base, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
  );
const cookieOf = (res) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

// Kayıtsız e-posta
assert.equal((await (await call("lookup", "POST", { email: "Ayse@Example.com" })).json()).exists, false);
// Zayıf şifre reddedilir
assert.equal((await call("register", "POST", { email: "ayse@example.com", password: "kisa" })).status, 400);
// E-posta servisi yokken kayıt yine olur, e-posta gönderilmez
let res = await call("register", "POST", { email: "Ayse@Example.com", password: "Kibele2026", newsletter: true });
assert.equal(res.status, 201);
assert.deepEqual(await res.json(), { ok: true, emailSent: false });
assert.equal(sent.length, 0);
const cookie = cookieOf(res);
assert.match(cookie, /kibele_session=[a-f0-9]{64}/);
assert(res.headers.getSetCookie()[0].includes("HttpOnly"));
const stored = sqlite.prepare("SELECT * FROM members").get();
assert.equal(stored.email, "ayse@example.com");
assert(stored.password_hash.startsWith("pbkdf2$") && !stored.password_hash.includes("Kibele2026"));
assert.equal(stored.newsletter, 1);
// Aynı e-posta tekrar kayıt olamaz
assert.equal((await call("register", "POST", { email: "ayse@example.com", password: "Kibele2026" })).status, 409);
assert.equal((await (await call("lookup", "POST", { email: "ayse@example.com" })).json()).exists, true);
// Oturum
let me = await (await call("me", "GET", null, cookie)).json();
assert.equal(me.email, "ayse@example.com");
assert.equal(me.profileProgress, 0);
assert.equal(me.id, undefined);
assert.equal((await call("me", "GET")).status, 401);
// 1. adım: Bilgileriniz
res = await call("me", "PATCH", { title: "Ms", firstName: " Ayşe ", lastName: "Yılmaz", phone: "+90 555 000 00 00", birthDate: "1990-05-01" }, cookie);
me = await res.json();
assert.equal(me.firstName, "Ayşe");
assert.equal(me.profileProgress, 80);
assert.equal((await call("me", "PATCH", { birthDate: "2999-01-01" }, cookie)).status, 400);
assert.equal((await call("me", "PATCH", { title: "Dr" }, cookie)).status, 400);
// 2. adım: İlgi alanı
me = await (await call("me", "PATCH", { interests: ["Zultanite"] }, cookie)).json();
assert.deepEqual(me.interests, ["Zultanite"]);
assert.equal(me.profileProgress, 100);
assert.equal((await call("me", "PATCH", { interests: ["Watches"] }, cookie)).status, 400);
// Başka siteden istek reddedilir
assert.equal((await call("me", "PATCH", { firstName: "X" }, cookie, { Origin: "https://evil.test" })).status, 403);
// Giriş
assert.equal((await call("login", "POST", { email: "ayse@example.com", password: "Yanlis123" })).status, 401);
res = await call("login", "POST", { email: "AYSE@example.com", password: "Kibele2026" });
assert.equal(res.status, 200);
const second = cookieOf(res);
// Çıkış yalnızca o oturumu kapatır
res = await call("logout", "POST", null, second);
assert(res.headers.getSetCookie()[0].includes("Max-Age=0"));
assert.equal(await getMember(new Request(base, { headers: { Cookie: second } }), env), null);
assert((await getMember(new Request(base, { headers: { Cookie: cookie } }), env))?.email);
// E-posta servisi tanımlıyken hoş geldiniz e-postası gönderilir
env.RESEND_API_KEY = "re_test";
env.MAIL_FROM = "KİBELE <club@kibele.test>";
res = await call("register", "POST", { email: "mehmet@example.com", password: "Kibele2026", language: "tr" });
assert.equal((await res.json()).emailSent, true);
assert.equal(sent.length, 1);
assert.equal(sent[0].url, "https://api.resend.com/emails");
assert.deepEqual(sent[0].body.to, ["mehmet@example.com"]);
assert.equal(sent[0].body.subject, "KİBELE Club’a hoş geldiniz");
assert.equal(sent[0].auth, "Bearer re_test");
// Şifremi unuttum: kayıtsız e-posta da aynı yanıtı alır, e-posta gönderilmez
res = await call("password/forgot", "POST", { email: "yok@example.com" });
assert.deepEqual(await res.json(), { ok: true });
assert.equal(sent.length, 1);
res = await call("password/forgot", "POST", { email: "Ayse@example.com", language: "tr" });
assert.deepEqual(await res.json(), { ok: true });
assert.equal(sent.length, 2);
assert.equal(sent[1].body.subject, "KİBELE — Şifre yenileme");
const link = sent[1].body.text.match(/https:\/\/kibele\.test\/reset-password\?token=([a-f0-9]{64})/);
assert(link, "E-postada yenileme bağlantısı olmalı");
assert(!JSON.stringify(sqlite.prepare("SELECT * FROM member_password_resets").all()).includes(link[1]), "Belirteç açık saklanmamalı");
// Yeni talep eskisini geçersiz kılar
await call("password/forgot", "POST", { email: "ayse@example.com" });
const token = sent[2].body.text.match(/token=([a-f0-9]{64})/)[1];
assert.equal((await call("password/reset", "POST", { token: link[1], password: "Yeni2026x" })).status, 410);
assert.equal((await call("password/reset", "POST", { token, password: "zayif" })).status, 400);
res = await call("password/reset", "POST", { token, password: "Yeni2026x" });
assert.equal(res.status, 200);
assert.match(cookieOf(res), /kibele_session=[a-f0-9]{64}/);
// Eski oturumlar kapanır, eski şifre çalışmaz, yeni şifre çalışır, bağlantı tekrar kullanılamaz
assert.equal(await getMember(new Request(base, { headers: { Cookie: cookie } }), env), null);
assert.equal((await call("login", "POST", { email: "ayse@example.com", password: "Kibele2026" })).status, 401);
assert.equal((await call("login", "POST", { email: "ayse@example.com", password: "Yeni2026x" })).status, 200);
assert.equal((await call("password/reset", "POST", { token, password: "Baska2026x" })).status, 410);
// Süresi dolan bağlantı çalışmaz
await call("password/forgot", "POST", { email: "ayse@example.com" });
const expired = sent.at(-1).body.text.match(/token=([a-f0-9]{64})/)[1];
sqlite.exec("UPDATE member_password_resets SET expires_at = '2000-01-01T00:00:00.000Z'");
assert.equal((await call("password/reset", "POST", { token: expired, password: "Baska2026x" })).status, 410);
// BENİ HATIRLA: işaretlenmezse çerez tarayıcı oturumu çerezidir (Max-Age yok), işaretlenirse 30 gün.
res = await call("login", "POST", { email: "ayse@example.com", password: "Yeni2026x", remember: false });
assert.equal(res.status, 200);
assert(!res.headers.getSetCookie()[0].includes("Max-Age"), "Beni hatırla kapalıyken kalıcı çerez olmamalı");
res = await call("login", "POST", { email: "ayse@example.com", password: "Yeni2026x", remember: true });
assert.match(res.headers.getSetCookie()[0], /Max-Age=2592000/);
// AYARLAR: Google tanımlı değil, e-posta tanımlı.
assert.deepEqual(await (await call("config", "GET")).json(), { google: false, mail: true });
// GİRİŞ KODU: kayıtsız e-postada da aynı yanıt; kod açık saklanmaz; yanlış kod denemeleri sınırlı.
const before = sent.length;
assert.equal((await call("code/request", "POST", { email: "yok@example.com" })).status, 200);
assert.equal(sent.length, before, "Kayıtsız e-postaya kod gitmemeli");
res = await call("code/request", "POST", { email: "ayse@example.com", language: "tr" });
assert.deepEqual(await res.json(), { ok: true, mail: true });
const code = sent.at(-1).body.subject.match(/(\d{6})$/)[1];
assert(!JSON.stringify(sqlite.prepare("SELECT * FROM member_login_codes").all()).includes(code), "Kod açık saklanmamalı");
// 60 sn içinde ikinci istek yeni kod göndermez
await call("code/request", "POST", { email: "ayse@example.com" });
assert.equal(sent.at(-1).body.subject.endsWith(code), true);
const wrongCode = code === "000000" ? "111111" : "000000";
assert.equal((await call("code/verify", "POST", { email: "ayse@example.com", code: wrongCode })).status, 401);
res = await call("code/verify", "POST", { email: "ayse@example.com", code });
assert.equal(res.status, 200);
assert.match(cookieOf(res), /kibele_session=[a-f0-9]{64}/);
// Kod tek kullanımlık
assert.equal((await call("code/verify", "POST", { email: "ayse@example.com", code })).status, 401);
// 5 yanlış denemeden sonra doğru kod da kabul edilmez
sqlite.exec("DELETE FROM member_login_codes");
await call("code/request", "POST", { email: "ayse@example.com" });
const code2 = sent.at(-1).body.subject.match(/(\d{6})$/)[1];
const bad = code2 === "000000" ? "111111" : "000000";
for (let i = 0; i < 5; i++) await call("code/verify", "POST", { email: "ayse@example.com", code: bad });
assert.equal((await call("code/verify", "POST", { email: "ayse@example.com", code: code2 })).status, 401);
// GOOGLE: ayarsızken giriş sayfasına yönlendirir; ayarlıyken durum çerezli Google adresine gider.
res = await call("google/start", "GET");
assert.equal(res.status, 302);
assert.equal(res.headers.get("Location"), "/login?google=unavailable");
env.GOOGLE_CLIENT_ID = "cid";
env.GOOGLE_CLIENT_SECRET = "secret";
res = await call("google/start?next=/favorites", "GET");
const location = new URL(res.headers.get("Location"));
assert.equal(location.host, "accounts.google.com");
assert.equal(location.searchParams.get("redirect_uri"), base + "/api/members/google/callback");
const state = location.searchParams.get("state");
const oauthCookie = res.headers.getSetCookie()[0].split(";")[0];
assert(oauthCookie.startsWith("kibele_oauth=" + state));
// Durum eşleşmezse giriş reddedilir
res = await call("google/callback?code=x&state=baska", "GET", undefined, oauthCookie);
assert.equal(res.headers.get("Location"), "/login?google=failed");
// Başarılı dönüş: yeni üye oluşur, oturum açılır, karşılama sayfasına gider
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("oauth2.googleapis.com/token")) return Response.json({ access_token: "at" });
  if (String(url).includes("userinfo"))
    return Response.json({ sub: "g-1", email: "Zeynep@Gmail.com", email_verified: true, given_name: "Zeynep", family_name: "Kaya" });
  return realFetch(url, init);
};
res = await call(`google/callback?code=abc&state=${state}`, "GET", undefined, oauthCookie);
assert.equal(res.headers.get("Location"), "/account?welcome=1");
const gCookie = cookieOf(res).match(/kibele_session=[a-f0-9]{64}/)[0];
const gMember = await getMember(new Request(base, { headers: { Cookie: gCookie } }), env);
assert.equal(gMember.email, "zeynep@gmail.com");
assert.equal(gMember.firstName, "Zeynep");
// Google ile açılan hesaba boş şifreyle girilemez
assert.equal((await call("login", "POST", { email: "zeynep@gmail.com", password: "" })).status, 401);
// İkinci girişte aynı üye bulunur ve "next" adresine gider
res = await call(`google/callback?code=abc&state=${state}`, "GET", undefined, oauthCookie);
assert.equal(res.headers.get("Location"), "/favorites");
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM members WHERE email = 'zeynep@gmail.com'").get().n, 1);
// Doğrulanmamış Google e-postası reddedilir
globalThis.fetch = async (url) =>
  String(url).includes("token") ? Response.json({ access_token: "at" }) : Response.json({ sub: "g-2", email: "x@y.com", email_verified: false });
res = await call(`google/callback?code=abc&state=${state}`, "GET", undefined, oauthCookie);
assert.equal(res.headers.get("Location"), "/login?google=failed");
globalThis.fetch = realFetch;
console.log("members ok");
