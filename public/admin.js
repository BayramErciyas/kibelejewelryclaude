/* KİBELE — Yönetim paneli
 * Sayfa yapısı: templates/admin.html
 * Tasarım: public/admin.css
 * Veritabanı ve yetkilendirme: lib/catalog-service.js
 * Yönetici yetkisi tarayıcıda değil, sunucuda kontrol edilir.
 */
"use strict";
const getElement = (s) => document.querySelector(s),
  escapeHtml = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
let products = [],
  rates = null,
  settings = {},
  editingId = null,
  photos = [],
  uploading = 0,
  dirty = false,
  heroDraft = null;
const categories = {
  Rings: "Yüzük",
  Necklaces: "Kolye",
  Earrings: "Küpe",
  Bracelets: "Bileklik",
};
const formatPrice = (n) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "EUR" }).format(n);
// 1. BİLDİRİMLER VE SUNUCU İSTEKLERİ
function notify(text) {
  getElement("#admin-toast").textContent = text;
  getElement("#admin-toast").classList.add("visible");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(
    () => getElement("#admin-toast").classList.remove("visible"),
    4000,
  );
}
async function requestApi(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", ...options });
  const result = await response.json();
  if (!response.ok) {
    const err = new Error(result.error || "İşlem tamamlanamadı.");
    err.status = response.status;
    throw err;
  }
  return result;
}
function broadcast() {
  try {
    new BroadcastChannel("kibele-catalog").postMessage("updated");
  } catch {}
  try {
    localStorage.setItem("kibele-catalog-updated", String(Date.now()));
  } catch {}
}
function stateError(error) {
  if (error.status === 401 || error.status === 403) {
    getElement("#app-content").hidden = true;
    getElement("#auth-state").hidden = false;
    getElement("#auth-state").innerHTML = /* HTML */ `
      <h2>${error.status === 401 ? "Hesabınızla giriş yapın" : "Bu hesap yetkili değil"}</h2>
      <p>${escapeHtml(error.message)}</p>
      <a class="primary" href="/login?next=/admin">
        ${error.status === 401 ? "Oturum aç" : "Başka hesapla oturum aç"}
      </a>
      <a class="secondary" href="/">Mağazaya dön</a>
    `;
  } else notify(error.message);
}
// DÖVİZ: rates = 1 ₺'nin € ve $ karşılığı (sunucudan, 6 saatte bir yenilenir). € ve $ tam sayıya yuvarlanır.
const money = (n, currency) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, maximumFractionDigits: currency === "TRY" ? 2 : 0 }).format(n);
const convert = (tl, currency) => (tl > 0 && rates?.[currency] ? Math.max(1, Math.round(tl * rates[currency])) : null);
function rateText() {
  if (!rates) return "Kur alınamadı; € fiyatı son kayıtlı haliyle kalır.";
  const fmt = (n) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
  const date = rates.date ? new Date(rates.date + "T00:00:00").toLocaleDateString("tr-TR") : "";
  return `1 € = ${fmt(1 / rates.EUR)} ₺ · 1 $ = ${fmt(1 / rates.USD)} ₺${date ? " · " + date : ""}`;
}
function renderRate() {
  const stat = getElement("#stat-rate");
  if (stat) stat.innerHTML = rates ? `<small>1 € = </small>${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(1 / rates.EUR)} ₺` : "—";
}
// Düzenleme ekranı: ₺ yazıldıkça € ve $ karşılıkları güncellenir.
function updateConverted() {
  const tl = Number(getElement("#price-try").value);
  const eur = convert(tl, "EUR"),
    usd = convert(tl, "USD");
  getElement("#converted-eur").textContent = eur ? money(eur, "EUR") : "—";
  getElement("#converted-usd").textContent = usd ? money(usd, "USD") : "—";
  getElement("#rate-note").textContent = rateText();
}
// 2. ÜRÜN TABLOSU: Yükleme, arama ve durum filtreleri.
async function loadCatalog() {
  try {
    const data = await requestApi("/api/admin/catalog");
    products = data.products;
    settings = data.settings;
    rates = data.rates || null;
    renderRate();
    getElement("#example-notice").hidden = data.initialized;
    getElement("#auth-state").hidden = true;
    getElement("#app-content").hidden = false;
    renderList();
    getElement("#hero-preview").src = settings.heroImage || "/assets/hero.jpg";
    return true;
  } catch (e) {
    stateError(e);
    return false;
  }
}
function renderList() {
  const q = getElement("#admin-search").value.trim().toLocaleLowerCase("tr"),
    filter = getElement("#status-filter").value;
  const list = products.filter(
    (p) =>
      (!q ||
        [p.name, p.nameTr, p.stone, p.stoneTr, p.description]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(q)) &&
      (filter === "all" ||
        (filter === "active" && p.active) ||
        (filter === "draft" && !p.active) ||
        (filter === "empty" && p.stock === 0)),
  );
  getElement("#stat-total").textContent = products.length;
  getElement("#stat-active").textContent = products.filter((p) => p.active).length;
  getElement("#stat-empty").textContent = products.filter((p) => p.stock === 0).length;
  getElement("#product-list").innerHTML = list.length
    ? list
        .map(
          (p) => /* HTML */ `
            <tr data-id="${p.id}">
              <td>
                <div class="product-cell">
                  <img src="${escapeHtml(p.image)}" alt="" />
                  <div>
                    <input class="quick-name" data-field="nameTr" maxlength="120" value="${escapeHtml(p.nameTr || p.name)}" aria-label="Ürün adı (#${p.id})" oninput="markRow(this)" />
                    <small>${categories[p.category] || escapeHtml(p.category)} · #${p.id}</small>
                  </div>
                </div>
              </td>
              <td>
                <div class="quick-prices">
                  <label class="quick-money" title="Satış fiyatı (₺)">
                    <span>₺</span>
                    <input type="number" min="1" step="0.01" inputmode="decimal" data-field="priceTry" value="${p.priceTry || ""}" placeholder="—" aria-label="₺ fiyatı: ${escapeHtml(p.nameTr || p.name)}" oninput="markRow(this); updateRowConverted(this)" />
                  </label>
                  <span class="row-converted" data-converted>${rowConvertedText(p.priceTry, p.price)}</span>
                </div>
              </td>
              <td>
                <input class="quick-stock ${p.stock === 0 ? "stock-empty" : ""}" type="number" min="0" step="1" inputmode="numeric" data-field="stock" value="${p.stock}" aria-label="Stok: ${escapeHtml(p.nameTr || p.name)}" oninput="markRow(this)" />
              </td>
              <td>
                <button class="badge badge-toggle ${p.active ? "" : "draft"}" type="button" data-active="${p.active}" title="Yayında / Taslak arasında geçiş için tıklayın" onclick="toggleRowActive(this)">
                  ${p.active ? "Yayında" : "Taslak"}
                </button>
              </td>
              <td class="row-actions">
                <button class="quick-save" type="button" onclick="quickSave(${p.id}, this)">Kaydet</button>
                <button class="sale-button" type="button" onclick="openSale(${p.id})" ${p.stock === 0 ? "disabled" : ""}>Satış</button>
                <button class="edit-button" onclick="editProduct(${p.id})">Düzenle ↗</button>
              </td>
            </tr>
          `,
        )
        .join("")
    : '<tr><td class="empty" colspan="5">Bu seçime uygun ürün yok. Yeni bir ürün ekleyebilirsiniz.</td></tr>';
}
// 3. PANEL GEÇİŞLERİ VE ÜRÜN FORMU
function switchView(view, force = false) {
  if (uploading) {
    notify("Fotoğraf yüklemesinin bitmesini bekleyin.");
    return;
  }
  if (
    dirty &&
    !force &&
    !window.confirm("Kaydedilmemiş değişiklikleriniz var. Çıkmak istiyor musunuz?")
  )
    return;
  dirty = false;
  ["products", "editor", "orders", "appearance"].forEach(
    (x) => (getElement("#" + x + "-view").hidden = x !== view),
  );
  document
    .querySelectorAll(".nav-item")
    .forEach((e) => e.classList.toggle("active", e.dataset.view === view));
  getElement("#breadcrumb").textContent =
    { products: "Ürünler", editor: "Ürün düzenle", orders: "Siparişler", appearance: "Vitrin görseli" }[view];
  if (view === "orders") loadOrders();
  window.scrollTo({ top: 0, behavior: "instant" });
}
// Ürün bilgileri sekmeleri: Türkçe / English
function showLangTab(lang) {
  for (const code of ["tr", "en"]) {
    getElement("#tab-" + code).setAttribute("aria-selected", String(code === lang));
    getElement("#pane-" + code).hidden = code !== lang;
  }
}
function stepStock(n) {
  const input = getElement("#stock-input");
  input.value = Math.max(0, (Number(input.value) || 0) + n);
  dirty = true;
}
function editProduct(id = null) {
  if (dirty && !window.confirm("Kaydedilmemiş değişikliklerden çıkılsın mı?")) return;
  const p = products.find((p) => p.id === id);
  editingId = p?.id ?? null;
  photos = [...(p?.images || [])];
  getElement("#product-form").reset();
  const form = getElement("#product-form").elements;
  for (const name of [
    "name",
    "description",
    "category",
    "material",
    "stone",
    "series",
    "tag",
    "price",
    "stock",
    "nameTr",
    "descriptionTr",
    "stoneTr",
    "plating",
    "weight",
  ])
    if (p) form[name].value = p[name] ?? "";
  if (p) form.priceTry.value = p.priceTry ? p.priceTry : "";
  form.price.value = p ? p.price : "";
  updateConverted();
  form.active.checked = p ? p.active : true;
  showLangTab("tr");
  getElement("#form-error").hidden = true;
  getElement("#editor-title").textContent = p ? "Ürünü düzenle" : "Yeni ürün";
  getElement("#delete-product").hidden = !p;
  getElement("#save-state").textContent = "";
  dirty = false;
  switchView("editor", true);
  renderPhotos();
  updateSaveLabel();
}
function updateSaveLabel() {
  const text = getElement("#product-form").elements.active.checked
    ? "Kaydet ve yayınla"
    : "Taslak olarak kaydet";
  getElement("#save-top").textContent = text;
  getElement("#save-bottom").textContent = text;
}
getElement("#product-form").addEventListener("input", () => {
  dirty = true;
  updateSaveLabel();
});
window.addEventListener("beforeunload", (e) => {
  if (dirty || uploading) {
    e.preventDefault();
    e.returnValue = "";
  }
});
// 4. FOTOĞRAFLAR: Sıralama, kapak seçimi ve yükleme.
function renderPhotos() {
  getElement("#photo-count").textContent = photos.length + " / 8";
  getElement("#photo-grid").innerHTML = photos
    .map(
      (url, i) => /* HTML */ `
        <div class="photo-tile">
          <img src="${escapeHtml(url)}" alt="Ürün fotoğrafı ${i + 1}" />
          ${i === 0 ? '<span class="cover">KAPAK</span>' : ""}
          <div class="photo-actions">
            <button
              type="button"
              aria-label="Fotoğrafı sola taşı"
              onclick="movePhoto(${i},-1)"
              ${i === 0 ? "disabled" : ""}
            >
              ←
            </button>
            <button type="button" onclick="removePhoto(${i})">Kaldır</button>
            <button
              type="button"
              aria-label="Fotoğrafı sağa taşı"
              onclick="movePhoto(${i},1)"
              ${i === photos.length - 1 ? "disabled" : ""}
            >
              →
            </button>
          </div>
        </div>
      `,
    )
    .join("");
  getElement("#upload-zone").hidden = photos.length >= 8;
}
function movePhoto(i, d) {
  [photos[i], photos[i + d]] = [photos[i + d], photos[i]];
  dirty = true;
  renderPhotos();
}
function removePhoto(i) {
  photos.splice(i, 1);
  dirty = true;
  renderPhotos();
}
async function optimizedFile(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error("5 MB altında JPG, PNG veya WebP fotoğraf seçin.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob) throw new Error("Fotoğraf hazırlanamadı.");
  return new File([blob], "jewelry.webp", { type: blob.type });
}
async function upload(file) {
  const optimized = await optimizedFile(file);
  const data = new FormData();
  data.set("file", optimized);
  return (await requestApi("/api/admin/uploads", { method: "POST", body: data })).url;
}
function setBusy(value) {
  getElement("#save-top").disabled = value;
  getElement("#save-bottom").disabled = value;
}
async function uploadProductPhotos(input) {
  if (uploading) return;
  const files = Array.from(input.files);
  if (photos.length + files.length > 8) {
    notify("Bir ürüne en fazla 8 fotoğraf ekleyebilirsiniz.");
    input.value = "";
    return;
  }
  uploading++;
  setBusy(true);
  try {
    for (let i = 0; i < files.length; i++) {
      getElement("#upload-state").textContent = `Fotoğraf yükleniyor… ${i + 1} / ${files.length}`;
      photos.push(await upload(files[i]));
      dirty = true;
      renderPhotos();
    }
    getElement("#upload-state").textContent =
      "Fotoğraflar hazır. Ürünü kaydettiğinizde vitrinde görünür.";
  } catch (e) {
    getElement("#upload-state").textContent = e.message;
    stateError(e);
  } finally {
    uploading--;
    setBusy(false);
    input.value = "";
  }
}
// 5. KALICI KAYIT: Kaydetme, silme ve vitrine yenileme bildirimi.
async function saveProduct() {
  if (uploading) {
    notify("Fotoğraf yüklemesinin bitmesini bekleyin.");
    return;
  }
  const f = getElement("#product-form").elements;
  const formError = getElement("#form-error");
  // Eksik bilgi: hatayı kaydet düğmesinin üstünde gösterir ve ilgili alana götürür.
  const fail = (message, field, tab) => {
    formError.textContent = message;
    formError.hidden = false;
    if (tab) showLangTab(tab);
    field?.focus();
  };
  formError.hidden = true;
  if (!photos.length) return fail("En az bir ürün fotoğrafı ekleyin.", getElement("#product-photos"));
  if (!f.nameTr.value.trim() && !f.name.value.trim())
    return fail("Ürün adını yazın.", f.nameTr, "tr");
  // Kategori ve materyal yeni üründe boş gelir; seçilmeden kaydedilmez (yanlış sayfada görünmesin).
  if (!f.category.value) return fail("Kategori seçin (Yüzük, Kolye, Küpe…). Ürün bu kategorinin sayfasında görünür.", f.category);
  if (!f.material.value) return fail("Materyal seçin (Altın, Gümüş, Doğal taş).", f.material);
  if (f.material.value === "Gold" && f.plating.value)
    return fail("Gerçek altın ürün kaplamalı seçilemez. Altın kaplama gümüş için materyali \"925 ayar gümüş\", kaplamayı \"Altın kaplama\" seçin.", f.material);
  if (!(Number(f.priceTry.value) > 0)) return fail("₺ satış fiyatını yazın.", f.priceTry);
  // € fiyatı sunucuda güncel kurla hesaplanır; kur alınamazsa mevcut € fiyatı (yoksa tahmini) gönderilir.
  const eurPrice = convert(Number(f.priceTry.value), "EUR") || Number(f.price.value);
  if (!eurPrice) return fail("Döviz kuru şu anda alınamadı. Lütfen biraz sonra tekrar deneyin.", f.priceTry);
  if (!Number.isInteger(Number(f.stock.value)) || Number(f.stock.value) < 0)
    return fail("Stok 0 veya daha büyük bir tam sayı olmalı.", f.stock);
  // İngilizce boş bırakılan alanlar Türkçe bilgilerle doldurulur.
  const payload = {
    name: f.name.value.trim() || f.nameTr.value.trim(),
    description: f.description.value.trim() || f.descriptionTr.value.trim(),
    category: f.category.value,
    material: f.material.value,
    stone: f.stone.value.trim() || f.stoneTr.value.trim(),
    series: f.series.value,
    tag: f.tag.value,
    price: eurPrice,
    priceTry: Number(f.priceTry.value),
    nameTr: f.nameTr.value,
    descriptionTr: f.descriptionTr.value,
    stoneTr: f.stoneTr.value,
    plating: f.plating.value,
    weight: f.weight.value.trim(),
    stock: Number(f.stock.value),
    active: f.active.checked,
    images: photos,
  };
  setBusy(true);
  getElement("#save-state").textContent = "Kaydediliyor…";
  try {
    const result = await requestApi("/api/admin/products" + (editingId ? "/" + editingId : ""), {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    products = result.products;
    settings = result.settings;
    rates = result.rates || rates;
    getElement("#example-notice").hidden = true;
    dirty = false;
    broadcast();
    renderList();
    switchView("products", true);
    notify("Ürün kaydedildi. Mağazanız güncellendi.");
  } catch (e) {
    getElement("#save-state").textContent = e.message;
    stateError(e);
  } finally {
    setBusy(false);
  }
}
// Satırdaki "Yayında / Taslak" rozeti tıklanınca durum değişir; "Kaydet" ile kaydedilir.
function toggleRowActive(button) {
  const active = button.dataset.active !== "true";
  button.dataset.active = String(active);
  button.textContent = active ? "Yayında" : "Taslak";
  button.classList.toggle("draft", !active);
  markRow(button);
}
// LİSTEDEN HIZLI DÜZENLEME: ₺ ve stok satırda değiştirilir, "Kaydet" ile kaydedilir; € ve $ anında hesaplanır.
function rowConvertedText(tl, fallbackEur) {
  const eur = convert(tl, "EUR"),
    usd = convert(tl, "USD");
  if (eur && usd) return `${money(eur, "EUR")} · ${money(usd, "USD")}`;
  return fallbackEur ? money(fallbackEur, "EUR") : "—";
}
function updateRowConverted(input) {
  input.closest("tr").querySelector("[data-converted]").textContent = rowConvertedText(Number(input.value));
}
function markRow(input) {
  input.closest("tr").classList.add("row-dirty");
}
async function quickSave(id, button) {
  const p = products.find((p) => p.id === id);
  const row = button.closest("tr");
  if (!p || !row) return;
  const value = (field) => row.querySelector(`[data-field="${field}"]`).value;
  const priceTry = Number(value("priceTry")),
    stock = Number(value("stock")),
    nameTr = value("nameTr").trim(),
    active = row.querySelector("[data-active]").dataset.active === "true";
  if (!nameTr) return notify("Ürün adı boş olamaz.");
  if (!(priceTry > 0)) return notify("₺ fiyatı 0'dan büyük olmalı.");
  // € fiyatını sunucu güncel kurla hesaplar; kur alınamazsa mevcut € fiyatı korunur.
  const price = convert(priceTry, "EUR") || p.price;
  if (!Number.isInteger(stock) || stock < 0) return notify("Stok 0 veya daha büyük bir tam sayı olmalı.");
  button.disabled = true;
  button.textContent = "Kaydediliyor…";
  try {
    const result = await requestApi("/api/admin/products/" + id, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: p.name,
        description: p.description || "",
        category: p.category,
        material: p.material,
        stone: p.stone || "",
        series: p.series || "",
        tag: p.tag || "",
        nameTr,
        descriptionTr: p.descriptionTr || "",
        stoneTr: p.stoneTr || "",
        plating: p.plating || "",
        weight: p.weight || "",
        active,
        images: p.images,
        price,
        priceTry,
        stock,
      }),
    });
    products = result.products;
    settings = result.settings;
    rates = result.rates || rates;
    getElement("#example-notice").hidden = true;
    broadcast();
    renderList();
    notify("Kaydedildi: " + nameTr);
  } catch (e) {
    button.disabled = false;
    button.textContent = "Kaydet";
    stateError(e);
  }
}
// 7. SİPARİŞLER VE SATIŞ KAYDI (lib/order-service.js): Siteden gelen sipariş "Ödeme bekliyor" olarak düşer ve satış sayılmaz.
// "Ödendi · Onaylandı" ya da "Kargoda" seçilince stoktan düşer ve satışa girer; iptal stoku geri ekler.
let orders = [];
const ORDER_STATUS = { new: "Ödeme bekliyor", confirmed: "Ödendi · Onaylandı", shipped: "Kargoda", cancelled: "İptal" };
const PAID_STATUS = ["confirmed", "shipped"];
const dateTime = (iso) =>
  new Date(iso).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
