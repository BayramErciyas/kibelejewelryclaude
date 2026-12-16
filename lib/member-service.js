/* KİBELE — Club üyelik API hizmeti
 * POST  /api/members/lookup      E-posta kayıtlı mı? (oturum açma 1. adım)
 * POST  /api/members/register    Club'a katılma: üye + oturum oluşturur, hoş geldiniz e-postası gönderir
 * POST  /api/members/login       E-posta + şifre ile oturum açma ("remember": false ise oturum tarayıcı kapanınca biter)
 * POST  /api/members/code/request  E-postaya 6 haneli giriş kodu gönderir (10 dk, 5 deneme)
 * POST  /api/members/code/verify   Kodu doğrular ve oturum açar
 * GET   /api/members/google/start  Google ile giriş: Google onay sayfasına yönlendirir
 * GET   /api/members/google/callback  Google dönüşü: üyeyi bulur/oluşturur, oturum açar
 * GET   /api/members/config     Google ile giriş ve e-posta gönderimi ayarlı mı?
 * POST  /api/members/logout      Oturumu kapatma
 * GET   /api/members/me          Oturumdaki üyenin bilgileri
 * PATCH /api/members/me          Bilgileriniz (unvan, ad, soyad, telefon, doğum tarihi) ve ilgi alanları
 * POST  /api/members/password/forgot  Şifre sıfırlama bağlantısını e-postayla gönderir (1 saat geçerli)
 * POST  /api/members/password/reset   Bağlantıdaki belirteçle yeni şifre belirler, tüm oturumları kapatır
 * Kalıcı tablo yapıları: db/schema.ts
 *
 * E-POSTA: Hoş geldiniz ve şifre sıfırlama e-postaları Resend üzerinden gönderilir. Çalışması için ortam değişkenleri:
 *   RESEND_API_KEY  Resend API anahtarı
 *   MAIL_FROM       Doğrulanmış gönderen adres, ör. "KİBELE <club@kibele.com>"
 * Bu değişkenler yoksa üyelik yine oluşur, yalnızca e-posta gönderilmez (şifre sıfırlama bağlantısı ve giriş kodu da gitmez).
 *
 * GOOGLE İLE GİRİŞ: Google Cloud Console'da "OAuth istemci kimliği" (Web uygulaması) oluşturulur ve şu ortam değişkenleri eklenir:
 *   GOOGLE_CLIENT_ID      İstemci kimliği
 *   GOOGLE_CLIENT_SECRET  İstemci gizli anahtarı
 * Yetkili yönlendirme adresi: https://<site-adresi>/api/members/google/callback
 */
