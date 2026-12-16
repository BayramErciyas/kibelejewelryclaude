import { env } from "cloudflare:workers";
import { storefrontPages } from "../../lib/storefront";
import { getMember } from "../../lib/member-service.js";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  // Oturumu açık üye doğrudan Hesabım sayfasına gider.
  if (await getMember(request, env)) return Response.redirect(new URL("/account", request.url), 302);
  const page = storefrontPages.utility("login");
  return new Response(page.html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
