import html, { withAnalytics } from "../lib/storefront";
export function GET() {
  return new Response(withAnalytics(html), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
