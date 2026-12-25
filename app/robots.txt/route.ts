// ROBOTS: Arama motorlarına site haritasını gösterir; yönetim, API ve hesap sayfaları taranmaz.
export function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const body = ["User-agent: *", "Allow: /", "Disallow: /admin", "Disallow: /api/", "Disallow: /account", "Disallow: /cart", "Disallow: /reset-password", "", `Sitemap: ${origin}/sitemap.xml`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
