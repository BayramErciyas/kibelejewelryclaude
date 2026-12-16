import { storefrontPages } from "../../../lib/storefront";
// ÜRÜN SAYFASI: /products/12 — ürün bilgileri tarayıcıda katalogdan doldurulur.
export function GET(request: Request) {
  const id = new URL(request.url).pathname.split("/").filter(Boolean)[1] || "";
  const page = storefrontPages.product(id);
  return new Response(page.html, {
    status: page.status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
