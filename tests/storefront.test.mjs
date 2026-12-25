import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { seedProducts } from "../lib/seed.js";

const nodes = new Map();
function element(selector) {
  if (!nodes.has(selector)) {
    nodes.set(selector, {
      value: selector === "#metal" ? "All" : selector === "#sort" ? "featured" : "",
      textContent: "",
      innerHTML: "",
      open: false,
      style: {
        setProperty(key, value) {
          this[key] = value;
        },
      },
      classList: {
        values: new Set(),
        add(name) {
          this.values.add(name);
        },
        remove(name) {
          this.values.delete(name);
        },
        contains(name) {
          return this.values.has(name);
        },
        toggle(name, value) {
          const enabled = value ?? !this.values.has(name);
          enabled ? this.values.add(name) : this.values.delete(name);
          return enabled;
        },
      },
      addEventListener() {},
      setAttribute(name, value) {
        this[name] = value;
      },
      scrollIntoView() {},
      focus() {},
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
    });
  }
  return nodes.get(selector);
}
const catalog = seedProducts.map((product) => ({
  ...product,
  price: product.id === 63 ? 125.55 : product.price,
  // Testler katalog fiyatından bağımsız: 1 numaralı ürün sabit ₺8.990.
  priceTry: product.id === 63 ? 8990 : product.priceTry,
  description: product.detail,
  images: [product.image],
  stock: 2,
  active: true,
}));
const root = element("root");
const context = vm.createContext({
  console,
  Intl,
  URL,
  URLSearchParams,
  // Ülke seçimi testte değiştirilebilir (kibele-country).
  localStorage: {
    store: {},
    getItem(key) {
      return this.store[key] ?? null;
    },
    setItem(key, value) {
      this.store[key] = String(value);
    },
  },
  document: {
    querySelector: element,
    querySelectorAll: () => [],
    documentElement: root,
    addEventListener() {},
  },
  window: {
    scrollY: 0,
    innerHeight: 900,
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    location: { assign() {} },
  },
  // Kur: 1 ₺ = 0,02 € = 0,025 $ = 3,1 ¥
  fetch: async () => ({
    ok: true,
    json: async () => ({
      products: catalog,
      settings: {},
      rates: { EUR: 0.02, USD: 0.025, JPY: 3.1, date: "2026-12-01" },
    }),
  }),
  BroadcastChannel: class {
    postMessage() {}
  },
  setInterval() {},
  setTimeout() {},
  clearTimeout() {},
  requestAnimationFrame() {},
});
// Vitrinde fiyatlar gizli (HIDE_PRICES): fiyat yazısı boş, fiyat sıralaması yok.
assert(fs.readFileSync("public/app.js", "utf8").includes("const HIDE_PRICES = true"));
// Altın ürünler şimdilik gizli (GOLD_COMING_SOON); tüm katalog testleri bayrak kapalıyken çalışır.
assert(fs.readFileSync("public/app.js", "utf8").includes("const GOLD_COMING_SOON = true"));
vm.runInContext(
  fs.readFileSync("public/app.js", "utf8").replace("const HIDE_PRICES = true", "const HIDE_PRICES = false").replace("const GOLD_COMING_SOON = true", "const GOLD_COMING_SOON = false"),
  context,
);
await new Promise(setImmediate);
const run = (code) => vm.runInContext(code, context);
assert.equal(run("products.length"), seedProducts.length);
assert.equal(run("catalogLoaded"), true);
run("filterCategory('Rings')");
assert(element("#result-count").textContent.startsWith(String(seedProducts.filter((p) => p.category === "Rings").length)));
run("resetFilters(); filterMetal('Silver')");
assert(element("#result-count").textContent.startsWith(String(seedProducts.filter((p) => p.material === "Silver").length)));
run("resetFilters(); getElement('#search').value = 'kelebek açık'; renderProducts()");
assert(element("#result-count").textContent.startsWith("1"));
run("resetFilters(); toggleFavorite(63)");
assert.equal(run("favorites.length"), 1);
// Favoriler ve sepet artık ayrı sayfalardır; yönlendirme hatasız çalışmalı.
run("showFavorites(); openCart()");
// Arama: Türkçe sözcükler İngilizce kategorilerle eşleşir.
assert(run("searchProducts('yüzük').length") > 0);
assert.equal(run("searchProducts('').length"), 0);
// Sepet sayfası: dolu ve boş durumlar.
run("cart = [{ id: 63, size: 'One size', qty: 1 }]");
run("renderCartPage()");
assert(element("#cart-page").innerHTML.includes("cart-row"));
run("cart = []; renderCartPage()");
assert(element("#cart-page").innerHTML.includes("Alışverişe Devam Et"));
// Türkçe açılışta ondalık ayırıcı virgüldür.
assert(run("formatPrice(125.55)").includes("125,55"));
run("quickAdd(63)");
assert(element("#modal-content").innerHTML.includes("gallery-thumbs"));
element("#size").value = "One size";
run("addToCart(63); changeQty(0, 1); changeQty(0, 1)");
assert.equal(run("cart[0].qty"), 2);
// Para birimi dile göre: Türkçe ₺, İngilizce $, Almanca €, Japonca ¥; ₺ dışındakiler kurla hesaplanır.
assert.equal(run("cartCurrency()"), "TRY");
assert.equal(run("total()"), 17980);
assert(run("productPrice(products.find((p) => p.id === 63))").includes("₺"));
run("language = 'en'");
assert.equal(run("cartCurrency()"), "USD");
assert.equal(run("total()"), 2 * Math.round(8990 * 0.025));
assert(run("productPrice(products.find((p) => p.id === 63))").includes("$"));
assert.equal(run("pName(products.find((p) => p.id === 7))"), "Cappadocia balloon necklace");
run("language = 'de'");
assert.equal(run("cartCurrency()"), "EUR");
assert.equal(run("total()"), 2 * Math.round(8990 * 0.02));
run("language = 'ja'");
assert.equal(run("cartCurrency()"), "JPY");
assert.equal(run("total()"), 2 * Math.round(8990 * 3.1));
run("language = 'tr'");
assert.equal(run("pName(products.find((p) => p.id === 7))"), "Kapadokya balon kolye");
// Kur yoksa: İngilizcede $ yerine kayıtlı € fiyatı gösterilir; Türkçe ₺ kalır.
run("rates = null; language = 'en'");
assert.equal(run("cartCurrency()"), "EUR");
assert.equal(run("total()"), 251.1);
run("language = 'tr'");
run("products.find((p) => p.id === 63).stock = 0; reconcileCart()");
assert.equal(run("cart.length"), 0);
assert.equal(run("escapeHtml('<script>')"), "&lt;script&gt;");
run("window.scrollY = 180; updateCampaignHeader()");
assert.equal(root.style["--header-progress"], "1");
run("toggleMenu(true)");
assert.equal(element("#main-nav").inert, false);
run("toggleMenu(false)");
assert.equal(element("#main-nav").inert, true);
assert.equal(run("language"), "tr", "Site Türkçe açılmalı");
run("toggleLanguage()");
assert.equal(root.lang, "en");
run("toggleLanguage()");
assert.equal(root.lang, "tr");
console.log(
  "PASS: storefront loading, category/material/search filters, favorites, gallery, cents, cart stock, escaping, scroll, menu and language.",
);