const SESSION_COOKIE = "kibele_session";
// Sunucu tarafında okunmayan, yalnızca üst menüde "Hesabım" göstermek için kullanılan işaret çerezi.
const MEMBER_FLAG_COOKIE = "kibele_member";
const SESSION_DAYS = 30;
// "Beni hatırla" seçilmezse oturum tarayıcı kapanınca biter; sunucuda da en geç 1 gün geçerlidir.
const SHORT_SESSION_DAYS = 1;
const CODE_MINUTES = 10;
const CODE_MAX_ATTEMPTS = 5;
const CODE_RESEND_SECONDS = 60;
const OAUTH_COOKIE = "kibele_oauth";
const PBKDF2_ITERATIONS = 100000;
const RESET_MINUTES = 60;
const INTERESTS = ["Rings", "Necklaces", "Earrings", "Bracelets", "Zultanite"];
// Kaldırılan ilgi alanları: eski üyelerde kayıtlıysa hata vermeden atlanır.
const RETIRED_INTERESTS = ["Charms"];
const TITLES = ["Ms", "Mr"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const now = () => new Date().toISOString();
const json = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function db(env) {
  if (!env.DB) throw new ApiError("Üyelik veritabanı kullanılamıyor.", 503);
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
  if (raw.length > 10000) throw new ApiError("İstek çok büyük.", 413);
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Error();
    return body;
  } catch {
    throw new ApiError("Geçersiz veri biçimi.");
  }
}
const normalizeEmail = (value) => String(value || "").trim().toLowerCase();
function validEmail(value) {
  const email = normalizeEmail(value);
  if (!EMAIL_RE.test(email) || email.length > 254)
    throw new ApiError("Lütfen geçerli bir e-posta adresi girin.");
  return email;
}
// ŞİFRE: PBKDF2-SHA256, üyeye özel rastgele tuz ile.
const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return toHex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${await pbkdf2(password, salt, PBKDF2_ITERATIONS)}`;
}
async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, hash] = String(stored).split("$");
  if (scheme !== "pbkdf2" || !salt || !hash) return false;
  const actual = await pbkdf2(password, fromHex(salt), Number(iterations));
  // Sabit süreli karşılaştırma.
  let diff = actual.length ^ hash.length;
  for (let i = 0; i < Math.min(actual.length, hash.length); i++) diff |= actual.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}
function validPassword(password) {
  const value = String(password || "");
  if (value.length < 7 || value.length > 128 || !/[A-ZÇĞİÖŞÜ]/.test(value) || !/\d/.test(value))
    throw new ApiError("Şifreniz en az 7 karakter olmalı, büyük harf ve rakam içermelidir.");
  return value;
}
// OTURUM: Rastgele belirteç çerezde, özeti veritabanında.
const sha256 = async (value) => toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
function readCookie(request, name) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[1]) : "";
}
const secureFlag = (request) => (new URL(request.url).protocol === "https:" ? "; Secure" : "");
// maxAge null: tarayıcı oturumu çerezi (tarayıcı kapanınca silinir). 0: çerezi siler.
function sessionCookies(request, token, maxAge) {
  const secure = secureFlag(request);
  const age = maxAge === null ? "" : `; Max-Age=${maxAge}`;
  return [
    `${SESSION_COOKIE}=${token}; Path=/${age}; HttpOnly; SameSite=Lax${secure}`,
    `${MEMBER_FLAG_COOKIE}=${maxAge === 0 ? "" : 1}; Path=/${age}; SameSite=Lax${secure}`,
  ];
}
async function startSession(request, env, memberId, remember = true) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const days = remember ? SESSION_DAYS : SHORT_SESSION_DAYS;
  const expires = new Date(Date.now() + days * 86400000).toISOString();
  await db(env)
    .prepare("INSERT INTO member_sessions (token_hash,member_id,expires_at,created_at) VALUES (?,?,?,?)")
    .bind(await sha256(token), memberId, expires, now())
    .run();
  return sessionCookies(request, token, remember ? SESSION_DAYS * 86400 : null);
}
const isLocal = (request) => ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
const mailReady = (env) => !!(env.RESEND_API_KEY && env.MAIL_FROM);
const googleReady = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
// Yalnızca site içi yollar: "/account" gibi; "//başka-site" veya tam adres kabul edilmez.
const safeNext = (value) => (/^\/(?!\/)[\w\-/]*$/.test(String(value || "")) ? String(value) : "");
function redirect(location, cookies = []) {
  const res = new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  return withCookies(res, cookies);
}
function withCookies(response, cookies) {
  for (const cookie of cookies) response.headers.append("Set-Cookie", cookie);
  return response;
}
function memberFromRow(row) {
  let interests = [];
  try {
    interests = JSON.parse(row.interests || "[]");
  } catch {}
  const member = {
    email: row.email,
    newsletter: !!row.newsletter,
    title: row.title,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    birthDate: row.birth_date,
    interests,
    createdAt: row.created_at,
    profileProgress: 0,
  };
  // Profil tamamlanma oranı: ad, soyad, telefon, doğum tarihi ve en az bir ilgi alanı.
  const parts = [member.firstName, member.lastName, member.phone, member.birthDate, interests.length];
  member.profileProgress = Math.round((parts.filter(Boolean).length / parts.length) * 100);
  return member;
}
/** Çerezdeki oturuma ait üye; yoksa null. Sayfa rotaları da kullanır. */
export async function getMember(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !env.DB) return null;
  const row = await env.DB.prepare(
    "SELECT m.* FROM member_sessions s JOIN members m ON m.id = s.member_id WHERE s.token_hash = ? AND s.expires_at > ?",
  )
    .bind(await sha256(token), now())
    .first();
  return row ? { id: row.id, ...memberFromRow(row) } : null;
}
// E-POSTALAR: Ortak KİBELE görünümü (krem zemin, beyaz kart).
function emailLayout(heading, body, footer, button) {
  const action = button
    ? `<tr><td align="center" style="padding:0 40px 32px"><a href="${button.href}" style="display:inline-block;padding:16px 36px;background:#302b26;color:#fff;font-family:Arial,sans-serif;font-size:13px;letter-spacing:1px;text-decoration:none">${button.label}</a></td></tr>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f0ebe3;font-family:Georgia,serif;color:#302b26">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #ded8ce">
