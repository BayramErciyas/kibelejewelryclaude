// Görünen içerikleri templates/*.html içinde düzenleyin.
import { env } from "cloudflare:workers";
import shell from "../templates/storefront.html?raw";
import productList from "../templates/product-list.html?raw";
import collectionLayout from "../templates/collection.html?raw";
import materialsContent from "../templates/materials.html?raw";
import worldContent from "../templates/our-world.html?raw";
import regionPanel from "../templates/region-panel.html?raw";
import accountContent from "../templates/account.html?raw";
import utilityLayout from "../templates/utility.html?raw";
import favoritesContent from "../templates/favorites.html?raw";
import cartContent from "../templates/cart.html?raw";
import productLayout from "../templates/product.html?raw";
import loginContent from "../templates/login.html?raw";
import giftDesignerContent from "../templates/gift-designer.html?raw";
import resetPasswordContent from "../templates/reset-password.html?raw";
import { createPageRenderer } from "./page-renderer.js";
const pages = createPageRenderer({
  shell: shell.replace("<!-- REGION_PANEL -->", regionPanel),
  accountContent,
  productList,
  collectionLayout,
  materialsContent,
  worldContent,
  utilityLayout,
  productLayout,
  utilityContent: {
    favorites: favoritesContent,
    cart: cartContent,
    login: loginContent,
    "reset-password": resetPasswordContent,
    "design-your-gift": giftDesignerContent,
  },
});
// ZİYARETÇİ ÖLÇÜMÜ: GA_MEASUREMENT_ID ve CLARITY_PROJECT_ID ortam değişkenleri (scripts/deploy-cloudflare.mjs "vars")
// her istekte sayfaya window.KIBELE_ANALYTICS olarak yazılır. Scriptleri tarayıcı yalnızca çerez onayından sonra yükler
// (public/app.js: ZİYARETÇİ ÖLÇÜMÜ). Kimlik biçimi denetlenir; tanımlı değilse hiçbir şey eklenmez.
// /admin bu kabuğu kullanmaz (lib/admin-html.ts), bu yüzden yönetim sayfalarında ölçüm yoktur.
function analyticsConfig() {
  const ga = String(env?.GA_MEASUREMENT_ID || "").trim();
  const clarity = String(env?.CLARITY_PROJECT_ID || "").trim();
  const config: Record<string, string> = {};
  if (/^G-[A-Z0-9]{4,20}$/i.test(ga)) config.ga = ga.toUpperCase();
  if (/^[a-z0-9]{4,20}$/i.test(clarity)) config.clarity = clarity;
  return Object.keys(config).length ? `<script>window.KIBELE_ANALYTICS=${JSON.stringify(config)}</script>` : "";
}
export function withAnalytics(html: string) {
  return html.replace("<!-- ANALYTICS_CONFIG -->", analyticsConfig());
}
type Page = { html: string; status: number };
const wrap =
  <A extends unknown[]>(render: (...args: A) => Page) =>
  (...args: A): Page => {
    const page = render(...args);
    return { ...page, html: withAnalytics(page.html) };
  };
export const storefrontPages = Object.fromEntries(
  Object.entries(pages).map(([name, value]) => [name, typeof value === "function" ? wrap(value) : value]),
) as typeof pages;
export default pages.home;
