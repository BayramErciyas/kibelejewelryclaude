# KİBELE — Visual Studio Code düzenleme rehberi

Bu paket, yönetim panelini de içeren güncel kaynak kodudur. Önceki yalnızca HTML demosundan farklı olarak sunucu, veritabanı ve dosya deposu kullanır.

## Önce hangi dosyayı açmalıyım?

| Yapmak istediğiniz değişiklik                                         | Dosya veya bölüm            |
| --------------------------------------------------------------------- | --------------------------- |
| Ana sayfa başlıkları, menü, metinler, bölüm sırası                    | `templates/storefront.html` |
| Vitrin renkleri, yazı boyutları, boşluklar, telefon görünümü          | `public/style.css`          |
| Ürün kartları, ürün detay penceresi, sepet, arama, filtre, dil geçişi | `public/app.js`             |
| Yönetim panelinin alanları ve metinleri                               | `templates/admin.html`      |
| Yönetim panelinin renkleri ve yerleşimi                               | `public/admin.css`          |
| Panelde ürün kaydetme, silme, fotoğraf yükleme işlemleri              | `public/admin.js`           |
| Örnek başlangıç ürünleri                                              | `lib/seed.js`               |
| Ürünlerin sunucuya kaydı ve yönetici yetkisi                          | `lib/catalog-service.js`    |
| Veritabanındaki ürün alanları                                         | `db/schema.ts`              |
| Statik örnek fotoğraflar                                              | `public/assets/`            |

Günlük ürün, fiyat, açıklama, stok ve fotoğraf işlemlerini `/admin` panelinden yapın. Bunlar için kaynak kodunu değiştirmeniz gerekmez. `lib/seed.js` yalnızca başlangıç örnekleridir; mevcut veritabanı kayıtlarını değiştirmez.

## Dosyaları açma

1. ZIP'i bir klasöre çıkarın.
2. Visual Studio Code → File → Open Folder ile `Kibele-Site` klasörünü açın.
3. VS Code'un önerdiği **Prettier** eklentisini kurun. `.vscode` ayarları, dosyayı kaydederken biçimlendirmeyi etkinleştirir.
4. Önce bu rehberi, ardından `templates/storefront.html` dosyasını açın.

HTML, CSS ve JavaScript normal girintilerle yazılmıştır. Uzun, tek satırlık HTML dizeleri ayrı HTML kaynaklarına taşınmıştır. Kod bloklarının başlarında Türkçe açıklamalar bulunur. `.prettierrc.json` ve `.editorconfig` ortak yazım düzenini korur.

## Örnek: Ana sayfa başlığını değiştirme

`templates/storefront.html` içinde `Some things` ifadesini arayın. Aynı başlığın üç kısmını düzenleyin:

```html
<h1 data-en="Jewelry with<br>a story." data-tr="Hikâyesi olan<br>takılar.">
  Jewelry with
  <br />
  a story.
</h1>
```

`data-en` İngilizceyi, `data-tr` Türkçeyi belirler. Etiketin içindeki metin ilk açılışta gösterilir. Üçünü birlikte güncellediğinizde dil geçişinde eski metin geri gelmez.

## Örnek: Renkleri değiştirme

`public/style.css` dosyasının başındaki `:root` bölümünü düzenleyin:

```css
:root {
  --paper: #ffffff; /* Ana arka plan */
  --cream: #f0ebe3; /* Bölüm arka planı */
  --ink: #302b26; /* Ana yazı rengi */
  --muted: #736d63; /* İkincil metin */
  --line: #ded8ce; /* İnce çizgiler */
  --accent: #786346; /* Vurgu rengi */
}
```

Tam ekran açılış ve küçülen üst menü için aynı dosyada `Immersive campaign opening` açıklamasını arayın. Kaydırma hesabı `public/app.js` içindeki `updateCampaignHeader` fonksiyonundadır. `@media` blokları tablet ve telefon kurallarını içerir. CSS'te aynı seçici tekrar ediyorsa sonraki kural öncekini değiştirebilir; ilgili ekran genişliğine ait son kuralı da kontrol edin.

## Örnek: Yeni ana sayfa fotoğrafı

Yayınlanan sitede `/admin` → **Vitrin görseli** → **Yeni fotoğraf seç** → **Değişikliği kaydet**.

`public/assets/hero.jpg` başlangıç fotoğrafıdır. Panelde başka fotoğraf seçilmişse sunucudaki ayar önceliklidir. Panelde **Örnek görsele dön** düğmesiyle başlangıç fotoğrafını tekrar seçebilirsiniz.

## Bilgisayarınızda çalıştırma

Node.js **22.13 veya üstü** gerekir. VS Code'da Terminal → New Terminal açın. Terminalin `package.json` bulunan klasörde olduğundan emin olun.

İlk kurulum:

```bash
npx --yes pnpm@11.25.0 install --frozen-lockfile
npm run build
```

Yerel veritabanı tablolarını ilk kez oluşturun:

```bash
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_square_lockjaw.sql
```

Ardından geliştirme sunucusunu başlatın:

```bash
npm run dev
```

Terminalin gösterdiği yerel adresi açın; standart adres `http://localhost:5173` olur. HTML, CSS ve JavaScript dosyalarını kaydettiğinizde geliştirme sunucusu değişiklikleri işler. Sunucuyu durdurmak için terminalde **Ctrl+C** kullanın.

Yerel veritabanı ve fotoğraf deposu canlı siteden ayrıdır. Canlı ürünler otomatik indirilmez ve yerel dosya değişiklikleri canlı siteye otomatik yayınlanmaz. Yereldeki örnek giriş hesabı canlı yönetici yetkisini otomatik almaz; canlı ürün yönetimini yayınlanan `/admin` adresinde kendi hesabınızla kullanın. Yerel yönetici akışını çalıştırmak için geliştirme ortamının hesap/yetki ayarlarını ayrıca yapılandırmak gerekir.

Bu sürümü `index.html` dosyasına çift tıklayarak veya Live Server ile tam olarak çalıştıramazsınız; veritabanı işlemleri için uygulama sunucusu gerekir.

## Testler

```bash
node tests/catalog.test.mjs
npm run build
```

İlk komut API yetkilerini, ürün işlemlerini, fotoğraf yükleme/doğrulamasını ve kalıcı katalog davranışını test eder. İkinci komut uygulamanın yayın paketini üretir. Tarayıcıda mobil görünüm ve etkileşim kontrolü ayrıca yapılmalıdır.

## Altyapı dosyaları

`app/` URL rotalarını tanımlar. `lib/storefront.ts` ve `lib/admin-html.ts`, HTML kaynaklarını sunucuya bağlayan küçük köprülerdir; görünen metinleri bunların içinde düzenlemeyin. `build/`, `scripts/`, `vendor/` ve `.openai/` çalışma ve yayın altyapısını içerir. Görsel düzenleme için bu dosyalara müdahale etmeniz gerekmez.

Veritabanını değiştirirken uygulanmış SQL geçişlerini düzenlemeyin. `db/schema.ts` değişikliğinden sonra `npm run db:generate` ile yeni geçiş üretin. Başka bir hosting ortamına taşırken veritabanı, dosya deposu ve güvenli giriş entegrasyonu ayrıca kurulmalıdır. İstemciden gelen kimlik başlıklarına doğrudan güvenmeyin.

Ana fiyat ₺'dir: panelde yalnızca ₺ fiyatı girilir. € ve $ fiyatları Avrupa Merkez Bankası kuruyla (frankfurter.dev, 6 saatte bir yenilenir) otomatik hesaplanır ve tam sayıya yuvarlanır; kur değiştikçe € ve $ fiyatları da değişir. Ziyaretçinin gördüğü para birimi vitrin diline bağlıdır: Türkçe → ₺, İngilizce → $, Almanca/Fransızca/İspanyolca/İtalyanca/Portekizce/Felemenkçe/Yunanca/Slovence → €, Lehçe → zł, Çekçe → Kč, Macarca → Ft, Romence → lei, İsveççe → kr, Japonca → ¥, Korece → ₩, Tayca → ฿, Basitleştirilmiş Çince → CN¥, Geleneksel Çince → HK$ (kur servisinde Tayvan doları yok). Eşleme `public/app.js` içindeki `LANGUAGE_CURRENCY` listesindedir. Kur alınamazsa son kayıtlı kur, hiç kur yoksa kayıtlı € fiyatı kullanılır. Panelin "Türkçe vitrin" alanları (ad, açıklama, taş) yalnızca Türkçede gösterilir; bu alanlar `drizzle/0004_whole_nico_minoru.sql` geçişiyle eklenir. Gerçek ödeme ve sipariş işleme henüz bağlanmamıştır. Bu düzenleme çalışması arayüzü React bileşenlerine dönüştürmez: vitrin ve panel okunabilir HTML/CSS/JavaScript, sunucu rotaları ise Vinext tabanlıdır.

## Ayrı kategori ve bilgi sayfaları

Menü bağlantıları artık ana sayfada aşağı kaydırmak yerine ayrı URL'lere gider. Üst menü, logo, sepet, alt bölüm ve CSS ortak kalır.

| Adres                    | İçerik              |
| ------------------------ | ------------------- |
| `/collections/all`       | Tüm takılar         |
| `/collections/rings`     | Yüzükler            |
| `/collections/necklaces` | Kolyeler            |
| `/collections/earrings`  | Küpeler             |
| `/collections/bracelets` | Bileklikler         |
| `/collections/charms`    | Charm               |
| `/collections/gold`      | Altın takılar       |
| `/collections/silver`    | Gümüş takılar       |
| `/collections/gemstones` | Doğal taşlı takılar |
| `/materials`             | Materyaller         |
| `/our-world`             | KİBELE dünyası      |

- `templates/storefront.html`: Ortak üst menü, ana sayfa ve alt bölüm.
- `templates/product-list.html`: Ana sayfa ile kategori sayfalarının paylaştığı ürün listesi.
- `templates/collection.html`: Ayrı sayfalardaki başlık, açıklama, fotoğraf ve yol gösterici bağlantılar.
- `templates/materials.html`: Materyaller sayfasının içeriği.
- `templates/our-world.html`: Marka dünyası sayfasının içeriği.
- `lib/page-config.js`: Kategori başlıkları, İngilizce/Türkçe açıklamalar ve başlık görselleri.
- `lib/page-renderer.js`: Bu parçaları ortak site tasarımıyla birleştirir.
- `app/collections/[slug]/route.ts`: Kategori adreslerini sunar.

Ürünlerin hangi sayfada göründüğü yönetim panelindeki kategori ve materyal alanlarından belirlenir. Ayrı sayfalar için ikinci kez ürün eklemeniz gerekmez. Kategori değiştirirken sepet ve favoriler aynı tarayıcıda korunur. Arama, materyal ve sıralama seçimleri URL parametrelerine yazılır; sayfa yenilendiğinde geri yüklenir. Dil tercihi sayfalar arasında korunur. Tarayıcının geri/ileri tuşları normal sayfa geçmişini kullanır.

Kategori sayfalarında kategoriye özel başlık ve görsel gösterilir. Ana sayfa tam ekran açılışla devam eder. Üst menü bütün sayfalarda büyük başlar, ilk 180 piksel kaydırmada küçülür ve en üste dönünce yeniden büyür. Üst menünün zemini en üstte şeffaftır; aşağı kaydırıldıkça beyaz katmanın opaklığı 0’dan 1’e yükselir. Aynı anda logo ve üst alan küçülür. Açılan menü, kategori başlık bandı ve alt bölüm beyaz kalır. Ana sayfadaki üst yazılar fotoğraf üzerinde beyazdır, zemin doldukça koyu renge geçer. Bu görünüm public/style.css, hareket ise public/app.js içindeki updateCampaignHeader fonksiyonuyla yönetilir.

Sayfa davranışını doğrulamak için `node tests/pages.test.mjs` komutunu çalıştırabilirsiniz.

## Ülke / bölge, diller ve hesap bölümü

- `templates/region-panel.html`: Sağdan açılan panelin başlık ve açıklama yapısı.
- `public/region-panel.js`: Altı bölge grubu, ülkeler ve bu ülkelerde seçilebilen arayüz dilleri.
- `public/localization.js`: Dil kayıtları, temel arayüz çevirileri ve çeviri yardımcıları.
- `public/localization-copy.js`: Vitrin başlıkları ve tanıtım metinlerinin çevirileri.
- `app/account/route.ts` ve `templates/account.html`: Gerçek hesap girişinin sunulduğu sayfa.

Desteklenen 20 arayüz dili: İngilizce, Türkçe, Almanca, Fransızca, İspanyolca, İtalyanca, Portekizce, Felemenkçe, Lehçe, Çekçe, Yunanca, Macarca, Romence, Slovence, İsveççe, Japonca, Korece, Tayca, basitleştirilmiş Çince ve geleneksel Çince. Ürün isimleri ve yönetici tarafından girilen açıklamalar otomatik çevrilmez; girildiği dilde gösterilir. Yönetim paneli Türkçedir.