<tr><td align="center" style="padding:40px 32px 8px;font-size:28px;letter-spacing:6px">KİBELE</td></tr>
<tr><td align="center" style="padding:24px 32px 8px;font-size:26px">${heading}</td></tr>
<tr><td align="center" style="padding:8px 40px 24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.8;color:#736d63">${body}</td></tr>
${action}<tr><td align="center" style="padding:0 40px 40px;font-size:15px;font-style:italic">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
function welcomeEmail(language) {
  const tr = language === "tr";
  const heading = tr ? "KİBELE Club’a hoş geldiniz" : "Welcome to the KİBELE Club";
  const body = tr
    ? "Üyeliğiniz başarıyla oluşturuldu. Artık yeni koleksiyonları ilk siz görecek, özel etkinliklere davet alacak ve daha hızlı alışveriş yapabileceksiniz."
    : "Your membership has been created. You will now be the first to see new collections, receive invitations to special events and enjoy a faster checkout.";
  const sign = tr ? "Türkiye’den, Zultanit’in doğduğu topraklardan sevgiyle." : "With love from Türkiye, the birthplace of Zultanite.";
  return { subject: heading, html: emailLayout(heading, body, sign), text: `${heading}\n\n${body}\n\n${sign}` };
}
function codeEmail(language, code) {
  const tr = language === "tr";
  const heading = tr ? "Giriş kodunuz" : "Your sign-in code";
  const body = tr
    ? `KİBELE hesabınıza giriş yapmak için aşağıdaki kodu kullanın. Kod ${CODE_MINUTES} dakika geçerlidir.<br><br><span style="font-family:Georgia,serif;font-size:34px;letter-spacing:10px;color:#302b26">${code}</span>`
    : `Use the code below to sign in to your KİBELE account. The code is valid for ${CODE_MINUTES} minutes.<br><br><span style="font-family:Georgia,serif;font-size:34px;letter-spacing:10px;color:#302b26">${code}</span>`;
  const footer = tr
    ? "Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz."
    : "If you did not request this, you can ignore this email.";
  return {
    subject: tr ? `KİBELE giriş kodu: ${code}` : `KİBELE sign-in code: ${code}`,
    html: emailLayout(heading, body, footer),
    text: `${heading}: ${code}\n\n${footer}`,
  };
}
function resetEmail(language, link) {
  const tr = language === "tr";
  const heading = tr ? "Şifrenizi yenileyin" : "Reset your password";
  const body = tr
    ? "KİBELE hesabınız için şifre yenileme talebi aldık. Yeni şifrenizi belirlemek için aşağıdaki düğmeye tıklayın. Bağlantı 1 saat geçerlidir."
    : "We received a request to reset the password for your KİBELE account. Click the button below to choose a new password. The link is valid for 1 hour.";
  const label = tr ? "Yeni şifre belirle" : "Choose a new password";
  const footer = tr
    ? "Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz; şifreniz değişmez."
    : "If you did not request this, you can ignore this email; your password will not change.";
  return {
    subject: tr ? "KİBELE — Şifre yenileme" : "KİBELE — Password reset",
    html: emailLayout(heading, body, footer, { href: link, label }),
    text: `${heading}\n\n${body}\n\n${link}\n\n${footer}`,
  };
}
async function sendEmail(env, email, message) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [email], ...message }),
    });
    if (!res.ok) console.error("Email failed:", res.status);
    return res.ok;
  } catch (e) {
    console.error("Email failed:", e?.message);
    return false;
  }
}
function cleanText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}
function validProfile(body) {
  const out = {};
  if ("title" in body) {
    if (body.title && !TITLES.includes(body.title)) throw new ApiError("Geçersiz unvan.");
    out.title = body.title || "";
  }
  if ("firstName" in body) out.first_name = cleanText(body.firstName, 80);
  if ("lastName" in body) out.last_name = cleanText(body.lastName, 80);
  if ("phone" in body) {
    const phone = cleanText(body.phone, 30);
    if (phone && !/^\+?[\d\s()-]{6,30}$/.test(phone)) throw new ApiError("Lütfen geçerli bir telefon numarası girin.");
    out.phone = phone;
  }
  if ("birthDate" in body) {
    const date = cleanText(body.birthDate, 10);
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || date > now().slice(0, 10)))
      throw new ApiError("Lütfen geçerli bir doğum tarihi girin.");
    out.birth_date = date;
  }
  if ("interests" in body) {
    if (!Array.isArray(body.interests)) throw new ApiError("Geçersiz ilgi alanı.");
    const interests = body.interests.filter((i) => !RETIRED_INTERESTS.includes(i));
    if (interests.some((i) => !INTERESTS.includes(i))) throw new ApiError("Geçersiz ilgi alanı.");
    out.interests = JSON.stringify([...new Set(interests)]);
  }
  return out;
}
// İSTEK YÖNLENDİRME
export async function handleMembers(request, env) {
  try {
    const path = new URL(request.url).pathname,
      method = request.method;
    if (method !== "GET") requireOrigin(request);
    if (method === "POST" && path === "/api/members/lookup") {
      const email = validEmail((await bodyJson(request)).email);
      const row = await db(env).prepare("SELECT id FROM members WHERE email = ?").bind(email).first();
      return json({ exists: !!row });
    }
    if (method === "POST" && path === "/api/members/register") {
      const body = await bodyJson(request);
      const email = validEmail(body.email);
      const password = validPassword(body.password);
      const time = now();
      const result = await db(env)
        .prepare(
          "INSERT OR IGNORE INTO members (email,password_hash,newsletter,created_at,updated_at) VALUES (?,?,?,?,?)",
        )
        .bind(email, await hashPassword(password), body.newsletter ? 1 : 0, time, time)
        .run();
      if (!result.meta.changes)
        throw new ApiError("Bu e-posta adresiyle zaten bir hesap var. Lütfen oturum açın.", 409);
      const cookies = await startSession(request, env, result.meta.last_row_id);
      const emailSent = await sendEmail(env, email, welcomeEmail(body.language === "tr" ? "tr" : "en"));
      return withCookies(json({ ok: true, emailSent }, 201), cookies);
    }
    if (method === "POST" && path === "/api/members/login") {
      const body = await bodyJson(request);
      const email = validEmail(body.email);
      const row = await db(env).prepare("SELECT id,password_hash FROM members WHERE email = ?").bind(email).first();
      if (!row || !(await verifyPassword(String(body.password || ""), row.password_hash)))
        throw new ApiError("E-posta adresi veya şifre hatalı.", 401);
      return withCookies(json({ ok: true }), await startSession(request, env, row.id, body.remember !== false));
    }
    if (method === "GET" && path === "/api/members/config")
      return json({ google: googleReady(env), mail: mailReady(env) });
    if (method === "POST" && path === "/api/members/code/request") {
      const body = await bodyJson(request);
      const email = validEmail(body.email);
      const row = await db(env).prepare("SELECT id FROM members WHERE email = ?").bind(email).first();
      // Hesap olsun olmasın aynı yanıt; kayıtlı e-postalar bu yolla öğrenilemez.
      if (row) {
        const last = await db(env).prepare("SELECT created_at FROM member_login_codes WHERE member_id = ?").bind(row.id).first();
        const recent = last && Date.now() - Date.parse(last.created_at) < CODE_RESEND_SECONDS * 1000;
        if (!recent) {
          const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
          const expires = new Date(Date.now() + CODE_MINUTES * 60000).toISOString();
          await db(env)
            .prepare(
              "INSERT OR REPLACE INTO member_login_codes (member_id,code_hash,attempts,expires_at,created_at) VALUES (?,?,0,?,?)",
            )
            .bind(row.id, await sha256(row.id + ":" + code), expires, now())
            .run();
          const sent = await sendEmail(env, email, codeEmail(body.language === "tr" ? "tr" : "en", code));
          // Yerel geliştirmede e-posta servisi yoksa kod sunucu kaydına yazılır (yayındaki sitede asla).
          if (!sent && isLocal(request)) console.log(`[KİBELE yerel] ${email} giriş kodu: ${code}`);
        }
      }
      return json({ ok: true, mail: mailReady(env) });
    }
    if (method === "POST" && path === "/api/members/code/verify") {
      const body = await bodyJson(request);
      const email = validEmail(body.email);
      const code = String(body.code || "").replace(/\s/g, "");
      const wrong = () => new ApiError("Kod hatalı veya süresi dolmuş. Lütfen yeni bir kod isteyin.", 401);
      if (!/^\d{6}$/.test(code)) throw wrong();
      const row = await db(env)
        .prepare(
          "SELECT c.member_id, c.code_hash, c.attempts, c.expires_at FROM member_login_codes c JOIN members m ON m.id = c.member_id WHERE m.email = ?",
        )
        .bind(email)
        .first();
      if (!row || row.expires_at <= now() || row.attempts >= CODE_MAX_ATTEMPTS) throw wrong();
      if ((await sha256(row.member_id + ":" + code)) !== row.code_hash) {
        await db(env).prepare("UPDATE member_login_codes SET attempts = attempts + 1 WHERE member_id = ?").bind(row.member_id).run();
        throw wrong();
      }
      await db(env).prepare("DELETE FROM member_login_codes WHERE member_id = ?").bind(row.member_id).run();
      return withCookies(json({ ok: true }), await startSession(request, env, row.member_id, body.remember !== false));
    }
    if (method === "GET" && path === "/api/members/google/start") {
      if (!googleReady(env)) return redirect("/login?google=unavailable");
      const state = toHex(crypto.getRandomValues(new Uint8Array(16)));
      const next = safeNext(new URL(request.url).searchParams.get("next"));
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      auth.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: new URL("/api/members/google/callback", request.url).href,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account",
      });
      // Durum değeri kısa ömürlü, yalnızca Google dönüş adresine giden bir çerezde tutulur (CSRF koruması).
      return redirect(auth.href, [
        `${OAUTH_COOKIE}=${state}.${encodeURIComponent(next)}; Path=/api/members/google; Max-Age=600; HttpOnly; SameSite=Lax${secureFlag(request)}`,
      ]);
    }
    if (method === "GET" && path === "/api/members/google/callback") {
      const params = new URL(request.url).searchParams;
      const [state, rawNext = ""] = readCookie(request, OAUTH_COOKIE).split(".");
      const clear = `${OAUTH_COOKIE}=; Path=/api/members/google; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag(request)}`;
      const fail = () => redirect("/login?google=failed", [clear]);
      if (!googleReady(env) || !state || params.get("state") !== state || !params.get("code")) return fail();
      try {
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code: params.get("code"),
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: new URL("/api/members/google/callback", request.url).href,
            grant_type: "authorization_code",
          }),
        });
        const { access_token: accessToken } = tokenRes.ok ? await tokenRes.json() : {};
        if (!accessToken) return fail();
        const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const info = infoRes.ok ? await infoRes.json() : {};
        // Yalnızca Google'ın doğruladığı e-posta adresleri kabul edilir.
        if (!info.sub || !info.email || info.email_verified !== true) return fail();
        const email = validEmail(info.email);
        const sub = String(info.sub).slice(0, 255);
        let row =
          (await db(env).prepare("SELECT id FROM members WHERE google_sub = ?").bind(sub).first()) ||
          (await db(env).prepare("SELECT id FROM members WHERE email = ?").bind(email).first());
        let isNew = false;
        if (row) {
          await db(env).prepare("UPDATE members SET google_sub = ?, updated_at = ? WHERE id = ?").bind(sub, now(), row.id).run();
        } else {
          const time = now();
          const result = await db(env)
            .prepare(
              "INSERT INTO members (email,password_hash,first_name,last_name,google_sub,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
            )
            .bind(email, "", cleanText(info.given_name, 80), cleanText(info.family_name, 80), sub, time, time)
            .run();
          row = { id: result.meta.last_row_id };
          isNew = true;
          await sendEmail(env, email, welcomeEmail(String(info.locale || "").startsWith("tr") ? "tr" : "en"));
        }
        const cookies = await startSession(request, env, row.id);
        const next = safeNext(decodeURIComponent(rawNext));
        return redirect(isNew ? "/account?welcome=1" : next || "/account", [clear, ...cookies]);
      } catch (e) {
        console.error("Google sign-in failed:", e?.message);
        return fail();
      }
    }
    if (method === "POST" && path === "/api/members/logout") {
      const token = readCookie(request, SESSION_COOKIE);
      if (token) await db(env).prepare("DELETE FROM member_sessions WHERE token_hash = ?").bind(await sha256(token)).run();
      return withCookies(json({ ok: true }), sessionCookies(request, "", 0));
    }
    if (method === "POST" && path === "/api/members/password/forgot") {
      const body = await bodyJson(request);
      const email = validEmail(body.email);
      const row = await db(env).prepare("SELECT id FROM members WHERE email = ?").bind(email).first();
      // Hesap olsun olmasın aynı yanıt verilir; kayıtlı e-postalar bu yolla öğrenilemez.
      if (row) {
        const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
        const expires = new Date(Date.now() + RESET_MINUTES * 60000).toISOString();
        await db(env).batch([
          db(env).prepare("DELETE FROM member_password_resets WHERE member_id = ? OR expires_at <= ?").bind(row.id, now()),
          db(env)
            .prepare("INSERT INTO member_password_resets (token_hash,member_id,expires_at,created_at) VALUES (?,?,?,?)")
            .bind(await sha256(token), row.id, expires, now()),
        ]);
        const link = new URL("/reset-password?token=" + token, request.url).href;
        await sendEmail(env, email, resetEmail(body.language === "tr" ? "tr" : "en", link));
      }
      return json({ ok: true });
    }
    if (method === "POST" && path === "/api/members/password/reset") {
      const body = await bodyJson(request);
      const token = String(body.token || "");
      const password = validPassword(body.password);
      const row = /^[a-f0-9]{64}$/.test(token)
        ? await db(env)
            .prepare("SELECT member_id FROM member_password_resets WHERE token_hash = ? AND expires_at > ?")
            .bind(await sha256(token), now())
            .first()
        : null;
      if (!row) throw new ApiError("Bu şifre yenileme bağlantısı geçersiz veya süresi dolmuş.", 410);
      // Yeni şifre kaydedilir, bağlantı ve tüm açık oturumlar geçersiz olur.
      await db(env).batch([
        db(env).prepare("UPDATE members SET password_hash = ?, updated_at = ? WHERE id = ?").bind(await hashPassword(password), now(), row.member_id),
        db(env).prepare("DELETE FROM member_password_resets WHERE member_id = ?").bind(row.member_id),
        db(env).prepare("DELETE FROM member_sessions WHERE member_id = ?").bind(row.member_id),
      ]);
      return withCookies(json({ ok: true }), await startSession(request, env, row.member_id));
    }
    if (path === "/api/members/me") {
      const member = await getMember(request, env);
      if (!member) throw new ApiError("Oturum açmanız gerekiyor.", 401);
      if (method === "GET") return json(memberFromPublic(member));
      if (method === "PATCH") {
        const fields = validProfile(await bodyJson(request));
        const keys = Object.keys(fields);
        if (keys.length) {
          await db(env)
            .prepare(`UPDATE members SET ${keys.map((k) => k + " = ?").join(", ")}, updated_at = ? WHERE id = ?`)
            .bind(...keys.map((k) => fields[k]), now(), member.id)
            .run();
        }
        return json(memberFromPublic(await getMember(request, env)));
      }
    }
    throw new ApiError("İşlem bulunamadı.", 404);
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status);
    console.error("Member operation failed:", e?.message);
    return json({ error: "İşlem tamamlanamadı. Lütfen tekrar deneyin." }, 500);
  }
}
function memberFromPublic(member) {
  const { id: _id, ...rest } = member;
  return rest;
}
