/* KİBELE — iyzico kartla ödeme (Checkout Form / ortak ödeme sayfası)
 * Kart bilgisi bu siteye hiç girmez: müşteri iyzico'nun güvenli sayfasında öder, iyzico sonucu
 * /api/orders/iyzico/callback adresine bildirir; sonuç iyzico'dan tekrar sorgulanarak doğrulanır.
 * Ayarlar (Cloudflare gizli değişkenleri): IYZICO_API_KEY, IYZICO_SECRET_KEY
 *   npx wrangler secret put IYZICO_API_KEY   (ve IYZICO_SECRET_KEY)
 * IYZICO_MODE (scripts/deploy-cloudflare.mjs): "sandbox" deneme ortamıdır ve yalnızca yönetici hesaplarında açılır;
 * "live" gerçek ödemedir, tüm müşterilerde açılır. Anahtar yoksa ödeme kapalıdır, sipariş "Ödeme bekliyor" kalır.
 */
const HOSTS = { sandbox: "https://sandbox-api.iyzipay.com", live: "https://api.iyzipay.com" };
export const iyzicoMode = (env) => (env.IYZICO_MODE === "live" ? "live" : "sandbox");
export const iyzicoReady = (env) => Boolean(env.IYZICO_API_KEY && env.IYZICO_SECRET_KEY);

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// IYZWSv2 imzası: HMAC-SHA256(secret, randomKey + uriPath + gövde) → base64("apiKey:..&randomKey:..&signature:..")
async function call(env, uriPath, body) {
  const payload = JSON.stringify(body);
  const randomKey = Date.now() + "" + Math.random().toString().slice(2, 10);
  const signature = await hmacHex(env.IYZICO_SECRET_KEY, randomKey + uriPath + payload);
  const auth = btoa(`apiKey:${env.IYZICO_API_KEY}&randomKey:${randomKey}&signature:${signature}`);
  const res = await fetch(HOSTS[iyzicoMode(env)] + uriPath, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "IYZWSv2 " + auth, "x-iyzi-rnd": randomKey },
    body: payload,
  });
  const data = await res.json().catch(() => ({}));
  if (data.status !== "success") console.error("iyzico error:", data.errorCode, data.errorMessage);
  return data;
}
const money = (n) => (Math.round(n * 100) / 100).toFixed(2);
// Telefon iyzico'nun beklediği +90... biçimine çevrilir.
function gsm(phone) {
  const d = String(phone || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) return d;
  if (d.startsWith("00")) return "+" + d.slice(2);
  if (d.startsWith("90") && d.length === 12) return "+" + d;
  return "+90" + d.replace(/^0/, "");
}
// ÖDEME SAYFASI: Tutar her zaman Türk lirası (totalTry) ile alınır; fiyatı 0 olan satırlar (hediye kutusu) sepete girmez.
export async function startPayment(env, { order, origin, ip, locale }) {
  const lines = order.items.filter((x) => x.unitPriceTry > 0);
  const basket = lines.map((x, i) => ({
    id: String(x.productId || "item") + "-" + (i + 1),
    name: String(x.name).slice(0, 100),
    category1: "Takı",
    itemType: "PHYSICAL",
    price: money(x.unitPriceTry * x.qty),
  }));
  const price = money(lines.reduce((a, x) => a + Math.round(x.unitPriceTry * x.qty * 100), 0) / 100);
  const words = order.customerName.split(/\s+/).filter(Boolean);
  const surname = words.length > 1 ? words.pop() : words[0] || "-";
  const name = words.join(" ") || surname;
  const address = { contactName: order.customerName, city: order.city, country: order.country, address: order.address, zipCode: order.postalCode || undefined };
  const data = await call(env, "/payment/iyzipos/checkoutform/initialize/auth/ecom", {
    locale: locale === "en" ? "en" : "tr",
    conversationId: String(order.id),
    price,
    paidPrice: price,
    currency: "TRY",
    basketId: String(order.id),
    paymentGroup: "PRODUCT",
    callbackUrl: `${origin}/api/orders/iyzico/callback?order=${order.id}`,
    enabledInstallments: [1, 2, 3, 6, 9],
    buyer: {
      id: String(order.memberId || order.id),
      name,
      surname,
      gsmNumber: gsm(order.phone),
      email: order.email,
      identityNumber: "11111111111", // TC kimlik no istenmez; iyzico bu durumda bu değeri kabul eder
      registrationAddress: order.address,
      ip: ip || "85.34.78.112",
      city: order.city,
      country: order.country,
      zipCode: order.postalCode || undefined,
    },
    shippingAddress: address,
    billingAddress: address,
    basketItems: basket,
  });
  if (data.status !== "success" || !data.paymentPageUrl) return null;
  return { url: data.paymentPageUrl, token: data.token, price: Number(price) };
}
// SONUÇ: iyzico'nun gönderdiği token ile ödeme iyzico'dan sorgulanır; yalnızca SUCCESS ödendi sayılır.
export async function paymentResult(env, token, orderId) {
  const data = await call(env, "/payment/iyzipos/checkoutform/auth/ecom/detail", {
    locale: "tr",
    conversationId: String(orderId),
    token: String(token),
  });
  return {
    paid: data.status === "success" && data.paymentStatus === "SUCCESS",
    basketId: String(data.basketId ?? ""),
    currency: data.currency,
    price: Number(data.price),
    paymentId: String(data.paymentId ?? ""),
    message: data.errorMessage || "",
  };
}