Footer'daki dünya simgesi ülke/bölge panelini açar. İngilizce ve Türkçe gibi dil adları doğrudan dil seçer. Ülke ve dil tercihi aynı tarayıcıda saklanır. Ülke seçimi, gezinme tercihini değiştirir; fiyatı dönüştürmez ve kargo/ödeme kapsamı taahhüt etmez. Para birimini dil seçimi belirler (Türkçe ₺, İngilizce $, diğer diller yerel para birimi); ülke seçimi fiyatı değiştirmez.

Üst alandaki Oturum Açma bağlantısı `/login` sayfasına gider. Müşteri e-postasını girer; kayıtlıysa şifresiyle oturum açar, değilse KİBELE Club üyelik formu açılır. Kayıttan sonra `/account` (Hesabım) sayfasında iki adımlı karşılama penceresi çıkar: 1) Bilgileriniz, 2) İlgi alanları. Bir ilgi alanı seçilince veya "Atla" ile Hesabım sayfasına geçilir; profil eksikse "Profil tamamlanmadı" kartı görünür. Üyeler D1 veritabanındaki `members` tablosunda tutulur, şifreler yalnızca PBKDF2 özeti olarak saklanır. API: `lib/member-service.js`, sayfa: `templates/member-account.html`, akış: `public/app.js` (`bindLogin`, `bindMemberAccount`). Mağaza yöneticisi girişi Sites'ın ChatGPT hesabı doğrulamasıyla ayrı çalışır ("Mağaza yöneticisi misiniz?" bağlantısı).

**Hoş geldiniz e-postası:** Resend (resend.com) ile gönderilir. Resend'de alan adınızı doğrulayın, bir API anahtarı oluşturun ve sitenin ortam değişkenlerine ekleyin: `RESEND_API_KEY` (anahtar) ve `MAIL_FROM` (ör. `KİBELE <club@alanadiniz.com>`). Bu değişkenler yoksa üyelik yine oluşur, yalnızca e-posta gönderilmez.

Üyelik tabloları `drizzle/0002_boring_wild_pack.sql` geçişiyle eklenir. Yerel veritabanına uygulamak için (son build sonrasında):

```bash
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_boring_wild_pack.sql
```

**Çıkış:** Oturum açıkken üst menüde "Hesabım | Çık" görünür. "Çık" (veya Hesabım sayfasındaki "Oturumu kapat") oturumu kapatır ve ana sayfada "Hesabınızdan çıkış yaptınız." bildirimi gösterir.

**Şifremi unuttum:** Şifre adımındaki "Şifremi unuttum" bağlantısı yenileme bağlantısını e-postayla gönderir (1 saat geçerli, tek kullanımlık). Bağlantı `/reset-password` sayfasını açar; yeni şifre kaydedilince eski oturumlar kapanır ve üye Hesabım sayfasına geçer. Bu özellik de Resend ayarlarını gerektirir. Tablo `drizzle/0003_jittery_black_tarantula.sql` geçişiyle eklenir; yerelde 0002 ile aynı komutla, dosya adını değiştirerek uygulayın.

Kontrol: `node tests/members.test.mjs`.

**Maden ve kaplama:** Panelde "Materyal" ürünün ana madenidir; "Kaplama" ayrı seçilir. Altın kaplama 925 ayar gümüş bir ürün için Materyal "925 ayar gümüş", Kaplama "Altın kaplama" (rose için "Rose kaplama", gümüş rengi rodyumlu ürünler için "Rodyum kaplama") seçilir. Böylece ürün Altın sayfasında/filtresinde çıkmaz; vitrinde "925 ayar gümüş · Altın kaplama" yazar ve kart renk noktası kaplama rengindedir. "Altın (gerçek altın)" yalnızca gerçek altın ürünler içindir ve kaplamayla birlikte seçilemez. Alan `drizzle/0006_superb_scarlet_spider.sql` geçişiyle eklenir.

**Siparişler ve stok:** Sepetteki "Siparişe devam et" ile oturum açmış üye teslimat bilgilerini girip sipariş verir; sipariş sunucuda oluşturulur ve ürünler stoktan anında düşülür (stok yetmezse sipariş alınmaz, stok eksiye inmez). Online ödeme henüz yoktur; ödeme ve teslimat için müşteriyle siz iletişime geçersiniz. Panelde **Siparişler** sayfası tüm siparişleri listeler; durum Yeni → Onaylandı → Kargoda olarak değiştirilir. "İptal" seçilen siparişin ürünleri stoğa geri eklenir (iptal geri alınamaz). Mağaza, Instagram gibi site dışı satışlar için ürün listesindeki **Satış** düğmesiyle adet ve fiyat girilir; stok düşer ve satış Siparişler sayfasında "Site dışı" olarak görünür. Ürün listesinde ürün adı, ₺ fiyatı, stok ve Yayında/Taslak durumu doğrudan değiştirilip satırdaki "Kaydet" ile kaydedilir. Kod: `lib/order-service.js`, test: `node tests/orders.test.mjs`. Tablo `drizzle/0005_exotic_marvex.sql` geçişiyle eklenir; yerelde diğer geçişlerle aynı komutla uygulayın.

Kapadokya Serisi `/collections/cappadocia` adresindedir. Panelde ürün düzenlerken **Koleksiyon** alanından Kapadokya, Balon veya Nazar seçin. Bu üç seçim Kapadokya sayfasında listelenir. Ürün atanmamışsa boş koleksiyon gösterilir.

Yeni `series` alanı `drizzle/0001_polite_lionheart.sql` geçişiyle eklenir. Daha önce yerel veritabanını oluşturduysanız, son build sonrasında bu geçişi de uygulayın:

```bash
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_polite_lionheart.sql
```

Kontrol: `node tests/localization.test.mjs`. Uygulanmış geçişleri tekrar çalıştırmayın; başlangıçta iki geçişi de sırayla uygulayın.

### Tüm sayfalarda banner geçişi

Koleksiyon, materyaller, marka dünyası ve hesap sayfaları `templates/collection.html` içindeki ortak `.hero` bannerını kullanır. Fotoğraf ve başlıklar `lib/page-config.js` dosyasındadır. Sayfanın en üstünde üst menü şeffaftır; ilk 180 piksel kaydırmada beyazlaşır ve küçülür. Bu hareket `public/app.js` içindeki `updateCampaignHeader`, görünüm `public/style.css` içindeki `.campaign-header` ve `.hero` kurallarıyla yönetilir. Ana sayfanın yönetim panelindeki görseli iç sayfaların fotoğraflarını değiştirmez.

## Menüdeki alt bölümler (Kolyeler ›)

Menüde "Kolyeler" ve "Küpeler" satırlarının sağındaki oka basınca Zultanite, Balon, Turkuaz, Mozanite, Sitrin ve Turmalin Paraiba bölümleri açılır. Bir ürün, adında, taşında veya açıklamasında o kelime geçiyorsa (ör. "Zultanit", "balon", "turkuaz", "mozanit", "sitrin", "paraiba") ilgili bölümde kendiliğinden görünür; panelde ayrıca bir şey seçmeye gerek yoktur. Bölüm listesi `templates/storefront.html` içindeki `#sub-necklaces` ve `#sub-earrings`, eşleşen kelimeler ise `public/app.js` içindeki `PRODUCT_TYPES` kısmındadır.

## Oturum açma sayfası

`/login` sayfasında iki sekme vardır: **Oturum Aç** ve **Hesap Oluştur** (alt bilgideki "Kayıt" bağlantısı doğrudan ikinci sekmeyi açar).

- **E-posta + şifre:** "Beni hatırla" işaretliyse oturum 30 gün açık kalır; işaretli değilse tarayıcı kapanınca biter.
- **Parolanı mı unuttun?:** E-postaya 1 saat geçerli yenileme bağlantısı gider.
- **Google ile giriş:** Google hesabıyla tek tıkla giriş/kayıt. İlk kez gelen kişi için hesap otomatik açılır ve Hesabım'daki karşılama penceresi gösterilir.

E-posta (giriş kodu, şifre yenileme, hoş geldiniz) için `RESEND_API_KEY` ve `MAIL_FROM` gerekir. Yerel geliştirmede e-posta servisi yoksa giriş kodu sunucu kaydına yazılır.

### Google ile girişi açmak

1. https://console.cloud.google.com adresinde bir proje açın → **API'ler ve Hizmetler → OAuth izin ekranı**: uygulama adı "KİBELE", destek e-postası.
2. **Kimlik bilgileri → Kimlik bilgisi oluştur → OAuth istemci kimliği → Web uygulaması**.
3. **Yetkili yönlendirme URI'leri** kısmına `https://<site-adresi>/api/members/google/callback` ekleyin.
4. Verilen **İstemci kimliği** ve **İstemci gizli anahtarı** sitenin ortam değişkenlerine `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` olarak girin.

Bu ayarlar yapılmadan yayındaki sitede Google düğmesi gizlenir.

## Sayfa girişleri

Büyük açılış fotoğrafı yalnızca ana sayfadadır. Kategori sayfaları "Ana sayfa / Takılar / Kolyeler" satırıyla başlar ve ürünler hemen altında görünür (`templates/collection.html`, `public/style.css` içindeki `.page-intro`).

## Ana sayfada değişen fotoğraflar (Kapadokya’dan ilham)

Fotoğraflar `templates/storefront.html` içindeki `feature-slides` bölümündedir; yeni fotoğraf için bir `<img>` satırı ekleyin. Değişme süresi `public/app.js` içindeki `FEATURE_SLIDE_MS` değeridir (2000 = 2 saniye).

## Erkek bölümü

Menünün en altındaki "Erkek" `/collections/men` sayfasını açar. Bir ürünü bu sayfaya koymak için yönetim panelinde ürünün **Koleksiyon** alanından "Erkek" seçin. Charm, Materyaller ve Dünyamız menüden kaldırıldı; sayfalar duruyor (Charm ana sayfa kutusundan, Materyaller ve KİBELE Hakkında alt bölümden açılır).

## Son Gezinenler ve "Size Özel" penceresi

- **Son Gezinenler** (ana sayfa, üst kartların altı): Ziyaretçinin açtığı son 12 ürün. Bilgiler yalnızca ziyaretçinin kendi tarayıcısında tutulur; hiç ürüne bakılmadıysa bölüm görünmez.
- **Size Özel** (sol kenardaki dikey sekme): Açılan pencerede üç sekme vardır. *Son Gezilenler* bakılan ürünleri, *Size Özel* bakılan ve favoriye eklenen ürünlerin kategorilerinden henüz bakılmamış ürünleri, *Alternatifler* son bakılan ürünle aynı kategorideki ürünleri gösterir (aynı taş ve kaplama önce gelir). Kodu: `public/app.js` → "12. SON GEZİNENLER".

## Filtrele ve Sırala panelleri

Ürün sayfalarında iki ayrı buton vardır. "Filtrele" sağdan Uygulanan Filtreler ve Metal, Fiyat, Taş, Renk, Koleksiyon gruplarının olduğu paneli açar. "Sırala" ayrı bir panel açar: Önerilen ürünler, Yeni Ürünler, Fiyat: düşükten yükseğe, Fiyat: yüksekten düşüğe; seçilen satır tik işaretlidir ve seçince panel kapanır (sıralama adları `SORT_OPTIONS` içindedir). Her seçeneğin yanındaki [ sayı ] o seçimle kaç ürün kalacağını gösterir; ürünü olmayan seçenekler gizlenir. Seçimler adres çubuğunda tutulur (ör. `?metal=gold-plated&price=4500-11500`), sayfa yenilense de korunur.

Gruplar ve seçenekler `public/app.js` içindeki `FILTER_GROUPS` listesindedir. Fiyat aralıkları TL'dir. Renk ve Taş, ürün adı, taşı ve açıklamasındaki kelimelere göre (ör. "yeşil", "mozanit", "inci") kendiliğinden belirlenir.

## Ürün sayfalarında kart düzeni ve "Daha Fazlasını Göster"

Ana sayfa dışındaki ürün sayfalarında kartlar karedir ve fotoğraflar kendi renkleriyle görünür; altında taş bilgisi, ürün adı, fiyat ve "Sepete ekle" vardır (masaüstünde 4, mobilde 2 sütun). İlk 28 ürün görünür; "Daha Fazlasını Göster" butonuna her basışta 28 ürün daha eklenir. Bu sayı `public/app.js` içindeki `PAGE_SIZE` değeridir. Görünüm `public/style.css` sonundaki "ÜRÜN SAYFALARI" bölümündedir.

## Sepet ve Favoriler görünümü

- Sepet sayfası (`templates/cart.html`, `renderCartPage` – `public/app.js`): solda büyük kare ürün görselleri (taş etiketi, isim, beden, adet seçici, "Kaldır"), sağda "Sipariş Özeti" kutusu. Mobilde özet alta iner.
- Favoriler (`renderFavoritesPage`): beyaz, ince çerçeveli kartlar; üzerine gelince hafif yükselir ve ikinci fotoğraf görünür.
- Stiller: `public/style.css` sonundaki "SEPET SAYFASI" ve "FAVORİLER" bölümleri.

