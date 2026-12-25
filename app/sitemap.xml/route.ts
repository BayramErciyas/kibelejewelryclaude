// SİTE HARİTASI: Arama motorları için tüm vitrin sayfaları ve satıştaki ürünler.
// Altın ürünler ve altın sayfaları (şimdilik gizli, bkz. GOLD_COMING_SOON) ile yönetim/hesap sayfaları listelenmez.
import { env } from "cloudflare:workers";
import { handleCatalog } from "../../lib/catalog-service.js";
import { collectionPages } from "../../lib/page-config.js";
export const dynamic = "force-dynamic";
const STATIC = ["/", "/design-your-gift", "/faq", "/contact", "/returns", "/terms", "/kvkk", "/privacy", "/pre-information", "/distance-sales", "/imprint"];
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  let products: { id: number; material?: string; active?: boolean; stock?: number }[] = [];
  try {
    const res = await handleCatalog(new Request(origin + "/api/catalog"), env);
    products = ((await res.json()) as { products?: typeof products }).products || [];
  } catch {}
  const collections = Object.entries(collectionPages)
    .filter(([slug, c]) => !slug.startsWith("gold") && (c as { material?: string }).material !== "Gold")
    .map(([slug]) => "/collections/" + slug);
  const items = products.filter((p) => p.material !== "Gold" && p.active !== false).map((p) => "/products/" + p.id);
  const today = new Date().toISOString().slice(0, 10);
  const urls = [...STATIC, ...collections, ...items]
    .map((path) => `<url><loc>${origin}${path}</loc><lastmod>${today}</lastmod></url>`)
    .join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
