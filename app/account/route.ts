import { env } from "cloudflare:workers";
import { storefrontPages } from "../../lib/storefront";
import { canManageCatalog } from "../../lib/catalog-service.js";
import { getMember } from "../../lib/member-service.js";
import memberAccount from "../../templates/member-account.html?raw";
export const dynamic = "force-dynamic";
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c,
  );
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};
export async function GET(request: Request) {
  // 1. Club üyesi: Hesabım sayfası (profil kartı + karşılama penceresi).
  const member = await getMember(request, env);
  if (member) {
    const { id: _id, ...publicMember } = member;
    const name = member.firstName ? `, ${member.firstName}` : "";
    const tokens: Record<string, string> = {
      MEMBER_JSON: JSON.stringify(publicMember),
      PROGRESS: String(member.profileProgress),
      GREETING_EN: `Welcome${name}`,
      GREETING_TR: `Hoş geldiniz${name}`,
      EMAIL: member.email,
    };
    let content = memberAccount.replace(
      "{{PROFILE_CARD_HIDDEN}}",
      member.profileProgress >= 100 ? "hidden" : "",
    );
    for (const [key, value] of Object.entries(tokens))
      content = content.replaceAll(`{{${key}}}`, escapeHtml(value));
    // Mağaza yöneticisiyse Hesabım sayfasında "Ürünleri yönet" bağlantısı görünür.
    if (await canManageCatalog(request, env))
      content =
        '<p class="admin-link"><a class="button dark" href="/admin" data-en="Manage products" data-tr="Ürünleri yönet">Ürünleri yönet</a></p>' +
        content;
    return new Response(storefrontPages.memberAccount(content).html, { headers });
  }
  // 2. Oturum yok: Oturum açma sayfasına.
  return Response.redirect(new URL("/login", request.url), 302);
}
