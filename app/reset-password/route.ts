import { storefrontPages } from "../../lib/storefront";
export const dynamic = "force-dynamic";
export function GET() {
  const page = storefrontPages.utility("reset-password");
  return new Response(page.html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      // Bağlantıdaki belirteç başka sitelere gönderilmesin.
      "Referrer-Policy": "no-referrer",
    },
  });
}
