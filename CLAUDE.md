# KİBELE — proje kuralları

## Yapı
- React kullanılmaz. Sayfalar sunucuda düz HTML olarak üretilir: `templates/*.html` + `lib/page-renderer.js` + `lib/storefront.ts`; yollar `app/**/route.ts`.
- Vitrin etkileşimleri kütüphanesiz düz JS: `public/app.js`. Görünüm: `public/style.css`. Yönetim paneli ayrı: `templates/admin.html`, `public/admin.js`, `public/admin.css`.
- Ürün verisi: `lib/seed.js` ve Cloudflare D1. Barındırma: Cloudflare Workers (`scripts/deploy-cloudflare.mjs`; `wrangler.toml` yoktur, ortam değişkenleri bu dosyadaki `PRODUCTION` ve `config.vars` içindedir).

## public/app.js kuralları
- Dosya beş ana bölgeye ayrılmıştır; sıraları değişmez:
  1. Sabitler (State & Constants) · 2. Yardımcılar (Helpers) · 3. Sepet ve Favoriler (Cart & Wishlist) · 4. Galeri ve Arayüz (Gallery & UI) · 5. Başlatıcılar (Init)
- public/app.js dosyasına yeni bir özellik eklerken dosyayı yeni dosyalara bölme; mevcut `// #region` başlıklarının altına yerleştir ve tekrar eden DOM/API işlemleri için mevcut yardımcı fonksiyonları kullan (`getElement`, `t`, `stored`, `openModal`/`closeModal`, `showToast`, `priceIn`/`formatPrice`, `toneTitleSuffix`, `trackEvent`).
- Dosyanın en altına rastgele kod ekleme. Sayfa açılınca çalışması gereken çağrılar yalnızca "5. Başlatıcılar" bölgesine eklenir; bu bölge her zaman dosyanın sonunda kalır.
- Alt bölgeler `// #region N.M Başlık` ile açılıp `// #endregion` ile kapanır; açılış ve kapanış sayısı eşit kalmalı.
- Okunabilirlik düzenlemelerinde çalışma mantığı, değişken ve fonksiyon isimleri değiştirilmez.
- Ürün fotoğrafı gösteren her `<img>` adresi `sizedImage(url)` (kart, 720 px) ya da `sizedImage(url, "m")` (ürün sayfası, 1600 px) ile yazılır; asıl 2048 px dosyalar doğrudan gösterilmez. Kopyaları `scripts/make-thumbs.mjs` üretir (yayında otomatik).
- Ürün kartları ve butonlar şablon HTML'deki `onclick="fonksiyon(...)"` çağrılarıyla çalışır; bu fonksiyonlar global (üst düzey `function`) kalmalıdır. Kart başına `addEventListener` yazılmaz.
- Yorumlar Türkçe ve kısa; görünen metinler `t("English", "Türkçe")` veya `data-en` / `data-tr` ile iki dilli yazılır.

## Ziyaretçi ölçümü
- GA4 ve Clarity yalnızca çerez onayından sonra yüklenir (bölge 2.4). Onaysız hiçbir ölçüm scripti eklenmez.
- E-ticaret olayları yalnızca `trackEvent(...)` ile gönderilir; para birimi TRY.
- `/admin` sayfalarına ölçüm kodu eklenmez.

## Denetim ve yayın
- Testler (npm test yok): `for t in tests/*.test.mjs; do node $t; done`
- Yayın: `CI=1 R2_BUCKET="" node scripts/deploy-cloudflare.mjs`