## Ürün sayfası (/products/NUMARA)

- Ürüne (fotoğrafına) tıklanınca artık ayrı sayfa açılır: `/products/84` gibi. Adres `app/products/[id]/route.ts`, kabuk `templates/product.html`.
- Düzen `public/app.js` > `renderProductPage`: solda küçük fotoğraflar, ortada büyük fotoğraf ve kalp, sağda isim, maden | taş, fiyat, ölçü (yüzük/kolye), Sepete ekle, Paylaş. Altta: Ürünün Açıklaması · Ürün Detayları (tablo) · Teslimat & İade.
- Teslimat & İade metni şimdilik geneldir; gerçek kargo/iade koşulları belli olunca `renderProductPage` içindeki bu metinleri değiştirin.
- Ürün kartlarındaki "Sepete ekle" düğmesi sayfadan çıkmadan küçük ölçü penceresi açar (`quickAdd`).
- Stiller: `public/style.css` sonundaki "ÜRÜN SAYFASI" bölümü.

## Menü (tam ekran)

- "Menü"ye basınca menü ekranın tüm yüksekliğini kaplar (telefonda tüm ekranı). Üstte X, ortada bölümler, altta İstek listesi (favori sayısıyla), Oturum açma, Türkiye (ülke/dil paneli) ve EN | TR.
- Bölümler `templates/storefront.html` içindeki `<nav id="main-nav">`; alt kısım `.nav-foot`.
- Stiller: `public/style.css` sonundaki "TAM EKRAN MENÜ" bölümü.

## Zultanit videosu (ana sayfa)
- "Zultanit’in doğduğu topraklar…" yazısının altındaki video `public/assets/zultanite.mp4` dosyasıdır; değiştirmek için aynı adla yeni dosya koyun.
- Sessiz, kendiliğinden ve döngüyle oynar. Beyaz zemin, video her karede krem renk üzerine tuvale çizilerek kaldırılır (`startBrandVideo` – `public/app.js`, `.brand-video` – `public/style.css`); tüm tarayıcılarda çalışır. Mobilde kare kırpılır.
- Videonun kapladığı alanın yüksekliği `.brand-video { height: 270px }` (mobilde 220px) ile ayarlanır; taş boyutu değişmez, yalnızca üst/alt boşluk kırpılır.

## Saf Zarafet ve Son Gezinenler (ana sayfa)
- Sıra: Zultanit bandı → **Saf Zarafet** → Zultanite/Altın/Yüzükler kayan görseli → Kapadokya’dan ilham (at kolye) → Bileklikler + Küpeler → **Son Gezinenler** → Değerini Taşı.
- Bu iki şeritte ürün fotoğrafı beyaz kare kutuda, ad/fiyat altında krem zeminde durur; oklar kutusuz ince işarettir ve fotoğrafın ortasına hizalanır (`public/style.css` sonundaki "SAF ZARAFET + SON GEZİNENLER" bölümü).
- Ürünün kare kutu içindeki boyu `.pure-carousel:not(.men-carousel) .carousel-image img { padding: 8% }` ile ayarlanır: değer büyüdükçe takı küçülür.
- (Eski) Kutu ölçüleri: `--box: 7cm` (kutu, artık ekrana göre hesaplanıyor), `--side: 2cm` (sağ-sol girinti; telefonda 1cm), `--gap: 4mm` (kutular arası) — `public/style.css` sonundaki "KUTU ÖLÇÜSÜ" bölümü.
- Zultanit bandı 2 cm kısaltıldı, altındaki kayan görsel (Zultanite/Altın/Yüzükler) 2 cm uzatıldı: `public/style.css` sonundaki "ZULTANİT BANDI 2 cm kısaltıldı" bölümü (`+ 2cm` değerleri).
- Üst kayan görsel (Zultanite/Altın/Yüzükler) yüksekliği 15 cm; alttaki üç nokta kaldırıldı. Ölçü `public/style.css` sonundaki "ÜST KAYAN GÖRSEL" bölümünde (`height: 15cm`).
- Üst kayan görsel: fotoğraflar kayışın tamamını yatay kaplar; başlık sol tarafta, hafif koyu geçiş üstünde ("ÜST KAYAN GÖRSEL — TAM GENİŞLİK" bölümü). En iyi sonuç için en az 2400 px genişliğinde yatay fotoğraf kullanın.
- Bileklikler + Küpeler kartları %40 uzun (`aspect-ratio: 10 / 14`); aynı miktar alttaki "Kapadokya’dan ilham" (zincirli kolye) bölümünden düşüldü, kolye fotoğrafı üstten (zincir tarafından) kırpılır. Ayar: `public/style.css` sonundaki "BİLEKLİKLER + KÜPELER" bölümü.