async function loadOrders() {
  try {
    orders = (await requestApi("/api/admin/orders")).orders;
    renderOrders();
  } catch (e) {
    stateError(e);
  }
}
function renderOrders() {
  // Satış = ödemesi alınmış siparişler ve site dışı satışlar; ödeme bekleyenler toplamlara girmez.
  const live = orders.filter((o) => PAID_STATUS.includes(o.status));
  const fresh = orders.filter((o) => o.status === "new" && o.channel === "web").length;
  getElement("#stat-new-orders").textContent = fresh;
  getElement("#stat-open-orders").textContent = orders.filter((o) => o.channel === "web" && o.status === "confirmed").length;
  getElement("#stat-sold").textContent = live.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0);
  getElement("#stat-revenue").textContent = money(live.reduce((a, o) => a + o.totalTry, 0), "TRY");
  const badge = getElement("#new-order-count");
  badge.hidden = !fresh;
  badge.textContent = fresh;
  getElement("#order-list").innerHTML = orders.length
    ? orders
        .map(
          (o) => /* HTML */ `
            <tr class="${o.status === "cancelled" ? "order-cancelled" : o.status === "new" ? "order-unpaid" : ""}">
              <td>#${o.id}</td>
              <td>${dateTime(o.createdAt)}</td>
              <td class="order-customer">
                <strong>${escapeHtml(o.customerName || "—")}</strong>
                ${o.channel === "web"
                  ? `<small>${escapeHtml(o.email)} · ${escapeHtml(o.phone)}</small>
                     <small>${escapeHtml([o.address, o.postalCode, o.city, o.country].filter(Boolean).join(", "))}</small>`
                  : ""}
                ${o.note ? `<small>Not: ${escapeHtml(o.note)}</small>` : ""}
              </td>
              <td class="order-items">
                ${o.items.map((i) => `<div>${i.qty} × ${escapeHtml(i.name)}${i.size ? ` <small>(${escapeHtml(i.size)})</small>` : ""}</div>`).join("")}
              </td>
              <td>
                ${money(o.totalTry, "TRY")}
                ${o.currency !== "TRY" ? `<small class="price-try">${money(o.total, o.currency)} olarak sipariş edildi</small>` : ""}
              </td>
              <td><span class="channel ${o.channel}">${o.channel === "web" ? "Site" : "Site dışı"}</span></td>
              <td>
                ${o.status === "cancelled"
                  ? '<span class="badge draft">İptal</span>'
                  : `<select class="order-status" aria-label="Sipariş #${o.id} durumu" onchange="setOrderStatus(${o.id}, this)">
                      ${Object.entries(ORDER_STATUS)
                        .map(([v, label]) => `<option value="${v}" ${v === o.status ? "selected" : ""}>${label}</option>`)
                        .join("")}
                    </select>`}
                ${o.paymentRef ? `<small class="paid-card" title="${escapeHtml(o.paymentRef)}">Kartla ödendi · iyzico</small>` : ""}
              </td>
            </tr>
          `,
        )
        .join("")
    : '<tr><td class="empty" colspan="7">Henüz sipariş veya satış yok.</td></tr>';
}
async function setOrderStatus(id, select) {
  const order = orders.find((o) => o.id === id);
  const toPaid = PAID_STATUS.includes(select.value) && !PAID_STATUS.includes(order.status);
  const question =
    select.value === "cancelled"
      ? `#${id} iptal edilsin mi? ${PAID_STATUS.includes(order.status) ? "Ürünleri stoğa geri eklenir ve " : ""}bu işlem geri alınamaz.`
      : toPaid
        ? `#${id} için ödeme alındı mı? Sipariş satışa geçer ve ürünler stoktan düşülür.`
        : "";
  if (question && !window.confirm(question)) {
    select.value = order.status;
    return;
  }
  select.disabled = true;
  try {
    orders = (
      await requestApi("/api/admin/orders/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: select.value }),
      })
    ).orders;
    renderOrders();
    await loadCatalog(); // stok değişmiş olabilir
    notify(`#${id}: ${ORDER_STATUS[select.value]}`);
  } catch (e) {
    select.value = order.status;
    select.disabled = false;
    stateError(e);
  }
}
let saleProductId = null;
function openSale(id) {
  const p = products.find((p) => p.id === id);
  if (!p) return;
  saleProductId = id;
  const form = getElement("#sale-form");
  form.reset();
  form.qty.max = p.stock;
  form.unitPriceTry.value = p.priceTry || "";
  getElement("#sale-product").textContent = `${p.nameTr || p.name} · Stok: ${p.stock}`;
  getElement("#sale-state").textContent = "";
  getElement("#sale-dialog").showModal();
  form.qty.focus();
}
async function saveSale() {
  const form = getElement("#sale-form");
  const p = products.find((p) => p.id === saleProductId);
  const qty = Number(form.qty.value);
  if (!Number.isInteger(qty) || qty < 1) return (getElement("#sale-state").textContent = "Geçerli bir adet girin.");
  if (p && qty > p.stock) return (getElement("#sale-state").textContent = `Stokta yalnızca ${p.stock} adet var.`);
  getElement("#sale-save").disabled = true;
  try {
    orders = (
      await requestApi("/api/admin/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: saleProductId,
          qty,
          unitPriceTry: form.unitPriceTry.value === "" ? undefined : Number(form.unitPriceTry.value),
          customerName: form.customerName.value,
        }),
      })
    ).orders;
    getElement("#sale-dialog").close();
    await loadCatalog();
    broadcast();
    notify(`Satış kaydedildi: ${qty} × ${p?.nameTr || p?.name || ""}. Stok güncellendi.`);
  } catch (e) {
    getElement("#sale-state").textContent = e.message;
    if (e.status === 401 || e.status === 403) stateError(e);
  } finally {
    getElement("#sale-save").disabled = false;
  }
}
function askDelete(id) {
  const p = products.find((p) => p.id === id);
  if (!p) return;
  getElement("#delete-name").textContent = p.name;
  getElement("#confirm-delete").onclick = () => deleteProduct(id);
  getElement("#confirm-dialog").showModal();
}
async function deleteProduct(id) {
  getElement("#confirm-delete").disabled = true;
  try {
    await requestApi("/api/admin/products/" + id, { method: "DELETE" });
    dirty = false;
    getElement("#confirm-dialog").close();
    await loadCatalog();
    switchView("products", true);
    broadcast();
    notify("Ürün silindi.");
  } catch (e) {
    stateError(e);
  } finally {
    getElement("#confirm-delete").disabled = false;
  }
}
// 6. ANA SAYFA GÖRSELİ
async function uploadHero(input) {
  const file = input.files[0];
  if (!file) return;
  getElement("#hero-state").textContent = "Fotoğraf hazırlanıyor ve yükleniyor…";
  getElement("#hero-save").disabled = true;
  uploading++;
  try {
    heroDraft = await upload(file);
    getElement("#hero-preview").src = heroDraft;
    getElement("#hero-save").disabled = false;
    dirty = true;
    getElement("#hero-state").textContent = "Fotoğraf hazır. Değişikliği kaydet düğmesine basın.";
  } catch (e) {
    getElement("#hero-state").textContent = e.message;
    stateError(e);
  } finally {
    input.value = "";
    uploading--;
  }
}
async function saveHero() {
  if (!heroDraft) return;
  getElement("#hero-save").disabled = true;
  try {
    await requestApi("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ heroImage: heroDraft }),
    });
    settings.heroImage = heroDraft;
    heroDraft = null;
    dirty = false;
    broadcast();
    getElement("#hero-state").textContent = "Açılış fotoğrafı kaydedildi.";
    notify("Mağazanızın açılış fotoğrafı güncellendi.");
  } catch (e) {
    getElement("#hero-save").disabled = false;
    stateError(e);
  }
}
function restoreHero() {
  heroDraft = "/assets/hero.jpg";
  getElement("#hero-preview").src = heroDraft;
  getElement("#hero-save").disabled = false;
  dirty = true;
  getElement("#hero-state").textContent = "Değişikliği kaydederek örnek görsele dönebilirsiniz.";
}
// Açılışta ürünler ve (menüdeki yeni sipariş sayısı için) siparişler yüklenir.
loadCatalog().then((ok) => {
  if (!ok) return;
  // YÖNETİCİ HARİÇ TUTMA: Bu tarayıcıda vitrin ziyaretleri GA4/Clarity istatistiklerine girmez (public/app.js).
  try {
    localStorage.setItem("kibele-no-track", "1");
  } catch {}
  loadOrders();
});
