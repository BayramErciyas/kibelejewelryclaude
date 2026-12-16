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
    return new Response(storefrontPages.memberAccount(content).html, { headers });
  }
  // 2. Mağaza yöneticisi (ChatGPT girişi).
  const userId = request.headers.get("oai-authenticated-user-id");
  const email = request.headers.get("oai-authenticated-user-email");
  if (userId && email) {
    const admin = await canManageCatalog(request, env);
    const content = `<h2 data-en="Welcome back" data-tr="Tekrar hoş geldiniz">Welcome back</h2><p data-en="You are signed in." data-tr="Oturumunuz açık.">You are signed in.</p><p class="account-email" translate="no">${escapeHtml(email)}</p>${admin ? '<a class="button dark" href="/admin" data-en="Manage products" data-tr="Ürünleri yönet">Manage products</a>' : ""}<a class="link-button" href="/signout-with-chatgpt?return_to=%2F" target="_top" data-en="Sign out" data-tr="Oturumu kapat">Sign out</a>`;
    return new Response(storefrontPages.account(content).html, { headers });
  }
  // 3. Oturum yok: Oturum açma sayfasına.
  return Response.redirect(new URL("/login", request.url), 302);
}