## Küpe sırası (büyükten küçüğe)
- Küpeler sayfasında "Önerilen ürünler" sıralaması küpe boyuna göredir: `public/app.js` içindeki `EARRING_SIZE_ORDER` listesi (ürün id'leri, en büyükten en küçüğe). Filtreler (Turmalin Paraiba, Mozanite…) aynı sırayı korur.
- Yeni küpe eklendiğinde id'sini listede uygun yere yazın; listede olmayan küpe en başta görünür. Ziyaretçi "Yeni Ürünler" ya da fiyat sıralamasını seçerse o sıralama geçerli olur.
- Zultanit bandı ayrıca 5,5 cm kısaltıldı (masaüstü 475 → 268 px): boşluklar daraltıldı, dönen taş küçültüldü (`.brand-video { height: 95px }`, video genişliği 435px). "ZULTANİT BANDI 5,5 cm" bölümü – `public/style.css`.
- Zultanit bandında yazılar küçültüldü (başlık en fazla 40px, metin 14px), dönen taş büyütüldü: "ZULTANİT BANDI: yazılar küçültüldü" bölümü (`.brand-video` yüksekliği 142px, video genişliği 600px).
- Kayan görselde (Zultanite/Altın/Yüzükler) "01 / 03" sayacı ve → işareti kaldırıldı; yalnızca başlık görünür, kayışın tamamı tıklanınca ilgili sayfaya gider.

## Ana sayfa son dokunuşlar
- **Saf Zarafet** her kategoriden sırayla bir parça gösterir (kolye, küpe, bileklik…; aynı modelin renkleri art arda gelmez, karanlık atmosfer fotoğrafları alınmaz): `public/app.js` → `elegancePicks`. **Son Gezinenler** ziyaretçi henüz ürüne bakmamışsa Saf Zarafet'te olmayan en yeni ürünleri gösterir.
- Ürün fotoğraflarının kirli beyaz zemini beyaza çekilir (bileklik kartı, at kolye bölümü, şeritler) – gri kutu görünmez.
- Bölümler arası beyaz boşluklar eşit (masaüstü 60px, telefon 40px); "Değerini Taşı" ürünsüzken kompakt.
- Ayarlar `public/style.css` sonundaki "ANA SAYFA SON DOKUNUŞLAR" bölümünde.
- Ürün kartlarında 2. fotoğrafa geçiş: üzerine gelince 1. fotoğraf 0,7 sn içinde kaybolur, 2. fotoğraf belirir (iki fotoğraf üst üste görünmez). Süre: `public/style.css` sonundaki "İKİNCİ FOTOĞRAFA YUMUŞAK GEÇİŞ" bölümü.
- Boşluk düzeni tek ritimde: bölüm içi 56–64px, bölümler arası 48px (telefonda 40–44px / 32px); Kulüp bandı ve alt bölüm de sıkılaştırıldı. Ayarlar `public/style.css` sonundaki "BOŞLUK DÜZENİ" bölümünde.
- Saf Zarafet ve Son Gezinenler: kutu boyu ekrana göre hesaplanır, tam 4 kutu sığar (tablette 2, telefonda 1 + sonrakinin kenarı); girinti 2 cm, aralık 4 mm. Alttaki boşluk 40px. "ekrana tam 4 kutu sığar" bölümü – `public/style.css`.
- Başlıklar (açılış "Bazı şeyler…", Saf Zarafet, Kapadokya’dan ilham, Son Gezinenler, Değerini Taşı, KİBELE Kulübü) ince Cormorant Garamond, BÜYÜK HARF ve geniş harf aralığıyla yazılır; boyları kapladıkları alan büyümeyecek şekilde küçültüldü. "ZARİF BAŞLIKLAR" bölümü – `public/style.css`.
- "Kapadokya’dan ilham" bölümü Bileklikler + Küpeler ile aynı ölçüde: 5% kenar boşluğu, 14px ara, iki eşit sütun, at kolye fotoğrafı 10/14 oranında (masaüstünde 641 × 897 px). "KAPADOKYA’DAN İLHAM = BİLEKLİKLER + KÜPELER ölçüsünde" bölümü – `public/style.css`.
- Kapadokya’dan ilham (at kolye) ile Bileklikler ve Küpeler kartları 435 × 435 px kare, iki sütun sayfada ortalı (aralık 14px); telefonda ekran genişliğine sığar. "435 × 435 px KARE KARTLAR" bölümü – `public/style.css`.

- **Kapadokya'dan ilham + Bileklikler/Küpeler tam genişlik:** İki bölüm sayfanın sağ ve sol kenarına tam oturur (yan boşluk yok), iki eşit kare sütun, ortada 14px ara. 1440px ekranda her kare ≈713×713, telefonda tek sütun ekran genişliğinde kare. Ayar `public/style.css` sonundaki "TAM GENİŞLİK" bloğunda.

- **Menü 340px + yan panel:** Açılır menü 340px genişliğinde. Menüdeki yazılara basınca/üzerine gelince alt çizgi çıkmaz. Kolyeler veya Küpeler satırına basınca bilgisayarda menünün sağında ikinci bir 340px sütun açılır (seçili satır kalın). Aynı satıra tekrar basınca kapanır. Telefonda alt bölüm menünün yerine açılır ("Geri" ile dönülür). Kodlar: `public/style.css` sonundaki "MENÜ 340px + YAN PANEL" bloğu ve `public/app.js` içindeki `openSubmenu`.

- **Menü zarif yazı + 38px üst çizgi:** Menü ve yan panel yazıları Cormorant Garamond (21px, ince); seçili satır yarı kalın. X'in altındaki çizgi üstten 38px; yan panel de bu çizgiden başlar. Ayar `public/style.css` sonundaki "MENÜ ZARİF YAZI" bloğunda.

- **Yeni Mozanite yüzükler (115–118):** Dikdörtgen Kesim Çapraz Taşlı, Dikdörtgen Kesim Kenarları Çift Sıra Taşlı, Yastık Kesim Baget Çerçeveli, Yastık Kesim Kenarları Taşlı Mozanite Yüzük. ₺8.990, stok 10, etiket yok. Önden fotoğraf kapak, arka fotoğraf ikinci (fareyle üzerine gelince). Fotoğraflar küpelerle aynı çerçeveye (1254×1608) sığdırıldı: `public/assets/moissanite-*-ring-fit.jpg`.

- **115 ve 116 yüzük fotoğrafları yenilendi:** Eski fotoğraflar kaldırıldı; yerine 925 damgalı yeni çekimler kondu (önden çekim kapak, yandan çekim ikinci). Dosyalar: `moissanite-radiant-crossover-ring-v2-*` ve `moissanite-radiant-double-halo-ring-v2-*`.

- **118 yüzük fotoğrafları yenilendi:** Yastık Kesim Kenarları Taşlı Mozanite Yüzük'ün eski fotoğrafları kaldırıldı; 925 damgalı yeni çekimler kondu (önden kapak, yandan ikinci). Yüzük diğerleriyle aynı boyutta görünsün diye biraz küçültüldü, gri zemin beyaza çekildi. Dosyalar: `moissanite-cushion-halo-ring-v3-*`. Açıklama "iki sıra yuvarlak taş" olarak güncellendi.

- **117 yüzük yenilendi:** Fotoğraflar 925 damgalı yeni çekimlerle değiştirildi (önden kapak, yandan ikinci). Yeni fotoğrafta taş oval olduğu için ad "Oval Kesim Baget Çerçeveli Mozanite Yüzük" olarak düzeltildi. Dosyalar: `moissanite-oval-baguette-ring-*`.

- **Yeni yüzük (119):** Yastık Kesim Üç Taşlı Mozanite Yüzük — uzun yastık kesim orta taş, iki yanda zümrüt kesim taş. ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-cushion-three-stone-ring-*`.

- **Yeni yüzük (120):** Yastık Kesim Kenarları Çift Sıra Taşlı Mozanite Yüzük — yastık kesim orta taş, etrafında iri ve küçük yuvarlak taşlardan iki sıra. ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-cushion-double-halo-ring-*`.

- **118 ve yeni 121:** 118 (Yastık Kesim Kenarları Taşlı Mozanite Yüzük) tek sıra taşlı yeni 925 damgalı fotoğraflarını aldı (`moissanite-cushion-halo-ring-v4-*`). Önceki çift sıra taşlı oymalı fotoğraflar ayrı ürün oldu: 121 "Yastık Kesim Kenarları Çift Sıra Taşlı Oymalı Mozanite Yüzük" (`moissanite-cushion-double-halo-filigree-ring-*`), ₺8.990, stok 10.

- **Yeni yüzük (122):** Dikdörtgen Kesim Yan Baget Taşlı Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-radiant-halo-baguette-ring-*`.

- **Yeni yüzük (123):** Yastık Kesim Çiçek Motifli Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-cushion-flower-ring-*`.

- **Yeni yüzük (124):** Yastık Kesim Baget Taşlı Sarmal Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-cushion-baguette-swirl-ring-*`.

- **Yeni yüzük (125):** Oval Kesim Kenarları Çift Sıra Taşlı Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-oval-double-halo-ring-*`.

- **Yüzük fotoğraflarında parlama düzeltildi (115–125):** Eski beyazlatma işlemi tüm açık gri pikselleri beyaza çektiği için taşların arasındaki gölgeler siliniyor, yüzükler "her yerinden parlıyor" gibi görünüyordu. Fotoğraflar orijinallerinden yeniden üretildi; artık yalnızca arka plan (kenarlardan bağlı gri zemin ve halkanın içi) beyazlatılıyor, yüzüğe dokunulmuyor. Dosyalar `*-fit3.jpg` / `*-side-fit3.jpg`.

- **Yeni yüzük (126):** Yastık Kesim Trilyon Yan Taşlı Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-cushion-trillion-ring-*`.

- **Yüzüklerde açık krem zemin (115–126):** Beyaz zemin parlak taşları "öldürdüğü" için yüzük fotoğraflarının arka planı açık krem (#f6f2ec) yapıldı; yüzüğün kendisine dokunulmadı. Dosyalar `*-cream.jpg` / `*-side-cream.jpg`. Yeni yüzükler de bu şekilde eklenir. (Küpe, kolye ve bileklikler beyaz zeminde kaldı.)

- **Yeni yüzük (127):** Damla Kesim İkili Taşlı Mozanite Yüzük — ₺8.990, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `moissanite-pear-toi-et-moi-ring-*`.

- **Yüzükler gönderildiği gibi (115–127):** Yüzük fotoğrafları artık hiçbir işlem yapılmadan, gönderilen orijinal dosyalar olarak yükleniyor (zemin rengi, parlaklık, boyut ve sıkıştırma değişmez). Dosyalar `*-ring-front.*` / `*-ring-side.*`. Ana sayfadaki kayan kutularda da yüzüklere filtre uygulanmaz (`public/style.css` sonundaki "YÜZÜKLER GÖNDERİLDİĞİ GİBİ" bloğu).

- **Yüzük kartları zarif boyut (Atasay referansı):** Yüzük fotoğrafları (dosya adında `-ring-`) kartların ortasında kartın %70'lik alanında gösterilir; kenarlar yumuşakça silinir. Kart zemini, `public/app.js` içindeki `ringBgCache` bölümünün fotoğrafın kenarından okuduğu renktir (2. fotoğraf için `--ring-bg-2`). Fotoğraf dosyalarına dokunulmaz. Boyutu değiştirmek için `public/style.css` sonundaki "YÜZÜK KARTLARI ZARİF BOYUT" bloğunda `inset: 15%; width/height: 70%` değerlerini değiştirin.

- **Yüzükler sayfası düzeni (Atasay referansı):** `/collections/rings` sayfasında sağ/sol boşluk ekran genişliğinin %9,94'ü, satırda 4 kare kutu, kutu arası %1,4 (1710px ekranda 170px / 325px / 24px; 1440px'te 143px / 273px / 20px). Önceki sabit 113px / 227px ayarının yerine geçti. `public/style.css` sonundaki "YÜZÜKLER SAYFASI DÜZENİ" bloğu.

- **Yüzükler sayfası başlık hizası:** `/collections/rings` sayfasında menü (3 çizgi), "Oturum Aç", sepet simgesi ve "Ana sayfa / Takılar / Yüzükler" yolu ürün kutularıyla aynı çizgide (%9,94). `public/style.css` sonundaki "YÜZÜKLER SAYFASI BAŞLIK HİZASI" bloğu.

- **Geniş koleksiyon düzeni diğer sayfalarda:** Yüzükler sayfasındaki ölçüler (sağ/sol %9,94, satırda 4 kare kutu, menü/sepet/yol hizası) artık Kolyeler, Küpeler, Bileklikler, Altın, Gümüş, Doğal taşlı, Kapadokya ve Erkek sayfalarında da geçerli. Sayfa listesi `public/app.js` içindeki `WIDE_LAYOUT_PAGES`; CSS seçicisi `html[data-wide-layout]`. "Tüm takılar" (`/collections/all`) da dahil.

- **Yüzüklerde beyaz arka plan:** 13 yüzüğün (115–127) fotoğrafları yapay zekâ maskesiyle (rembg, isnet-general-use) yalnızca arka planı beyaz yapılmış kopyalarla değiştirildi: `assets/<ad>-ring-front-white.png` / `-side-white.png` (kayıpsız PNG; yüzük pikselleri orijinalle birebir aynı). Gönderilen orijinaller (`-ring-front.png/.jpg`) `public/assets` içinde yedek olarak duruyor; geri dönmek için seed ve veritabanındaki `-white.png` yollarını eski uzantıya çevirmek yeterli.

- **Saf Zarafet / Son Gezinenler beyaz:** ana sayfadaki bu iki şeridin krem (#f0ebe3) arka planı kaldırıldı, beyaz yapıldı. `public/style.css` sonundaki "SAF ZARAFET / SON GEZİNENLER" bloğu. "Değerini Taşı" (erkek şeridi) değişmedi.

- **Saf Zarafet / Son Gezinenler ölçüleri:** bu iki şeritteki kutular koleksiyon sayfalarıyla aynı: sağ/sol %9,94, aralık %1,4, ekranda 4 kare kutu (1710px'te 325px), fotoğraf iç boşluksuz (yüzükler ortada %70). Telefon (≤760px) eski düzende. `public/style.css` sonundaki "SAF ZARAFET / SON GEZİNENLER ÖLÇÜLERİ" bloğu.

- **Saf Zarafet / Son Gezinenler yükseklik ve yazı:** üst/alt boşluk 40 → 24/28px, başlık altı 24 → 18px, Saf Zarafet öncesi 38 → 16px; sonraki bölümün üst boşluğu da kısaltıldı (kategori şeridi 48 → 12px, Değerini Taşı 52 → 36px). Ürün adı Cormorant Garamond 18px, açıklama 11px gri, fiyat 12,5px. `public/style.css` sonundaki "SAF ZARAFET / SON GEZİNENLER YÜKSEKLİK" bloğu.

- **Ana sayfa sadeleştirme:** Açılış fotoğrafındaki "KEŞFETMEK İÇİN KAYDIR" yazısı ve Zultanite / Altın / Yüzükler kayan görsel bölümü (`shop-categories-full`) `templates/storefront.html`'den kaldırıldı. "Değerini Taşı" (erkek şeridi) Kapadokya'dan ilham ile Bileklikler/Küpeler arasına taşındı. `id="categories"` artık Bileklikler/Küpeler bölümünde. Yeni sıra: açılış → marka bandı → Saf Zarafet → Kapadokya'dan ilham → Değerini Taşı → Bileklikler/Küpeler → Son Gezinenler.

- **Erkek kral zincir kolye (128):** "Kral Zincir Erkek Kolye", Kolyeler, malzeme Altın, ₺30.000, stok 10, `series: "men"` (ana sayfadaki "Değerini Taşı" şeridinde ve Erkek sayfasında görünür). Fotoğraf `assets/men-king-chain-necklace-gold-line.jpg` (1122x1402, zincirin alt kenarı %78 hizasında); gönderilen orijinal `men-king-chain-necklace-gold.png`.
- **Değerini Taşı şeridi:** artık Saf Zarafet / Son Gezinenler ile aynı görünümde (beyaz zemin, 4 kare kutu, aynı yazılar). `style.css` içindeki `.pure-carousel:not(.men-carousel)` seçicileri `.pure-carousel` yapıldı.

- **Yeni erkek yüzüğü (129):** Oniks Taşlı Erkek Yüzük — Gümüş, Oniks, ₺21.999, stok 10, seri `men`, etiket yok; önden kapak, yandan ikinci. Orijinaller `men-onyx-signet-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (130):** Yuvarlak Oniks Taşlı Erkek Yüzük — Gümüş, Oniks, ₺19.999, stok 10, seri `men`, etiket yok; tek fotoğraf. Orijinal `men-round-onyx-ring-front.png`, site `-white.png` kopyasını kullanır.

- **Yeni erkek yüzüğü (131):** Kare Oniks Taşlı Rozet Erkek Yüzük — Gümüş, Oniks, ₺24.999, stok 10, seri `men`, etiket yok; önden kapak, yandan ikinci. Orijinaller `men-square-onyx-rosette-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (132):** Kaplan Gözü Taşlı Erkek Yüzük — Gümüş, Kaplan Gözü, ₺17.500, stok 10, seri `men`, etiket yok; önden kapak, yandan ikinci. Orijinaller `men-tigers-eye-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (133):** Oniks Şeritli Zirkon Taşlı Erkek Yüzük — Gümüş, Oniks, ₺5.999, stok 10, seri `men`, etiket yok; önden kapak, yandan ikinci. Orijinaller `men-onyx-stripe-band-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (134):** Meander Oniks Taşlı Erkek Yüzük — Gümüş, Oniks, ₺3.500, stok 10, seri `men`, etiket yok; önden kapak, yandan ikinci. Orijinaller `men-meander-onyx-signet-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (135):** Zirkon Şeritli Oniks Erkek Yüzük — Gümüş, Oniks, ₺3.999, stok 10, seri `men`, etiket yok; gönderilen sırayla (yandan görünüm kapak, üstten ikinci). Orijinaller `men-chevron-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (136):** Köşe Zirkon Taşlı Oniks Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-pave-corner-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (137):** Siyah Mineli Dalga Desenli Erkek Yüzük — Gümüş, ₺3999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-enamel-wave-signet-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (138):** Zirkon Çubuklu Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-zircon-bar-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Erkek yüzükleri arka plan düzeltmesi:** Parlak gümüş yüzüklerde yapay zekâ maskesi halkanın iç yüzeyini arka plan sanıp beyaza boyuyordu (Zirkon Çubuklu yüzükte belirgin). Artık iki modelin (isnet + u2net) maskesi birleştiriliyor; 129–138 arası tüm erkek yüzüklerinin `-white.png` kopyaları yeniden üretildi. Yüzük pikselleri yine değişmedi, orijinaller yerinde.

- **Yüzük kartlarında kenar yumuşatma kaldırıldı:** Beyaz arka planlı yüzük kopyalarında (`-white.png`) kartlardaki kenar yumuşatma (mask) kapatıldı; kenara yakın duran yüzüklerin gümüşünü beyaza eritip parlama gibi gösteriyordu (style.css, "YÜZÜK KARTLARI" bloğunun hemen altı).

- **Yeni erkek yüzüğü (139):** Baklava Zirkon Taşlı Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-diamond-pave-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Baklava Zirkon Taşlı Oniks (139):** kullanıcının isteğiyle fotoğraf sırası değişti; üstten görünüm kapak, yandan ikinci.
- **Yeni erkek yüzüğü (140):** Gümüş Çizgili Oniks Erkek Yüzük — Gümüş, Oniks, ₺3.999 (geçici fiyat), stok 10, seri `men`, etiket yok; tek fotoğraf. Orijinal `men-onyx-silver-stripe-ring-front.png`.

- **Düzeltme:** Gümüş Çizgili Oniks (140) ayrı ürün olarak silindi; kullanıcı isteğiyle fotoğrafı Baklava Zirkon Taşlı Oniks (139) ürününün ikinci görseli yapıldı. 139 sırası: üstten görünüm, çizgili görsel, yandan görünüm. Dosyalar yerinde.

- **Düzeltme 2:** Gümüş Çizgili Oniks (140) yeniden ayrı ürün; iki fotoğraf (yandan kapak, üstten ikinci). Baklava (139) yine iki fotoğraflı (üstten kapak, yandan ikinci).

- **Halka içi pembe zemin temizlendi:** Dik duran yüzüklerin halkasının ortasında kalan orijinal fotoğraf zemini (pembemsi/bej) beyaz yapıldı. Yalnız büyük, düz, arka plan renginde ve halkayla çevrili bölgeler beyazlatılıyor; gümüşe ve iç yüzeye dokunulmuyor. Tüm erkek yüzüklerinin `-white.png` kopyaları yeniden üretildi; yeni yüzükler otomatik aynı yöntemle işleniyor.

- **Yeni erkek yüzüğü (141):** Yeşil Akik Taşlı Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-green-agate-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Kapak boyutu eşitlendi:** Baklava Zirkon Taşlı (139) ve Zirkon Çubuklu (138) yüzüklerin kapak fotoğrafları dikey ve yüzük kadrajı doldurduğu için kartta büyük görünüyordu. Beyaz kopyalarına (`-white.png`) yalnız beyaz kenar eklenerek kare yapıldı; yüzük kadrajın %78ini kaplıyor (diğerleriyle aynı). Yüzük pikselleri ölçeklenmedi. Not: bu iki dosya yeniden üretilirse kenar ekleme (scratchpad `padfit.py 0.78`) tekrar yapılmalı.

- **Yeni erkek yüzüğü (142):** Granül İşlemeli Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-granulated-onyx-medallion-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (143):** Zincir Gövdeli Oniks Erkek Yüzük — Gümüş, ₺4250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-link-shank-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (144):** Mistik Topaz Taşlı Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-mystic-topaz-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **144 kapak boyutu:** `men-mystic-topaz-ring-front-white.png` beyaz kenarı kırpılarak 0.78 orana getirildi (yüzük ölçeklenmedi).

- **Yeni erkek yüzüğü (145):** Telkari Desenli Mistik Topaz Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-mystic-topaz-filigree-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (146):** Yılan Figürlü Yeşil Zirkon Erkek Yüzük — Gümüş, ₺5250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-emerald-snake-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **145/146 kapak boyutu:** kapaklar zaten ~0.78 oranında (0.76 / 0.79), ek ayar gerekmedi.

- **Yeni erkek yüzüğü (147):** Altın Çerçeveli Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-gold-frame-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **147 kapak boyutu:** `men-gold-frame-onyx-ring-front-white.png` beyaz kenarı `fit78.py` ile kırpılarak 0.78 orana getirildi (yüzük ölçeklenmedi).

- **Yeni erkek yüzüğü (148):** Kartal Motifli Zirkon Taşlı Oniks Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Tek fotoğraf; orijinal `men-eagle-pave-onyx-ring-front.png`, site `-white.png` kopyalarını kullanır.

- **148 kapak boyutu:** `fit78.py` ile beyaz kenar kırpılarak 0.78 orana getirildi (yüzük ölçeklenmedi).

- **Yeni erkek yüzüğü (149):** Rozet Motifli Oval Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-oval-onyx-rosette-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (150):** Çiçek İşlemeli Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-floral-engraved-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **150 kapak boyutu:** `fit78.py` ile beyaz kenar kırpılarak 0.78 orana getirildi (yüzük ölçeklenmedi).

- **Yeni erkek yüzüğü (151):** Lale Motifli Burgu Çerçeveli Oniks Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-tulip-rope-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **151 görsel boyutu:** yatay çekilmiş iki fotoğraf `fit78.py` ile beyaz kenar eklenerek kare yapıldı, yüzük 0.78 oranında (ölçeklenmedi).

- **Yeni erkek yüzüğü (152):** Siyah Zirkon Halkalı Yuvarlak Oniks Erkek Yüzük — Gümüş, ₺5250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-halo-pave-round-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **152 görsel boyutu:** yatay iki fotoğraf `fit78.py` ile kare yapıldı, yüzük 0.78 oranında (ölçeklenmedi).

- **Yeni erkek yüzüğü (153):** Pençe Detaylı Granül Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-claw-beaded-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **153 görsel boyutu:** iki fotoğraf `fit78.py` ile kare yapıldı, yüzük 0.78 oranında (ölçeklenmedi).

- **Yeni erkek yüzüğü (154):** Art Deco Desenli Oval Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-art-deco-oval-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **154 görsel boyutu:** iki fotoğraf `fit78.py` ile kare yapıldı, yüzük 0.78 oranında (ölçeklenmedi).

- **154 sıra değişimi:** kullanıcı isteğiyle önden görünüm (353) kapak, yandan görünüm (352) ikinci görsel yapıldı.

- **Yeni erkek yüzüğü (155):** Dokulu Zincir Gövdeli Oniks Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-textured-link-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **155 görsel boyutu:** iki fotoğraf `fit78.py` ile kare yapıldı, yüzük 0.78 oranında (ölçeklenmedi).

- **142 fotoğraf değişimi:** kullanıcı isteğiyle görseller yeni fotoğraflarla (358 kapak, 359 ikinci) değiştirildi; aynı dosya adları, `fit78.py` ile kare/0.78. Eski dosyalar yalnızca geçici scratchpad yedeğinde.

- **Erkek yüzükleri tek tip görünüm:** tüm erkek yüzüklerinde kapak = karşıdan (taş öne bakan) görsel, hover = dik duran görsel. 135, 136, 140, 144, 145, 146, 153 sırası değiştirildi. Yeni yüzük eklerken de bu kurala uy.
- **Tek tip boyut:** tüm erkek yüzüğü görselleri (kapak + hover) `fit78.py` ile kare, yüzük 0.78 oranında.

- **Yeni erkek yüzüğü (156):** Paraiba Taşlı Telkari Desenli Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-paraiba-filigree-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **156:** kapak = karşıdan görünüm (361), hover = dik görünüm (360); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (157):** Turkuaz Halkalı Mavi Topaz Erkek Yüzük — Gümüş, ₺5750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-blue-topaz-turquoise-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **157:** kapak = karşıdan görünüm (362), hover = dik görünüm (363); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (158):** Safir Mavisi Zirkon Taşlı Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-blue-zircon-marcasite-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **158:** kapak = karşıdan görünüm (365), hover = dik görünüm (364); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (159):** Burgu Çerçeveli Yeşil Zirkon Erkek Yüzük — Gümüş, ₺5250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-green-zircon-rope-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **159:** kapak = karşıdan görünüm (366), hover = dik görünüm (367); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (160):** Markiz Detaylı Yeşil Zirkon Mozaik Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-green-zircon-mosaic-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **160:** kapak = karşıdan görünüm (368), hover = dik görünüm (369); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (161):** Ay Yıldız Motifli Zultanit Taşlı Erkek Yüzük — Gümüş, ₺5750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-zultanite-crescent-star-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **161:** kapak = karşıdan görünüm (370), hover = dik görünüm (371); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (162):** Yakut Taşlı Pençe Yuvalı Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-ruby-claw-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **162:** kapak = karşıdan görünüm (372), hover = dik görünüm (373); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (163):** On Tırnaklı Garnet Taşlı Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-garnet-ten-prong-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **163:** kapak = karşıdan görünüm (374), hover = dik görünüm (375); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (164):** Rozet İşlemeli Kırmızı Akik Erkek Yüzük — Gümüş, ₺5250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-red-agate-rosette-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **164:** kapak = karşıdan görünüm (376), hover = dik görünüm (377); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (165):** Tuğra Motifli Rozet İşlemeli Oniks Erkek Yüzük — Gümüş, ₺5250 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-tughra-onyx-rosette-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **165:** kapak = karşıdan görünüm (378), hover = dik görünüm (379); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (166):** Güneş Işını Desenli Siyah Zirkon Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-sunburst-black-zircon-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **166:** kapak = karşıdan görünüm (380), hover = dik görünüm (381); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (167):** Aslan Başlı Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-lion-head-signet-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **167:** taşsız; kapak = karşıdan görünüm (382), hover = dik görünüm (383); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (168):** Kayı Boyu Motifli Kaplan Gözü Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-kayi-tigers-eye-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **168:** kapak = karşıdan görünüm (384), hover = dik görünüm (385); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (169):** Mühr-ü Süleyman Erkek Yüzük — Gümüş, ₺4999 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-seal-of-solomon-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **169:** taşsız; kapak = karşıdan görünüm (386), hover = dik görünüm (387); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (170):** Çapa Motifli Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-anchor-signet-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **170:** taşsız; kapak = karşıdan görünüm (388), hover = dik görünüm (389); `fit78.py` ile kare/0.78.
- **170 ve 132 hover görselleri:** yüzük altında kalan zemin yansıması beyazla kapatıldı (yüzük pikselleri değişmedi), sonra `fit78.py`.

- **Yeni erkek yüzüğü (171):** Tuğra ve Ay Yıldız Motifli Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Tek fotoğraf (dik görünüm); orijinal `men-tughra-crescent-signet-ring-front.png`, site `-white.png` kopyalarını kullanır.
- **171 ikinci fotoğraf:** kapak = karşıdan görünüm (392, `-front`), hover = dik görünüm (391, `-side`); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (172):** Çizgi Desenli Yastık Kesim Oniks Erkek Yüzük — Gümüş, ₺4500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Şimdilik tek fotoğraf (dik görünüm, `men-striped-cushion-onyx-ring-side`); karşıdan fotoğraf gelince `-front` olarak kapağa eklenecek, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (173):** Ok Desenli Oval Siyah Zirkon Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Şimdilik tek fotoğraf (dik görünüm, `men-chevron-oval-black-zircon-ring-side`); karşıdan fotoğraf gelince `-front` olarak kapağa eklenecek, site `-white.png` kopyalarını kullanır.
- **173 karşıdan fotoğraf:** kapak = 395 (`-front`), hover = 394 (`-side`); `fit78.py` ile kare/0.78.

- **Yeni erkek yüzüğü (174):** Sütun Detaylı Zincir İşlemeli Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-column-chain-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **174:** kapak = karşıdan görünüm (396), hover = dik görünüm (397); `fit78.py` ile kare/0.78.
- **174 hover görseli:** zemin yansıması beyazla kapatıldı, sonra `fit78.py`.

- **Yeni erkek yüzüğü (175):** Granül ve Çubuk Detaylı Oval Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-beaded-bar-oval-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (176):** Ajur Gövdeli Dikdörtgen Oniks Erkek Yüzük — Gümüş, ₺4750 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-openwork-rectangle-onyx-ring-front/side.png`, site `-white.png` kopyalarını kullanır.

- **Yeni erkek yüzüğü (177):** Pençe Tırnaklı Siyah Zirkon Pave Erkek Yüzük — Gümüş, ₺5500 (geçici fiyat), stok 10, seri `men`, etiket yok; gönderilen sırayla. Orijinaller `men-claw-pave-black-zircon-ring-front/side.png`, site `-white.png` kopyalarını kullanır.
- **176 tek görsel:** yalnızca önden fotoğraf geldi; images tek elemanlı. Dik fotoğraf gelince `-side` olarak eklenecek.

- **Menü › Bileklikler alt bölümleri:** Nazar, Zultanite, Rainbow, Akuamarin (`templates/storefront.html` `#sub-bracelets`). Türler `public/app.js` `PRODUCT_TYPES` içinde (`nazar`, `rainbow`, `aquamarine` eklendi); ürün adında/taşında/açıklamasında kelime geçen bileklik o bölümde görünür ("nazar"/"evil eye", "rainbow", "aquamarin"/"akuamarin").

- **Nazar bileklikleri (178–185):** Çiçek nazarlı su yolu, Hamsa ve nazar, Lacivert taşlı nazar (altın kaplama), Mavi mineli nazar su yolu, Kalp nazarlı su yolu, Mavi ve turkuaz taşlı nazar, Turkuaz taşlı nazar (altın kaplama), Markiz taşlı nazar (altın kaplama). Tek görsel, gönderilen bej zeminli fotoğraf olduğu gibi (`assets/*-evil-eye-*.jpg`); geçici fiyatlar ₺3.490–4.490, stok 10, etiket yok. Adlarında "nazar" geçtiği için Menü › Bileklikler › Nazar bölümünde görünürler.
- **Nazar bileklikleri (186–188):** Lacivert çiçek nazarlı su yolu, Lacivert taşlı nazar (gümüş), Hamsa mineli nazar su yolu — beyaz zeminli tek görsel, geçici fiyat ₺3.490–3.990.
- **Beyaz zeminli nazar bileklikleri (184, 186, 187, 188):** `brfit` ile 1254x1608 çerçeveye (bileklik 836px genişlik, ortada) yerleştirildi; site `-fit.jpg` kopyalarını kullanır.
- **Bej zeminli nazar bileklikleri (178–183, 185):** `beigefit` ile 1254x1608 çerçeveye, bileklik 836px genişlikte ortalandı; kenarlar zemin dokusuyla uzatıldı. Orijinaller `<ad>.jpg`, site `-fit.jpg` kullanır. Tüm bileklikler aynı boyda.
- **Nazar bileklikleri 178–182, 185:** beyaz zeminli fotoğraflarla değiştirildi (`<ad>-w.jpg` → `brfit` → `<ad>-w-fit.jpg`). 183 hâlâ bej zeminli `-fit.jpg`.
- **183:** beyaz zeminli fotoğrafla değiştirildi (`blue-turquoise-evil-eye-bracelet-w-fit.jpg`). Artık tüm nazar bileklikleri beyaz zeminli.

- Zultanit bileklikler eklendi (189–192): damla kesim su yolu, halo damla, oval örgü bağlantılı, üç damla çift zincir. Beyaz zeminli fotoğraflar brfit ile 1254x1608 çerçeveye oturtuldu (`*-fit.jpg`). Fiyatlar geçici. Menüde Bileklikler › Zultanite altında görünür.
- Zultanit bileklikler 193–198 eklendi (193 ve 194 altın kaplama). Beyaz zeminli fotoğraflar brfit ile oturtuldu; fiyatlar geçici.
- Zultanit bileklikler 199 (oval su yolu, gümüş) ve 200 (damla ajur halkalı, rose kaplama; gri zeminli telefon fotoğrafı 4:5 kırpıldı) eklendi. 200 için gönderilen iki fotoğraf birebir aynıydı, şimdilik tek fotoğraf.
- 200 (rose kaplama damla zultanit) fotoğrafı beyaz zeminli yeni fotoğrafla değiştirildi; 201 Kalp zultanit taşlı çift zincir bileklik eklendi.
- Zultanit bileklikler 202 (yonca, rose kaplama) ve 203 (yedi yuvarlak taş, gümüş) eklendi. Not: dosya adında "-ring-" geçmemeli, site onu yüzük sanıp küçültür.
- Zultanit bileklikler 204 (yonca su yolu, rose), 205 (kalp su yolu, gümüş), 206 (yonca su yolu, gümüş) eklendi.
- Renk seçeneği (Gümüş / Altın / Rose): kaplamasız gümüş bilekliklerin ürün sayfasında. Fotoğraf dosyası değişmez; tarayıcı yalnızca gri metal pikselleri boyar (app.js: hasTones, TONES, TONE_RAMPS, METAL_SAT, WHITE_L). Seçilen renk sepete ve siparişin ölçü alanına "Renk: …" olarak yazılır.
- Renk seçeneği artık altın ve rose kaplama bilekliklerde de var (ürünün kendi rengi ilk açılışta seçili). Zemindeki yumuşak gölgeler boyanmaz (gölge koruması: açık ve pürüzsüz renksiz pikseller). Ayarlar app.js: PLATED_HUE, TONE_RAMPS, METAL_SAT, WHITE_L.
- 205 Kalp zultanit su yolu bileklik: gümüş, altın, rose gerçek fotoğrafları sırayla eklendi. Kural: fotoğraf adı "-silver-fit.jpg" / "-gold-fit.jpg" / "-rose-fit.jpg" ile biterse renk butonu boyama yerine o fotoğrafı gösterir.
- Ürün kartları: ürün adı küçültüldü (16px, mobilde 14px); bilekliklerde fotoğrafın altında Gümüş / Altın / Rose renk daireleri (app.js: cardTones, selectCardTone). Seçilen renk kartın fotoğrafını ve başlığını değiştirir, ürün sayfası ?renk=… ile aynı renkte açılır.
- 207 Lacivert nazar boncuklu su yolu bileklik · Altın kaplama eklendi (altın + rose gerçek fotoğraf; gümüş boyamayla). brfit artık gri zeminde de bilekliği doğru buluyor.
- 207 fotoğrafları gri gradyan zeminli: brfit2 (scratchpad) ile çerçeveye oturtuldu; boşluk fotoğrafın kenarı uzatılıp yumuşatılarak dolduruldu, kutu çerçevesi oluşmaz.
- 207 (Lacivert nazar boncuklu su yolu bileklik) kullanıcı isteğiyle silindi; fotoğraf dosyaları da kaldırıldı.
- 208 Lacivert nazar boncuklu su yolu bileklik · Gümüş eklendi (gümüş, altın, rose gerçek fotoğraflar sırayla).
- Menüden "Gümüş takılar" bağlantısı kaldırıldı (templates/storefront.html). /collections/silver sayfası ve Malzemeler sayfasındaki kart duruyor.
- Menüde "Altın takılar" en üst sıraya alındı.
- 184 Turkuaz taşlı nazar bileklik (altın kaplama): gümüş ve rose gerçek fotoğraflar eklendi (altın, gümüş, rose sırasıyla).
- 209 Lacivert nazar boncuklu zincir bileklik · Gümüş eklendi (gümüş, altın, rose gerçek fotoğraflar).
- 183 Mavi ve turkuaz taşlı nazar bileklik: altın ve rose gerçek fotoğraflar eklendi (gümüş, altın, rose sırasıyla).
- 186 Lacivert çiçek nazarlı su yolu bileklik: altın ve rose gerçek fotoğraflar eklendi (gümüş, altın, rose sırasıyla).
- 187 Lacivert taşlı nazar bileklik (gümüş): altın ve rose gerçek fotoğraflar eklendi. (180 altın kaplama, kalp etiketli ayrı ürün olarak duruyor.)
- 188 Hamsa mineli nazar su yolu bileklik: altın ve rose gerçek fotoğraflar eklendi (gümüş, altın, rose sırasıyla).

- 210 Lacivert ve turkuaz taşlı nazar bileklik · Altın kaplama eklendi (Nazar). Gerçek fotoğraflar: altın (kapak) ve rose; gümüş tonu fotoğraftan renklendiriliyor. Geçici fiyat ₺3.990.

- 179 Hamsa ve nazar bileklik: gerçek renk fotoğrafları eklendi (gümüş, altın, rose).

- 211 Yeşil taşlı markazit çiçek bileklik · Gümüş eklendi. Gerçek renk fotoğrafları: gümüş, altın, rose. Geçici fiyat ₺4.990.

- 212 Oval yeşil taşlı markazit bileklik · Gümüş eklendi. Gerçek renk fotoğrafları: gümüş, altın, rose. Geçici fiyat ₺4.990.

- 213 Damla yeşil taşlı markazit bileklik · Gümüş eklendi. Gerçek renk fotoğrafları: gümüş, altın, rose. Geçici fiyat ₺4.990.

- Ürün kartları: üzerine gelince 2. fotoğrafa geçiş kaldırıldı, fotoğraf yakınlaşıyor (scale 1.1). app.js hoverImage boş; style.css "KART YAKINLAŞMA".

- **Ürün ağırlığı:** Panelde "Ürün ağırlığı (gram)" alanı (ör. 4,2). Ürün sayfasında Ürün Detayları tablosunda "Ürün Ağırlığı: 4,2 gr" olarak görünür; sadece sayı girilirse "gr" eklenir, boşsa satır gösterilmez. Alan `drizzle/0008_lumpy_maestro.sql` geçişiyle eklenir (yerelde uygulandı; canlıda da aynı komutla uygulanmalı).

- **Charm kaldırıldı:** Koleksiyon sekmeleri, arama önerileri, /collections/charms sayfası (artık 404), panel kategori listesi ve üye ilgi alanlarından çıkarıldı. Eski üyelerde kayıtlı "Charms" ilgi alanı hata vermeden atlanır.

- **Erkek alt bölümleri:** Menüde Erkek › Tüm erkek takıları / Kolye / Yüzük / Bileklik (/collections/men, men-necklaces, men-rings, men-bracelets; lib/page-config.js). Erkek sayfalarında sekmeler de bu alt bölümlere gider. Bir ürünü buraya koymak için panelde Koleksiyon "Erkek" ve ilgili kategori seçilir. Koleksiyonu Erkek olan yüzükler Yüzükler sayfasında listelenmez (yalnızca Erkek › Yüzük).

- 214 Zultanit oval taşlı çift kavisli kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Renk seçeneği artık gerçek renk fotoğrafı (-silver/-gold/-rose-fit.jpg) en az 2 tane olan kolyelerde de çıkıyor (hasTones). Geçici fiyat ₺4.990.

- 215 Zultanit haç kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose; %78 hizası ve üç renkte aynı uç boyu. Geçici fiyat ₺5.490.

- 216 Zultanit oval çift halo kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺4.990.

- 217 Zultanit oval damla kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺5.490.

- 218 Zultanit yuvarlak pave disk kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺5.490.

- 219 Zultanit uzun damla kolye · Gümüş ve 220 Zultanit çiçek kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında, renkler arasında aynı uç boyu. Geçici fiyat ₺5.990.

- 221 Zultanit ve yeşil taşlı kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺6.490.

- 222 Zultanit oval halo kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺5.490.

- 223 Zultanit halo ve zeytin yeşili taşlı kolye · Gümüş eklendi (Kolyeler, Zultanit). Gerçek renk fotoğrafları gümüş/altın/rose, %78 hizasında. Geçici fiyat ₺6.490.

- **224 – Zultanit kare halo kolye** (zultanite-cushion-halo-necklace-{silver,rose,gold}-fit.jpg, gönderim sırası: Gümüş, Rose, Altın). Geçici fiyat ₺5.490, stok 10. Uç boyu üç renkte eşitlendi.
- **225 – Yeşil taşlı salkım kolye** (green-tourmaline-cluster-drop-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺6.490, stok 10. Taş adları ("yeşil ve zeytin yeşili taşlar") müşteriden teyit bekliyor.
- **226 – Yeşil taşlı yuvarlak halo kolye** (green-round-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990, stok 10. Taş adı müşteriden teyit bekliyor (peridot olabilir).
- **227 – Yeşil taşlı çiçek halo kolye** (green-round-flower-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990, stok 10. Taş adı müşteriden teyit bekliyor.
- **228 – Yeşil taşlı dikdörtgen halo kolye** (green-emerald-cut-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990, stok 10. Taş adı müşteriden teyit bekliyor.
- **229 – Yeşil taşlı tektaş pave kolye** (green-round-pave-bail-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990, stok 10. Taş adı müşteriden teyit bekliyor.
- **230 – Zeytin yeşili taşlı dikdörtgen halo kolye** (olive-emerald-cut-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990, stok 10. Taş adı müşteriden teyit bekliyor.
- **231 – Yeşil taşlı tektaş kolye** (green-round-solitaire-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.490, stok 10. Taş adı müşteriden teyit bekliyor.
- **232 – Gri-yeşil damla taşlı çift halo kolye** (gray-green-pear-double-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.990, stok 10. Taş adı müşteriden teyit bekliyor.
- **233 – Yeşil taşlı kalp halo kolye** (green-heart-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.490, stok 10. Taş adı müşteriden teyit bekliyor.
- **225–233 Zultanit olarak güncellendi** (müşteri teyidi): ad, taş ve açıklamalar "Zultanit" oldu, renk değişimi cümlesi eklendi; artık Zultanite filtresinde görünüyorlar. 230'un adı 228 ile karışmasın diye "Zultanit zümrüt kesim halo kolye" oldu.

- **Kaplama farkı:** Gümüş ürünlerde Altın veya Rose kaplama seçilince fiyata ₺2.000 ($20) eklenir (diğer para birimlerinde ₺2.000 kurla çevrilir). Ürün sayfası, kart, sepet ve sunucudaki sipariş hesabı aynı kuralı kullanır (public/app.js ve lib/order-service.js "KAPLAMA FARKI"). Kendisi altın/rose kaplama olarak girilmiş ürünlerde (plating gold/rose) kart fiyatı da +₺2.000 görünür; "Gümüş" seçilirse fark düşer. Tutarı değiştirmek için iki dosyadaki PLATING_EXTRA_TRY / PLATING_EXTRA_USD değerleri.
- **234 – Zultanit damla pave kolye** (zultanite-pear-pave-bail-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990 (Altın/Rose ₺6.990), stok 10.
- **235 – Zultanit damla halo kolye** (zultanite-pear-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.490 (Altın/Rose ₺7.490), stok 10.
- **236 – Zultanit yonca halo kolye** (zultanite-clover-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.490 (Altın/Rose ₺7.490), stok 10.
- **237 – Zultanit üçlü oval halo kolye** (zultanite-triple-oval-halo-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺6.490 (Altın/Rose ₺8.490), stok 10.
- **238 – Zultanit kare çerçeve kolye** (zultanite-round-square-frame-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.990 (Altın/Rose ₺7.990), stok 10.
- **239 – Zultanit iri yuvarlak halo kolye** (zultanite-large-round-halo-necklace-{silver,rose,gold}-fit.jpg, gönderim sırası: Gümüş, Rose, Altın). Geçici fiyat ₺5.990 (Altın/Rose ₺7.990), stok 10.
- **240 – Zultanit iri dikdörtgen halo kolye** (zultanite-large-rectangular-halo-necklace-{gold,silver,rose}-fit.jpg, gönderim sırası: Altın, Gümüş, Rose). Kapak altın olduğu için ürün "altın kaplama" (plating gold) girildi; açılışta Altın seçili ₺7.990, Gümüş ₺5.990 (geçici), stok 10.
- **241 – Zultanit yastık kesim damla kolye** (zultanite-cushion-drop-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.990 (Altın/Rose ₺7.990), stok 10.
- **242 – Zultanit baget güneş kolye** (zultanite-baguette-starburst-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺6.490 (Altın/Rose ₺8.490), stok 10.
- **243 – Zultanit oval baget güneş kolye** (zultanite-oval-baguette-starburst-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺6.490 (Altın/Rose ₺8.490), stok 10.
- **244 – Zultanit markiz baget güneş kolye** (zultanite-marquise-baguette-starburst-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺6.490 (Altın/Rose ₺8.490), stok 10.
- **245 – Zultanit damla baget güneş kolye** (zultanite-pear-baguette-starburst-necklace-{silver,rose,gold}-fit.jpg, gönderim sırası: Gümüş, Rose, Altın). Geçici fiyat ₺6.490 (Altın/Rose ₺8.490), stok 10.
- **246 – Zultanit balonlu kız kolye** (zultanite-balloon-girl-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺5.490 (Altın/Rose ₺7.490), stok 10.
- **247 – Zultanit dikdörtgen tektaş kolye** (zultanite-rectangular-solitaire-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990 (Altın/Rose ₺6.990), stok 10.
- **248 – Zultanit üçgen taşlı dikdörtgen halo kolye** (zultanite-trillion-rectangular-halo-necklace-{rose,gold,silver}-fit.jpg, gönderim sırası: Rose, Altın, Gümüş). Kapak rose olduğu için ürün "rose kaplama" (plating rose) girildi; açılışta Rose ₺7.990, Gümüş ₺5.990 (geçici), stok 10.
- **249 – Zultanit dama kesim yastık kolye** (zultanite-checkerboard-cushion-necklace-{silver,gold,rose}-fit.jpg). Geçici fiyat ₺4.990 (Altın/Rose ₺6.990), stok 10.

- **250–254 Zultanit kolyeler (eklendi):** 250 oval tektaş (₺4.490, Gümüş/Altın/Rose), 251 yuvarlak baget güneş (₺6.490), 252 üç taşlı oval (₺5.490), 253 oval halo (₺5.490), 254 yelpaze halo (₺6.490). 251–254 altın fotoğrafla açılır (plating gold; sıra Altın, Rose, Gümüş). Fiyatlar geçici, stok 10.
- **255 Zultanit vintage çubuk oval kolye (eklendi):** Gümüş/Altın/Rose, geçici fiyat ₺5.490 (kaplamalı ₺7.490), stok 10.
- **256 Zultanit kalp içinde kalp kolye (eklendi):** Gümüş/Rose/Altın sırası, geçici fiyat ₺4.990 (kaplamalı ₺6.990), stok 10.
- **257 Zultanit pave çubuklu oval kolye (eklendi):** Gümüş/Rose/Altın sırası, geçici fiyat ₺5.490 (kaplamalı ₺7.490), stok 10.
- **258 Zultanit yıldız halo kolye (eklendi):** Gümüş/Altın/Rose sırası, geçici fiyat ₺4.990 (kaplamalı ₺6.990), stok 10.
- **259 Zultanit damla tektaş kolye (eklendi):** Yalnızca Gümüş ve Rose fotoğrafı var; Altın seçilince gümüş fotoğraf altın tonuna boyanır. Geçici fiyat ₺4.990 (kaplamalı ₺6.990), stok 10.
- **Renk seçimi düzeltmesi:** Bir rengin fotoğrafı eksik olan üründe önce boyanan renk, sonra gerçek fotoğrafı olan renk seçilince gerçek fotoğraf yerine yine boyama gösteriliyordu. Artık gerçek fotoğraf gösterilir.
- **260–262 Zultanit kolyeler (eklendi):** 260 briolet damla, 261 kalkan kesim tektaş, 262 kalp tektaş. Gümüş/Altın/Rose sırası, geçici fiyat ₺4.990 (kaplamalı ₺6.990), stok 10. 262 rose fotoğrafında taş küçük çekildiği için diğer renklerle aynı boyuta büyütüldü.
- **263 Zultanit tırtıllı çerçeve yonca kolye (eklendi):** Gümüş/Altın/Rose sırası, geçici fiyat ₺4.990 (kaplamalı ₺6.990), stok 10. Altın ve rose fotoğraf %78 çizgisine indirildi, rose taş diğerleriyle aynı boyuta büyütüldü.
- **264 Zultanit yuvarlak çerçeve tektaş kolye (eklendi):** Gümüş/Altın/Rose sırası, geçici fiyat ₺4.490 (kaplamalı ₺6.490), stok 10.
- **Ürün sayfası alt bölüm (Ürünün Açıklaması / Ürün Detayları / Teslimat & İade):** Referans ölçüleri birebir uygulandı: ürünün altında 1px açık gri çizgi (#ebebeb), sütunlar %16,7 / %50 / %33,3, başlıklar 18px kalın, metin 12px (satır 16px), tablo satırı 36px, satır çizgileri #d8d8d8. Sağ-sol boşluklar ürün bölümüyle aynı. Ayarlar style.css'te "ÜRÜN SAYFASI ALT BÖLÜM" başlığında.

- Saf Zarafet / Son Gezinenler uyumu: app.js fitCarouselImage takının gerçek sınırını ölçüp kolye dışındaki ürünleri kutunun %66sına ortalar (CAROUSEL_FILL ile ayarlanır); ürün adı her kartta 2 satırlık yer kaplar, fiyatlar aynı hizada.
- 265 Zultanit yuvarlak taşlı yonca halo kolye (gümüş/altın/rose, ₺5.490): 236 dama kesim yoncadan farklı model.
- 266 Zultanit dövme çerçeve oval kolye (altın kapak, ₺4.990), 267 burgu çerçeve yuvarlak kolye (altın kapak, ₺4.490), 268 çerçeveli kalp kolye (₺4.990); kolye uçları çizgiye ve aynı boya getirildi.
- Zultanit kolyelerden (18–24) kadın modelin taktığı fotoğraflar (*-model.jpg, *-model-2.jpg) çıkarıldı; dosyalar public/assets içinde duruyor. 21 (briolet) kapağı artık ürün fotoğrafı.
- Arama paneli: boşken "Çok satanlar" yok; panel ekran yüksekliğinden 4,5 cm kısa (style.css "ARAMA PANELİ"), altındaki karartılmış alana tıklayınca kapanır.
- "Koleksiyonda ara / Temizle" çubuğu (#search-bar) hiçbir sayfada gösterilmiyor; ?q= araması ürünleri yine süzüyor.
- Bileklikler: kilit (bağlantı noktası) her fotoğrafta üstte. Döndürülen 35 fotoğraf public/assets/br/ içinde (aynı dosya adı); eski dosyalar yerinde duruyor. Yeni bilekliklerde de kilit üste gelecek şekilde döndürülür.
- Bileklik 205 ve 206 döndürülmüş hâlleri yamuk durduğu için orijinal fotoğraflarına döndü. 51 (markiz yaprak) ve 52 (dikdörtgen su yolu) gri zemin beyaz yapıldı (*-white.jpg; takı pikselleri aynı).
- 200 (damla ajur halkalı, rose) orijinal açısına döndü; 50 (kare kesim su yolu) zemini beyaz yapıldı (br/tennis-bracelet-silver-white.jpg).
- Saf Zarafet sırası: 4 kolye, 4 yüzük, 4 küpe (app.js ELEGANCE_GROUPS; her grupta en yeni farklı modeller).
- Ana sayfa üst görseldeki "Daha fazlasını keşfedin" düğmesi kaldırıldı (templates/storefront.html).
- Ana sayfa "Kapadokya’dan ilham" bölümündeki "Devamını oku" bağlantısı kaldırıldı.

- **Yeni yüzük (269):** Damla Kesim Zultanit Taşlı Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-pave-shoulder-ring-*`.

- **Yeni yüzük (270):** Damla Kesim Tek Taş Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-solitaire-ring-*`.

- **Yeni yüzük (271):** Damla Kesim Zultanit Taşlı Vintage Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-milgrain-ring-*` (3 foto: önden, yandan, açılı).

- **Yeni yüzük (272):** Damla Kesim Yan Taşlı Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-cluster-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (273):** Damla Kesim Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-halo-leaf-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (274):** Büyük Damla Kesim Tek Taş Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-large-pear-solitaire-ring-*` (4 foto, gönderilen sırayla).

- **Yeni yüzük (275):** Damla Kesim Çift Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-double-halo-ring-*` (4 foto, gönderilen sırayla).

- **Yeni yüzük (276):** Damla Kesim Taşlı Gövde Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-pave-band-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (277):** Damla Kesim Baget Taşlı Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-baguette-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (278):** Damla Kesim Taş Çevreli Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-cluster-halo-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (279):** Damla Kesim İnce Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-pave-halo-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (280):** Damla Kesim Güneş Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-sunburst-halo-ring-*` (3 foto, gönderilen sırayla).

- **Yüzükler alt bölümleri:** Menüde "Yüzükler" satırına ok eklendi (#sub-rings). Alt bölümler: Zultanite, Mozanite, Nazar, Sitrin, Akuamarin, Turmalin (`/collections/rings?type=...`). Yeni `tourmaline` türü app.js `PRODUCT_TYPES` içinde; adında/taşında/açıklamasında "turmalin" veya "paraiba" geçen ürünleri gösterir.

- **Yeni yüzük (281):** Damla Kesim Beş Taşlı Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-pear-five-stone-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (282):** Büyük Damla Kesim Kafes Desenli Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-large-pear-lattice-ring-*`.

- **Yeni altın yüzük (283):** Zümrüt Kesim 5.70 Karat Zultanit Altın Yüzük — 14 ayar (585) altın, ₺49.990 (geçici), stok 1, etiket yok. 4 foto gönderilen sırayla; gri zemin `whiten.py` ile beyazlatıldı (yüzük pikselleri aynen), orijinaller `gold-zultanite-emerald-cut-trillion-ring-*.jpg`.

- **Yeni altın yüzük (284):** Zümrüt Kesim 4.66 Karat Zultanit Dalga Altın Yüzük — 14 ayar (585) altın, ₺44.990 (geçici), stok 1, etiket yok. 3 foto gönderilen sırayla; gri zemin `whiten.py` ile beyazlatıldı (yüzük pikselleri aynen), orijinaller `gold-zultanite-emerald-cut-wave-ring-*.jpg`.

- **Yeni altın yüzük (285):** Asscher Kesim 3.05 Karat Zultanit Altın Yüzük — 14 ayar (585) altın, ₺34.990 (geçici), stok 1, etiket yok. 4 foto gönderilen sırayla; gri zemin `whiten.py` ile beyazlatıldı (yüzük pikselleri aynen), orijinaller `gold-zultanite-asscher-cut-split-shank-ring-*.jpg`.

- **Yeni yüzük (286):** Büyük Damla Kesim Baget Yan Taşlı Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-large-pear-tapered-baguette-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (287):** Büyük Damla Kesim Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-large-pear-halo-ring-*` (3 foto, gönderilen sırayla).

- **Yeni yüzük (288):** Büyük Damla Kesim Markiz Taşlı Çift Halo Zultanit Yüzük — ₺5.490, stok 10, etiket yok; önden kapak, yandan ikinci. Dosyalar: `zultanite-large-pear-marquise-double-halo-ring-*` (3 foto, gönderilen sırayla).

- **Altın yüzükler bölümü:** Yeni sayfa `/collections/gold-rings` (page-config.js; yalnızca malzemesi Altın olan yüzükler). Menü › Yüzükler altında "Altın yüzükler" satırı eklendi. "Altın takılar" sayfasındaki sekmeler artık altın alt bölümlerine gider: Yüzükler → gold-rings, Kolyeler → gold-necklaces, Küpeler → gold-earrings, Bileklikler → gold-bracelets (app.js `GOLD_LINKS`).
- **Altın takılar alt menüsü:** Menüde "Altın takılar" satırına ok eklendi (#sub-gold): Tüm altın takılar · Yüzük · Bileklik · Küpe · Kolye (gold-rings / gold-bracelets / gold-earrings / gold-necklaces).

- **Menü:** "Tümünü keşfet" satırı kaldırıldı (/collections/all sayfası duruyor).

- **Altın yüzükler ayrı:** Malzemesi Altın olan yüzükler Yüzükler sayfasında ve alt bölümlerinde (Zultanite vb.) görünmez; yalnızca Altın takılar › Yüzük (/collections/gold-rings) ve Altın takılar sayfasında görünür (app.js liste filtresi).

- 289 · Büyük pave nazar madalyon kolye (altın kaplama gümüş) eklendi; fotoğraflar `public/assets/pave-evil-eye-disc-necklace-gold*-fit.jpg` (kolye ucu %78 hizasında). Fiyat ₺3.990 geçici. Menüde Kolyeler altına "Nazar" bölümü eklendi (`/collections/necklaces?type=nazar`).
- 289 nazar kolyeye Gümüş / Altın / Rose renk seçeneği eklendi (bileklikler gibi tarayıcıda boyanır). Başka bir ürüne eklemek için `public/app.js` içindeki `TONE_PRODUCT_IDS` listesine ID'sini yazın.
- 290 · Pave badem nazar kolye (gümüş) eklendi; fotoğraflar `public/assets/pave-evil-eye-marquise-necklace-silver*-fit.jpg` (%78 hizası). Fiyat ₺3.990 geçici. Gümüş / Altın / Rose renk seçeneği var (`TONE_PRODUCT_IDS`).
- 291 · Gök mavisi pave badem nazar kolye (gümüş) eklendi; fotoğraflar `public/assets/sky-blue-pave-almond-evil-eye-necklace-{silver,side,gold}-fit.jpg`. Altın fotoğrafı gerçek renk fotoğrafı (`-gold-fit.jpg`) olduğu için Altın seçilince o gösterilir; Rose boyanır. Fiyat ₺3.990 geçici.
- 291: 3. fotoğraf (altın kaplama) uzun zincirli gümüş fotoğrafla değiştirildi (`…-long-fit.jpg`). Altın fotoğrafı `…-gold-fit.jpg` olarak klasörde duruyor ama listede yok; renk seçeneği artık boyamayla (`TONE_PRODUCT_IDS`).
- 292 · Çiçekli pave nazar madalyon kolye (rose kaplama) eklendi; fotoğraflar `public/assets/pave-evil-eye-flower-disc-necklace-{rose,side,long}-fit.jpg`. Gümüş / Altın / Rose renk seçeneği var (rose fotoğraftan boyanır). Fiyat ₺3.990 geçici.
- 293 · Pave yuvarlak nazar kolye (gümüş) eklendi; fotoğraflar `public/assets/pave-evil-eye-round-necklace-silver*-fit.jpg`. Renk seçeneği boyamayla. Fiyat ₺3.990 geçici.
- 294 · Çiçekli pave nazar madalyon kolye (altın kaplama) eklendi; fotoğraflar `public/assets/pave-evil-eye-flower-medallion-necklace-{gold,side,long}-fit.jpg` (yan görünüm kesilmesin diye küçültüldü). Renk seçeneği altın fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- 295 · Siyah halkalı pave nazar kolye (gümüş) ve 296 · Gök mavisi siyah halkalı pave nazar kolye (gümüş) eklendi; fotoğraflar `public/assets/pave-black-ring-evil-eye-necklace-silver*-fit.jpg` ve `sky-blue-pave-black-ring-evil-eye-necklace-silver*-fit.jpg`. Renk seçeneği boyamayla. Fiyat ₺3.990 geçici.
- 297 · Lacivert çiçekli pave nazar madalyon kolye (rose), 298 · Mavi çiçekli pave nazar madalyon kolye (gümüş), 299 · Mavi çerçeveli beyaz pave nazar kolye (gümüş), 300 · Gök mavisi pave markiz nazar kolye (rose) eklendi. Fotoğraflar gönderim sırasında, `*-fit.jpg`. Renk seçeneği boyamayla. Fiyatlar ₺3.990 geçici. Aynı mesajdaki 6 fotoğraf 295/296'nın birebir tekrarıydı, eklenmedi.
- 301 · Pembe kirpikli nazar kolye (rose kaplama) eklendi; fotoğraflar `public/assets/pink-lash-evil-eye-necklace-{long,rose,angle}-fit.jpg`. Yakın çekimlerde zincir yandan çıktığı için üst kenara ulaşmıyor. Renk seçeneği rose fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- Kolyelerde kapak her zaman uzun zincirli fotoğraf (`…-long-fit.jpg`) olacak şekilde sıralandı (289–300). Yeni kolye eklerken uzun zincirli fotoğrafı ilk sıraya koyun.
- 302 · Gök mavisi pave üçgen nazar kolye (gümüş) ve 303 · Gök mavisi çiçekli pave nazar madalyon kolye (rose kaplama) eklendi; kapak uzun zincirli fotoğraf. Renk seçeneği boyamayla. Fiyatlar ₺3.990 geçici.
- 304 · Lacivert çiçekli pave nazar madalyon kolye (altın kaplama) eklendi; kapak uzun zincirli fotoğraf, renk seçeneği altın fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- 305 · Gök mavisi ve siyah halkalı pave nazar madalyon kolye (rose kaplama) eklendi; kapak uzun zincirli fotoğraf, renk seçeneği rose fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- 306 · Gök mavisi ve siyah halkalı pave nazar kolye (gümüş) eklendi; kapak uzun zincirli fotoğraf, renk seçeneği boyamayla. Fiyat ₺3.990 geçici.
- 307 · Mavi halkalı çiçekli pave nazar madalyon kolye (altın kaplama) eklendi; kapak uzun zincirli fotoğraf, renk seçeneği altın fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- 308 · Mavi çerçeveli beyaz pave nazar madalyon kolye (gümüş; 785–787 ve 790) ve 309 · Gök mavisi çiçekli pave nazar madalyon kolye (gümüş; 788–789, uzun zincirli fotoğrafı yok) eklendi. Renk seçeneği boyamayla. Fiyatlar ₺3.990 geçici.
- 310 · Yıldızlı pave nazar kolye (rose kaplama) eklendi; kapak uzun zincirli fotoğraf, renk seçeneği rose fotoğraftan boyanır. Fiyat ₺3.990 geçici.
- 309: uzun zincirli fotoğraf (796) eklendi ve kapak yapıldı.

- 311 eklendi: Gökkuşağı girdaplı sedef nazar madalyon kolye · Oksitli gümüş (Nazar bölümü; kapak uzun zincir; oksitli olduğu için renk seçeneği yok; fiyat ₺3.990 geçici).
- 312–314 eklendi: Mavi beyaz pave nazar madalyon, Büyük gök mavisi siyah pave nazar madalyon, Büyük renkli pave nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici). 804, 803'ün aynısı olduğu için atlandı.
- 315 eklendi: Büyük mavi çerçeveli beyaz pave nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici).
- 316 eklendi: Büyük gök mavisi pave nazar madalyon kolye · Rose kaplama (Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici). 813–815, 810–812'nin aynısı olduğu için atlandı.
- 295, 296, 305, 306, 307: dosya adlarındaki '-ring-' '-ringed-' yapıldı (site '-ring-' geçen fotoğrafları yüzük kartı gibi küçültüp çerçeveliyordu; kapakta zincir kısa ve üstü bulanık görünüyordu). Yüzük olmayan ürün dosya adlarında '-ring-' kullanmayın.
- 317 eklendi: Çift taraflı pave ve mineli nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir; 3. fotoğraf mineli yüz; renk seçeneği var; ₺3.990 geçici).
- 318 eklendi: Çift taraflı gök mavisi pave ve mineli nazar madalyon kolye · Altın kaplama (Nazar; kapak uzun zincir; 3. fotoğraf mineli yüz, 4. yandan; renk seçeneği var; ₺3.990 geçici).
- 319 eklendi: Çift taraflı mavi beyaz pave ve mineli nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir taşlı yüz, 2. mineli yüz, 3. açılı; renk seçeneği var; ₺3.990 geçici).
- 320 eklendi: Çift taraflı gök mavisi pave ve mineli nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir taşlı yüz, 2. yandan, 3. mineli yüz; renk seçeneği var; ₺3.990 geçici).
- 321 eklendi: Çift taraflı mavi beyaz pave ve mineli nazar madalyon kolye · Rose kaplama (319'un rose hali, ayrı ürün; Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici).
- 322–323 eklendi: Çift taraflı gök mavisi beyaz pave ve mineli nazar madalyon kolye · Altın kaplama; Çift taraflı mavi ve gök mavisi pave ve mineli nazar madalyon kolye · Gümüş (Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici).
- 324 eklendi: Mavi pave damla nazar kolye · Gümüş (Nazar; kapak uzun zincir; renk seçeneği var; ₺3.990 geçici).
- 325 eklendi: Mini çift taraflı gök mavisi mineli ve pave nazar kolye · Altın kaplama (iki fotoğraf aynı kolyenin iki yüzü kabul edildi; kapak mineli yüz; renk seçeneği var; ₺3.990 geçici).
- 326–327 eklendi: Pave nazar madalyon çatal gövdeli yüzük · Gümüş; Pave üçgen nazar ayarlanabilir yüzük · Gümüş (Yüzükler › Nazar; fotoğraflar gönderildiği gibi; ₺3.990 geçici).
- 328–329 eklendi: Büyük pave nazar madalyon çatal gövdeli yüzük · Gümüş; Pave nazar madalyon ayarlanabilir yüzük · Altın kaplama (Yüzükler › Nazar; fotoğraflar gönderildiği gibi; ₺3.990 geçici).
- 330–332 eklendi: Pave markiz nazar ayarlanabilir yüzük · Rose kaplama; Pave kalp nazar yüzük · Gümüş; Pave damla nazar açık yüzük · Altın kaplama (Yüzükler › Nazar; fotoğraflar gönderildiği gibi; ₺3.990 geçici).
- 333 eklendi: Mavi siyah pave nazar kubbe yüzük · Gümüş (Yüzükler › Nazar; fotoğraflar gönderildiği gibi; ₺3.990 geçici).
- Canlıya geçiş hazırlığı: `lib/seed.js` yerel veritabanıyla birebir eşitlendi (327 ürün). 3, 6, 10 çıkarıldı; 17 Zultanite Damla Kolye eklendi (panelden yüklenen 2 fotoğrafı `assets/zultanite-pear-necklace-gold-2/3.webp` olarak koda alındı); panelde değişen fiyat, ad ve stoklar listeye işlendi. Örnek katalog artık ürün başına `stock` ve `active` değerini de kullanır.
- **Fiyatlar gizlendi:** `public/app.js` başındaki `const HIDE_PRICES = true;` vitrindeki bütün fiyat yazılarını (kart, ürün sayfası, sepet, sipariş özeti) boş gösterir; fiyat filtresi ve fiyat sıralaması da gizlenir. Fiyatlar veritabanında ve yönetim panelinde aynen durur. Tekrar göstermek için `false` yapın.
- **Bütün fiyatlar ₺1 yapıldı:** yerel veritabanında ve `lib/seed.js`'te 327 ürünün ₺ fiyatı 1, kayıtlı € fiyatı 1 (panelin ₺1 kaydında yaptığıyla aynı). Gerçek fiyatlar panelden ürün ürün girilecek. Testler artık katalog fiyatına bağlı değil (`tests/storefront.test.mjs` kendi sabit fiyatını kullanır).
- **Yönetici girişi ChatGPT'den bağımsız:** `/admin` artık sitenin kendi üyelik girişini kullanır. `/login` sayfasından `byrmerc@gmail.com` hesabıyla oturum açan üye yöneticidir; ek yönetici için ortam değişkeni `ADMIN_EMAILS` (virgülle ayrılmış e-postalar). Yöneticinin Hesabım sayfasında "Ürünleri yönet" düğmesi görünür. `oai-authenticated-*` başlıkları yalnızca localhost'taki yerel denemede geçerlidir. Kod: `lib/catalog-service.js` (`authorize`), test: `tests/catalog.test.mjs`.
- **Telefonda "Size Özel":** 600 px altı ekranlarda sol kenardaki dikey sekme içeriğin üstüne bindiği için sol altta yalnızca elmas simgeli 46 px yuvarlak düğmeye dönüşür (`public/style.css`, `.picks-tab` mobil kuralı).
- **Telefon üst menüsü:** TR / EN artık telefonda da görünür (arama simgesinin solunda). Logo boyutu telefonda ekran genişliğine göre ayarlanır (`clamp(18px, calc((100vw - 262px) / 3.7), 40px)`), soldaki menü/dünya ve sağdaki TR / EN, arama, sepet simgelerine binmez; 320–430 px arasında ölçülerek doğrulandı. `html` kuralına `text-size-adjust: 100%` eklendi: telefon tarayıcıları yazıları kendiliğinden büyütüp üst üste bindirmez.
- **Cloudflare yayını:** Site artık kendi Cloudflare hesabınızda (Worker `kibele`, veritabanı D1 `kibele-db`, Batı Avrupa). Yayınlamak için: `node scripts/deploy-cloudflare.mjs` (derler, veritabanı geçişlerini uygular, yayınlar; önce bir kez `npx wrangler login`). Fotoğraf deposu (R2) açılana kadar `R2_BUCKET="" node scripts/deploy-cloudflare.mjs` kullanılır. Geçici adres: https://kibele.kibelejewelry.workers.dev

## Kadın yüzüğü ölçüleri (2026-12-18)
Kadın yüzüklerinde ölçü seçimi 9'dan 18'e kadar sıralı (public/app.js → WOMEN_RING_SIZES). Erkek yüzükleri (series "men") EU 50–58 olarak kaldı. Ölçü rehberi metni buna göre güncellendi.

## Yüzük arka planı her zaman beyaz (2026-12-18)
Arka planı gri gelen yüzük fotoğrafları scripts/ring-white-bg.py ile beyazlatılır (yalnızca zemin; yüzük pikselleri değişmez), çıktı `<ad>-ring-<görünüm>-white.png`. Dosya adında "-white." olan yüzüklerde kart zemini saf beyaz, kenar yumuşatma kapalı (style.css + app.js). Örnek ürün 'Lumière tektaş yüzük' (no. 2) kaldırıldı.
