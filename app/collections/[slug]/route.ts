import { storefrontPages } from "../../../lib/storefront";
export function GET(request: Request) {
  const slug = new URL(request.url).pathname.split("/").filter(Boolean)[1] || "";
  // Kaldırılan "Doğal taşlı takılar" bölümü: eski bağlantılar kolyelere gider (ürünler kolyelerde duruyor).
  if (slug === "gemstones") return Response.redirect(new URL("/collections/necklaces", request.url), 301);
  const page = storefrontPages.collection(slug);
  return new Response(page.html, {
    status: page.status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
