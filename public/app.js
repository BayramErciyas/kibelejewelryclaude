/* KİBELE — Vitrin etkileşimleri
 * Sayfa yapısı: templates/storefront.html
 * Görünüm ve mobil düzen: public/style.css
 * Ürün/fiyat düzenleme: /admin (ürünleri bu dosyaya yazmanız gerekmez)
 */
"use strict";
// #region 1. Sabitler (State & Constants): sepet, favoriler, dil, ürün kuralları, filtre grupları
// SEPET VE FAVORİLER: Sadece ziyaretçinin tarayıcısında saklanır.
function stored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
// SAYFA BAĞLAMI: Sunucu, kategori sayfasının varsayılanlarını body üzerinde belirtir.
const pageSettings = document.body?.dataset || {};
const pageKind = pageSettings.pageKind || "home";
const defaultCategory = pageSettings.defaultCategory || "All";
const defaultMaterial = pageSettings.defaultMaterial || "All";
const defaultSeries = pageSettings.defaultSeries || "";
const categoryLinks = {
  All: "all",
  Rings: "rings",
  Necklaces: "necklaces",
  Earrings: "earrings",
  Bracelets: "bracelets",
};
let catalogLoaded = false;
let products = [],
  rates = null,
  cart = stored("aurel-cart", []),
  favorites = stored("aurel-favorites", []),
  category = defaultCategory,
  favoritesOnly = false,
  language = stored("kibele-language", "tr");
if (!(window.KibeleLocale?.languages || { en: 1, tr: 1 })[language]) language = "tr";
function t(source, turkishFallback) {
  return (
    window.KibeleLocale?.translate(source, language, turkishFallback) ||
    (language === "tr" && turkishFallback ? turkishFallback : source)
  );
}
// FİYATLARI GİZLE: true iken vitrinde (kart, ürün sayfası, sepet, sipariş) hiçbir fiyat yazısı görünmez,
// fiyat filtresi ve fiyat sıralaması da gizlenir. Fiyatlar veritabanında ve panelde aynen durur; göstermek için false yapın.
const HIDE_PRICES = true;
// YILBAŞI KARI: true iken vitrin sayfalarında hafif kar yağar (tıklamayı engellemez). Sezon bitince false yapın.
const NEW_YEAR_SNOW = true;
const getElement = (s) => document.querySelector(s),
  formatPrice = (n, currency = "EUR") =>
    HIDE_PRICES ? "" : new Intl.NumberFormat(window.KibeleLocale?.languages[language]?.locale || t("en-IE", "tr-TR"), {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(n),
  escapeHtml = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
function saveVisitorState() {
  try {
    localStorage.setItem("aurel-cart", JSON.stringify(cart));
    localStorage.setItem("aurel-favorites", JSON.stringify(favorites));
  } catch {}
  updateCount();
}
function showToast(t) {
  getElement("#toast").textContent = t;
  getElement("#toast").classList.add("visible");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => getElement("#toast").classList.remove("visible"), 2600);
}
// ALT BÖLÜMLER: Menüdeki "Kolyeler ›", "Küpeler ›", "Bileklikler ›" altındaki türler (?type=...).
// Ürün adında, taşında veya açıklamasında bu kelimelerden biri geçen ürün o bölümde görünür.
const PRODUCT_TYPES = {
  zultanite: { en: "Zultanite", tr: "Zultanite", words: ["zultanit"] },
  balloon: { en: "Balloon", tr: "Balon", words: ["balloon", "balon"] },
  turquoise: { en: "Turquoise", tr: "Turkuaz", words: ["turquoise", "turkuaz"] },
  moissanite: { en: "Moissanite", tr: "Mozanite", words: ["moissanit", "mozanit"] },
  citrine: { en: "Citrine", tr: "Sitrin", words: ["citrine", "sitrin"] },
  paraiba: { en: "Paraíba tourmaline", tr: "Turmalin Paraiba", words: ["paraiba", "paraíba"] },
  // Bileklikler alt bölümleri
  nazar: { en: "Evil eye", tr: "Nazar", words: ["nazar", "evil eye"] },
  rainbow: { en: "Rainbow", tr: "Rainbow", words: ["rainbow"] },
  aquamarine: { en: "Aquamarine", tr: "Akuamarin", words: ["aquamarin", "akuamarin"] },
  // Yüzükler alt bölümü: turmalin (paraiba dahil)
  tourmaline: { en: "Tourmaline", tr: "Turmalin", words: ["turmalin", "tourmalin", "paraiba", "paraíba"] },
};
const activeType = () => new URLSearchParams(window.location?.search || "").get("type") || "";
const productText = (p) =>
  [p.name, p.nameTr, p.stone, p.stoneTr, p.description, p.descriptionTr, p.detail].join(" ").toLocaleLowerCase("tr");
// FİLTRELE VE SIRALA: Paneldeki gruplar. Aynı grupta birden çok seçim "veya", gruplar arası "ve" ile çalışır.
// Yeni bir seçenek eklemek için ilgili gruba { key, en, tr, test } satırı eklemek yeterlidir.
const nameStoneText = (p) => [p.name, p.nameTr, p.stone, p.stoneTr].join(" ").toLocaleLowerCase("tr");
const hasWord = (words) => (p) => words.some((w) => nameStoneText(p).includes(w));
const tryPrice = (p) => priceIn(p, "TRY") || 0;
const FILTER_GROUPS = [
  { key: "metal", en: "Metal", tr: "Metal", options: [
    { key: "silver", en: "Silver", tr: "Gümüş", test: (p) => p.material === "Silver" && (!p.plating || p.plating === "rhodium") },
    { key: "gold-plated", en: "Gold plated", tr: "Altın kaplama", test: (p) => p.plating === "gold" },
    { key: "rose", en: "Rose gold plated", tr: "Rose kaplama", test: (p) => p.plating === "rose" },
    { key: "gold", en: "Gold", tr: "Altın", test: (p) => p.material === "Gold" && !p.plating },
    { key: "gemstone", en: "Gemstone", tr: "Doğal taş", test: (p) => p.material === "Gemstone" || p.series === "gemstone" },
  ] },
  { key: "price", en: "Price", tr: "Fiyat", hidden: HIDE_PRICES, options: [
    { key: "0-2500", en: "0 - 2500", tr: "0 - 2500", test: (p) => tryPrice(p) < 2500 },
    { key: "2500-4500", en: "2500 - 4500", tr: "2500 - 4500", test: (p) => tryPrice(p) >= 2500 && tryPrice(p) < 4500 },
    { key: "4500-11500", en: "4500 - 11500", tr: "4500 - 11500", test: (p) => tryPrice(p) >= 4500 && tryPrice(p) < 11500 },
    { key: "11500", en: "Over 11500", tr: "11500 üzeri", test: (p) => tryPrice(p) >= 11500 },
  ] },
  { key: "stone", en: "Stone", tr: "Taş", options: [
    ...Object.entries(PRODUCT_TYPES).map(([key, v]) => ({ key, en: v.en, tr: v.tr, test: (p) => v.words.some((w) => productText(p).includes(w)) })),
    { key: "pearl", en: "Pearl", tr: "İnci", test: hasWord(["pearl", "inci"]) },
  ] },
  { key: "color", en: "Colour", tr: "Renk", options: [
    { key: "white", en: "White", tr: "Beyaz", test: hasWord(["white", "beyaz", "moissanit", "mozanit"]) },
    { key: "green", en: "Green", tr: "Yeşil", test: hasWord(["green", "yeşil", "zultanit", "olive"]) },
    { key: "blue", en: "Blue", tr: "Mavi", test: hasWord(["blue", "mavi", "lacivert", "navy", "safir", "sapphire"]) },
    { key: "turquoise", en: "Turquoise", tr: "Turkuaz", test: hasWord(["turquoise", "turkuaz"]) },
    { key: "yellow", en: "Yellow", tr: "Sarı", test: hasWord(["yellow", "sarı", "sitrin", "citrine"]) },
    { key: "pink", en: "Pink", tr: "Pembe", test: hasWord(["pink", "pembe"]) },
    { key: "purple", en: "Purple", tr: "Mor", test: hasWord(["purple", "mor "]) },
    { key: "black", en: "Black", tr: "Siyah", test: hasWord(["black", "siyah"]) },
    { key: "multi", en: "Multicolour", tr: "Çok renkli", test: hasWord(["multicolor", "çok renkli", "renkli", "rainbow"]) },
  ] },
  { key: "series", en: "Collection", tr: "Koleksiyon", options: [
    { key: "cappadocia", en: "Cappadocia", tr: "Kapadokya", test: (p) => ["cappadocia", "balloon", "turkish-eye"].includes(p.series) },
    { key: "balloon", en: "Balloon", tr: "Balon", test: (p) => p.series === "balloon" || hasWord(["balloon", "balon"])(p) },
    { key: "men", en: "Men", tr: "Erkek", test: (p) => p.series === "men" },
  ] },
];
const SORT_OPTIONS = [
  { key: "featured", en: "Recommended products", tr: "Önerilen ürünler" },
  { key: "new", en: "New products", tr: "Yeni Ürünler" },
  { key: "low", en: "Price: low to high", tr: "Fiyat: düşükten yükseğe" },
  { key: "high", en: "Price: high to low", tr: "Fiyat: yüksekten düşüğe" },
].filter((o) => !HIDE_PRICES || !["low", "high"].includes(o.key));
// KÜPE SIRASI: "Önerilen ürünler" sıralamasında küpeler büyükten küçüğe (fotoğraflardan tahmin edilen boy).
// Yeni küpe eklenince id'sini uygun yere yazın; listede olmayan küpeler en başta görünür.
const EARRING_SIZE_ORDER = [
  65, 62, 71, 105, 103, 104, 70, 69, 66, 67, 63, 64, 88, 89, 86, 87, 90, 106, 109, 113, 111, 112, 68, 84, 114, 97, 100, 77, 101, 98, 91, 85, 82, 72, 102, 73, 110, 78, 95, 92, 93, 94, 99, 107, 74, 76, 75, 80, 79, 96, 83, 81, 5, 1,
];
// YÜZÜK SIRASI: "Önerilen ürünler" sıralamasında yüzükler taş boyuna göre küçükten büyüğe (fotoğraflardan tahmin:
// ana taşın yüzük genişliğine oranı). Ana taşı olmayan pavé (ufak taşlı) yüzükler en başta. Yeni yüzük eklenince
// id'sini uygun yere yazın; listede olmayan yüzükler (erkek yüzükleri dahil) en başta, kendi sıralarıyla görünür.
const RING_SIZE_ORDER = [
  331, 332, 327, 326, 333, 329, 330, 328, 372, 364, 361, 360, 371, 357, 358, 368, 370, 369, 365, 363, 366, 367, 359, 362, 124, 389, 355, 347, 346, 386, 123, 270, 273, 116, 351, 125, 341, 391, 269, 384, 115, 275, 354, 392, 339, 271, 353, 272, 348, 387, 343, 393, 345, 350, 127, 277, 336, 344, 352, 356, 373, 378, 388, 278, 279, 280, 120, 342, 349, 375, 383, 274, 379, 118, 121, 119, 117, 276, 340, 376, 382, 390, 288, 285, 287, 122, 337, 380, 381, 377, 338, 281, 335, 284, 374, 126, 286, 385, 283, 334, 282,
];
const chosenFilters = Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, new Set()]));
const openFilterGroups = new Set();
const passesGroups = (p, skip) =>
  FILTER_GROUPS.every((g) => {
    const set = chosenFilters[g.key];
    return g.key === skip || !set.size || g.options.some((o) => set.has(o.key) && o.test(p));
  });
let filterBase = [];
const PAGE_SIZE = 28;
let shownProducts = PAGE_SIZE;
let listSignature = "";
function showMoreProducts() {
  const first = getElement("#products").children.length;
  shownProducts += PAGE_SIZE;
  renderProducts();
  getElement("#products").children[first]?.querySelector("a")?.focus({ preventScroll: true });
}
let filteredCount = 0;
// HEDİYE NOTU: Ürün sayfasında taş satırı ile ölçü arasında kalp + hediye kutusu satırları (tüm ürünlerde, bkz. giftNote).
// Değer, kalbin yanındaki ilk satırdır [İngilizce, Türkçe]; her kolyenin kendi satırı vardır, yeni kolyede buraya eklenir.
// İkinci satır her üründe "Ücretsiz hediye kutusu dahildir".
const GIFT_NOTES = {
  7: ["A Cappadocian morning, kept around your neck", "Kapadokya'dan boynunuza bir sabah anısı"],
  8: ["A memory of sunrise over the fairy chimneys", "Peri bacalarının üstünde doğan güneşin hatırası"],
  9: ["A loving keepsake from the skies of Göreme", "Göreme semalarından sevgiyle bir hatıra"],
  11: ["The sparkle of a Cappadocian dawn, with you", "Kapadokya şafağının ışıltısı yanınızda"],
  12: ["A piece of Göreme's blue sky", "Göreme'nin mavi göğünden bir parça"],
  13: ["The colour of the sunset over Uçhisar", "Uçhisar'da batan güneşin rengi"],
  14: ["Memories of golden Cappadocian mornings", "Kapadokya'da sarıya dönen sabahların anısı"],
  15: ["Carry Cappadocia's turquoise sky with you", "Kapadokya'nın turkuaz göğünü taşıyın"],
  16: ["As bright as a warm smile", "Sıcacık bir gülümseme kadar parlak"],
  17: ["A new colour in every light, always you", "Her ışıkta başka bir renk, her an sen"],
  18: ["A reminder of you by day and by night", "Gündüz de gece de seni hatırlatsın"],
  19: ["The most elegant green, for your favourite person", "Yeşilin en zarif hali, en sevdiğine"],
  20: ["For those who love what is different", "Farklı olanı sevenlere"],
  21: ["A drop of light, a lifetime of memories", "Bir damla ışık, bir ömür anı"],
  22: ["An I love you, said softly", "Sessizce söylenen bir seni seviyorum"],
  23: ["Simple, yet unforgettable", "Sade ama unutulmaz"],
  24: ["A beauty rediscovered at every glance", "Her bakışta yeniden keşfedilen güzellik"],
  25: ["For a love as bright as a diamond", "Elmas kadar parlak bir sevgiye"],
  26: ["For the one who knows what being there means", "Hep yanında olmanın değerini bilene"],
  27: ["For the one who never hides their light", "Işığını hiç saklamayan kişiye"],
  28: ["A flower that stays fresh for a lifetime", "Bir ömür boyu taze kalacak bir çiçek"],
  29: ["May your happiness grow drop by drop", "Mutluluğunuz damla damla büyüsün"],
  30: ["Five petals, five wishes, all for them", "Beş yaprak, beş dilek, hepsi onun için"],
  31: ["A quiet sparkle with a deep meaning", "Sade bir ışıltı, derin bir anlam"],
  32: ["So they know they are the star of your heart", "Kalbinin yıldızı olduğunu bilsin"],
  33: ["A gift fit for your queen", "Kraliçesine layık bir hediye"],
  34: ["All your love in a single drop", "Tek bir damlada bütün sevgin"],
  35: ["Your heart, around their neck", "Kalbin, onun boynunda"],
  36: ["A tiny heart, a huge love", "Küçük bir kalp, kocaman bir sevgi"],
  37: ["One of a kind, like a snowflake", "Eşsiz, tıpkı bir kar tanesi gibi"],
  38: ["Grace, beautifully framed", "Zarafetin çerçevelenmiş hali"],
  39: ["As romantic as a rose", "Bir gül kadar romantik"],
  40: ["For free spirits, with a pure love", "Özgür ruhlara, saf bir sevgiyle"],
  41: ["Strong and graceful, just like them", "Güçlü ve zarif, tıpkı onun gibi"],
  42: ["Greetings from Cappadocia's beautiful horses", "Kapadokya'nın güzel atlarından bir selam"],
  43: ["May they run through all of life's colours", "Hayatın tüm renklerinde koşsun"],
  44: ["May your road be open and your heart light", "Yolun hep açık, kalbin hafif olsun"],
  45: ["For those who stand tall against the wind", "Rüzgâra karşı dimdik duranlara"],
  46: ["A keepsake to walk beside their courage", "Cesaretine eşlik edecek bir hatıra"],
  47: ["Nobility at its most elegant", "Asaletin en zarif hali"],
  128: ["A gift that suits his strong presence", "Güçlü duruşuna yakışan bir hediye"],
  214: ["Like the place where two hearts meet", "İki kalbin buluştuğu yer gibi"],
  215: ["To walk with their faith and your love", "İnancına ve sevgine eşlik etsin"],
  216: ["Let its light say how much you care", "Ne kadar sevdiğini ışığıyla anlatsın"],
  217: ["Not a tear, but a drop of joy", "Gözyaşı değil, mutluluk damlası"],
  218: ["A light right at the centre of the heart", "Kalbinin tam ortasında bir ışık"],
  219: ["For a love that goes the distance", "Uzun yolların sevgisine"],
  220: ["A love as fresh as a new bloom", "Yeni açmış bir çiçek kadar taze sevgi"],
  221: ["Nature's colours, wrapped in your love", "Doğanın renkleri, senin sevginle"],
  222: ["An elegant way to make them feel special", "Onu özel hissettirmenin zarif yolu"],
  223: ["The green of calm, the sparkle of love", "Huzurun yeşili, sevginin ışıltısı"],
  224: ["A strong bond, an elegant keepsake", "Sağlam bir bağ, zarif bir hatıra"],
  225: ["To all the beautiful days you have shared", "Paylaştığınız güzel günlere"],
  226: ["Everything shines brighter with you", "Seninle her şey daha parlak"],
  227: ["For the flower blooming in your heart", "Kalbinde açan çiçeğe"],
  228: ["Timeless grace that suits them perfectly", "Zamansız bir zarafet, ona yakışır"],
  229: ["For the one and only", "Tek ve eşsiz olana"],
  230: ["A classic love with a modern sparkle", "Klasik bir sevgi, modern bir ışıltı"],
  231: ["Simple and true, just like real love", "Az ama öz, tıpkı gerçek sevgi gibi"],
  232: ["Love, twice over", "Sevginin katmerlisi"],
  233: ["What one heart says to another", "Kalbin kalbe söylediği"],
  234: ["A drop of happiness turning towards the light", "Işığa dönen bir mutluluk damlası"],
  235: ["A sparkle to match their smile", "Gülümsemesine eşlik edecek bir parıltı"],
  236: ["To carry luck and love together", "Şansı ve sevgiyi birlikte taşısın"],
  237: ["Yesterday, today and tomorrow, together", "Dün, bugün ve yarın; hep birlikte"],
  238: ["A gift that frames your memories", "Anılarınızı çerçeveleyen bir hediye"],
  239: ["A big sparkle for a big love", "Büyük bir sevgiye büyük bir ışıltı"],
  240: ["An elegant nod to a strong woman", "Güçlü kadınlara zarif bir selam"],
  241: ["A soft touch that leaves a lasting mark", "Yumuşacık bir dokunuş, kalıcı bir iz"],
  242: ["Tell them they are your sunshine", "Onun güneşin olduğunu söyle"],
  243: ["For the one who lights up every day", "Her günü aydınlatan kişiye"],
  244: ["As bright as the light in their eyes", "Gözlerindeki ışık kadar parlak"],
  245: ["A warm sun resting over the heart", "Sıcacık bir güneş, kalbinin üstünde"],
  246: ["For the one who never lost their inner child", "İçindeki çocuğu hiç kaybetmeyene"],
  247: ["Honest, simple and from the heart", "Dürüst, sade ve kalpten"],
  248: ["A love hidden in the details", "Detaylarda saklı bir sevgi"],
  249: ["A keepsake that dances with the light", "Işıkla dans eden bir hatıra"],
  250: ["Simplicity at its most beautiful", "Sadeliğin en güzel hali"],
  251: ["Full of hope, like a sunrise", "Gün doğumu kadar umut dolu"],
  252: ["A stone for every year together", "Birlikte geçen her yıla bir taş"],
  253: ["A heartfelt thank you with a gentle sparkle", "İçten bir teşekkür, zarif bir ışıltı"],
  254: ["Graceful as an opening fan", "Açılan bir yelpaze kadar zarif"],
  255: ["Old-world grace, today's love", "Eski zamanların zarafeti, bugünün sevgisi"],
  256: ["A heart within a heart: you", "Kalbinin içinde bir kalp daha: sen"],
  257: ["To make every moment sparkle", "Her anını ışıltılı kılsın"],
  258: ["Tell them they are your star", "Senin yıldızın o, söyle ona"],
  259: ["One drop, endless meaning", "Tek bir damla, sonsuz bir anlam"],
  260: ["Light on its most graceful journey", "Işığın en zarif yolculuğu"],
  261: ["To say you'll always look out for them", "Onu hep koruyacağını anlatsın"],
  262: ["Give your heart, just as it is", "Kalbini olduğu gibi armağan et"],
  263: ["Four leaves, a thousand wishes", "Dört yaprak, bin dilek"],
  264: ["A circle that speaks of forever", "Sonsuzluğu anlatan bir daire"],
  265: ["May luck always be with them", "Şans hep onunla olsun"],
  266: ["Like a love that was carefully crafted", "Özenle işlenmiş bir sevgi gibi"],
  267: ["Like two lives wrapped around each other", "Birbirine sarılan iki ömür gibi"],
  268: ["A frame that keeps the heart safe", "Kalbini koruyan bir çerçeve"],
  289: ["Kept from harm, wrapped in love", "Kem gözlerden uzak, sevgiyle sarılı"],
  290: ["A little prayer to keep them safe", "Onu hep koruyacak küçük bir dua"],
  291: ["Protection in the colour of the sky", "Gökyüzü mavisinde bir koruma"],
  292: ["May no evil eye touch that lovely heart", "Nazar değmesin o güzel kalbine"],
  293: ["To protect them even when you can't be there", "Yanında olamadığında bile korusun"],
  294: ["Luck and love, side by side", "Hem şans hem sevgi, bir arada"],
  295: ["A strengthening gaze, every day", "Güç veren bir bakış, her gün"],
  296: ["To days free of harm and full of joy", "Kötülükten uzak, mutluluk dolu günlere"],
  297: ["A good wish in midnight blue", "Gece mavisinde bir iyi dilek"],
  298: ["A protective way to say I'm glad you're here", "İyi ki varsın demenin koruyucu hali"],
  299: ["Pure love, strong protection", "Saf bir sevgi, güçlü bir koruma"],
  300: ["To be with them at every step", "Her adımında yanında olsun"],
  301: ["Protection as delicate as eyelashes", "Kirpikleri kadar zarif bir koruma"],
  302: ["Three wishes: health, peace and happiness", "Üç dilek: sağlık, huzur ve mutluluk"],
  303: ["May they bloom, safe from the evil eye", "Çiçek gibi açsın, nazar değmesin"],
  304: ["The warmth of tradition, the sparkle of love", "Geleneğin sıcaklığı, sevginin ışıltısı"],
  305: ["As protective as a mother's prayer", "Bir annenin duası kadar koruyucu"],
  306: ["Let it be the keeper of their heart", "Kalbinin bekçisi olsun"],
  307: ["Wishing them days of peace and plenty", "Bereketli ve huzurlu günler dileğiyle"],
  308: ["To feel safe and think of you", "Güvende hissetsin, seni düşünsün"],
  309: ["A wish as fresh as spring", "Bahar kadar ferah bir dilek"],
  310: ["May the stars and luck stay by their side", "Yıldızlar ve şans hep yanında olsun"],
  311: ["Good energy in every colour", "Her rengiyle iyi enerjiler"],
  312: ["The loveliest way to protect your loved one", "Sevdiğini korumanın en güzel yolu"],
  313: ["Great protection, great love", "Büyük bir koruma, büyük bir sevgi"],
  314: ["Colourful and lucky", "Rengârenk ve uğurlu"],
  315: ["May their luck and heart be abundant", "Uğuru bol, gönlü bol olsun"],
  316: ["A pink love, a blue protection", "Pembe bir sevgi, mavi bir koruma"],
  317: ["Full of love on both sides", "İki yüzü de sevgi dolu"],
  318: ["Goodness on every side", "Önü de arkası da iyilik olsun"],
  319: ["To remind them of you, front and back", "İki yüzüyle de seni hatırlatsın"],
  320: ["A prayer from the sky, over the heart", "Gökyüzünden bir dua, kalbinin üstünde"],
  321: ["The same inside and out, like your love", "İçi dışı bir, tıpkı sevginiz gibi"],
  322: ["A little charm for peaceful tomorrows", "Huzurlu yarınlara küçük bir muska"],
  323: ["The blue of the sea, the strength of prayer", "Denizin mavisi, duaların gücü"],
  324: ["A drop of blue, a thousand good wishes", "Bir damla mavi, bin iyi dilek"],
  325: ["Small, yet so protective", "Küçük ama koruması büyük"],
  394: ["A memory of Ürgüp's violet evenings", "Ürgüp akşamlarının mor tonlarından bir anı"],
  395: ["A keepsake in the navy of a Cappadocian night", "Kapadokya gecesinin lacivertinden bir hatıra"],
  396: ["Greetings from Avanos, on the banks of the Kızılırmak", "Avanos'tan bir selam, Kızılırmak kıyısından"],
  397: ["The fresh mornings of Pigeon Valley", "Güvercinlik Vadisi'nin ferah sabahları"],
  398: ["A quiet morning among the fairy chimneys", "Peri bacaları arasında sessiz bir sabah"],
  399: ["The colours of Cappadocia's markets, in one keepsake", "Kapadokya pazarlarının renkleri, bir hatırada"],
  400: ["A memory of a colourful day in Cappadocia", "Kapadokya'da yaşanmış renkli bir günün anısı"],
  401: ["A view of Cappadocia from among the clouds", "Bulutların arasından Kapadokya'ya bakış"],
  402: ["A sky turning pink over Love Valley", "Aşk Vadisi'nde pembeye dönen bir gökyüzü"],
  403: ["A Göreme morning rising with a hundred balloons", "Göreme'de yüzlerce balonla yükselen bir sabah"],
  404: ["That moment between night and dawn in Cappadocia", "Kapadokya'da gece ile şafak arasındaki o an"],
  405: ["A violet morning blooming over Red Valley", "Kızıl Vadi'de açan mor bir sabah"],
  406: ["A keepsake from Cappadocia's colourful sky", "Kapadokya'nın rengârenk göğünden bir hatıra"],
  407: ["The warmth of sunset over Red Valley", "Kızıl Vadi'de gün batımının sıcaklığı"],
  408: ["A wish released into the Cappadocian sky", "Kapadokya göğüne bırakılmış bir dilek"],
  409: ["The strength of Cappadocian stone, the grace of a balloon", "Kapadokya taşının gücü, balonun zarafeti"],
  410: ["As radiant as their laugh", "Gülüşü kadar ışıltılı"],
  411: ["To wear the sun around their neck", "Güneşi boynunda taşısın"],
  412: ["May their joy never fade", "Neşesi hiç eksik olmasın"],
  413: ["A golden heart, a warm love", "Sarı bir kalp, sıcacık bir sevgi"],
  414: ["To days full of joy and plenty", "Bolluk ve neşe dolu günlere"],
  415: ["Warm as summer sunshine", "Yaz güneşi gibi içini ısıtsın"],
  416: ["For the one full of positive energy", "Pozitif enerjisi bol olana"],
  417: ["Happiness in golden yellow", "Altın sarısı bir mutluluk"],
  418: ["For the one who brightens everyone around", "Işığıyla etrafını aydınlatana"],
  419: ["To the sunshine of your heart", "Kalbinin güneşine"],
  420: ["The sweetest drop of happiness", "Mutluluğun en tatlı damlası"],
  421: ["A heart that holds your love tight", "Sevgini sımsıkı tutan bir kalp"],
  422: ["A string of memories, a lifetime of sparkle", "Bir dizi güzel anı, bir ömür ışıltı"],
  423: ["Joy that spreads in waves", "Dalga dalga yayılan bir neşe"],
  424: ["Twice the warmth of love", "Sevginin iki kat sıcağı"],
  425: ["A soft light, a strong love", "Yumuşak bir ışık, güçlü bir sevgi"],
  426: ["Let the stars shine for them", "Yıldızlar onun için parlasın"],
  427: ["The calm of the sea around their neck", "Denizin huzuru boynunda"],
  428: ["A clear love, a crystal sparkle", "Berrak bir sevgi, dupduru bir ışıltı"],
  429: ["May your bond never break", "Bağınız hiç kopmasın"],
  430: ["As soothing as the sound of waves", "Dalgaların sesi kadar dingin"],
  431: ["A blue calm, just for them", "Mavi bir sakinlik, ona özel"],
  432: ["A drop of love from the ocean", "Okyanustan bir damla sevgi"],
  433: ["Summer-sea blue for every season", "Yaz denizinin maviliği, her mevsime"],
  434: ["For a love built on solid ground", "Sağlam temelli bir sevgiye"],
  435: ["A blue heart, a deep love", "Mavi bir kalp, derin bir sevgi"],
  436: ["A love as deep as the sea", "Deniz kadar derin bir sevgi"],
  437: ["Let calm flow into their heart, drop by drop", "Huzur damla damla kalbine aksın"],
  438: ["As peaceful as a quiet cove", "Sessiz bir koy kadar huzurlu"],
  439: ["For your memories by the sea", "Deniz kenarındaki anılarınıza"],
  440: ["As endless as the horizon", "Ufuk çizgisi kadar sonsuz"],
  441: ["A gift whose sparkle touches the heart", "Işıltısıyla kalbe dokunan bir hediye"],
  442: ["A gift as light as a butterfly, straight from the heart", "Kelebek kadar zarif, kalpten bir hediye"],
  443: ["A love tied with a ribbon", "Kurdeleyle bağlanmış bir sevgi"],
  444: ["Let your heart dance with theirs", "Kalbin onunla birlikte dans etsin"],
  445: ["A meaningful, heartfelt gift for your loved ones", "Sevdikleriniz için anlamlı ve sıcacık bir hediye"],
  446: ["Wishing them happiness in every colour", "Renk renk mutluluklar dileğiyle"],
  447: ["Like colours that belong together", "Birbirine yakışan renkler gibi"],
  448: ["Let spring bloom in their heart", "Kalbinde bahar açsın"],
  449: ["Like a rainbow after the rain", "Yağmurdan sonra çıkan gökkuşağı gibi"],
  450: ["All the colours of life, with them", "Hayatının tüm renkleri onunla"],
  451: ["All eyes turn to her when she walks in", "Girdiği her ortamda tüm gözler onda"],
  452: ["A light that steals the spotlight", "Işığıyla ilgi odağı olsun"],
  453: ["A heart that catches every eye", "Bakışları üzerine toplayan bir kalp"],
  454: ["Quietly elegant, impossible to miss", "Sessizce zarif, gözden kaçmayan bir ışıltı"],
  455: ["Turning heads wherever she goes", "Gittiği her yerde başları çeviren bir ışık"],
  456: ["Every step a sparkle, every glance on her", "Her adımda bir pırıltı, her bakış onda"],
  457: ["A single drop that lights up the room", "Odayı aydınlatan tek bir damla"],
  458: ["Blooming at the centre of every gaze", "Her bakışın ortasında açan bir çiçek"],
  459: ["Made to shine in every crowd", "Her kalabalıkta parlamak için"],
  460: ["A bold colour no one can look away from", "Kimsenin gözünü alamadığı cesur bir renk"],
  461: ["One drop of colour, and every eye follows", "Tek bir renk damlası, peşinden tüm bakışlar"],
  462: ["The quiet star of every evening", "Her akşamın sessiz yıldızı"],
  463: ["Two lights together, impossible to overlook", "İki ışık bir arada, görmezden gelinemez"],
  464: ["A dazzling entrance in every room", "Girdiği her odada göz kamaştıran bir giriş"],
  465: ["The sea's deepest blue, all eyes on her", "Denizin en derin mavisi, tüm gözler onda"],
  466: ["A splash of lagoon colour that stops every gaze", "Her bakışı durduran bir lagün rengi"],
  467: ["A deep green spark that draws every eye", "Tüm bakışları kendine çeken derin yeşil bir kıvılcım"],
  468: ["A swaying light that catches the room", "Salındıkça odadaki bakışları yakalayan ışık"],
  469: ["An emerald-green glow that turns every head", "Her başı kendine çeviren zümrüt yeşili bir parıltı"],
  470: ["A small circle of light at the centre of attention", "İlgi odağında küçük bir ışık halkası"],
  471: ["Elegance framed in light, admired by all", "Işıkla çerçevelenmiş, hayranlık uyandıran zarafet"],
  472: ["A graceful drop of green, the star of the night", "Gecenin yıldızı olan zarif bir yeşil damla"],
  473: ["Pure, bold colour that commands the room", "Odaya hükmeden saf ve cesur bir renk"],
  474: ["A round glow that pulls every gaze her way", "Tüm bakışları ona çeken yuvarlak bir ışıltı"],
  475: ["A heart whose light turns every head", "Kalbinin ışığı her bakışı ona çeksin"],
  476: ["A cascade of green that makes her the moment", "Yeşil bir ışık yağmuru, anın yıldızı o"],
  477: ["A golden heart that catches every eye", "Her bakışı yakalayan altın bir kalp"],
  478: ["A pure heart of light, impossible to miss", "Gözden kaçmayan saf bir ışık kalbi"],
  479: ["A red heart that warms every room", "Girdiği her odayı ısıtan kırmızı bir kalp"],
  480: ["A violet heart, the quiet centre of attention", "Mor bir kalp, ilgi odağının sessiz yıldızı"],
  481: ["A sunny heart that brightens every gaze", "Her bakışı aydınlatan güneş renkli bir kalp"],
};
// Yedek: kendi satırı henüz yazılmamış yeni bir kolyeye bu havuzdan ürün numarasına göre bir satır düşer.
const GIFT_LINES = [
  ["A gift that speaks from the heart", "Kalbinizden geçenleri anlatan bir hediye"],
  ["A sparkle they will carry every day", "Her gün yanında taşıyacağı bir ışıltı"],
  ["A gift worth remembering", "Hatırlanmaya değer bir hediye"],
  ["A shining way to say I love you", "Seni seviyorum demenin ışıltılı hali"],
  ["A gift that makes every moment special", "Her anı özel kılan bir hediye"],
  ["Elegance from the heart for those you love", "Sevdiklerinize kalpten bir zarafet"],
  ["A sparkle as precious as your memories", "Anılarınız kadar değerli bir ışıltı"],
  ["The most beautiful way to show you care", "Önemsediğinizi göstermenin en güzel yolu"],
  ["A gift that shines like a smile", "Bir gülümseme kadar parlak bir hediye"],
  ["A timeless gift full of love", "Sevgi dolu, zamansız bir hediye"],
  ["A small gift with a big meaning", "Küçük bir hediye, büyük bir anlam"],
  ["A gift that lights up their heart", "Kalbini aydınlatacak bir hediye"],
];
// Yüzükler: kadın ve erkek yüzüklerine ürün numarasına göre bu havuzlardan bir satır düşer.
const GIFT_LINES_RINGS = [
  ["A promise that shines on her finger", "Parmağında parlayan bir söz"],
  ["A little circle, a lifetime of love", "Küçük bir halka, bir ömür sevgi"],
  ["For the hand you never want to let go", "Hiç bırakmak istemediğin o ele"],
  ["A sparkle she will see every time she looks down", "Her baktığında seni hatırlatan bir ışıltı"],
  ["Say it with a ring, remember it forever", "Bir yüzükle söyle, hep hatırlansın"],
  ["Elegance that wraps around her finger", "Parmağını saran zarif bir mutluluk"],
  ["A gift as unique as the hand that wears it", "Takan el kadar eşsiz bir hediye"],
  ["A shining yes to every beautiful moment", "Her güzel ana ışıltılı bir evet"],
];
const GIFT_LINES_MEN_RINGS = [
  ["A strong gift for a strong character", "Güçlü bir karaktere güçlü bir hediye"],
  ["A ring that carries his story", "Onun hikâyesini taşıyan bir yüzük"],
  ["Timeless style for the man you value", "Değer verdiğin adama zamansız bir duruş"],
  ["A sign of respect, worn every day", "Her gün taşınan bir saygı nişanı"],
  ["For the one who stands by you, always", "Her zaman yanında duran o kişiye"],
  ["Character in silver, made to last", "Gümüşe işlenmiş, kalıcı bir karakter"],
];
// Küpeler ve bileklikler: kendi satırı yazılmamış her ürüne bu havuzlardan ürün numarasına göre bir satır düşer.
const GIFT_LINES_EARRINGS = [
  ["A sparkle that frames her smile", "Gülüşünü çerçeveleyen bir ışıltı"],
  ["Little lights she will wear close to her heart", "Kalbine yakın taşıyacağı küçük ışıklar"],
  ["Every glance, a reason to remember you", "Her bakışta seni hatırlatan bir neden"],
  ["For the one who shines without trying", "Çabasızca parlayan o kişiye"],
  ["A whisper of elegance, just for her", "Yalnızca ona özel, fısıltı gibi bir zarafet"],
  ["A gift that dances with every move", "Her hareketiyle dans eden bir hediye"],
  ["Small in size, endless in meaning", "Boyu küçük, anlamı sonsuz"],
  ["The finishing touch to her beautiful days", "Güzel günlerine son dokunuş"],
];
const GIFT_LINES_BRACELETS = [
  ["A bond you can wear every day", "Her gün takılabilen bir bağ"],
  ["Around her wrist, a reminder of you", "Bileğinde seni hatırlatan bir iz"],
  ["A circle of love that never ends", "Hiç bitmeyen bir sevgi halkası"],
  ["For the hand that holds yours", "Elini tutan o ele"],
  ["A gentle shine with every gesture", "Her hareketinde zarif bir parıltı"],
  ["Elegance that stays with them all day", "Gün boyu yanında kalan bir zarafet"],
  ["A small gift that holds a big promise", "Büyük bir sözü taşıyan küçük bir hediye"],
];
const GIFT_LINES_MEN = [
  ["A strong gift for a strong character", "Güçlü bir karaktere güçlü bir hediye"],
  ["Timeless style for the man you value", "Değer verdiğin adama zamansız bir duruş"],
  ["Something he will wear with pride", "Gururla taşıyacağı bir parça"],
  ["For the one who stands by you, always", "Her zaman yanında duran o kişiye"],
  ["Quiet strength, made to last", "Sessiz bir güç, kalıcı bir iz"],
];
// HEDİYENİ TASARLA — PRODUCTS_CONFIG: zincir ve kolye uçları buradan yönetilir; her uç tek satır.
// image: saydam zeminli PNG adresi · top: görselde askının üst ucunun yüksekliği (%) · price: TL (0 = fiyat henüz yok)
// category: ucun türü (bilgi amaçlı). Zincir görseli değişirse GIFT_CHAIN_PTS yeniden ölçülmelidir.
const PRODUCTS_CONFIG = {
  chain: {
    image: "/assets/gift-chain.png",
    lengths: [{ cm: 40, scale: 0.9 }, { cm: 45, scale: 1 }, { cm: 50, scale: 1.08 }],
    metals: [
      { key: "silver", en: "Silver", tr: "Gümüş" },
      { key: "gold", en: "14K Gold", tr: "14K Altın" },
      { key: "white", en: "White Gold", tr: "Beyaz Altın" },
    ],
  },
  charms: [
    { id: 1335, image: "/assets/gift-charm-1335.png", category: "turquoise", price: 0, top: 7, en: "Oval turquoise pendant with rope frame · Silver", tr: "Burgu çerçeveli oval turkuaz kolye ucu · Gümüş" },
    { id: 1336, image: "/assets/gift-charm-1336.png", category: "turquoise", price: 0, top: 7, en: "Free-form green turquoise pendant · Silver", tr: "Serbest formlu yeşil turkuaz kolye ucu · Gümüş" },
    { id: 1337, image: "/assets/gift-charm-1337.png", category: "turquoise", price: 0, top: 7, en: "Flower-garden turquoise medallion · Silver", tr: "Çiçek bahçeli turkuaz madalyon kolye ucu · Gümüş" },
    { id: 1338, image: "/assets/gift-charm-1338.png", category: "turquoise", price: 0, top: 7, en: "Triangle turquoise pendant · Silver", tr: "Üçgen turkuaz kolye ucu · Gümüş" },
    { id: 1339, image: "/assets/gift-charm-1339.png", category: "turquoise", price: 0, top: 7, en: "Rectangular turquoise pendant with prongs · Silver", tr: "Tırnaklı dikdörtgen turkuaz kolye ucu · Gümüş" },
    { id: 1329, image: "/assets/gift-charm-1329.png", category: "evil-eye", price: 0, top: 7, en: "Turquoise evil eye pendant", tr: "Turkuaz nazar kolye ucu" },
    { id: 1330, image: "/assets/gift-charm-1330.png", category: "evil-eye", price: 0, top: 11.6, en: "Navy evil eye pendant", tr: "Lacivert nazar kolye ucu" },
    { id: 1333, image: "/assets/gift-charm-1333.png", category: "turquoise", price: 0, top: 7, en: "Square turquoise pendant · Silver", tr: "Kare turkuaz kolye ucu · Gümüş" },
    { id: 1334, image: "/assets/gift-charm-1334.png", category: "turquoise", price: 0, top: 7, en: "Engraved turquoise drop pendant · Silver", tr: "Desenli damla turkuaz kolye ucu · Gümüş" },
    { id: 1340, image: "/assets/gift-charm-1340.png", category: "turquoise", price: 0, top: 7, en: "Braided-frame oval turquoise pendant · Silver", tr: "Örgü çerçeveli oval turkuaz kolye ucu · Gümüş" },
    { id: 1345, image: "/assets/gift-charm-1345.png", category: "turquoise", price: 0, top: 7, en: "Long oval turquoise pendant · Silver", tr: "Uzun oval turkuaz kolye ucu · Gümüş" },
    { id: 1346, image: "/assets/gift-charm-1346.png", category: "turquoise", price: 0, top: 7, en: "Pyrite-veined oval turquoise pendant · Silver", tr: "Pirit damarlı oval turkuaz kolye ucu · Gümüş" },
  ],
};
const GIFT_CHARMS = PRODUCTS_CONFIG.charms;
const GIFT_SLOTS = 12;
const GIFT_MAX = 5;
let giftLength = 45, giftMetal = "silver";
let giftPicks = [];
let giftBoxOpen = false;
// Kutudaki zincir fotoğrafının (assets/gift-chain.png) orta çizgisi, 400×360 çizim alanında; uçlar bu çizgiye takılır.
const GIFT_CHAIN_PTS = [[55.9,-4.1],[60.7,4.8],[65.5,16.5],[70.4,30.0],[75.2,44.4],[80.0,59.2],[84.8,74.1],[89.6,88.6],[94.4,102.6],[99.2,116.0],[104.1,128.6],[108.9,140.4],[113.7,151.5],[118.5,161.7],[123.3,171.3],[128.1,180.1],[133.0,188.3],[137.8,195.9],[142.6,202.8],[147.4,209.1],[152.2,214.9],[157.0,220.2],[161.8,224.9],[166.7,229.0],[171.5,232.6],[176.3,235.7],[181.1,238.2],[185.9,240.1],[190.7,241.4],[195.6,242.2],[200.4,242.4],[205.2,242.0],[210.0,241.1],[214.8,239.5],[219.6,237.4],[224.4,234.8],[229.3,231.6],[234.1,227.8],[238.9,223.5],[243.7,218.7],[248.5,213.4],[253.3,207.5],[258.2,201.0],[263.0,194.0],[267.8,186.4],[272.6,178.1],[277.4,169.2],[282.2,159.5],[287.0,149.2],[291.9,138.0],[296.7,126.1],[301.5,113.4],[306.3,100.0],[311.1,86.0],[315.9,71.5],[320.8,56.8],[325.6,42.1],[330.4,28.0],[335.2,15.0],[340.0,4.1],[344.8,-3.9]];
// #endregion
// #region 2. Yardımcılar (Helpers): ad, malzeme, fiyat, dil, bilgi pencereleri, adres durumu, ölçüm
// #region 2.1 Ad, malzeme, para birimi ve fiyat yardımcıları
// TÜRKÇE VİTRİN: Site Türkçeyken paneldeki Türkçe ad/açıklama/taş gösterilir; boşsa İngilizce alan kullanılır.
const isTurkish = () => language === "tr";
const pName = (p) => (isTurkish() && p.nameTr) || p.name;
const pDesc = (p) => (isTurkish() && p.descriptionTr) || p.description || p.detail || "";
const pStone = (p) => (isTurkish() && p.stoneTr) || p.stone || "";
// MADEN VE KAPLAMA: Kaplama gerçek altından ayrı gösterilir (ör. "925 ayar gümüş · Altın kaplama").
const platingLabel = (p) =>
  p.plating === "gold" ? t("Gold plated", "Altın kaplama") : p.plating === "rose" ? t("Rose gold plated", "Rose kaplama") : p.plating === "rhodium" ? t("Rhodium plated", "Rodyum kaplama") : "";
const materialLabel = (p) =>
  [p.material === "Silver" ? t("925 sterling silver", "925 ayar gümüş") : t(p.material), platingLabel(p)]
    .filter(Boolean)
    .join(" · ");
// Kart üstündeki kısa bilgi: kaplama varsa önce kaplama, sonra taş.
const cardMeta = (p) => [platingLabel(p), pStone(p) || (p.plating ? "" : t(p.material))].filter(Boolean).join(" · ");
const swatchColor = (p) =>
  p.plating === "gold" ? "#be9d63" : p.plating === "rose" ? "#c9998a" : p.material === "Silver" ? "#c2c2bf" : p.material === "Gemstone" ? "#91a18d" : "#be9d63";
// PARA BİRİMİ: Vitrin diline göre. Türkçe → ₺, İngilizce → $, diğer diller o dilin yerel para birimi.
// Ana fiyat ₺'dir; diğerleri güncel kurla hesaplanır (rates: 1 ₺'nin karşılıkları, /api/catalog'dan gelir).
// Kur yoksa kayıtlı € fiyatı gösterilir.
const LANGUAGE_CURRENCY = {
  tr: "TRY",
  en: "USD",
  de: "EUR",
  fr: "EUR",
  es: "EUR",
  it: "EUR",
  pt: "EUR",
  nl: "EUR",
  el: "EUR",
  sl: "EUR",
  pl: "PLN",
  cs: "CZK",
  hu: "HUF",
  ro: "RON",
  sv: "SEK",
  ja: "JPY",
  ko: "KRW",
  th: "THB",
  "zh-Hans": "CNY",
  "zh-Hant": "HKD", // Kur servisinde Tayvan doları yok
};
function displayCurrency() {
  const currency = LANGUAGE_CURRENCY[language] || "USD";
  if (currency === "TRY" || rates?.[currency]) return currency;
  return "EUR";
}
// Ürünün verilen para birimindeki fiyatı; hesaplanamıyorsa null. € ve $ tam sayıya yuvarlanır.
// KAPLAMA FARKI: Gümüş ürünün Altın veya Rose kaplaması seçilince fiyata ₺2.000 ($20) eklenir.
// Diğer para birimlerinde ₺2.000 güncel kurla çevrilir. Renk verilmezse ürünün kendi rengi (kaplaması) esas alınır.
// Sunucudaki sipariş hesabı da aynı kuralı kullanır (lib/order-service.js "KAPLAMA FARKI").
const PLATING_EXTRA_TRY = 2000,
  PLATING_EXTRA_USD = 20;
const isPlated = (p, tone) => p?.material === "Silver" && ["gold", "rose"].includes(tone || baseTone(p));
function platingExtra(currency) {
  if (currency === "TRY") return PLATING_EXTRA_TRY;
  if (currency === "USD") return PLATING_EXTRA_USD;
  return rates?.[currency] ? Math.max(1, Math.round(PLATING_EXTRA_TRY * rates[currency])) : PLATING_EXTRA_USD;
}
function priceIn(p, currency, tone) {
  if (!p) return null;
  const extra = isPlated(p, tone) ? platingExtra(currency) : 0;
  const tl = p.priceTry > 0 ? p.priceTry : rates?.EUR ? p.price / rates.EUR : 0;
  if (currency === "TRY") return tl ? Math.round(tl * 100) / 100 + extra : null;
  if (tl && rates?.[currency]) return Math.max(1, Math.round(tl * rates[currency])) + extra;
  return currency === "EUR" ? p.price + extra : null;
}
const productPrice = (p, qty = 1, tone) => {
  const currency = displayCurrency();
  const amount = priceIn(p, currency, tone);
  return amount == null ? formatPrice(p.price * qty) : formatPrice(amount * qty, currency);
};
// Ürün sayfasında / kartta renk değişince fiyat yazısı o rengin fiyatına döner.
function updateTonePrice(el, p, tone) {
  if (el && p) el.textContent = productPrice(p, 1, tone);
}
// ÜRÜN AĞIRLIĞI: panelde gram olarak girilir ("4,2" → "4,2 gr"); birim yazılmışsa olduğu gibi gösterilir. Boşsa satır çıkmaz.
const weightLabel = (p) => {
  const w = String(p.weight || "").trim();
  return !w ? "" : /^\d+([.,]\d+)?$/.test(w) ? w.replace(".", ",") + " gr" : w;
};
// ÜRÜN KARTI FOTOĞRAFI: Üzerine gelince ikinci fotoğrafa geçilmez; ilk fotoğraf yakınlaşır (style.css "KART YAKINLAŞMA").
const hoverImage = () => "";
// RENK EKİ: Ürün adının sonundaki " · Gümüş" / " · Altın kaplama" / " · Rose kaplama" eki seçilen tona göre değişir
// (ürün sayfası başlığı, kart başlığı ve ?renk= ile açılış aynı kuralı kullanır).
const TONE_TITLE_END = / · (Gümüş|Silver|Altın kaplama|Gold plated|Rose kaplama|Rose gold plated)$/;
const toneTitleSuffix = (tone) =>
  ({ silver: t(" · Silver", " · Gümüş"), gold: t(" · Gold plated", " · Altın kaplama"), rose: t(" · Rose gold plated", " · Rose kaplama") })[tone];
// HEDİYE NOTU SATIRI: Ürüne özel satır varsa o, yoksa kolyelerde havuzdan bir satır; diğer ürünlerde not yok.
const giftNote = (p) => {
  if (GIFT_NOTES[p.id]) return GIFT_NOTES[p.id];
  const pick = (pool) => pool[p.id % pool.length];
  if (p.category === "Rings") return pick(p.series === "men" ? GIFT_LINES_MEN_RINGS : GIFT_LINES_RINGS);
  if (p.series === "men") return pick(GIFT_LINES_MEN);
  if (p.category === "Earrings") return pick(GIFT_LINES_EARRINGS);
  if (p.category === "Bracelets") return pick(GIFT_LINES_BRACELETS);
  // Kolyeler ve diğer tüm ürünler
  return pick(GIFT_LINES);
};
// #endregion
// #region 2.2 Bilgi pencereleri ve dil
// BİLGİ PENCERELERİ VE DİL: Görünen metinler burada düzenlenebilir.
function openStory() {
  openModal(
    "OUR PERSPECTIVE",
    /* HTML */ `
      <h2 class="cart-title">Objects of lasting beauty.</h2>
      <p style="font-size:15px;line-height:2;max-width:650px">
        This KİBELE concept explores a refined jewelry shopping experience. Its visual language
        brings together sculptural forms, natural light and quiet typography. This edition explores
        how gold, silver and gemstone collections can be presented with clarity and warmth.
      </p>
      <div class="notice">
        The name, photography, copy and catalog are placeholders. The final store can be adapted to
        your own brand and verified product information.
      </div>
    `,
  );
}
function info(type) {
  const texts = {
    care: [
      ["Jewelry care", "Takı bakımı"],
      [
        "Keep jewelry in separate soft pouches. Use a soft, lint-free cloth. Avoid harsh chemicals. Gemstones and plated pieces require care specific to their materials.",
        "Takılarınızı ayrı, yumuşak keselerde saklayın. Tüy bırakmayan yumuşak bir bezle silin. Sert kimyasallardan uzak tutun. Doğal taşlı ve kaplamalı parçalar malzemesine özel bakım ister.",
      ],
    ],
    sizing: [
      ["Find your fit", "Ölçünüzü bulun"],
      [
        "Women's rings come in sizes 9 to 18; men's rings use EU circumference: 50, 52, 54, 56 and 58 mm. Have a jeweler measure your finger for a reliable fit. Necklace options show chain lengths in centimeters.",
        "Kadın yüzükleri 9'dan 18'e kadar ölçülerde sunulur; erkek yüzüklerinde AB çevre ölçüsü kullanılır: 50, 52, 54, 56 ve 58 mm. Güvenilir bir ölçü için parmağınızı bir kuyumcuya ölçtürün. Kolye seçeneklerinde zincir uzunluğu santimetre olarak verilir.",
      ],
    ],
    shipping: [
      ["Shipping & returns", "Nakliye, iade ve değişim"],
      [
        "Delivery is free on all orders over 5,000 TL and every piece arrives in a free KİBELE gift box. You can return your piece within 14 days of delivery; see the Returns page for details.",
        "5000 TL üzeri tüm siparişlerde teslimat ücretsizdir ve her takı ücretsiz KİBELE hediye kutusunda gönderilir. Ürününüzü teslimden itibaren 14 gün içinde iade edebilirsiniz; ayrıntılar İade ve Cayma Hakkı sayfasında.",
      ],
    ],
    // GİZLİLİK POLİTİKASI: Çerezler ve ziyaretçi ölçümü bölümü (GA4 + Clarity, yalnızca onayla; bkz. ZİYARETÇİ ÖLÇÜMÜ).
    privacy: [
      ["Privacy policy", "Gizlilik politikası"],
      [
        "<strong>Cookies and visitor analytics</strong></p><p style=\"line-height:2\">" +
          "To improve our site we use the analytics tools Google Analytics 4 (Google LLC) and Microsoft Clarity (Microsoft Corporation) <strong>only if you give your consent</strong>. " +
          "These tools collect information about the pages you visit, clicks and scrolling, your device and browser, your approximate location, and shopping steps such as adding to bag and placing an order. " +
          "Clarity masks what you type into form fields. This data may be processed on servers outside Türkiye.</p><p style=\"line-height:2\">" +
          "If you do not consent, these tools are never loaded and the site works as usual. Your bag, favorites and language choice are stored only in your own browser; when you sign in, a necessary session cookie keeps you signed in. " +
          "You can change your choice at any time with the button below or the \"Cookie consent\" link in the footer.</p><p style=\"line-height:2\">" +
          "To exercise your rights under the Turkish Personal Data Protection Law (KVKK), such as requesting information, correction or deletion, please contact us.",
        "<strong>Çerezler ve ziyaretçi ölçümü</strong></p><p style=\"line-height:2\">" +
          "Sitemizi geliştirmek için Google Analytics 4 (Google LLC) ve Microsoft Clarity (Microsoft Corporation) analiz araçlarını <strong>yalnızca onay vermeniz halinde</strong> kullanırız. " +
          "Bu araçlar ziyaret ettiğiniz sayfalar, tıklama ve kaydırma hareketleri, cihaz ve tarayıcı bilgileri, yaklaşık konumunuz ile sepete ekleme ve sipariş verme gibi alışveriş adımları hakkında bilgi toplar. " +
          "Clarity, form alanlarına yazdıklarınızı gizleyerek kaydeder. Bu veriler yurt dışındaki sunucularda işlenebilir.</p><p style=\"line-height:2\">" +
          "Onay vermezseniz bu araçlar hiç yüklenmez ve site her zamanki gibi çalışır. Sepetiniz, favorileriniz ve dil seçiminiz yalnızca kendi tarayıcınızda saklanır; oturum açtığınızda oturumunuzu sürdürmek için zorunlu bir oturum çerezi kullanılır. " +
          "Tercihinizi istediğiniz zaman aşağıdaki butondan veya alt bilgideki \"Çerez Onayı\" bağlantısından değiştirebilirsiniz.</p><p style=\"line-height:2\">" +
          "6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamındaki bilgi talep etme, düzeltme ve silme gibi haklarınızı kullanmak için bizimle iletişime geçebilirsiniz.",
      ],
    ],
    legal: [
      ["Legal terms", "Yasal koşullar"],
      [
        "Our terms of use, KVKK information notice, privacy and cookie policy, pre-information form and distance sales agreement are published in the footer.",
        "Kullanım koşullarımız, KVKK aydınlatma metnimiz, gizlilik ve çerez politikamız, ön bilgilendirme formu ve mesafeli satış sözleşmemiz alt bilgide yayımlanmaktadır.",
      ],
    ],
  };
  const [title, body] = texts[type];
  openModal(
    "A LITTLE GUIDANCE",
    /* HTML */ `
      <h2 class="cart-title">${t(title[0], title[1])}</h2>
      <p style="line-height:2">${t(body[0], body[1])}</p>
      ${type === "privacy" && analyticsEnabled() ? `<button class="button dark" type="button" onclick="closeModal();openCookiePrefs()">${t("Change cookie preferences", "Çerez tercihlerini değiştir")}</button>` : ""}
    `,
  );
}
function applyLanguage() {
  document.documentElement.lang = language;
  document
    .querySelectorAll("[data-en]")
    .forEach((element) => (element.innerHTML = t(element.dataset.en, element.dataset.tr)));
  const title = getElement("#page-title");
  const type = PRODUCT_TYPES[activeType()];
  if (title && type) title.textContent += " · " + t(type.en, type.tr);
  if (title) document.title = title.textContent + " — KİBELE";
  window.KibeleLocale?.translateTree?.(document, language);
  const search = getElement("#search");
  if (search) search.placeholder = t("Search the collection");
  window.renderFooterLanguages?.();
}
function setLanguage(code) {
  if (!(window.KibeleLocale?.languages || { en: 1, tr: 1 })[code]) return;
  language = code;
  try {
    localStorage.setItem("kibele-language", JSON.stringify(language));
  } catch {}
  applyLanguage();
  renderProducts();
  renderPageExtras();
}
function toggleLanguage() {
  setLanguage(language === "tr" ? "en" : "tr");
}
// Yönetim paneli ayrı bir sayfada açılır.
function openAdmin() {
  window.location.assign("/admin");
}
if (getElement("#products"))
  getElement("#products").innerHTML =
    '<p class="empty">Koleksiyon yükleniyor / Loading collection…</p>';
updateCount();
// #endregion
// #region 2.3 Sayfa / URL durumu
// SAYFA / URL DURUMU: Filtreler adres çubuğunda tutulur; geri tuşu doğal çalışır.
function absoluteAssetUrl(url) {
  return typeof url === "string" && url.startsWith("assets/") ? "/" + url : url;
}
// KÜÇÜK FOTOĞRAF: asıl fotoğraflar 2048 px ve 1–3 MB; sitede onların küçük kopyaları gösterilir
// (scripts/make-thumbs.mjs üretir). "s" = 720 px (kart, şerit, sepet, küçük resim), "m" = 1600 px (ürün sayfası).
// Ad aynı kalır, .png → .webp olur. Yüklenen (R2) ya da başka adresler olduğu gibi döner.
function sizedImage(url, size = "s") {
  if (typeof url !== "string") return url;
  const sized = url.match(/^(\/?assets\/)[sm]\/(.+)$/);
  if (sized) return `${sized[1]}${size}/${sized[2]}`;
  const m = url.match(/^(\/?assets\/)(.+\.(?:png|jpe?g))$/i);
  return m ? `${m[1]}${size}/${m[2].replace(/\.png$/i, ".webp")}` : url;
}
function syncFiltersToUrl() {
  if (!window.history?.replaceState || !getElement("#metal")) return;
  const url = new URL(window.location.href);
  const values = {
    material: getElement("#metal").value === defaultMaterial ? "" : getElement("#metal").value,
    sort: getElement("#sort").value === "featured" ? "" : getElement("#sort").value,
    q: getElement("#search").value.trim(),
    favorites: favoritesOnly ? "1" : "",
    ...Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, [...chosenFilters[g.key]].join(",")])),
  };
  for (const [name, value] of Object.entries(values))
    value ? url.searchParams.set(name, value) : url.searchParams.delete(name);
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}
function initializePageFilters() {
  const material = getElement("#metal");
  if (!material) {
    applyLanguage();
    return;
  }
  const params = new URLSearchParams(window.location.search || "");
  const chosenMaterial = params.get("material");
  material.value =
    defaultMaterial !== "All"
      ? defaultMaterial
      : ["All", "Gold", "Silver", "Gemstone"].includes(chosenMaterial)
        ? chosenMaterial
        : "All";
  material.disabled = defaultMaterial !== "All";
  if (HIDE_PRICES) getElement("#sort")?.querySelectorAll('option[value="low"],option[value="high"]').forEach((o) => o.remove());
  if ((HIDE_PRICES ? ["new"] : ["low", "high", "new"]).includes(params.get("sort"))) getElement("#sort").value = params.get("sort");
  for (const g of FILTER_GROUPS)
    for (const key of (params.get(g.key) || "").split(","))
      if (g.options.some((o) => o.key === key)) chosenFilters[g.key].add(key);
  getElement("#search").value = params.get("q") || "";
  favoritesOnly = params.get("favorites") === "1";
  // "Koleksiyonda ara / Temizle" çubuğu hiçbir sayfada gösterilmez; aranan kelime (?q=) ürünleri yine süzer.
  applyLanguage();
}
// #endregion
// #region 2.4 Ziyaretçi ölçümü ve e-ticaret olayları (çerez onayı, trackEvent)
// ZİYARETÇİ ÖLÇÜMÜ (KVKK): GA4 ve Microsoft Clarity yalnızca "Kabul Et" sonrası yüklenir.
// Kimlikler sunucudan gelir (window.KIBELE_ANALYTICS ← GA_MEASUREMENT_ID / CLARITY_PROJECT_ID, lib/storefront.ts).
// Seçim localStorage "kibele-cookie-consent" içinde: "granted" | "denied". Kimlik yoksa çubuk görünmez, hiçbir şey yüklenmez.
// YÖNETİCİ HARİÇ: /admin sayfası bu dosyayı yüklemez; yönetici tarayıcısı "kibele-no-track" ile işaretlenir
// (public/admin.js ve Hesabım'daki "Ürünleri yönet" bağlantısı) ve o tarayıcıda ölçüm hiç çalışmaz.
const CONSENT_KEY = "kibele-cookie-consent",
  NO_TRACK_KEY = "kibele-no-track";
const analyticsConfig = () => (typeof window !== "undefined" && window.KIBELE_ANALYTICS) || {};
function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function trackingExcluded() {
  if (typeof location !== "undefined" && /^\/admin(\/|$)/.test(location.pathname)) return true;
  if (document.querySelector?.(".admin-link")) {
    try {
      localStorage.setItem(NO_TRACK_KEY, "1");
    } catch {}
  }
  return readLocal(NO_TRACK_KEY) === "1";
}
let analyticsLoaded = false;
function loadAnalytics() {
  if (analyticsLoaded || trackingExcluded()) return;
  const { ga, clarity } = analyticsConfig();
  if (!ga && !clarity) return;
  analyticsLoaded = true;
  if (ga) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", ga);
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga);
    document.head.appendChild(s);
  }
  if (clarity) {
    window.clarity =
      window.clarity ||
      function () {
        (window.clarity.q = window.clarity.q || []).push(arguments);
      };
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.clarity.ms/tag/" + encodeURIComponent(clarity);
    document.head.appendChild(s);
  }
}
function setCookieConsent(accepted) {
  const previous = readLocal(CONSENT_KEY);
  try {
    localStorage.setItem(CONSENT_KEY, accepted ? "granted" : "denied");
  } catch {}
  const bar = getElement("#cookie-bar");
  if (bar) bar.hidden = true;
  if (accepted) loadAnalytics();
  // Önce kabul edip sonra reddeden ziyaretçide yüklenmiş scriptler sayfa yenilenerek kaldırılır.
  else if (previous === "granted" && analyticsLoaded) location.reload();
}
// Alt bilgideki "Çerez Onayı": tercih çubuğunu yeniden açar.
const analyticsEnabled = () => Boolean(analyticsConfig().ga || analyticsConfig().clarity);
function openCookiePrefs() {
  const bar = getElement("#cookie-bar");
  if (bar && analyticsEnabled()) bar.hidden = false;
  else info("privacy");
}
function initCookieConsent() {
  try {
    if (!analyticsEnabled() || trackingExcluded()) return;
    const choice = readLocal(CONSENT_KEY);
    if (choice === "granted") loadAnalytics();
    else if (choice !== "denied") {
      const bar = getElement("#cookie-bar");
      if (bar) bar.hidden = false;
    }
  } catch {}
}
// E-TİCARET OLAYLARI: Onay verilmiş ve GA4 yüklüyse gönderilir; aksi halde sessizce atlanır, hata sepeti bozmaz.
function trackEvent(name, params = {}) {
  try {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
    if (typeof window.clarity === "function") window.clarity("event", name);
  } catch {}
}
// Sepet satırını GA4 ürün biçimine çevirir; fiyatlar ₺ (TRY) olarak gönderilir.
function analyticsItem(row) {
  const p = products.find((x) => x.id === row.id);
  if (!p) return null;
  const price = priceIn(p, "TRY", row.color);
  return {
    item_id: String(p.id),
    item_name: p.nameTr || p.name,
    item_brand: "KİBELE",
    item_category: p.category || "",
    item_variant: [row.size, row.color].filter(Boolean).join(" · "),
    ...(price != null ? { price } : {}),
    quantity: row.qty || 1,
  };
}
function ecommerceParams(rows) {
  const items = rows.map(analyticsItem).filter(Boolean);
  const value = items.reduce((sum, x) => sum + (x.price || 0) * x.quantity, 0);
  return { currency: "TRY", value: Math.round(value * 100) / 100, items };
}
// #endregion
// #endregion
// #region 3. Sepet ve Favoriler (Cart & Wishlist)
// #region 3.1 Sepete ekleme
// ALIŞVERİŞ SEPETİ: Adet ve mevcut stok denetimleri.
function addToCart(id) {
  const product = products.find((p) => p.id === id);
  const qty = cart.filter((x) => x.id === id).reduce((a, x) => a + x.qty, 0);
  if (!product || product.stock === 0 || qty >= product.stock) {
    showToast(t("Not enough stock.", "Yeterli stok yok."));
    return;
  }
  const size = getElement("#size").value;
  // Renk seçenekli bileklikte seçilen ton (ürün sayfası dışından eklenirse Gümüş).
  const color = hasTones(product) ? (getElement("#product-page") && selectedTone()) || baseTone(product) : undefined;
  const row = cart.find((x) => x.id === id && x.size === size && x.color === color);
  if (row) row.qty++;
  else cart.push({ id, size, qty: 1, ...(color ? { color } : {}) });
  saveVisitorState();
  trackEvent("add_to_cart", ecommerceParams([{ id, size, qty: 1, color }]));
  closeModal();
  showToast(t("Added to your bag", "Sepetine eklendi"));
}
function updateCount() {
  getElement("#count").textContent = cart.reduce((a, x) => a + x.qty, 0);
  const fav = getElement("#fav-count");
  if (fav) fav.textContent = favorites.length;
}
// #endregion
// #region 3.2 Sepet toplamı, adet ve stok denetimi
// Sepet tek para biriminde toplanır; bir ürünün fiyatı o para biriminde hesaplanamıyorsa sepet € olur.
function cartCurrency() {
  const currency = displayCurrency();
  return cart.every((x) => x.gift || priceIn(products.find((p) => p.id === x.id), currency) != null) ? currency : "EUR";
}
const cartPrice = (p, qty, tone) => {
  const currency = cartCurrency();
  return formatPrice((priceIn(p, currency, tone) ?? p.price) * qty, currency);
};
function total() {
  const currency = cartCurrency();
  return cart.reduce((a, x) => {
    const p = products.find((p) => p.id === x.id);
    return a + (p ? (priceIn(p, currency, x.color) ?? p.price) : 0) * x.qty;
  }, 0);
}
function changeQty(i, n) {
  if (n > 0 && cart[i].gift && cart[i].qty >= GIFT_MAX) return;
  if (n > 0 && !cart[i].gift) {
    const p = products.find((p) => p.id === cart[i].id);
    const count = cart.filter((x) => x.id === cart[i].id).reduce((a, x) => a + x.qty, 0);
    if (!p || count >= p.stock) {
      showToast("Not enough stock / Yeterli stok yok");
      return;
    }
  }
  cart[i].qty += n;
  if (cart[i].qty <= 0) cart.splice(i, 1);
  saveVisitorState();
  openCart();
}
function reconcileCart() {
  const used = {};
  cart = cart.filter((x) => {
    // Hediye kutusu satırı katalogda değildir; içindeki uçlar hâlâ vitrindeyse kalır.
    if (x.gift) return Array.isArray(x.gift.charms) && x.gift.charms.some((id) => giftCharm(id));
    const p = products.find((p) => p.id === x.id);
    if (!p || p.stock <= 0) return false;
    const remaining = p.stock - (used[p.id] || 0);
    x.qty = Math.min(x.qty, remaining);
    used[p.id] = (used[p.id] || 0) + x.qty;
    return x.qty > 0;
  });
  saveVisitorState();
}
function openCart() {
  if (pageKind === "cart") renderCartPage();
  else window.location.assign("/cart");
}
// #endregion
// #region 3.3 Favoriler
function toggleFavorite(id) {
  favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
  saveVisitorState();
  renderProducts();
  renderPageExtras();
  showToast(
    favorites.includes(id)
      ? t("Saved to your favorites", "Favorilerine eklendi")
      : t("Removed from favorites", "Favorilerden çıkarıldı"),
  );
}
function showFavorites() {
  window.location.assign("/favorites");
}
// #endregion
// #region 3.4 Sipariş (teslimat formu ve sipariş gönderme)
// TESLİMAT ÖNİZLEMESİ: Gerçek ödeme veya sipariş oluşturmaz.
// SİPARİŞ: Oturum açmış üye teslimat bilgilerini girer; sipariş sunucuda "Ödeme bekliyor" olarak oluşturulur.
// KARTLA ÖDEME: iyzico açıksa müşteri iyzico'nun güvenli sayfasına gider; dönüşte handlePaymentReturn sonucu gösterir.
// iyzico kapalıysa mağaza ödeme ve teslimat için müşteriyle iletişime geçer (lib/order-service.js, lib/iyzico.js).
const isMember = () => /(?:^|;\s*)kibele_member=1/.test(document.cookie || "");
function checkout() {
  if (!cart.length) return openCart();
  if (!isMember()) {
    openModal(
      t("CHECKOUT", "SİPARİŞ"),
      /* HTML */ `
        <h2 class="cart-title">${t("Sign in to place your order", "Sipariş vermek için oturum açın")}</h2>
        <p>${t("Your bag will be saved.", "Sepetiniz kaydedilir.")}</p>
        <a class="button dark" href="/login?next=/cart">${t("Sign in or create an account", "Oturum açın veya hesap oluşturun")}</a>
        <button type="button" class="link-button" onclick="closeModal()">${t("Back to bag", "Sepete dön")}</button>
      `,
    );
    return;
  }
  const currency = cartCurrency();
  trackEvent("begin_checkout", ecommerceParams(cart));
  openModal(
    t("CHECKOUT · 1 / 2", "SİPARİŞ · 1 / 2"),
    /* HTML */ `
      <h2 class="cart-title">${t("Delivery details", "Teslimat bilgileri")}</h2>
      <form id="delivery-form" onsubmit="event.preventDefault();placeOrder()">
        <div class="form-grid">
          <label class="full">
            ${t("Full name", "Ad soyad")}
            <input name="name" autocomplete="name" required maxlength="120" />
          </label>
          <label class="full">
            ${t("Phone", "Telefon")}
            <input name="phone" type="tel" autocomplete="tel" required maxlength="30" />
          </label>
          <label class="full">
            ${t("Address", "Adres")}
            <input name="address" autocomplete="street-address" required maxlength="300" />
          </label>
          <label>
            ${t("City", "Şehir")}
            <input name="city" autocomplete="address-level2" required maxlength="80" />
          </label>
          <label>
            ${t("Postal code", "Posta kodu")}
            <input name="postalCode" autocomplete="postal-code" maxlength="20" />
          </label>
          <label class="full">
            ${t("Country", "Ülke")}
            <input name="country" autocomplete="country-name" required maxlength="80" value="${language === "tr" ? "Türkiye" : ""}" />
          </label>
          <label class="full">
            ${t("Order note (optional)", "Sipariş notu (isteğe bağlı)")}
            <input name="note" maxlength="500" />
          </label>
        </div>
        <div class="cart-total">
          <span>${t("Total", "Toplam")}</span>
          <span>${formatPrice(total(), currency)}</span>
        </div>
        <p class="small" id="pay-note">${t("Free delivery on orders over 5,000 TL. We will contact you to arrange payment and delivery.", "5000 TL üzeri siparişlerde teslimat ücretsiz. Ödeme ve teslimat için sizinle iletişime geçeceğiz.")}</p>
        <!-- YASAL ONAY: Ön bilgilendirme ve mesafeli satış onayı zorunlu; KVKK metni bilgi amaçlıdır (rıza değildir). -->
        <label class="checkout-consent">
          <input type="checkbox" name="agreeContracts" required />
          <span>${t(
            'I have read and accept the <a href="/pre-information" target="_blank">Pre-information Form</a> and the <a href="/distance-sales" target="_blank">Distance Sales Agreement</a>.',
            '<a href="/pre-information" target="_blank">Ön Bilgilendirme Formu</a>’nu ve <a href="/distance-sales" target="_blank">Mesafeli Satış Sözleşmesi</a>’ni okudum, onaylıyorum.',
          )}</span>
        </label>
        <p class="small">${t(
          'Your personal data is processed as described in the <a href="/kvkk" target="_blank">KVKK Information Notice</a>.',
          'Kişisel verileriniz <a href="/kvkk" target="_blank">KVKK Aydınlatma Metni</a> kapsamında işlenir.',
        )}</p>
        <p id="order-error" class="login-error" role="alert" hidden></p>
        <button class="button dark" type="submit" id="pay-button">${t("Place order", "Siparişi tamamla")}</button>
        <button type="button" class="link-button" onclick="closeModal()">${t("Back to bag", "Sepete dön")}</button>
      </form>
    `,
  );
  // Kartla ödeme açıksa açıklama ve buton ona göre değişir.
  fetch("/api/orders/payment", { credentials: "same-origin", cache: "no-store" })
    .then((res) => (res.ok ? res.json() : {}))
    .then((mode) => {
      if (!mode.online) return;
      const note = getElement("#pay-note"),
        button = getElement("#pay-button");
      if (note)
        note.textContent = t(
          "Free delivery on orders over 5,000 TL. You will pay securely by card on the iyzico payment page; the amount is charged in Turkish lira.",
          "5000 TL üzeri siparişlerde teslimat ücretsiz. Ödemeyi iyzico güvenli ödeme sayfasında kartla yapacaksınız; tutar Türk lirası olarak çekilir.",
        );
      if (button) button.textContent = t("Continue to secure payment", "Güvenli ödemeye geç");
    })
    .catch(() => {});
}
async function placeOrder() {
  const form = getElement("#delivery-form");
  const error = getElement("#order-error");
  const button = form.querySelector("button[type=submit]");
  const data = Object.fromEntries(new FormData(form));
  const ordered = cart.map((x) => ({ ...x })); // purchase olayı için; sepet sipariş sonrası boşalır
  error.hidden = true;
  button.disabled = true;
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        items: cart.map((x) =>
          x.gift
            ? { gift: { ...x.gift, label: giftLineLabel(x.gift, true).join(" · ") }, qty: x.qty }
            : {
          id: x.id,
          qty: x.qty,
          color: x.color,
          size: [x.size, x.color && "Renk: " + ({ silver: "Gümüş", gold: "Altın", rose: "Rose" }[x.color] || x.color)].filter(Boolean).join(" · "),
              },
        ),
        customer: data,
        currency: cartCurrency(),
        language,
      }),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(result.error || "");
      err.status = res.status;
      throw err;
    }
    // KARTLA ÖDEME: Sepet ödeme başarılı olana kadar silinmez; dönüşte satın alma olayı için sepet saklanır.
    if (result.paymentPageUrl) {
      try {
        sessionStorage.setItem("kibele-pay", JSON.stringify({ id: result.id, totalTry: result.totalTry, items: ordered }));
      } catch {}
      window.location.href = result.paymentPageUrl;
      return;
    }
    // Ödeme alınmadığı için satın alma (purchase) değil, sipariş talebi olarak ölçülür.
    const purchase = ecommerceParams(ordered);
    trackEvent("generate_lead", {
      ...purchase,
      lead_id: String(result.id),
      value: result.currency === "TRY" && Number(result.total) > 0 ? Number(result.total) : purchase.value,
    });
    cart = [];
    saveVisitorState();
    updateCount();
    refreshCatalog();
    openModal(
      t("CHECKOUT · 2 / 2", "SİPARİŞ · 2 / 2"),
      /* HTML */ `
        <h2 class="cart-title">${t("Thank you, your order has been received.", "Teşekkürler, siparişiniz alındı.")}</h2>
        <p>${t("Order number", "Sipariş numarası")}: <strong>#${result.id}</strong> · ${formatPrice(result.total, result.currency)}</p>
        <div class="notice">${t("We will contact you shortly to arrange payment and delivery.", "Ödeme ve teslimat için en kısa sürede sizinle iletişime geçeceğiz.")}</div>
        <a class="button dark" href="/collections/all">${t("Continue shopping", "Alışverişe Devam Et")}</a>
      `,
    );
    if (pageKind === "cart") renderCartPage();
  } catch (err) {
    button.disabled = false;
    if (err.status === 401) return checkout();
    error.textContent =
      err.status === 409 || err.status === 400
        ? err.message
        : t("Something went wrong. Please try again.", "Bir sorun oluştu. Lütfen tekrar deneyin.");
    error.hidden = false;
    // Stok değiştiyse sepet güncel stoka göre düzeltilir.
    if (err.status === 409) refreshCatalog();
  }
}
// iyzico DÖNÜŞÜ (/cart?payment=ok|fail&order=N): Sipariş durumu sunucudan doğrulanır; ödendiyse sepet boşalır.
async function handlePaymentReturn() {
  const params = new URLSearchParams(window.location?.search || "");
  const state = params.get("payment"),
    id = Number(params.get("order"));
  if (!state || !id) return;
  history.replaceState(history.state, "", location.pathname + location.hash);
  let pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem("kibele-pay"));
  } catch {}
  let order = null;
  try {
    const res = await fetch("/api/orders/mine", { credentials: "same-origin", cache: "no-store" });
    if (res.ok) order = ((await res.json()).orders || []).find((o) => o.id === id) || null;
  } catch {}
  const paid = state === "ok" && order && (order.status === "confirmed" || order.status === "shipped");
  if (paid) {
    if (pending?.id === id) {
      const purchase = ecommerceParams(pending.items || []);
      trackEvent("purchase", { ...purchase, transaction_id: String(id), value: Number(pending.totalTry) || purchase.value });
    }
    try {
      sessionStorage.removeItem("kibele-pay");
    } catch {}
    cart = [];
    saveVisitorState();
    refreshCatalog();
    if (pageKind === "cart") renderCartPage();
    openModal(
      t("PAYMENT", "ÖDEME"),
      /* HTML */ `
        <h2 class="cart-title">${t("Thank you, your payment was successful.", "Teşekkürler, ödemeniz alındı.")}</h2>
        <p>${t("Order number", "Sipariş numarası")}: <strong>#${id}</strong>${order.totalTry > 0 ? " · " + formatPrice(order.totalTry, "TRY") : ""}</p>
        <div class="notice">${t("We are preparing your order. You can follow it on the order tracking page.", "Siparişinizi hazırlıyoruz. Sipariş takibi sayfasından izleyebilirsiniz.")}</div>
        <a class="button dark" href="/order-tracking">${t("Track my order", "Siparişimi takip et")}</a>
        <a class="button" href="/collections/all">${t("Continue shopping", "Alışverişe Devam Et")}</a>
      `,
    );
    return;
  }
  // Ödeme alındı ama stok o arada tükendiyse (ya da sipariş okunamadıysa) müşteriye ulaşılacağı söylenir.
  const charged = state === "ok" && (!order || order.paymentRef);
  openModal(
    t("PAYMENT", "ÖDEME"),
    charged && !order
      ? /* HTML */ `
        <h2 class="cart-title">${t("Order", "Sipariş")} #${id}</h2>
        <p>${t("You can see the payment status of your order on the order tracking page.", "Siparişinizin ödeme durumunu sipariş takibi sayfasında görebilirsiniz.")}</p>
        <a class="button dark" href="/order-tracking">${t("Track my order", "Siparişimi takip et")}</a>
      `
      : charged
      ? /* HTML */ `
        <h2 class="cart-title">${t("Your payment was received.", "Ödemeniz alındı.")}</h2>
        <p>${t("Order number", "Sipariş numarası")}: <strong>#${id}</strong></p>
        <div class="notice">${t("One of the items has just sold out. We will contact you shortly about your order.", "Ürünlerden biri az önce tükendi. Siparişiniz için en kısa sürede sizinle iletişime geçeceğiz.")}</div>
        <a class="button dark" href="/contact">${t("Contact", "İletişim")}</a>
      `
      : /* HTML */ `
        <h2 class="cart-title">${t("Payment was not completed", "Ödeme tamamlanmadı")}</h2>
        <p>${t("No money was taken from your card. Your bag is still saved; you can try again.", "Kartınızdan para çekilmedi. Sepetiniz duruyor; tekrar deneyebilirsiniz.")}</p>
        <button class="button dark" onclick="checkout()">${t("Try again", "Tekrar dene")}</button>
        <button type="button" class="link-button" onclick="closeModal()">${t("Back to bag", "Sepete dön")}</button>
      `,
  );
}
// #endregion
// #endregion
// #region 4. Galeri ve Arayüz (Gallery & UI)
// #region 4.1 Ürün listesi (kategori, materyal, arama, sıralama)
// ALTIN TAKILAR YAKINDA: true iken altın ürünler sitenin her yerinde gizlenir (bkz. refreshCatalog);
// Altın takılar sayfaları (ve altın alt bölümleri) ürün yerine "Yakında" bandı gösterir.
// Ürünler silinmez; false yapılınca hepsi olduğu gibi geri gelir.
const GOLD_COMING_SOON = true;
function renderGoldComingSoon() {
  const grid = getElement("#products");
  for (const sel of [".filters", "#result-count", "#load-more", "#search-bar"]) {
    const el = document.querySelector(sel);
    if (el) el.style.display = "none";
  }
  grid.classList.add("is-coming-soon");
  grid.innerHTML = /* HTML */ `
    <div class="coming-soon">
      <span class="coming-soon-line" aria-hidden="true"></span>
      <span class="coming-soon-eyebrow">${t("KİBELE GOLD", "KİBELE ALTIN")}</span>
      <h2 class="coming-soon-title">${t("Gold jewelry", "Altın Takılar")} <em>${t("coming soon", "Yakında")}</em></h2>
      <p class="coming-soon-text">
        ${t("Our solid gold collection is being carefully prepared. Very soon, right here.", "Som altın koleksiyonumuz özenle hazırlanıyor. Çok yakında burada.")}
      </p>
      <a class="coming-soon-link" href="/collections/silver">${t("Discover silver jewelry", "Gümüş takıları keşfedin")}</a>
      <span class="coming-soon-line" aria-hidden="true"></span>
    </div>
  `;  window.KibeleLocale?.translateTree?.(grid, language);
}
// ÜRÜN LİSTESİ: Kategori, materyal, arama ve sıralama.
function renderProducts() {
  if (!getElement("#products")) return;
  if (GOLD_COMING_SOON && defaultMaterial === "Gold" && !defaultSeries) return renderGoldComingSoon();
  syncFiltersToUrl();
  let list = products.filter(
    (p) =>
      (!defaultSeries ||
        (defaultSeries === "cappadocia"
          ? ["cappadocia", "balloon", "turkish-eye"].includes(p.series)
          : p.series === defaultSeries)) &&
      // Erkek yüzükleri yalnızca Erkek › Yüzük bölümünde görünür; Yüzükler sayfasında listelenmez.
      !(!defaultSeries && defaultCategory === "Rings" && p.series === "men") &&
      // Altın yüzükler yalnızca Altın takılar › Yüzük bölümünde görünür; Yüzükler sayfasında (gümüşlerin arasında) listelenmez.
      !(defaultCategory === "Rings" && defaultMaterial !== "Gold" && p.material === "Gold") &&
      (category === "All" || p.category === category) &&
      (getElement("#metal").value === "All" || p.material === getElement("#metal").value) &&
      (!favoritesOnly || favorites.includes(p.id)),
  );
  const type = PRODUCT_TYPES[activeType()];
  if (type) list = list.filter((p) => type.words.some((w) => productText(p).includes(w)));
  const q = getElement("#search").value.trim().toLocaleLowerCase();
  if (q)
    list = list.filter((p) =>
      [p.name, p.nameTr, p.category, p.material, p.detail, p.stone, p.stoneTr].join(" ").toLocaleLowerCase().includes(q),
    );
  filterBase = list;
  list = list.filter((p) => passesGroups(p));
  filteredCount = list.length;
  const sortBy = getElement("#sort").value;
  if (sortBy === "new") list.sort((a, b) => b.id - a.id);
  else if (sortBy === "featured" && category === "Earrings") {
    const rank = (p) => EARRING_SIZE_ORDER.indexOf(p.id);
    list.sort((a, b) => rank(a) - rank(b));
  }
  else if (sortBy === "featured" && category === "Rings") {
    const rank = (p) => RING_SIZE_ORDER.indexOf(p.id);
    list.sort((a, b) => rank(a) - rank(b));
  }
  else if (sortBy !== "featured") list.sort((a, b) => (sortBy === "low" ? tryPrice(a) - tryPrice(b) : tryPrice(b) - tryPrice(a)));
  renderFilterDrawer();
  // Erkek sayfalarında sekmeler Erkek alt bölümlerine gider: Tümü · Kolye · Yüzük · Bileklik.
  const menTabs = defaultSeries === "men";
  const MEN_LINKS = { All: "men", Necklaces: "men-necklaces", Rings: "men-rings", Bracelets: "men-bracelets" };
  // Altın sayfalarında sekmeler altın alt bölümlerine gider (ör. Yüzükler → /collections/gold-rings).
  const GOLD_LINKS = { All: "gold", Rings: "gold-rings", Necklaces: "gold-necklaces", Earrings: "gold-earrings", Bracelets: "gold-bracelets" };
  const tabLinks = defaultMaterial === "Gold" && !defaultSeries ? GOLD_LINKS : categoryLinks;
  // Kapadokya sayfalarında sekmeler seri alt başlıklarıdır: Tüm Kapadokya · Balon.
  const CAPPADOCIA_TABS = [
    { series: "cappadocia", slug: "cappadocia", en: "All Cappadocia", tr: "Tüm Kapadokya" },
    { series: "balloon", slug: "cappadocia-balloon", en: "Balloon", tr: "Balon" },
  ];
  if (CAPPADOCIA_TABS.some((x) => x.series === defaultSeries))
    getElement("#tabs").innerHTML = CAPPADOCIA_TABS.map(
      (x) => /* HTML */ `
        <a class="${defaultSeries === x.series ? "active" : ""}" aria-current="${defaultSeries === x.series ? "page" : "false"}" href="/collections/${x.slug}">
          ${t(x.en, x.tr)}
        </a>
      `,
    ).join("");
  else getElement("#tabs").innerHTML = (menTabs ? ["All", "Necklaces", "Rings", "Bracelets"] : ["All", "Rings", "Necklaces", "Earrings", "Bracelets"])
    .map(
      (c, i) => /* HTML */ `
        <a
          class="${category === c ? "active" : ""}"
          aria-current="${category === c ? "page" : "false"}"
          href="/collections/${menTabs ? MEN_LINKS[c] : tabLinks[c]}"
        >
          ${menTabs ? t(c === "All" ? "All men's" : c, { All: "Tüm erkek", Necklaces: "Kolye", Rings: "Yüzük", Bracelets: "Bileklik" }[c]) : t(c === "All" ? "All jewelry" : c)}
        </a>
      `,
    )
    .join("");
  getElement("#result-count").textContent =
    `${list.length} ${t("pieces")}${favoritesOnly ? " · " + t("Favorites") : ""}`;
  // DAHA FAZLASI: Filtre/sıralama değişince yeniden ilk 28 ürün gösterilir.
  const signature = [window.location.search, category, favoritesOnly].join("|");
  if (signature !== listSignature) {
    listSignature = signature;
    shownProducts = PAGE_SIZE;
  }
  const total = list.length;
  list = list.slice(0, shownProducts);
  const more = getElement("#load-more");
  if (more) {
    more.hidden = total <= list.length;
    getElement("#load-more-count").textContent = t(`Showing ${list.length} of ${total}`, `${total} üründen ${list.length} tanesi gösteriliyor`);
  }
  getElement("#products").innerHTML = list.length
    ? list
        .map(
          (p) => /* HTML */ `
            <article data-cat="${escapeHtml(p.category || "")}">
              <div class="product-image ">
                <a href="/products/${p.id}">
                  <img
                    src="${escapeHtml(sizedImage(p.image))}"
                    alt="${escapeHtml(pName(p))}"
                    loading="lazy"
                    width="600"
                    height="750"
                  />
                  ${hoverImage(p)}
                </a>
                ${p.tag
                  ? /* HTML */ `
                      <span class="tag">${escapeHtml(p.tag)}</span>
                    `
                  : ""}
                <button
                  class="favorite ${favorites.includes(p.id) ? "saved" : ""}"
                  aria-label="${favorites.includes(p.id)
                    ? "Remove from"
                    : "Add to"} favorites: ${escapeHtml(pName(p))}"
                  aria-pressed="${favorites.includes(p.id)}"
                  onclick="toggleFavorite(${p.id})"
                >
                  ${favorites.includes(p.id) ? "♥" : "♡"}
                </button>
              </div>
              <div class="product-info">
                ${hasTones(p) ? cardTones(p) : ""}
                <span class="meta">${escapeHtml(cardMeta(p))}</span>
                <h3 translate="no">
                  <a href="/products/${p.id}">
                    ${escapeHtml(pName(p))}
                  </a>
                </h3>
                ${p.stock === 0 ? '<span class="stock-status">Stokta yok / Sold out</span>' : ""}
                <div class="price-row">
                  <span>${productPrice(p)}</span>
                  ${hasTones(p)
                    ? ""
                    : /* HTML */ `<span
                        class="swatch"
                        style="background:${swatchColor(p)}"
                      ></span>`}
                </div>
                ${cardAddButton(p)}
              </div>
            </article>
          `,
        )
        .join("")
    : /* HTML */ `
        <div class="empty">
          ${t("No pieces match your selection.", "Bu seçime uygun ürün yok.")}
          <br />
          <button class="link-button" onclick="resetFilters()">
            ${t("Reset filters", "Filtreleri temizle")}
          </button>
        </div>
      `;
  window.KibeleLocale?.translateTree?.(getElement("#products"), language);
}
function filterCategory(c) {
  category = c;
  favoritesOnly = false;
  renderProducts();
  getElement("nav").classList.remove("open");
}
function filterMetal(m) {
  category = "All";
  favoritesOnly = false;
  getElement("#metal").value = m;
  renderProducts();
}
function resetFilters() {
  category = defaultCategory;
  favoritesOnly = false;
  getElement("#metal").value = defaultMaterial;
  getElement("#sort").value = "featured";
  getElement("#search").value = "";
  Object.values(chosenFilters).forEach((set) => set.clear());
  // Menüdeki alt bölüm (?type=...) de bir filtredir; temizlenince tüm kategori görünür.
  if (activeType()) {
    const url = new URL(window.location.href);
    url.searchParams.delete("type");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    applyLanguage();
  }
  renderProducts();
}
function openSearch() {
  openSearchOverlay();
}
function clearSearch() {
  getElement("#search").value = "";
  renderProducts();
}
// #endregion
// #region 4.2 Ürün sayfası, galeri ve renk seçenekleri
// ÜRÜN DETAYI VE GALERİ: Fotoğraflar, açıklama ve ölçü seçimi.
function openModal(label, content) {
  getElement("#modal-label").textContent = t(label);
  getElement("#modal-content").innerHTML = content;
  window.KibeleLocale?.translateTree?.(getElement("#modal-content"), language);
  if (!getElement("#dialog").open) getElement("#dialog").showModal();
}
function closeModal() {
  getElement("#dialog").close();
}
getElement("#dialog").addEventListener("click", (e) => {
  if (e.target === getElement("#dialog")) {
    let r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      closeModal();
  }
});
// Ürüne tıklanınca ayrı ürün sayfası açılır: /products/:id
function openProduct(id) {
  window.location.assign("/products/" + id);
}
// Kart üzerindeki "Sepete ekle": ölçü seçimi için hızlı pencere (sayfadan ayrılmadan).
function quickAdd(id) {
  let p = products.find((x) => x.id === id);
  if (!p) return;
  rememberView(p.id);
  closePicks();
  openModal(
    "THE KİBELE COLLECTION",
    /* HTML */ `
      <div class="detail">
        <div class="detail-gallery">
          <img id="detail-main-image" src="${escapeHtml(sizedImage(p.image, "m"))}" alt="${escapeHtml(pName(p))}" />
          <div class="gallery-thumbs">
            ${(p.images || [p.image])
              .map(
                (url, i) => /* HTML */ `
                  <button
                    aria-label="Photo ${i + 1}"
                    onclick="document.querySelector('#detail-main-image').src=this.querySelector('img').src"
                  >
                    <img src="${escapeHtml(sizedImage(url))}" alt="${escapeHtml(pName(p))} ${i + 1}" />
                  </button>
                `,
              )
              .join("")}
          </div>
        </div>
        <div>
          <span class="eyebrow">
            ${escapeHtml([materialLabel(p), pStone(p)].filter(Boolean).join(" · "))}
          </span>
          <h2 translate="no">${escapeHtml(pName(p))}</h2>
          <div>${productPrice(p)}</div>
          <p translate="no">${escapeHtml(pDesc(p))}</p>
          <label for="size">${t("Size", "Ölçü")}</label>
          <select id="size">
            ${sizesFor(p)
              .map(
                (s) => /* HTML */ `
                  <option>${s}</option>
                `,
              )
              .join("")}
          </select>
          <button class="button dark" onclick="addToCart(${id})" ${p.stock === 0 ? "disabled" : ""}>
            ${p.stock === 0
              ? t("Sold out", "Stokta yok")
              : t("Add to bag", "Sepete ekle") + " — " + productPrice(p)}
          </button>
          <div class="notice">
            ${t(
              "Online payment is not available yet. We will contact you after your order to arrange payment and delivery.",
              "Online ödeme henüz yok. Siparişinizden sonra ödeme ve teslimat için sizinle iletişime geçeceğiz.",
            )}
          </div>
          <details>
            <summary>Details & materials</summary>
            <p>
              ${escapeHtml(pDesc(p))}${pStone(p) ? " · " + escapeHtml(pStone(p)) : ""}
            </p>
          </details>
          <details>
            <summary>Care & keeping</summary>
            <p>
              Store pieces separately. Clean gently with a soft cloth and avoid harsh chemicals.
              Specific care depends on the metal and stone.
            </p>
          </details>
        </div>
      </div>
    `,
  );
}
// Ürüne göre ölçü seçenekleri (yüzük, kolye zinciri ya da tek ölçü).
// Kadın yüzükleri: 9'dan 18'e kadar sıralı ölçü; erkek yüzükleri AB ölçüsünde kalır.
const WOMEN_RING_SIZES = Array.from({ length: 10 }, (_, i) => String(9 + i));
const sizesFor = (p) =>
  p.category === "Rings"
    ? p.series === "men"
      ? ["EU 50", "EU 52", "EU 54", "EU 56", "EU 58"]
      : WOMEN_RING_SIZES
    : p.category === "Necklaces"
      ? ["40 cm", "45 cm", "50 cm"]
      : ["One size"];
const CATEGORY_PAGES = {
  Rings: ["rings", "Rings", "Yüzükler"],
  Necklaces: ["necklaces", "Necklaces", "Kolyeler"],
  Earrings: ["earrings", "Earrings", "Küpeler"],
  Bracelets: ["bracelets", "Bracelets", "Bileklikler"],
};
const HEART_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6c-2.4-2.2-6-1.6-8.8 1.6C9.2 3 5.6 2.4 3.2 4.6c-2.5 2.4-1.8 6 .4 8.3L12 21l8.4-8.1c2.2-2.3 2.9-5.9.4-8.3Z"/></svg>`;
// RENK SEÇENEĞİ (Gümüş / Altın / Rose): Tüm gümüş bileklikler (kaplamasız, altın ve rose kaplama).
// Fotoğraf dosyasına dokunulmaz; tarayıcı fotoğrafı bir kez okuyup yalnızca metal pikselleri seçilen tona boyar.
// Ürünün kendi rengi (baseTone) ilk açılışta seçilidir ve fotoğraf filtresizdir.
// • Gümüş fotoğraf: metal = gri pikseller. METAL_SAT'tan renkli pikseller taş, WHITE_L'den açıklar zemin sayılır.
// • Altın / rose fotoğraf: metal = renk tonu PLATED_HUE aralığında olan pikseller (+ parlak açık yansımalar);
//   zultanit, mavi nazar gibi başka renkteki taşlar ve beyaz zemin değişmez.
// TONE_RAMPS: her tonun koyu → orta → açık renkleri.
// Renk seçeneği: tüm gümüş bileklikler (gerçek fotoğraf yoksa renklendirilir) + gerçek renk fotoğrafı olan diğer ürünler (ör. kolye).
// TONE_PRODUCT_IDS: gerçek renk fotoğrafı olmayan ama renk seçeneği (boyama) istenen diğer ürünler (ör. 289 nazar kolye).
const TONE_PRODUCT_IDS = [289, 290, 291, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 312, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 323, 324, 325];
const hasTones = (p) =>
  p?.material === "Silver" &&
  (!p.plating || p.plating === "gold" || p.plating === "rose") &&
  (p.category === "Bracelets" || TONE_PRODUCT_IDS.includes(p.id) || (p.images || []).filter((u) => /-(silver|gold|rose)-fit\.jpg$/.test(u)).length >= 2);
const baseTone = (p) => (p?.plating === "gold" || p?.plating === "rose" ? p.plating : "silver");
const TONES = [
  { key: "silver", en: "Silver", tr: "Gümüş", swatch: "#c9c9c6" },
  { key: "gold", en: "Gold", tr: "Altın", swatch: "#d4b06a" },
  { key: "rose", en: "Rose", tr: "Rose", swatch: "#d3a091" },
];
const toneLabel = (key) => {
  const tone = TONES.find((x) => x.key === key);
  return tone ? t(tone.en, tone.tr) : "";
};
const METAL_SAT = 0.2,
  WHITE_L = 0.93;
// Altın/rose metalin renk tonu (derece): [tam etki başı, tam etki sonu, etkinin bittiği sınır], parlak yansıma aralığı.
const PLATED_HUE = { gold: [28, 48, 55, 66], rose: [8, 32, 40, 50] };
const TONE_RAMPS = {
  silver: [[58, 58, 60], [172, 172, 175], [250, 250, 251]],
  gold: [[62, 40, 10], [196, 152, 62], [255, 238, 178]],
  rose: [[70, 38, 32], [192, 128, 108], [255, 224, 210]],
};
const toneCache = {};
function tintedUrl(url, tone, base = "silver") {
  if (tone === base || !TONE_RAMPS[tone]) return Promise.resolve(url);
  const key = base + ">" + tone + "|" + url;
  return (toneCache[key] ||= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const px = data.data;
        const [dark, mid, light] = TONE_RAMPS[tone];
        // GÖLGE KORUMASI: Zemindeki yumuşak gölge de gri/açık renktir; metalden farkı pürüzsüz olmasıdır.
        // Her pikselin çevresindeki parlaklık oynaklığı (std) ölçülür; açık VE pürüzsüz pikseller boyanmaz.
        const W = c.width, Hh = c.height, rad = Math.max(2, Math.round(W / 300));
        const lum = new Float32Array(W * Hh);
        for (let j = 0, i = 0; j < lum.length; j++, i += 4) lum[j] = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
        const S1 = new Float64Array((W + 1) * (Hh + 1)), S2 = new Float64Array((W + 1) * (Hh + 1));
        for (let y = 0; y < Hh; y++)
          for (let x = 0, a1 = 0, a2 = 0; x < W; x++) {
            const v = lum[y * W + x];
            a1 += v;
            a2 += v * v;
            S1[(y + 1) * (W + 1) + x + 1] = S1[y * (W + 1) + x + 1] + a1;
            S2[(y + 1) * (W + 1) + x + 1] = S2[y * (W + 1) + x + 1] + a2;
          }
        const localStd = (x, y) => {
          const x0 = Math.max(0, x - rad), x1 = Math.min(W, x + rad + 1), y0 = Math.max(0, y - rad), y1 = Math.min(Hh, y + rad + 1);
          const k = (x1 - x0) * (y1 - y0), q = (S, a, b) => S[b * (W + 1) + a];
          const m1 = (q(S1, x1, y1) - q(S1, x0, y1) - q(S1, x1, y0) + q(S1, x0, y0)) / k;
          const m2 = (q(S2, x1, y1) - q(S2, x0, y1) - q(S2, x1, y0) + q(S2, x0, y0)) / k;
          return Math.sqrt(Math.max(0, m2 - m1 * m1));
        };
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i], g = px[i + 1], b = px[i + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const sat = max ? (max - min) / max : 0;
          let l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const clamp = (x) => Math.min(1, Math.max(0, x));
          let w;
          if (base === "silver") {
            // Gri metal ağırlığı: renkli taşlarda ve beyaz zeminde 0'a iner, yumuşak geçişle.
            w = clamp((METAL_SAT - sat) / 0.08) * clamp((WHITE_L - l) / 0.06);
          } else {
            const d = max - min || 1;
            const hue = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
            const [a0, a1, edge, bright] = PLATED_HUE[base], fade = edge - a1;
            const inHue = clamp(Math.min((hue - (a0 - fade)) / fade, (edge - hue) / fade));
            const shine = hue >= a0 && hue <= bright ? clamp((max / 255 - 0.7) / 0.08) : 0;
            w = Math.max(inHue, shine) * clamp((sat - 0.04) / 0.06);
            if (tone === "silver") l = Math.min(1, l * 1.1); // gümüş, kaplamadan biraz daha açık görünür
          }
          if (w) {
            const p = i / 4,
              // Kaplamalı fotoğrafta gerçek gölge renksizdir; açık renkli (doygun) metal yüzey gölge sayılmaz.
              light01 = Math.min(1, Math.max(0, (lum[p] - 0.6) / 0.12)) * (base === "silver" ? 1 : Math.min(1, Math.max(0, (0.15 - sat) / 0.08)));
            if (light01) w *= 1 - light01 * Math.min(1, Math.max(0, (0.05 - localStd(p % W, (p / W) | 0)) / 0.03));
          }
          if (!w) continue;
          const lo = l < 0.5 ? dark : mid, hi = l < 0.5 ? mid : light, k = l < 0.5 ? l / 0.5 : (l - 0.5) / 0.5;
          px[i] = r + ((lo[0] + (hi[0] - lo[0]) * k) - r) * w;
          px[i + 1] = g + ((lo[1] + (hi[1] - lo[1]) * k) - g) * w;
          px[i + 2] = b + ((lo[2] + (hi[2] - lo[2]) * k) - b) * w;
        }
        ctx.putImageData(data, 0, 0);
        c.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : url), "image/jpeg", 0.92);
      } catch {
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  }));
}
// Bir <img>'yi seçili tona geçirir; orijinal adres data-src-original'da saklanır. Geçiş yumuşak (CSS .tone-fade).
async function applyTone(img, tone, base = "silver") {
  if (!img) return;
  const original = (img.dataset.srcOriginal ||= img.getAttribute("src"));
  const next = await tintedUrl(original, tone, base);
  if (img.dataset.tone === tone && img.getAttribute("src") === next) return;
  img.dataset.tone = tone;
  img.classList.add("tone-fade");
  setTimeout(() => {
    img.src = next;
    img.onload = () => img.classList.remove("tone-fade");
    setTimeout(() => img.classList.remove("tone-fade"), 400);
  }, 180);
}
// GERÇEK RENK FOTOĞRAFI: Ürünün fotoğraflarından biri "-gold-fit.jpg" / "-rose-fit.jpg" / "-silver-fit.jpg" ile bitiyorsa
// o renk seçildiğinde boyama yapılmaz, doğrudan o fotoğraf gösterilir.
const realTonePhoto = (images, tone) => (images || []).find((u) => u.endsWith("-" + tone + "-fit.jpg"));
// Altın/rose için gerçek fotoğraf yoksa ama diğer kaplamanın (rose/altın) gerçek fotoğrafı varsa, boyama o fotoğraftan yapılır:
// kaplama→kaplama boyamada beyaz taşlar korunur (ör. 291: altın fotoğrafından rose). Dönüş: [adres, o fotoğrafın tonu] ya da null.
const platedTintSource = (images, tone) => {
  if (tone !== "gold" && tone !== "rose") return null;
  const other = tone === "gold" ? "rose" : "gold";
  const url = realTonePhoto(images, other);
  return url ? [url, other] : null;
};
function selectTone(button) {
  const tone = button.dataset.tone;
  const group = button.closest(".pdp-tones");
  // Küçük fotoğraflar daha önce boyanmış olabilir (src = blob); gerçek fotoğraf orijinal adresinden aranır.
  const srcOf = (img) => img.dataset.srcOriginal || img.getAttribute("src") || "";
  const realThumb = [...document.querySelectorAll(".pdp-thumbs button")].find((b) =>
    srcOf(b.querySelector("img")).endsWith("-" + tone + "-fit.jpg"),
  );
  group.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("active", b === button);
    b.setAttribute("aria-pressed", b === button);
  });
  group.querySelector(".pdp-tone-name").textContent = toneLabel(tone);
  const priceEl = document.querySelector(".pdp-price");
  updateTonePrice(priceEl, products.find((x) => x.id === Number(priceEl?.dataset.id)), tone);
  // Başlıktaki " · Gümüş" / " · Silver" eki seçilen tona göre değişir (ör. "· Altın kaplama").
  const h1 = document.querySelector(".pdp-info h1");
  if (h1) {
    const name = (h1.dataset.baseName ||= h1.textContent);
    const suffix = toneTitleSuffix(tone);
    const end = TONE_TITLE_END;
    h1.textContent = end.test(name) ? name.replace(end, suffix) : name;
  }
  if (realThumb) {
    // Boyanmış küçük fotoğraflar orijinal hallerine döner.
    document.querySelectorAll(".pdp-thumbs img").forEach((img) => {
      if (img.dataset.tone && img.dataset.srcOriginal) {
        img.src = img.dataset.srcOriginal;
        img.dataset.tone = "";
      }
    });
    const main = getElement("#detail-main-image");
    main.classList.add("tone-fade");
    setTimeout(() => {
      showProductImage(realThumb);
      setTimeout(() => main.classList.remove("tone-fade"), 60);
    }, 180);
    return;
  }
  const p = products.find((x) => x.id === Number(priceEl?.dataset.id));
  const plated = platedTintSource(p?.images, tone);
  const toneOfSrc = (img) => (srcOf(img).match(/-(silver|gold|rose)-fit\.jpg$/) || [])[1];
  document.querySelectorAll(".pdp-thumbs img").forEach((img) => applyTone(img, tone, toneOfSrc(img) || group.dataset.base));
  const main = getElement("#detail-main-image");
  if (plated) {
    // Ana fotoğraf diğer kaplamanın gerçek fotoğrafından boyanır.
    main.dataset.srcOriginal = sizedImage(plated[0], "m");
    main.dataset.tone = "";
    applyTone(main, tone, plated[1]);
  } else applyTone(main, tone, toneOfSrc(main) || group.dataset.base);
}
// ÜRÜN KARTI RENK DAİRELERİ: Kartta fotoğrafın altında küçük Gümüş / Altın / Rose daireleri.
// Tıklanınca kart fotoğrafı o renge döner (gerçek renk fotoğrafı varsa o, yoksa boyanmış hali);
// karttaki bağlantılar ürün sayfasını aynı renk seçili açar (?renk=gold).
const cardTones = (p) => /* HTML */ `
  <div class="card-tones" role="group" aria-label="${t("Colour", "Renk")}" data-base="${baseTone(p)}">
    ${TONES.map(
      (x) => /* HTML */ `<button type="button" class="card-tone tone-${x.key} ${x.key === baseTone(p) ? "active" : ""}" data-tone="${x.key}" aria-pressed="${x.key === baseTone(p)}" aria-label="${t(x.en, x.tr)}" title="${t(x.en, x.tr)}" onclick="selectCardTone(this, ${p.id})"></button>`,
    ).join("")}
  </div>
`;
function selectCardTone(button, id) {
  const p = products.find((x) => x.id === id);
  const card = button.closest("article");
  if (!p || !card) return;
  const tone = button.dataset.tone;
  button.parentElement.querySelectorAll("button").forEach((b) => {
    b.classList.toggle("active", b === button);
    b.setAttribute("aria-pressed", b === button);
  });
  const box = card.querySelector(".product-image");
  const img = box.querySelector("img:not(.hover-image)");
  // Renk seçilince üzerine gelince açılan ikinci fotoğraf gizlenir (başka renkte olabilir).
  box.classList.toggle("tone-picked", tone !== baseTone(p));
  updateTonePrice(card.querySelector(".price-row > span"), p, tone);
  const real = realTonePhoto(p.images, tone);
  if (real || tone === baseTone(p)) {
    img.classList.add("tone-fade");
    setTimeout(() => {
      img.src = sizedImage(real || p.image);
      img.dataset.srcOriginal = img.getAttribute("src");
      img.dataset.tone = tone;
      setTimeout(() => img.classList.remove("tone-fade"), 60);
    }, 180);
  } else {
    const plated = platedTintSource(p.images, tone);
    img.dataset.srcOriginal = sizedImage(plated ? plated[0] : p.image);
    applyTone(img, tone, plated ? plated[1] : baseTone(p));
  }
  card.querySelectorAll('a[href^="/products/"]').forEach((a) => {
    a.href = "/products/" + p.id + (tone === baseTone(p) ? "" : "?renk=" + tone);
  });
  // Kart başlığındaki " · Gümüş" eki seçilen renge göre değişir.
  const title = card.querySelector("h3 a");
  if (title) {
    const name = (title.dataset.baseName ||= title.textContent.trim());
    const end = TONE_TITLE_END;
    const suffix = toneTitleSuffix(tone);
    if (end.test(name)) title.textContent = name.replace(end, suffix);
  }
}
const selectedTone = () => document.querySelector(".pdp-tones button.active")?.dataset.tone;
// ÜRÜN SAYFASI (/products/:id): solda küçük fotoğraflar, ortada büyük fotoğraf, sağda bilgi;
// altta üç sütun: Ürünün Açıklaması · Ürün Detayları · Teslimat & İade.
function renderProductPage() {
  const box = getElement("#product-page");
  if (!box || !catalogLoaded) return;
  const id = Number(box.dataset.productId);
  const p = products.find((x) => x.id === id && x.active !== false);
  if (!p) {
    box.innerHTML = /* HTML */ `
      <div class="utility-card utility-center pdp-missing">
        <p><strong>${t("Product not found", "Ürün bulunamadı")}</strong></p>
        <a class="button" href="/collections/all">${t("Continue shopping", "Alışverişe Devam Et")}</a>
      </div>
    `;
    return;
  }
  rememberView(p.id);
  document.title = pName(p) + " — KİBELE";
  const images = p.images?.length ? p.images : [p.image];
  const sizes = sizesFor(p);
  const cat = CATEGORY_PAGES[p.category];
  const saved = favorites.includes(p.id);
  const rows = [
    [t("Brand", "Marka"), "KİBELE"],
    [t("Product code", "Ürün Kodu"), "KB-" + String(p.id).padStart(5, "0")],
    cat && [t("Category", "Kategori"), t(cat[1], cat[2])],
    [t("Metal", "Maden"), p.material === "Silver" ? t("925 sterling silver", "925 ayar gümüş") : t(p.material)],
    platingLabel(p) && [t("Plating", "Kaplama"), platingLabel(p)],
    pStone(p) && [t("Stone", "Taş"), pStone(p)],
    weightLabel(p) && [t("Product weight", "Ürün Ağırlığı"), weightLabel(p)],
    [t("Availability", "Stok Durumu"), p.stock === 0 ? t("Sold out", "Tükendi") : t("In stock", "Stokta")],
  ].filter(Boolean);
  box.innerHTML = /* HTML */ `
    <nav class="pdp-crumbs breadcrumbs" aria-label="Breadcrumb">
      <a href="/">${t("Home", "Ana sayfa")}</a><span aria-hidden="true">/</span>
      ${cat ? `<a href="/collections/${cat[0]}">${t(cat[1], cat[2])}</a><span aria-hidden="true">/</span>` : ""}
      <span aria-current="page" translate="no">${escapeHtml(pName(p))}</span>
    </nav>
    <section class="pdp">
      <div class="pdp-thumbs" role="list">
        ${images
          .map(
            (url, i) => /* HTML */ `
              <button class="${i === 0 ? "active" : ""}" role="listitem" aria-label="${t("Photo", "Fotoğraf")} ${i + 1}" onclick="showProductImage(this)">
                <img src="${escapeHtml(sizedImage(url))}" alt="" />
              </button>
            `,
          )
          .join("")}
      </div>
      <div class="pdp-main" onmousemove="zoomProduct(event, this)" onmouseleave="this.classList.remove('zoom')">
        <img id="detail-main-image" src="${escapeHtml(sizedImage(images[0], "m"))}" alt="${escapeHtml(pName(p))}" />
        <button class="pdp-fav ${saved ? "saved" : ""}" aria-pressed="${saved}" aria-label="${saved ? t("Remove from favorites", "Favorilerden çıkar") : t("Add to favorites", "Favorilere ekle")}" onclick="toggleFavorite(${p.id})">${HEART_SVG}</button>
      </div>
      <div class="pdp-info">
        <h1 translate="no">${escapeHtml(pName(p))}</h1>
        <p class="pdp-sub">${escapeHtml([materialLabel(p), pStone(p)].filter(Boolean).join(" | "))}</p>
        <div class="pdp-price" data-id="${p.id}">${productPrice(p)}</div>
        ${giftNote(p)
          ? /* HTML */ `
              <ul class="pdp-gift">
                <li>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.6-7.6-10.1A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.6 2.6c0 5.5-7.6 10.1-7.6 10.1Z"/></svg>
                  ${t(...giftNote(p))}
                </li>
                <li>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8.5" width="17" height="4" rx=".6"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5c-1.2-3.6-5.4-4.4-5.4-1.6 0 1.6 3 1.6 5.4 1.6Zm0 0c1.2-3.6 5.4-4.4 5.4-1.6 0 1.6-3 1.6-5.4 1.6Z"/></svg>
                  ${t("Free gift box included", "Ücretsiz hediye kutusu dahildir")}
                </li>
              </ul>
            `
          : ""}
        ${hasTones(p)
          ? /* HTML */ `
              <div class="pdp-tones" role="group" aria-label="${t("Colour", "Renk")}" data-base="${baseTone(p)}">
                <span class="pdp-tones-label">${t("Colour", "Renk")}: <strong class="pdp-tone-name">${toneLabel(baseTone(p))}</strong></span>
                <div>
                  ${TONES.map(
                    (x) => /* HTML */ `
                      <button type="button" class="${x.key === baseTone(p) ? "active" : ""}" data-tone="${x.key}" aria-pressed="${x.key === baseTone(p)}" onclick="selectTone(this)">
                        <span class="pdp-tone-dot" style="background:${x.swatch}"></span>${t(x.en, x.tr)}
                      </button>
                    `,
                  ).join("")}
                </div>
              </div>
            `
          : ""}
        <div class="pdp-size" ${sizes.length === 1 ? "hidden" : ""}>
          <label for="size">${t("Size", "Ölçü")}</label>
          <select id="size">${sizes.map((s) => `<option>${s}</option>`).join("")}</select>
        </div>
        <button class="button dark pdp-add" onclick="addToCart(${p.id})" ${p.stock === 0 ? "disabled" : ""}>
          ${p.stock === 0 ? t("Sold out", "Stokta yok") : t("Add to bag", "Sepete ekle")}
        </button>
        <p class="pdp-note">${t(
          "Online payment is not available yet. After your order we will contact you to arrange payment and delivery.",
          "Online ödeme henüz yok. Siparişinizden sonra ödeme ve teslimat için sizinle iletişime geçeceğiz.",
        )}</p>
        <button class="pdp-share" onclick="shareProduct()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.8 7.4-4.4M8.3 13.2l7.4 4.4"/></svg>
          ${t("Share", "Paylaş")}
        </button>
      </div>
    </section>
    <section class="pdp-details">
      <div>
        <h2>${t("Product description", "Ürünün Açıklaması")}</h2>
        <p translate="no">${escapeHtml(pDesc(p))}</p>
      </div>
      <div>
        <h2>${t("Product details", "Ürün Detayları")}</h2>
        <table class="pdp-table">
          ${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${escapeHtml(v)}</td></tr>`).join("")}
        </table>
      </div>
      <div>
        <h2>${t("Delivery & returns", "Teslimat & İade")}</h2>
        <h3>${t("Delivery", "Teslimat")}</h3>
        <p>${t(
          "Free delivery on all orders over 5,000 TL. Every piece arrives in a free KİBELE gift box.",
          "5000 TL üzeri tüm siparişlerde teslimat ücretsiz. Her takı ücretsiz KİBELE hediye kutusunda gönderilir.",
        )}</p>
        <h3>${t("Returns & exchanges", "İade ve Değişim")}</h3>
        <p>${t("You can return your piece within 14 days of delivery. Personalised pieces and opened earrings are excluded.", "Teslimden itibaren 14 gün içinde iade edebilirsiniz. Kişiye özel ürünler ve ambalajı açılmış küpeler hariçtir.")}</p>
        <a class="pdp-more" href="/returns">${t("more", "daha fazlası")}</a>
      </div>
    </section>
  `;
  window.KibeleLocale?.translateTree?.(box, language);
  const wanted = new URLSearchParams(location.search).get("renk");
  const toneButton = wanted && box.querySelector(`.pdp-tones button[data-tone="${CSS.escape(wanted)}"]`);
  if (toneButton && !toneButton.classList.contains("active")) selectTone(toneButton);
  initStoneLight(box);
}
// Büyük fotoğrafa gelince yakınlaştırır; büyütme imlecin bulunduğu noktayı izler.
function zoomProduct(event, box) {
  if (event.target.closest(".pdp-fav, .stone-lamp")) return box.classList.remove("zoom");
  const r = box.getBoundingClientRect();
  const img = box.querySelector("#detail-main-image");
  img.style.transformOrigin = `${((event.clientX - r.left) / r.width) * 100}% ${((event.clientY - r.top) / r.height) * 100}%`;
  box.classList.add("zoom");
}
function showProductImage(button) {
  const thumb = button.querySelector("img"),
    main = getElement("#detail-main-image");
  main.dataset.srcOriginal = sizedImage(thumb.dataset.srcOriginal || thumb.getAttribute("src"), "m");
  main.dataset.tone = thumb.dataset.tone || "";
  // Boyanmamış küçük resim için büyük fotoğrafın 1600 px kopyası açılır; boyanmışsa (blob) olduğu gibi.
  main.src = thumb.src.startsWith("blob:") ? thumb.src : sizedImage(thumb.getAttribute("src"), "m");
  // Gerçek renk fotoğrafına tıklanınca renk butonu da o renge geçer.
  const m = (thumb.dataset.srcOriginal || thumb.getAttribute("src") || "").match(/-(silver|gold|rose)-fit\.jpg$/);
  const toneButton = m && document.querySelector(`.pdp-tones button[data-tone="${m[1]}"]`);
  if (toneButton && !toneButton.classList.contains("active")) {
    toneButton.closest(".pdp-tones").querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b === toneButton);
      b.setAttribute("aria-pressed", b === toneButton);
    });
    const priceEl = document.querySelector(".pdp-price");
    updateTonePrice(priceEl, products.find((x) => x.id === Number(priceEl?.dataset.id)), m[1]);
    document.querySelector(".pdp-tone-name").textContent = toneLabel(m[1]);
    const h1 = document.querySelector(".pdp-info h1");
    if (h1) {
      const name = (h1.dataset.baseName ||= h1.textContent);
      const end = TONE_TITLE_END;
      const suffix = toneTitleSuffix(m[1]);
      if (end.test(name)) h1.textContent = name.replace(end, suffix);
    }
  }
  button.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === button));
}
async function shareProduct() {
  const url = window.location.href;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else {
      await navigator.clipboard.writeText(url);
      showToast(t("Link copied", "Bağlantı kopyalandı"));
    }
  } catch {}
}
// #endregion
// #region 4.3 Kart görünümü (sayfa yolu, yüzük zemini, kart butonu)
// Sayfa yolu <html data-path="…"> olarak yazılır; CSS sayfaya özel düzen için kullanır (ör. /collections/rings).
if (typeof location !== "undefined" && document.documentElement?.dataset)
  document.documentElement.dataset.path = location.pathname.replace(/\/+$/, "") || "/";
// Atasay ölçülerindeki geniş koleksiyon düzeni (sağ/sol %9,94, satırda 4 kare kutu) bu sayfalarda kullanılır.
const WIDE_LAYOUT_PAGES = ["all", "rings", "necklaces", "earrings", "bracelets", "gold", "silver", "gemstones", "cappadocia", "cappadocia-balloon", "men", "men-necklaces", "men-rings", "men-bracelets"];
if (typeof location !== "undefined" && document.documentElement?.dataset && WIDE_LAYOUT_PAGES.some((slug) => location.pathname.replace(/\/+$/, "") === "/collections/" + slug))
  document.documentElement.dataset.wideLayout = "";
// Yüzük kartları: fotoğrafın kenar rengini okuyup küçültülmüş yüzüğün etrafındaki boşluğa verir (dosya değişmez).
const ringBgCache = {};
document.addEventListener(
  "load",
  (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.src.includes("-ring-")) return;
    const apply = (color) => {
      img.closest(".product-image, .carousel-image")?.style.setProperty(img.classList.contains("hover-image") ? "--ring-bg-2" : "--ring-bg", color);
    };
    // Beyaz zeminli yüzük fotoğraflarında kart zemini her zaman saf beyaz.
    if (img.src.includes("-white.")) return apply("#fff");
    if (ringBgCache[img.src]) return apply(ringBgCache[img.src]);
    try {
      const size = 32;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          if (x > 0 && y > 0 && x < size - 1 && y < size - 1) continue;
          const i = (y * size + x) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
      apply((ringBgCache[img.src] = `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`));
    } catch {}
  },
  true,
);
// Fiyatın altındaki "Sepete ekle": ölçü seçimi için ürün penceresini açar.
const cardAddButton = (p) =>
  p.stock === 0
    ? `<button class="card-add" type="button" disabled>${t("Sold out", "Stokta yok")}</button>`
    : `<button class="card-add" type="button" onclick="quickAdd(${p.id})">${t("Add to bag", "Sepete ekle")}</button>`;
// #endregion
// #region 4.4 Menü ve kaydırma
// One passive scroll listener, coalesced to one update per animation frame.
// MENÜ VE KAYDIRMA: Açılış başlığını küçülten animasyon.
function toggleMenu(force) {
  const nav = getElement("#main-nav");
  const open = typeof force === "boolean" ? force : !nav.classList.contains("open");
  nav.classList.toggle("open", open);
  nav.inert = !open;
  getElement(".campaign-menu").setAttribute("aria-expanded", String(open));
  getElement(".campaign-header").classList.toggle("menu-open", open);
  document.documentElement.classList?.toggle("menu-lock", open);
  if (!open) closeSubmenu(false);
}
function openSubmenu(name) {
  const nav = getElement("#main-nav");
  const sub = getElement("#sub-" + name);
  if (!sub) return;
  // Başka bir alt bölüm açıksa önce onu kapat; aynı satıra tekrar basılırsa alt bölüm kapanır.
  const current = nav.querySelector?.(".nav-sub:not([hidden])");
  if (current) {
    closeSubmenu(false);
    if (current === sub) return;
  }
  nav.classList.add("sub-open");
  sub.hidden = false;
  nav.querySelector(`[aria-controls="sub-${name}"]`)?.setAttribute("aria-expanded", "true");
  nav.scrollTop = 0;
  sub.querySelector("a")?.focus();
}
function closeSubmenu(focus = true) {
  const nav = getElement("#main-nav");
  const sub = nav.querySelector?.(".nav-sub:not([hidden])");
  nav.classList.remove("sub-open");
  if (!sub) return;
  sub.hidden = true;
  const opener = nav.querySelector(`[aria-controls="${sub.id}"]`);
  opener?.setAttribute("aria-expanded", "false");
  if (focus) opener?.focus();
}
getElement("#main-nav").addEventListener("click", (event) => {
  // Alt bölümü olan satıra (Kolyeler, Küpeler, Bileklikler) basınca sayfaya gitmek yerine yan panel açılır.
  const rowLink = event.target.closest(".nav-row > a");
  if (rowLink) {
    event.preventDefault();
    const name = rowLink.parentElement?.querySelector(".nav-more")?.getAttribute("aria-controls");
    if (name) openSubmenu(name.replace("sub-", ""));
    return;
  }
  if (event.target.closest("a")) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    toggleMenu(false);
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest("header")) toggleMenu(false);
});
let campaignFrame = 0;
function updateCampaignHeader() {
  const y = Math.max(0, window.scrollY || 0),
    progress = Math.min(1, y / 180);
  document.documentElement.style.setProperty("--header-progress", String(progress));
  getElement(".campaign-header").classList.toggle("is-compact", progress > 0.48);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.style.setProperty(
    "--hero-shift",
    reduce ? "0px" : Math.min(y * 0.1, window.innerHeight * 0.04) + "px",
  );
  campaignFrame = 0;
}
window.addEventListener(
  "scroll",
  () => {
    if (!campaignFrame) campaignFrame = requestAnimationFrame(updateCampaignHeader);
  },
  { passive: true },
);
window.addEventListener("pageshow", updateCampaignHeader);
updateCampaignHeader();
// #endregion
// #region 4.5 Canlı katalog ve filtre paneli
// CANLI KATALOG: Ürünleri /api/catalog üzerinden sunucudan alır.
let catalogLoading = false;
async function refreshCatalog() {
  if (catalogLoading) return;
  catalogLoading = true;
  try {
    const response = await fetch("/api/catalog", { cache: "no-store" });
    if (!response.ok) throw new Error("Catalog unavailable");
    const data = await response.json();
    rates = data.rates || null;
    products = data.products
      // Altın ürünler (GOLD_COMING_SOON) vitrinin hiçbir yerinde görünmez: liste, şerit, arama, favori, ürün sayfası, sepet.
      .filter((product) => !(GOLD_COMING_SOON && product.material === "Gold"))
      .map((product) => ({
        ...product,
        image: absoluteAssetUrl(product.image),
        images: (product.images || [product.image]).map(absoluteAssetUrl),
      }));
    catalogLoaded = true;
    reconcileCart();
    const hero = document.querySelector(".hero-image>img");
    if (hero && pageKind === "home")
      hero.src = absoluteAssetUrl(data.settings.heroImage || "/assets/hero.jpg");
    renderProducts();
    updateCount();
    renderPageExtras();
  } catch (error) {
    if (!products.length && getElement("#products"))
      getElement("#products").innerHTML =
        '<div class="empty">Koleksiyon yüklenemedi. / Collection unavailable.<br><button class="link-button" onclick="refreshCatalog()">Tekrar dene / Retry</button></div>';
  } finally {
    catalogLoading = false;
  }
}
try {
  const updates = new BroadcastChannel("kibele-catalog");
  updates.onmessage = () => refreshCatalog();
} catch {}
window.addEventListener("storage", (event) => {
  if (event.key === "kibele-catalog-updated") refreshCatalog();
});
window.addEventListener("focus", refreshCatalog);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshCatalog();
});
setInterval(() => {
  if (!document.hidden) refreshCatalog();
}, 60000);
refreshCatalog();

// FİLTRELE VE SIRALA PANELİ: Sağdan açılır; seçimler ürün listesine anında uygulanır.
function renderFilterDrawer() {
  const body = getElement("#filter-body");
  if (!body) return;
  const sortBy = getElement("#sort").value;
  const sortList = getElement("#sort-list");
  if (sortList)
    sortList.innerHTML = SORT_OPTIONS.map(
      (o) => /* HTML */ `
        <button type="button" role="option" aria-selected="${o.key === sortBy}" class="sort-item ${o.key === sortBy ? "active" : ""}" onclick="setSort('${o.key}')">
          <span>${escapeHtml(t(o.en, o.tr))}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" /></svg>
        </button>`,
    ).join("");
  const chips = FILTER_GROUPS.flatMap((g) =>
    g.options.filter((o) => chosenFilters[g.key].has(o.key)).map((o) => ({ group: g.key, key: o.key, label: t(o.en, o.tr) })),
  );
  const type = PRODUCT_TYPES[activeType()];
  if (type) chips.unshift({ group: "type", key: activeType(), label: t(type.en, type.tr) });
  const group = (key, title, sub, inner) => /* HTML */ `
    <div class="filter-group ${openFilterGroups.has(key) ? "open" : ""}">
      <button type="button" class="filter-group-head" aria-expanded="${openFilterGroups.has(key)}" onclick="toggleFilterGroup('${key}')">
        <span><span class="filter-group-title">${title}</span>${sub ? `<span class="filter-group-sub">${sub}</span>` : ""}</span>
        <span class="filter-plus" aria-hidden="true"></span>
      </button>
      <div class="filter-options-list">${inner}</div>
    </div>`;
  const option = (name, key, checked, label, count, type = "checkbox") => /* HTML */ `
    <label class="filter-option">
      <input type="${type}" name="f-${name}" ${checked ? "checked" : ""} onchange="${type === "radio" ? `setSort('${key}')` : `toggleFilter('${name}','${key}')`}" />
      <span class="filter-dot" aria-hidden="true"></span>
      <span>${escapeHtml(label)}</span>${count == null ? "" : `<span class="filter-count">[ ${count} ]</span>`}
    </label>`;
  let html = "";
  html += /* HTML */ `
    <div class="filter-applied">
      <h3>${t("Applied filters", "Uygulanan Filtreler")}</h3>
      ${
        chips.length
          ? `<div class="filter-chips">${chips
              .map(
                (c) => `<button type="button" class="filter-chip" onclick="removeFilter('${c.group}','${c.key}')" aria-label="${escapeHtml(t("Remove", "Kaldır") + " " + c.label)}">${escapeHtml(c.label)}<span aria-hidden="true">×</span></button>`,
              )
              .join("")}</div>`
          : `<p class="filter-none">${t("No filters selected", "Hiçbir filtre seçilmedi")}</p>`
      }
    </div>`;
  for (const g of FILTER_GROUPS) {
    if (g.hidden) continue;
    const pool = filterBase.filter((p) => passesGroups(p, g.key));
    const rows = g.options
      .map((o) => ({ o, n: pool.filter(o.test).length }))
      .filter(({ o, n }) => n > 0 || chosenFilters[g.key].has(o.key));
    if (!rows.length) continue;
    html += group(g.key, t(g.en, g.tr), "", rows.map(({ o, n }) => option(g.key, o.key, chosenFilters[g.key].has(o.key), t(o.en, o.tr), n)).join(""));
  }
  body.innerHTML = html;
  getElement("#filter-show").textContent = t(`Show ${filteredCount} products`, `[${filteredCount}] ürünü göster`);
  const badge = getElement("#filter-badge");
  if (badge) {
    badge.hidden = !chips.length;
    badge.textContent = chips.length;
  }
}
function toggleFilterGroup(key) {
  openFilterGroups.has(key) ? openFilterGroups.delete(key) : openFilterGroups.add(key);
  renderFilterDrawer();
}
function toggleFilter(group, key) {
  const set = chosenFilters[group];
  set.has(key) ? set.delete(key) : set.add(key);
  renderProducts();
}
function setSort(key) {
  getElement("#sort").value = key;
  renderProducts();
  closeFilterDrawer();
}
function removeTypeFilter() {
  const url = new URL(window.location.href);
  url.searchParams.delete("type");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  applyLanguage();
}
function removeFilter(group, key) {
  if (group === "type") removeTypeFilter();
  else chosenFilters[group]?.delete(key);
  renderProducts();
}
function clearAllFilters() {
  Object.values(chosenFilters).forEach((set) => set.clear());
  if (activeType()) removeTypeFilter();
  renderProducts();
}
let openDrawerId = "";
function openFilterDrawer(id = "filter-drawer") {
  const drawer = getElement("#" + id);
  if (!drawer) return;
  closeFilterDrawer(false);
  renderFilterDrawer();
  openDrawerId = id;
  drawer.hidden = false;
  getElement("#filter-backdrop").hidden = false;
  document.body.classList.add("filter-lock");
  document.querySelector(`[aria-controls="${id}"]`)?.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => drawer.classList.add("open"));
  (drawer.querySelector(".sort-item.active") || drawer.querySelector(".filter-close"))?.focus();
}
function closeFilterDrawer(focus = true) {
  const id = openDrawerId;
  const drawer = id && getElement("#" + id);
  if (!drawer || drawer.hidden) return;
  openDrawerId = "";
  drawer.classList.remove("open");
  document.body.classList.remove("filter-lock");
  const opener = document.querySelector(`[aria-controls="${id}"]`);
  opener?.setAttribute("aria-expanded", "false");
  drawer.hidden = true;
  getElement("#filter-backdrop").hidden = true;
  if (focus) opener?.focus();
}
document.addEventListener?.("keydown", (e) => {
  if (e.key === "Escape") closeFilterDrawer();
});
// #endregion
// #region 4.6 Arama, istek listesi, sepet sayfası ve üyelik
// YENİ SAYFALAR: Tam ekran arama, istek listesi, alışveriş çantası, oturum açma.
const trMap = { yüzük: "ring", kolye: "necklace", küpe: "earring", bileklik: "bracelet", altın: "gold", gümüş: "silver", taş: "gemstone", doğal: "gemstone" };
function searchTerms(q) {
  const base = q.trim().toLocaleLowerCase("tr");
  const extra = Object.entries(trMap).filter(([k]) => base.startsWith(k)).map(([, v]) => v);
  return [base, ...extra];
}
function searchProducts(q) {
  const terms = searchTerms(q).filter(Boolean);
  if (!terms.length) return [];
  return products.filter((p) => {
    const hay = [p.name, p.nameTr, p.category, p.material, p.detail, p.stone, p.stoneTr].join(" ").toLocaleLowerCase("tr");
    return terms.some((term) => hay.includes(term));
  });
}
function searchCard(p) {
  return /* HTML */ `
    <button class="search-card" onclick="pickSearchProduct(${p.id})">
      <img src="${escapeHtml(sizedImage(p.image))}" alt="" loading="lazy" />
      <strong translate="no">${escapeHtml(pName(p))}</strong>
      <span>${escapeHtml(cardMeta(p))}</span>
    </button>
  `;
}
function pickSearchProduct(id) {
  closeSearchOverlay();
  openProduct(id);
}
function renderSearchOverlay() {
  const overlay = getElement("#search-overlay");
  if (!overlay) return;
  const q = getElement("#site-search").value.trim();
  const found = q ? searchProducts(q) : [];
  // Arama kutusu boşken "Çok satanlar" gösterilmez; sağ sütun yalnızca yazınca sonuçlarla açılır.
  const picks = found;
  getElement("#search-heading")?.closest("div")?.toggleAttribute("hidden", !q);
  getElement("#search-overlay")?.classList.toggle("has-query", !!q);
  const suggestions = [
    ["Rings", "Yüzükler", "rings"], ["Necklaces", "Kolyeler", "necklaces"], ["Earrings", "Küpeler", "earrings"],
    ["Bracelets", "Bileklikler", "bracelets"], ["Zultanite", "Zultanite", "necklaces?type=zultanite"],
  ];
  getElement("#search-suggestions").innerHTML = suggestions
    .map(([en, tr, slug]) => `<li><a href="/collections/${slug}">${t(en, tr)}</a></li>`)
    .join("");
  getElement("#search-heading").textContent = q ? t("Results", "Sonuçlar") : t("Our bestsellers", "Çok satanlar");
  getElement("#search-results").innerHTML = picks.length
    ? picks.slice(0, 6).map(searchCard).join("")
    : `<p class="utility-empty">${t("No pieces match your search.", "Aramanıza uygun ürün bulunamadı.")}</p>`;
  const all = getElement("#search-all");
  all.hidden = !q;
  all.href = "/collections/all?q=" + encodeURIComponent(q);
}
function openSearchOverlay() {
  let overlay = getElement("#search-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "search-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.innerHTML = /* HTML */ `
      <button class="search-close" aria-label="Close" onclick="closeSearchOverlay()">
        <svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19" /></svg>
      </button>
      <div class="search-inner">
        <form class="search-field" onsubmit="event.preventDefault();submitSiteSearch()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.3" /><path d="m16 16 5 5" /></svg>
          <input id="site-search" type="search" autocomplete="off" oninput="renderSearchOverlay()" />
        </form>
        <div class="search-columns">
          <div>
            <h2 id="search-suggestions-title"></h2>
            <ul id="search-suggestions"></ul>
          </div>
          <div>
            <h2 id="search-heading"></h2>
            <div id="search-results" class="search-results"></div>
            <a id="search-all" class="link-button" hidden></a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    // Arama paneli ekranın altına kadar inmez; alttaki karartılmış alana tıklanınca kapanır.
    const backdrop = document.createElement("div");
    backdrop.id = "search-backdrop";
    backdrop.addEventListener("click", closeSearchOverlay);
    document.body.appendChild(backdrop);
  }
  getElement("#site-search").placeholder = t("Search", "Ara");
  getElement("#search-suggestions-title").textContent = t("Recommendations", "Öneriler");
  getElement("#search-all").textContent = t("See all results ↗", "Tüm sonuçları gör ↗");
  toggleMenu(false);
  overlay.classList.add("open");
  document.body.classList.add("search-open");
  renderSearchOverlay();
  getElement("#site-search").focus();
}
function closeSearchOverlay() {
  getElement("#search-overlay")?.classList.remove("open");
  document.body.classList.remove("search-open");
}
function submitSiteSearch() {
  const q = getElement("#site-search").value.trim();
  if (q) window.location.assign("/collections/all?q=" + encodeURIComponent(q));
}
function renderFavoritesPage() {
  const grid = getElement("#favorites-list");
  if (!grid) return;
  const list = products.filter((p) => favorites.includes(p.id));
  getElement("#favorites-empty").hidden = list.length > 0 || !catalogLoaded;
  grid.innerHTML = list
    .map(
      (p) => /* HTML */ `
        <article data-cat="${escapeHtml(p.category || "")}">
          <div class="product-image ">
            <a href="/products/${p.id}">
              <img src="${escapeHtml(sizedImage(p.image))}" alt="${escapeHtml(pName(p))}" loading="lazy" />
              ${hoverImage(p)}
            </a>
            <button class="favorite saved" aria-label="${t("Remove from favorites", "Favorilerden çıkar")}" onclick="toggleFavorite(${p.id})">♥</button>
          </div>
          <div class="product-info">
            <span class="meta">${escapeHtml(cardMeta(p))}</span>
            <h3 translate="no">${escapeHtml(pName(p))}</h3>
            <div class="price-row"><span>${productPrice(p)}</span></div>
            ${cardAddButton(p)}
          </div>
        </article>
      `,
    )
    .join("");
}
function removeFromCart(i) {
  cart.splice(i, 1);
  saveVisitorState();
  renderCartPage();
}
function renderCartPage() {
  const box = getElement("#cart-page");
  if (!box) return;
  if (!catalogLoaded) {
    box.innerHTML = `<p class="utility-empty">${t("Loading…", "Yükleniyor…")}</p>`;
    return;
  }
  reconcileCart();
  const count = cart.reduce((n, x) => n + x.qty, 0);
  box.innerHTML = cart.length
    ? /* HTML */ `
        <div class="cart-layout">
          <div class="cart-items">
            <p class="cart-count">${count} ${t(count === 1 ? "item" : "items", "ürün")}</p>
            ${cart
              .map((x, i) => {
                if (x.gift) {
                  const charms = x.gift.charms.map(giftCharm).filter(Boolean);
                  return /* HTML */ `
                    <div class="cart-row cart-row-gift">
                      <a class="cart-thumb cart-gift-thumb" href="/design-your-gift">
                        <img src="/assets/gift-box-closed.svg" alt="${t("KİBELE gift box", "KİBELE hediye kutusu")}" />
                        <span class="cart-gift-charms">${charms.map((c) => `<img src="${escapeHtml(charmImage(c))}" alt="" />`).join("")}</span>
                      </a>
                      <div class="cart-info">
                        <span class="meta">${t("DESIGN YOUR GIFT", "HEDİYENİ TASARLA")}</span>
                        <h3>${t("KİBELE gift box", "KİBELE hediye kutusu")}</h3>
                        ${giftLineLabel(x.gift).map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
                        <div class="cart-actions">
                          <div class="qty">
                            <button aria-label="−" onclick="changeQty(${i},-1)">−</button>
                            <span>${x.qty}</span>
                            <button aria-label="+" onclick="changeQty(${i},1)">+</button>
                          </div>
                          <button class="cart-remove" aria-label="${t("Remove item", "Ürünü kaldır")}" onclick="removeFromCart(${i})">${t("Remove", "Kaldır")}</button>
                        </div>
                      </div>
                      <span class="cart-price">${t("Price to follow", "Fiyat sonra bildirilir")}</span>
                    </div>
                  `;
                }
                const p = products.find((p) => p.id === x.id);
                return /* HTML */ `
                  <div class="cart-row">
                    <a class="cart-thumb" href="/products/${p.id}">
                      <img src="${escapeHtml(sizedImage((x.color && realTonePhoto(p.images, x.color)) || p.image))}" alt="${escapeHtml(pName(p))}" ${x.color && x.color !== baseTone(p) && !realTonePhoto(p.images, x.color) ? `data-cart-tone="${escapeHtml(x.color)}" data-cart-base="${baseTone(p)}"` : ""} />
                    </a>
                    <div class="cart-info">
                      <span class="meta">${escapeHtml(cardMeta(p))}</span>
                      <h3 translate="no">${escapeHtml(pName(p))}</h3>
                      ${x.size ? `<p>${t("Size", "Beden")}: ${escapeHtml(x.size)}</p>` : ""}
                      ${x.color ? `<p>${t("Colour", "Renk")}: ${escapeHtml(toneLabel(x.color))}</p>` : ""}
                      <div class="cart-actions">
                        <div class="qty">
                          <button aria-label="−" onclick="changeQty(${i},-1)">−</button>
                          <span>${x.qty}</span>
                          <button aria-label="+" onclick="changeQty(${i},1)">+</button>
                        </div>
                        <button class="cart-remove" aria-label="${t("Remove item", "Ürünü kaldır")}" onclick="removeFromCart(${i})">${t("Remove", "Kaldır")}</button>
                      </div>
                    </div>
                    <span class="cart-price">${cartPrice(p, x.qty, x.color)}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
          <aside class="cart-summary">
            <h2>${t("Order summary", "Sipariş Özeti")}</h2>
            <div class="cart-line"><span>${t("Subtotal", "Ara toplam")}</span><span>${formatPrice(total(), cartCurrency())}</span></div>
            <div class="cart-line"><span>${t("Shipping", "Kargo")}</span><span>${total() >= 5000 && cartCurrency() === "TRY" ? t("Free", "Ücretsiz") : t("Free over 5,000 TL", "5000 TL üzeri ücretsiz")}</span></div>
            <div class="cart-total"><span>${t("Total", "Toplam")}</span><span>${formatPrice(total(), cartCurrency())}</span></div>
            <button class="button dark" onclick="checkout()">${t("Continue to checkout", "Siparişe devam et")}</button>
            <a class="button" href="/collections/all">${t("Continue shopping", "Alışverişe Devam Et")}</a>
            <div class="notice">${t("Online payment is not available yet. After your order we will contact you to arrange payment and delivery.", "Online ödeme henüz yok. Siparişinizden sonra ödeme ve teslimat için sizinle iletişime geçeceğiz.")}</div>
          </aside>
        </div>
      `
    : /* HTML */ `
        <div class="utility-card utility-center">
          <p><strong>${t("Your shopping bag is empty", "Alışveriş sepetiniz boş")}</strong></p>
          <a class="button" href="/collections/all">${t("Continue shopping", "Alışverişe Devam Et")}</a>
        </div>
      `;
  window.KibeleLocale?.translateTree?.(box, language);
  box.querySelectorAll?.("img[data-cart-tone]").forEach((img) => applyTone(img, img.dataset.cartTone, img.dataset.cartBase));
}
let loginBound = false,
  memberBound = false;
// Üyelik API çağrısı: hata mesajını sunucudan alır, dil Türkçe değilse genel bir İngilizce mesaj gösterir.
async function memberApi(path, method = "POST", body) {
  const res = await fetch("/api/members/" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || "Error");
    error.status = res.status;
    throw error;
  }
  return data;
}
const showError = (box, en, tr) => {
  box.textContent = t(en, tr);
  box.hidden = false;
};
// Şifre alanlarındaki göz simgesi: hemen önceki input'u gösterir/gizler.
function bindPasswordToggles(root) {
  root.querySelectorAll(".password-toggle").forEach((button) =>
    button.addEventListener("click", () => {
      const input = button.previousElementSibling;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute("aria-label", show ? t("Hide password", "Şifreyi gizle") : t("Show password", "Şifreyi göster"));
    }),
  );
}
// Üst menü: oturum açık üyeye "Oturum Aç" yerine "Hesabım | Çık" gösterir.
function updateAccountLink() {
  if (!/(?:^|;\s*)kibele_member=1/.test(document.cookie)) return;
  document.querySelectorAll(".account-signout").forEach((el) => (el.hidden = false));
  document.querySelectorAll(".nav-account-label").forEach((el) => {
    el.dataset.en = "My account";
    el.dataset.tr = "Hesabım";
    el.textContent = t("My account", "Hesabım");
  });
  document.querySelectorAll('a[href="/login"]').forEach((link) => {
    link.href = "/account";
    if (link.classList.contains("account-link")) {
      link.dataset.en = "My account";
      link.dataset.tr = "Hesabım";
      link.innerHTML = t("My account", "Hesabım");
    }
  });
}
// ÇIKIŞ: Oturumu kapatır, ana sayfada "Hesabınızdan çıkış yaptınız" bildirimi gösterilir.
async function signOut() {
  try {
    await memberApi("logout");
  } finally {
    location.href = "/?signedout=1";
  }
}
function showSignedOutNotice() {
  const params = new URLSearchParams(window.location?.search || "");
  if (params.get("signedout") !== "1") return;
  params.delete("signedout");
  history.replaceState(history.state, "", location.pathname + (params.size ? "?" + params : "") + location.hash);
  const lastFocus = document.activeElement;
  const dialog = document.createElement("div");
  dialog.className = "notice-dialog";
  dialog.innerHTML = /* HTML */ `
    <div class="notice-dialog-panel" role="alertdialog" aria-modal="true" aria-labelledby="signed-out-text">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 11v6M12 7.5v.5" /></svg>
      <p id="signed-out-text">${t("You have signed out of your account.", "Hesabınızdan çıkış yaptınız.")}</p>
      <button class="button dark" type="button">${t("Ok", "Tamam")}</button>
    </div>
  `;
  const close = () => {
    dialog.remove();
    document.body.classList.remove("modal-open");
    document.removeEventListener("keydown", onKey);
    lastFocus?.focus?.();
  };
  const onKey = (e) => e.key === "Escape" && close();
  dialog.querySelector("button").addEventListener("click", close);
  dialog.addEventListener("click", (e) => e.target === dialog && close());
  document.addEventListener("keydown", onKey);
  document.body.append(dialog);
  document.body.classList.add("modal-open");
  dialog.querySelector("button").focus();
}
let headerBound = false;
function renderPageExtras() {
  renderCarousel();
  updateAccountLink();
  if (!headerBound) {
    headerBound = true;
    document.querySelectorAll(".signout-link").forEach((b) => b.addEventListener("click", signOut));
    showSignedOutNotice();
  }
  if (pageKind === "reset-password") bindReset();
  if (pageKind === "favorites") renderFavoritesPage();
  if (pageKind === "design-your-gift") renderGiftDesigner();
  if (pageKind === "cart") renderCartPage();
  if (pageKind === "product") renderProductPage();
  if (pageKind === "login" && !loginBound) bindLogin();
  if (pageKind === "member" && !memberBound) bindMemberAccount();
  if (pageKind === "order-tracking") renderOrderTracking();
}
// SİPARİŞ TAKİBİ: Oturumdaki üyenin siparişleri ve durumları (/api/orders/mine).
let orderTrackingLoaded = false;
async function renderOrderTracking() {
  const box = getElement("#order-tracking");
  if (!box || orderTrackingLoaded) return;
  if (!isMember()) {
    box.innerHTML = /* HTML */ `
      <div class="utility-card utility-center">
        <p><strong>${t("Sign in to see your orders", "Siparişlerinizi görmek için oturum açın")}</strong></p>
        <a class="button dark" href="/login?next=/order-tracking">${t("Sign in", "Oturum aç")}</a>
        <p class="small">${t("Ordered without an account? Contact us with your order number.", "Hesapsız mı sipariş verdiniz? Sipariş numaranızla bize ulaşın.")} <a href="/contact">${t("Contact", "İletişim")}</a></p>
      </div>
    `;
    return;
  }
  orderTrackingLoaded = true;
  box.innerHTML = `<p class="utility-empty">${t("Loading…", "Yükleniyor…")}</p>`;
  const STATUS = {
    new: ["Awaiting payment", "Ödeme bekleniyor"],
    confirmed: ["Paid · being prepared", "Ödendi · hazırlanıyor"],
    shipped: ["Shipped", "Kargoya verildi"],
    cancelled: ["Cancelled", "İptal edildi"],
  };
  try {
    const res = await fetch("/api/orders/mine", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const orders = data.orders || data || [];
    box.innerHTML = orders.length
      ? orders
          .map(
            (o) => /* HTML */ `
              <section class="order-card">
                <header>
                  <strong>${t("Order", "Sipariş")} #${o.id}</strong>
                  <span class="order-status is-${escapeHtml(o.status)}">${t(...(STATUS[o.status] || [o.status, o.status]))}</span>
                </header>
                <p class="small">${new Date(o.createdAt).toLocaleDateString(language === "tr" ? "tr-TR" : "en-GB")}${o.total > 0 ? " · " + formatPrice(o.total, o.currency) : ""}</p>
                <ul>${(o.items || []).map((x) => `<li>${escapeHtml(x.name)}${x.size ? " · " + escapeHtml(x.size) : ""} × ${x.qty}</li>`).join("")}</ul>
              </section>
            `,
          )
          .join("")
      : `<div class="utility-card utility-center"><p><strong>${t("You have no orders yet", "Henüz siparişiniz yok")}</strong></p><a class="button" href="/collections/all">${t("Discover the collection", "Koleksiyonu keşfedin")}</a></div>`;
  } catch {
    orderTrackingLoaded = false;
    box.innerHTML = `<p class="utility-empty">${t("Your orders could not be loaded. Please try again.", "Siparişleriniz yüklenemedi. Lütfen tekrar deneyin.")}</p>`;
  }
}
// Oturum açtıktan sonra dönülecek sayfa (ör. /login?next=/cart); yalnızca site içi adresler kabul edilir.
function safeNext() {
  const next = new URLSearchParams(window.location?.search || "").get("next") || "";
  return /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "";
}
// OTURUM AÇMA: "Oturum Aç" ve "Hesap Oluştur" sekmeleri; Google ile giriş ve şifremi unuttum.
const EMAIL_OK = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const passwordRules = (value) => ({
  length: value.length >= 7,
  upper: /[A-ZÇĞİÖŞÜ]/.test(value),
  digit: /\d/.test(value),
});
function bindLogin() {
  const signin = getElement("#signin-form");
  if (!signin) return;
  loginBound = true;
  const register = getElement("#register-form");
  const forgot = getElement("#forgot-form");
  const tabs = { signin: getElement("#tab-signin"), register: getElement("#tab-register") };
  const panels = { signin: getElement("#panel-signin"), register: getElement("#panel-register") };
  const params = new URLSearchParams(location.search);
  const goNext = () => (location.href = safeNext() || "/account");
  bindPasswordToggles(document);

  // Sekmeler: tıklama ve ok tuşlarıyla geçiş.
  const showTab = (name, focus) => {
    for (const key of Object.keys(tabs)) {
      const active = key === name;
      tabs[key].setAttribute("aria-selected", String(active));
      tabs[key].tabIndex = active ? 0 : -1;
      panels[key].hidden = !active;
    }
    if (name === "signin") showStep(signin);
    if (focus) tabs[name].focus();
  };
  for (const [name, tab] of Object.entries(tabs)) {
    tab.addEventListener("click", () => showTab(name));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") showTab(name === "signin" ? "register" : "signin", true);
    });
  }
  // Oturum Aç sekmesi içindeki adımlar: şifre ile giriş, şifremi unuttum.
  const showStep = (form) => {
    for (const el of [signin, forgot]) el.hidden = el !== form;
    form.querySelectorAll(".login-error").forEach((box) => (box.hidden = true));
  };
  const currentEmail = () =>
    [getElement("#signin-email"), getElement("#forgot-email")]
      .map((input) => input.value.trim())
      .find(Boolean) || "";
  const withBusy = async (button, work) => {
    button.disabled = true;
    try {
      await work();
    } finally {
      button.disabled = false;
    }
  };
  const genericError = (box) => showError(box, "Something went wrong. Please try again.", "Bir sorun oluştu. Lütfen tekrar deneyin.");

  // Google: ayarlı değilse yayındaki sitede düğme gizlenir; yerelde tıklanınca açıklama gösterilir.
  const googleError = getElement("#google-error");
  const googleState = params.get("google");
  if (googleState === "failed")
    showError(googleError, "Google sign-in could not be completed. Please try again.", "Google ile giriş tamamlanamadı. Lütfen tekrar deneyin.");
  if (googleState === "unavailable")
    showError(googleError, "Google sign-in is not set up yet.", "Google ile giriş henüz ayarlanmadı.");
  const next = safeNext();
  document.querySelectorAll(".google-button").forEach((link) => {
    if (next) link.href = "/api/members/google/start?next=" + encodeURIComponent(next);
  });
  memberApi("config", "GET")
    .then((config) => {
      if (!config.google && !["localhost", "127.0.0.1"].includes(location.hostname))
        document.querySelectorAll(".google-button, .auth-divider").forEach((el) => (el.hidden = true));
    })
    .catch(() => {});

  // 1) E-posta + şifre ile oturum açma.
  signin.addEventListener("submit", (e) => {
    e.preventDefault();
    const error = getElement("#signin-error");
    error.hidden = true;
    const email = getElement("#signin-email").value.trim();
    const password = getElement("#signin-password").value;
    if (!EMAIL_OK(email)) return showError(error, "Please enter a valid email address.", "Lütfen geçerli bir e-posta adresi girin.");
    if (!password) return showError(error, "Please enter your password.", "Lütfen şifrenizi girin.");
    withBusy(signin.querySelector("button[type=submit]"), async () => {
      try {
        await memberApi("login", "POST", { email, password, remember: getElement("#signin-remember").checked });
        goNext();
      } catch (err) {
        if (err.status === 401) showError(error, "Incorrect email address or password.", "E-posta adresi veya şifre hatalı.");
        else genericError(error);
      }
    });
  });

  // 3) Şifremi unuttum.
  getElement("#forgot-link").addEventListener("click", () => {
    getElement("#forgot-email").value = currentEmail();
    getElement("#forgot-sent").hidden = true;
    forgot.querySelector("button[type=submit]").hidden = false;
    showStep(forgot);
    getElement("#forgot-email").focus();
  });
  forgot.addEventListener("submit", (e) => {
    e.preventDefault();
    const error = getElement("#forgot-error");
    const sent = getElement("#forgot-sent");
    const address = getElement("#forgot-email").value.trim();
    error.hidden = true;
    if (!EMAIL_OK(address)) return showError(error, "Please enter a valid email address.", "Lütfen geçerli bir e-posta adresi girin.");
    const button = forgot.querySelector("button[type=submit]");
    withBusy(button, async () => {
      try {
        await memberApi("password/forgot", "POST", { email: address, language });
        sent.textContent = t(
          "If an account exists for " + address + ", we have sent a link to reset your password. Please check your inbox.",
          address + " adresine ait bir hesap varsa şifre yenileme bağlantısını gönderdik. Lütfen gelen kutunuzu kontrol edin.",
        );
        sent.hidden = false;
        button.hidden = true;
      } catch {
        genericError(error);
      }
    });
  });
  document.querySelectorAll(".register-back").forEach((back) =>
    back.addEventListener("click", () => {
      getElement("#signin-email").value = currentEmail();
      showStep(signin);
      getElement("#signin-password").focus();
    }),
  );

  // 4) Hesap oluştur: şifre kuralları yazarken işaretlenir.
  const rules = getElement("#password-rules");
  getElement("#register-password").addEventListener("input", (e) => {
    const state = passwordRules(e.target.value);
    rules.querySelectorAll("[data-rule]").forEach((li) => li.classList.toggle("ok", state[li.dataset.rule]));
  });
  register.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = getElement("#register-email").value.trim();
    const password = getElement("#register-password").value;
    const error = getElement("#register-error");
    error.hidden = true;
    if (!EMAIL_OK(email)) return showError(error, "Please enter a valid email address.", "Lütfen geçerli bir e-posta adresi girin.");
    if (!Object.values(passwordRules(password)).every(Boolean))
      return showError(
        error,
        "Your password must be at least 7 characters and contain an uppercase letter and a number.",
        "Şifreniz en az 7 karakter olmalı, büyük harf ve rakam içermelidir.",
      );
    withBusy(register.querySelector("button[type=submit]"), async () => {
      try {
        const { emailSent } = await memberApi("register", "POST", {
          email,
          password,
          newsletter: getElement("#register-newsletter").checked,
          language,
        });
        // Üyelik oluştu: Hesabım sayfasında karşılama penceresi açılır.
        location.href = "/account?welcome=1" + (emailSent ? "&mail=1" : "");
      } catch (err) {
        if (err.status === 409) {
          showError(error, "An account with this email already exists. Please sign in.", "Bu e-posta adresiyle zaten bir hesap var. Lütfen oturum açın.");
          getElement("#signin-email").value = email;
        } else genericError(error);
      }
    });
  });

  // Alt bilgideki "Kayıt" bağlantısı (/login?tab=register) doğrudan Hesap Oluştur sekmesini açar.
  if (params.get("tab") === "register") showTab("register");
}
// YENİ ŞİFRE: E-postadaki bağlantıdan gelen belirteçle şifre yenilenir, ardından Hesabım'a geçilir.
let resetBound = false;
function bindReset() {
  const form = getElement("#reset-form");
  if (!form || resetBound) return;
  resetBound = true;
  const token = new URLSearchParams(location.search).get("token") || "";
  // Belirteç adres çubuğunda ve geçmişte kalmasın.
  history.replaceState(null, "", "/reset-password");
  const invalid = () => {
    form.hidden = true;
    getElement("#reset-invalid").hidden = false;
  };
  if (!/^[a-f0-9]{64}$/.test(token)) return invalid();
  bindPasswordToggles(form);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = getElement("#reset-password").value;
    const error = getElement("#reset-error");
    error.hidden = true;
    if (password.length < 7 || !/[A-ZÇĞİÖŞÜ]/.test(password) || !/\d/.test(password))
      return showError(
        error,
        "Your password must be at least 7 characters and contain an uppercase letter and a number.",
        "Şifreniz en az 7 karakter olmalı, büyük harf ve rakam içermelidir.",
      );
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      await memberApi("password/reset", "POST", { token, password });
      location.href = "/account";
    } catch (err) {
      button.disabled = false;
      if (err.status === 410) invalid();
      else showError(error, "Something went wrong. Please try again.", "Bir sorun oluştu. Lütfen tekrar deneyin.");
    }
  });
}
// HESABIM: Profil kartı ve iki adımlı karşılama penceresi (Bilgileriniz → İlgi alanları).
function bindMemberAccount() {
  const overview = getElement("#member-overview");
  const modal = getElement("#onboarding");
  if (!overview || !modal) return;
  memberBound = true;
  let member = {};
  try {
    member = JSON.parse(overview.dataset.member || "{}");
  } catch {}
  const details = getElement("#onboarding-details");
  const interests = getElement("#onboarding-interests");
  const dot1 = getElement("#step-dot-1");
  const dot2 = getElement("#step-dot-2");
  let lastFocus = null;
  const showStep = (step) => {
    details.hidden = step !== 1;
    interests.hidden = step !== 2;
    dot1.classList.toggle("is-current", step === 1);
    dot1.classList.toggle("is-done", step === 2);
    dot2.classList.toggle("is-current", step === 2);
    modal.querySelectorAll(".login-error").forEach((box) => (box.hidden = true));
    (step === 1 ? getElement("#ob-first") : interests.querySelector("button")).focus();
  };
  const open = () => {
    lastFocus = document.activeElement;
    for (const radio of details.querySelectorAll('[name="title"]')) radio.checked = radio.value === member.title;
    getElement("#ob-first").value = member.firstName || "";
    getElement("#ob-last").value = member.lastName || "";
    getElement("#ob-phone").value = member.phone || "";
    getElement("#ob-birth").value = member.birthDate || "";
    getElement("#ob-birth").max = new Date().toISOString().slice(0, 10);
    for (const chip of interests.querySelectorAll("[data-interest]"))
      chip.classList.toggle("is-selected", (member.interests || []).includes(chip.dataset.interest));
    modal.hidden = false;
    document.body.classList.add("modal-open");
    showStep(1);
  };
  const close = () => {
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    lastFocus?.focus?.();
  };
  // Pencere bittiğinde Hesabım sayfası güncel profil oranıyla yeniden yüklenir.
  const finish = () => location.replace("/account");
  const params = new URLSearchParams(location.search);
  if (params.get("welcome") === "1") {
    if (params.get("mail") === "1") {
      const note = getElement("#onboarding-note");
      note.textContent = t(
        "Welcome to the Club! We have sent a confirmation to " + member.email + ".",
        "Club’a hoş geldiniz! Üyelik onayınızı " + member.email + " adresine gönderdik.",
      );
      note.hidden = false;
    }
    history.replaceState(null, "", "/account");
    open();
  }
  getElement("#complete-profile")?.addEventListener("click", open);
  getElement("#onboarding-close").addEventListener("click", close);
  modal.addEventListener("click", (e) => e.target === modal && close());
  document.addEventListener("keydown", (e) => e.key === "Escape" && !modal.hidden && close());
  getElement("#profile-card-close")?.addEventListener("click", () => (getElement("#profile-card").hidden = true));
  details.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(details));
    const button = details.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      member = await memberApi("me", "PATCH", {
        title: data.title || "",
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        birthDate: data.birthDate,
      });
      showStep(2);
    } catch (err) {
      showError(getElement("#onboarding-error"), "Please check your details and try again.", err.message);
    } finally {
      button.disabled = false;
    }
  });
  interests.querySelectorAll("[data-interest]").forEach((chip) =>
    chip.addEventListener("click", async () => {
      chip.classList.add("is-selected");
      try {
        await memberApi("me", "PATCH", {
          interests: [...new Set([...(member.interests || []), chip.dataset.interest])],
        });
        finish();
      } catch {
        chip.classList.remove("is-selected");
        showError(getElement("#interests-error"), "Something went wrong. Please try again.", "Bir sorun oluştu. Lütfen tekrar deneyin.");
      }
    }),
  );
  modal.querySelectorAll("[data-skip]").forEach((skip) =>
    skip.addEventListener("click", () => (skip.dataset.skip === "details" ? showStep(2) : finish())),
  );
  getElement("#member-logout").addEventListener("click", signOut);
}
// #endregion
// #region 4.7 Ana sayfa bölümleri ve kayan şeritler
// ANA SAYFA BÖLÜMLERİ: İlk inişte yavaş belirme ve "Saf Zarafet" kaydırmalı bölümü.
// Belirme, sayfa her yüklendiğinde bir kez çalışır; yukarı-aşağı kaydırınca tekrarlanmaz.
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (typeof IntersectionObserver === "undefined" || !items.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("reveal-ready");
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }),
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );
  items.forEach((item) => observer.observe(item));
}
// "Kapadokya'dan ilham" bölümündeki fotoğraflar sırayla değişir. Süre milisaniyedir (2000 = 2 saniye).
// Ana sayfadaki Zultanite kartı da aynı şekilde döner; süresi kartın data-interval değerindedir.
const FEATURE_SLIDE_MS = 2000;
function startFeatureSlides() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const box of document.querySelectorAll(".feature-slides, .tile-slides")) {
    const slides = [...box.querySelectorAll("img")];
    if (slides.length < 2) continue;
    let current = 0;
    setInterval(() => {
      const next = (current + 1) % slides.length;
      // Sıradaki fotoğraf henüz inmediyse boş alan göstermemek için beklenir.
      if (!slides[next].complete || !slides[next].naturalWidth) return;
      // Yeni fotoğraf eskisinin üstünde yavaşça belirir; arada boşluk ya da kararma olmaz.
      slides.forEach((img) => img != slides[current] && img.classList.remove("is-prev", "is-active"));
      slides[current].classList.replace("is-active", "is-prev");
      // Sıradaki fotoğraf görünmez halden başlar (geçiş anlık sıfırlanır), sonra yavaşça belirir.
      const img = slides[next];
      img.style.transition = "none";
      void img.offsetWidth;
      img.style.transition = "";
      img.classList.add("is-active");
      current = next;
    }, Number(box.dataset.interval) || FEATURE_SLIDE_MS);
  }
}
// Kayan ürün şeritleri: "Saf Zarafet" en yeni ürünler, "Değerini Taşı" erkek ürünleri.
const carouselCard = (p) => /* HTML */ `
  <article class="carousel-card" data-cat="${escapeHtml(p.category || "")}">
    <a href="/products/${p.id}">
      <span class="carousel-image "><img src="${escapeHtml(sizedImage(p.image))}" alt="${escapeHtml(pName(p))}" loading="lazy" onload="fitCarouselImage(this)" />${hoverImage(p)}</span>
      <strong translate="no">${escapeHtml(pName(p))}</strong>
      <span class="meta">${escapeHtml(cardMeta(p))}</span>
      <span class="price">${productPrice(p)}</span>
    </a>
  </article>
`;
// ŞERİT UYUMU (Saf Zarafet / Son Gezinenler): kolye dışındaki ürünlerde takının fotoğraftaki gerçek sınırı
// okunur ve takı kutunun ortasında, kutunun %66'sı kadar yer kaplayacak şekilde büyütülür/küçültülür.
// Böylece küpe, yüzük ve bileklik yan yana aynı büyüklükte görünür. Fotoğraf dosyasına dokunulmaz; kolyeler
// kendi kolye çizgisi kuralıyla (zincir üstte, kolye ucu %78'de) olduğu gibi kalır.
const CAROUSEL_FILL = 0.66;
function fitCarouselImage(img) {
  try {
    const card = img.closest(".carousel-card");
    if (!card || !img.closest(".pure-carousel") || card.dataset.cat === "Necklaces") return;
    const src = img.getAttribute("src") || "";
    // Beyaz zeminli olmayan yüzük fotoğrafları kendi %70 kutu ayarıyla kalır.
    if (src.includes("-ring-") && !src.includes("-white.")) return;
    const N = 160,
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // Kutudaki görünümün aynısı (kare kutu, object-fit: cover).
    const iw = img.naturalWidth,
      ih = img.naturalHeight,
      k = Math.max(N / iw, N / ih);
    ctx.drawImage(img, (N - iw * k) / 2, (N - ih * k) / 2, iw * k, ih * k);
    const d = ctx.getImageData(0, 0, N, N).data;
    // Zemin rengi köşelerden okunur; ondan belirgin ayrılan pikseller takıdır.
    const corner = [0, N - 1, N * (N - 1), N * N - 1].map((i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    const bg = [0, 1, 2].map((c) => corner.reduce((a, x) => a + x[c], 0) / 4);
    let x0 = N, y0 = N, x1 = -1, y1 = -1;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        if (Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2])) > 28) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    if (x1 < 0) return;
    const w = (x1 - x0 + 1) / N,
      h = (y1 - y0 + 1) / N,
      s = Math.min(1.8, CAROUSEL_FILL / Math.max(w, h)),
      cx = (x0 + x1 + 1) / 2 / N,
      cy = (y0 + y1 + 1) / 2 / N;
    img.style.setProperty("--fit-s", s.toFixed(3));
    img.style.setProperty("--fit-x", (-(cx - 0.5) * s * 100).toFixed(2) + "%");
    img.style.setProperty("--fit-y", (-(cy - 0.5) * s * 100).toFixed(2) + "%");
    img.classList.add("is-fitted");
  } catch {
    /* okunamayan fotoğraf olduğu gibi kalır */
  }
}
if (typeof window !== "undefined") window.fitCarouselImage = fitCarouselImage;
// SAF ZARAFET seçkisi: önce 4 seçili kolye, sonra 4 yüzük, sonra 4 küpe (her grupta en yeni, farklı modeller).
// Son Gezinenler boşken bu ürünler tekrar edilmez.
const ELEGANCE_GROUPS = [["Necklaces", 4], ["Rings", 4], ["Earrings", 4]];
// Kolyeler elle seçilir (farklı tarzlarda en çarpıcı modeller); listede olmayan ya da bulunamayan yerine en yeniler gelir.
const ELEGANCE_NECKLACES = [442, 450, 313, 246];
function elegancePicks() {
  // Beyaz zeminli ürün fotoğrafı olmayanlar (karanlık atmosfer fotoğrafları) şeride alınmaz.
  const lifestyle = new Set(["ring.jpg", "hero.jpg", "earrings.jpg", "necklace.jpg"]);
  // Aynı modelin renk seçenekleri art arda gelmesin: her havuzda farklı modeller önce sıralanır.
  const spread = (pool) => {
    const groups = new Map();
    for (const p of pool) {
      const key = (p.nameTr || p.name).split("·")[0].trim();
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    const lists = [...groups.values()],
      out = [];
    for (let i = 0; out.length < pool.length; i++) for (const g of lists) if (g[i]) out.push(g[i]);
    return out;
  };
  const picks = ELEGANCE_GROUPS.flatMap(([c, n]) => {
    const pool = spread(products.filter((p) => p.category === c && p.series !== "men" && !lifestyle.has(String(p.image).split("/").pop())));
    if (c !== "Necklaces") return pool.slice(0, n);
    const chosen = ELEGANCE_NECKLACES.map((id) => pool.find((p) => p.id === id)).filter(Boolean);
    return [...chosen, ...pool.filter((p) => !chosen.includes(p))].slice(0, n);
  });
  return picks.length ? picks : products.slice(0, 12);
}
function renderCarousel() {
  if (pageKind !== "home") return;
  const track = getElement("#carousel-track");
  if (track) track.innerHTML = elegancePicks().map(carouselCard).join("");
  renderRecentStrip();
  const men = getElement("#men-carousel-track");
  if (men) {
    const picks = products.filter((p) => p.series === "men").slice(0, 12);
    men.innerHTML = picks.length
      ? picks.map(carouselCard).join("")
      : `<p class="carousel-empty">${t("Our men's collection is coming soon.", "Erkek koleksiyonumuz çok yakında burada.")}</p>`;
  }
  updateCarouselButtons();
  updateCarouselButtons("men-carousel-track");
  updateCarouselButtons("category-slider-track");
}
function updateCarouselButtons(id = "carousel-track") {
  const track = getElement("#" + id);
  const shell = track?.closest?.(".carousel-shell");
  const prev = shell?.querySelector(".carousel-btn.prev"),
    next = shell?.querySelector(".carousel-btn.next");
  if (!track || !prev || !next) return;
  prev.hidden = track.scrollLeft <= 4;
  next.hidden = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
}
const carouselFrames = {};
function slideCarousel(direction, id = "carousel-track") {
  const track = getElement("#" + id);
  if (!track) return;
  cancelAnimationFrame(carouselFrames[id]);
  // Kaydırma süresi (ms). Daha yavaş geçiş için büyütün.
  const duration = 1600;
  // Kart hizalama (scroll-snap) animasyon sırasında kapatılır; açık kalırsa kaydırma sıçrar.
  track.style.scrollSnapType = "none";
  const start = track.scrollLeft,
    max = track.scrollWidth - track.clientWidth,
    // data-step="full": her tıklamada tam bir kayış (ana sayfadaki üst görsel); diğerlerinde ekranın %80'i.
    stride = track.dataset?.step === "full" ? track.clientWidth : track.clientWidth * 0.8,
    target = Math.max(0, Math.min(max, Math.round((start + direction * stride) / stride) * stride)),
    began = performance.now();
  // Yumuşak başlayıp yumuşak duran eğri.
  const ease = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
  const step = (now) => {
    const progress = Math.min(1, (now - began) / duration);
    track.scrollLeft = start + (target - start) * ease(progress);
    if (progress < 1) carouselFrames[id] = requestAnimationFrame(step);
    else track.style.scrollSnapType = "";
  };
  carouselFrames[id] = requestAnimationFrame(step);
}
for (const id of ["carousel-track", "men-carousel-track", "recent-track", "category-slider-track"])
  getElement("#" + id)?.addEventListener("scroll", () => updateCarouselButtons(id), { passive: true });
// Üst kayan görselin noktaları: hangi kayıştaysa o nokta koyu olur; tıklanınca o kayışa gider.
function goToSlide(id, index) {
  const track = getElement("#" + id);
  if (!track) return;
  const current = Math.round(track.scrollLeft / track.clientWidth);
  if (index !== current) slideCarousel(index - current, id);
}
getElement("#category-slider-track")?.addEventListener(
  "scroll",
  (e) => {
    const track = e.currentTarget,
      index = Math.round(track.scrollLeft / track.clientWidth);
    document
      .querySelectorAll?.("#category-slider-dots button")
      .forEach((dot, i) => dot.classList.toggle("active", i === index));
  },
  { passive: true },
);
document.addEventListener("keydown", (e) => e.key === "Escape" && closeSearchOverlay());
// #endregion
// #region 4.8 Son gezinenler ve Size Özel
// SON GEZİNENLER VE "SİZE ÖZEL" PENCERESİ
// Ziyaretçinin baktığı ürünler yalnızca kendi tarayıcısında saklanır (en fazla 12).
const RECENT_KEY = "kibele-recent";
let recentIds = stored(RECENT_KEY, []);
if (!Array.isArray(recentIds)) recentIds = [];
const recentProducts = () => recentIds.map((id) => products.find((p) => p.id === id)).filter(Boolean);
function rememberView(id) {
  recentIds = [id, ...recentIds.filter((x) => x !== id)].slice(0, 12);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
  } catch {}
  renderRecentStrip();
  if (picksTab) showPicks(picksTab);
}
// Ana sayfadaki "Son Gezinenler" şeridi. Henüz ürüne bakılmadıysa yeni gelen ürünler gösterilir.
function renderRecentStrip() {
  const track = getElement("#recent-track"),
    note = getElement("#recent-note");
  if (!track || pageKind !== "home") return;
  const list = recentProducts();
  if (note) {
    note.hidden = list.length > 0;
    note.textContent = t(
      "You haven't viewed any pieces yet. Here are our newest arrivals.",
      "Henüz bir ürüne bakmadınız. Yeni gelen ürünlerimize göz atın.",
    );
  }
  const shown = new Set(elegancePicks().map((p) => p.id));
  const fresh = products.filter((p) => !shown.has(p.id)).slice(0, 10);
  track.innerHTML = (list.length ? list : fresh.length ? fresh : products.slice(0, 10)).map(carouselCard).join("");
  updateCarouselButtons("recent-track");
}
// Size Özel: baktığı ve beğendiği ürünlerin kategorilerinden, henüz bakmadığı ürünler.
function forYouProducts() {
  const seen = new Set(recentIds);
  const liked = recentProducts().concat(products.filter((p) => favorites.includes(p.id)));
  const categories = new Set(liked.map((p) => p.category));
  const pool = products.filter((p) => !seen.has(p.id) && p.stock !== 0);
  const matched = pool.filter((p) => categories.has(p.category));
  return (matched.length ? matched : pool).slice(0, 8);
}
// Alternatifler: son bakılan ürünle aynı kategoride; aynı taş ya da kaplama önce gelir.
function alternativeProducts() {
  const last = recentProducts()[0];
  if (!last) return [];
  const score = (p) => (p.stone && p.stone === last.stone ? 2 : 0) + (p.plating === last.plating ? 1 : 0);
  return products
    .filter((p) => p.id !== last.id && p.category === last.category)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 8);
}
let picksTab = "";
function showPicks(tab) {
  const grid = getElement("#picks-grid");
  if (!grid) return;
  picksTab = tab;
  const list = tab === "recent" ? recentProducts() : tab === "alternatives" ? alternativeProducts() : forYouProducts();
  const empty =
    tab === "recent"
      ? t("Pieces you look at will appear here.", "Baktığınız ürünler burada görünür.")
      : t("Look at a piece and similar ones will appear here.", "Bir ürüne baktığınızda benzerleri burada görünür.");
  grid.innerHTML = list.length
    ? list
        .map(
          (p) => /* HTML */ `
            <a class="picks-card" href="/products/${p.id}">
              <span class="picks-image"><img src="${escapeHtml(sizedImage(p.image))}" alt="${escapeHtml(pName(p))}" loading="lazy" /></span>
              <strong translate="no">${escapeHtml(pName(p))}</strong>
              <span class="price">${productPrice(p)}</span>
            </a>
          `,
        )
        .join("")
    : `<p class="picks-empty">${empty}</p>`;
  grid.scrollTop = 0;
  document.querySelectorAll?.(".picks-tabs [data-picks]").forEach((b) => {
    b.classList.toggle("active", b.dataset.picks === tab);
    b.setAttribute("aria-selected", String(b.dataset.picks === tab));
  });
}
function openPicks() {
  const panel = getElement("#picks-panel");
  if (!panel) return;
  panel.hidden = false;
  showPicks(picksTab || (recentIds.length ? "recent" : "foryou"));
  requestAnimationFrame(() => panel.classList.add("is-open"));
  panel.querySelector(".picks-close")?.focus();
}
function closePicks() {
  const panel = getElement("#picks-panel");
  if (!panel || panel.hidden) return;
  panel.classList.remove("is-open");
  panel.hidden = true;
}
document.addEventListener("keydown", (e) => e.key === "Escape" && closePicks());
// #endregion
// #region 4.9 Hediyeni Tasarla (uç kutusu, KİBELE kutusundaki kolye, fiyat hesabı)
const giftCharm = (id) => GIFT_CHARMS.find((c) => c.id === id);
const charmImage = (c) => c.image + "?v=3"; // gölgesiz kesim sürümü
const charmName = (c) => t(c.en, c.tr);
const giftLengthScale = () => PRODUCTS_CONFIG.chain.lengths.find((l) => l.cm === giftLength)?.scale || 1;
function renderGiftDesigner() {
  if (!getElement("#gd-slots")) return;
  getElement("#gd-chain-photo").src = PRODUCTS_CONFIG.chain.image;
  getElement("#gd-message").placeholder = t("A few words for them…", "Ona birkaç söz…");
  renderGiftSlots();
  renderGiftBox();
}
// Vitrin bölmeleri (uçlar sırayla; kalan bölmeler boş kadife kalır).
function renderGiftSlots() {
  const list = GIFT_CHARMS;
  getElement("#gd-slots").innerHTML =
    list
      .map(
        (c) => /* HTML */ `
        <button type="button" class="gd-slot" data-charm="${c.id}" onclick="giftSlotClick(${c.id})" onpointerdown="startGiftDrag(event, ${c.id})"
          aria-label="${escapeHtml(charmName(c))}" title="${escapeHtml(charmName(c))}">
          <img src="${charmImage(c)}" alt="" loading="lazy" draggable="false" />
          <span class="gd-slot-check" aria-hidden="true">✓</span>
        </button>
      `,
      )
      .join("") + '<span class="gd-slot is-empty" aria-hidden="true"></span>'.repeat(Math.max(0, GIFT_SLOTS - list.length));
  updateGiftSlots();
}
// Zincirdeki uçların bölmeleri altın çerçeveyle işaretlenir (bölmeler yeniden çizilmez; sürükleme bozulmaz).
function updateGiftSlots() {
  document.querySelectorAll(".gd-slot[data-charm]").forEach((b) => {
    const on = giftPicks.some((x) => x.id === +b.dataset.charm);
    b.classList.toggle("is-picked", on);
    b.setAttribute("aria-pressed", on);
  });
}
function giftSetLength(cm) {
  giftLength = cm;
  renderGiftBox();
}
function giftSetMetal(key) {
  giftMetal = key;
  renderGiftBox();
}
// Sayaç: eski değerden yenisine akıcı sayar.
function animateGiftNumber(el, to, format = (n) => String(Math.round(n))) {
  if (!el) return;
  const from = +el.dataset.value || 0;
  el.dataset.value = to;
  const t0 = performance.now(), dur = 650;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3;
    el.textContent = format(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Zincir çizgisi üzerindeki nokta ve yön (s: 0–1, zincir boyunca uzunluğa göre).
let giftChainLengths = null;
function giftCurvePoint(s) {
  const P = GIFT_CHAIN_PTS;
  if (!giftChainLengths) {
    giftChainLengths = [0];
    for (let i = 1; i < P.length; i++) giftChainLengths.push(giftChainLengths[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  }
  const L = giftChainLengths, want = Math.max(0, Math.min(1, s)) * L.at(-1);
  let i = 1;
  while (i < L.length - 1 && L[i] < want) i++;
  const k = (want - L[i - 1]) / (L[i] - L[i - 1] || 1);
  const [ax, ay] = P[i - 1], [bx, by] = P[i];
  return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, angle: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI };
}
// Kurdele çözülür, kapak açılır; uç kutusundan seçim yapılınca kutu kendiliğinden açılır.
function openGiftBox() {
  const stage = getElement("#gd-stage");
  if (!stage || giftBoxOpen) return;
  giftBoxOpen = true;
  getElement("#gd")?.classList.add("is-open", "is-studio");
  stage.classList.add("is-untie");
  setTimeout(() => (stage.classList.add("is-open"), renderGiftBox()), 650);
  getElement("#gd-lid")?.setAttribute("tabindex", "-1");
}
// KAPAĞI KAPAT: Kapak geri iner, kurdele yeniden bağlanır; hediye hazır olunca "Sepete ekle" öne çıkar.
function closeGiftBox(silent = false) {
  const stage = getElement("#gd-stage");
  if (!stage || !giftBoxOpen || stage.classList.contains("is-closing")) return;
  stage.classList.add("is-closing");
  getElement("#gd")?.classList.remove("is-open");
  setTimeout(() => {
    stage.classList.remove("is-open", "is-closing");
    setTimeout(() => stage.classList.remove("is-untie"), 80);
    giftBoxOpen = false;
    getElement("#gd-lid")?.removeAttribute("tabindex");
    if (giftPicks.length && !silent) {
      showToast(t("Your gift is ready — add it to your bag.", "Hediyeniz hazır, sepete ekleyebilirsiniz."));
      getElement("#gd-add")?.classList.add("is-ready");
      setTimeout(() => getElement("#gd-add")?.classList.remove("is-ready"), 2600);
    }
    renderGiftBox();
  }, 1000);
}
// Uçlar zincirde s konumunda (0–1) durur; birbirine en az GIFT_GAP uzaklıkta, zincirin görünen alt kısmında.
const GIFT_GAP = 0.075, GIFT_S_MIN = 0.24, GIFT_S_MAX = 0.76;
let giftKey = 0, giftSwing = null, giftSuppressClick = false, giftDrag = null;
function settleGiftPicks(fixedKey) {
  giftPicks.sort((a, b) => a.s - b.s || (a.key === fixedKey ? -1 : 1));
  for (let i = 1; i < giftPicks.length; i++) giftPicks[i].s = Math.max(giftPicks[i].s, giftPicks[i - 1].s + GIFT_GAP);
  const over = (giftPicks.at(-1)?.s || 0) - GIFT_S_MAX;
  if (over > 0) giftPicks.forEach((x) => (x.s -= over));
  for (let i = giftPicks.length - 2; i >= 0; i--) giftPicks[i].s = Math.min(giftPicks[i].s, giftPicks[i + 1].s - GIFT_GAP);
  const under = GIFT_S_MIN - (giftPicks[0]?.s ?? GIFT_S_MIN);
  if (under > 0) giftPicks.forEach((x) => (x.s += under));
}
// Dokunarak eklenen uç, ortaya en yakın boş yere takılır.
function freeGiftSpot() {
  let best = 0.5, bestGap = -1;
  for (let s = GIFT_S_MIN; s <= GIFT_S_MAX + 1e-6; s += 0.01) {
    const gap = Math.min(1, ...giftPicks.map((x) => Math.abs(x.s - s)));
    if (gap > bestGap + 1e-6 || (Math.abs(gap - bestGap) < 1e-6 && Math.abs(s - 0.5) < Math.abs(best - 0.5))) (best = s), (bestGap = gap);
  }
  return best;
}
// Zincirin ekrandaki yeri: çizim birimi (400×360) ↔ ekran noktası.
const giftChainRect = () => getElement("#gd-chain").getBoundingClientRect();
function giftScreenPoint(s) {
  const r = giftChainRect(), p = giftCurvePoint(s);
  return { x: r.left + (p.x / 400) * r.width, y: r.top + (p.y / 360) * r.height };
}
function nearestGiftS(x, y) {
  const r = giftChainRect(), ux = ((x - r.left) / r.width) * 400, uy = ((y - r.top) / r.height) * 360;
  let best = 0.5, d = Infinity;
  for (let s = GIFT_S_MIN; s <= GIFT_S_MAX + 1e-9; s += 0.005) {
    const p = giftCurvePoint(s), dd = (p.x - ux) ** 2 + (p.y - uy) ** 2;
    if (dd < d) (d = dd), (best = s);
  }
  return best;
}
function renderGiftBox() {
  const hung = getElement("#gd-hung");
  if (!hung) return;
  getElement("#gd-lid")?.setAttribute("aria-label", t("Open the gift box", "Hediye kutusunu aç"));
  const picks = giftPicks.map((x) => ({ ...x, c: giftCharm(x.id) })).filter((x) => x.c);
  const n = picks.length, k = giftLengthScale();
  const wrap = getElement("#gd-chainwrap");
  wrap.style.transform = `scaleY(${k})`;
  wrap.dataset.metal = giftMetal;
  hung.innerHTML = picks
    .map(({ c, s, key }) => {
      const pt = giftCurvePoint(s);
      const swing = giftSwing?.key === key;
      const style = `--top:${c.top}%;left:${((pt.x / 400) * 100).toFixed(2)}%;top:${((pt.y / 360) * 100 * k).toFixed(2)}%;--tilt:0deg;--amp:${swing ? giftSwing.amp.toFixed(1) : 0}deg;--d:${-(key % 5) * 0.9}s`;
      return /* HTML */ `
        <button type="button" class="gd-charm${swing ? " is-swing" : ""}" style="${style}" onclick="giftCharmClick(${key})" onpointerdown="startGiftDrag(event, ${c.id}, ${key})"
          aria-label="${escapeHtml(t("Remove", "Çıkar") + ": " + charmName(c))}" title="${escapeHtml(t("Drag along the chain or out of the box", "Zincir üzerinde kaydırın ya da kutudan dışarı sürükleyin"))}">
          <span class="gd-jump" aria-hidden="true"></span>
          <img src="${charmImage(c)}" alt="" draggable="false" />
        </button>
      `;
    })
    .join("");
  giftSwing = null;
  getElement("#gd-empty").hidden = n > 0;
  getElement("#gd-lines").innerHTML = n
    ? picks.map(({ c }) => `<li><span translate="no">${escapeHtml(charmName(c))}</span><b>${c.price > 0 && !HIDE_PRICES ? formatPrice(c.price, "TRY") : "✓"}</b></li>`).join("")
    : `<li class="gd-none">${t("No pendants yet", "Henüz uç eklenmedi")}</li>`;
  // Fiyatı olmayan uç varsa (ya da fiyatlar gizliyse) toplam yerine "yakında" yazılır.
  const priced = n > 0 && !HIDE_PRICES && picks.every(({ c }) => c.price > 0);
  animateGiftNumber(getElement("#gd-count"), n);
  const total = getElement("#gd-total");
  if (priced) animateGiftNumber(total, picks.reduce((sum, { c }) => sum + c.price, 0), (v) => formatPrice(Math.round(v), "TRY"));
  else (total.textContent = n ? t("Price soon", "Fiyat yakında") : "—"), (total.dataset.value = 0);
  getElement("#gd-note").hidden = priced;
  const metal = PRODUCTS_CONFIG.chain.metals.find((m) => m.key === giftMetal);
  getElement("#gd-chainline").textContent = t("Chain", "Zincir") + `: ${giftLength} cm · ${t(metal.en, metal.tr)}`;
  getElement("#gd-lengths").innerHTML = PRODUCTS_CONFIG.chain.lengths
    .map((l) => `<button type="button" class="${l.cm === giftLength ? "is-active" : ""}" onclick="giftSetLength(${l.cm})" aria-pressed="${l.cm === giftLength}">${l.cm} cm</button>`)
    .join("");
  getElement("#gd-metals").innerHTML = PRODUCTS_CONFIG.chain.metals
    .map((m) => `<button type="button" class="is-${m.key}${m.key === giftMetal ? " is-active" : ""}" onclick="giftSetMetal('${m.key}')" aria-pressed="${m.key === giftMetal}"><i></i>${escapeHtml(t(m.en, m.tr))}</button>`)
    .join("");
  getElement("#gd-add").disabled = !n;
  const close = getElement("#gd-close");
  if (close) close.disabled = !giftBoxOpen;
  updateGiftSlots();
}
function giftFull() {
  if (giftPicks.length < GIFT_MAX) return false;
  showToast(t(`Up to ${GIFT_MAX} pendants per necklace.`, `Bir kolyeye en çok ${GIFT_MAX} uç takılır.`));
  return true;
}
function addGiftCharm(id, s, amp = 9) {
  if (giftFull()) return;
  const key = ++giftKey;
  giftPicks.push({ id, s: s ?? freeGiftSpot(), key });
  settleGiftPicks(key);
  giftSwing = { key, amp };
  if (!giftBoxOpen) openGiftBox();
  renderGiftBox();
}
// Vitrinde dokunma: uç zincirde yoksa eklenir, varsa çıkarılır.
function giftSlotClick(id) {
  if (giftSuppressClick) return;
  const last = giftPicks.findLast((x) => x.id === id);
  if (last) return void ((giftPicks = giftPicks.filter((x) => x !== last)), renderGiftBox());
  addGiftCharm(id);
}
function giftCharmClick(key) {
  if (giftSuppressClick) return;
  giftPicks = giftPicks.filter((x) => x.key !== key);
  renderGiftBox();
}
function clearGift() {
  giftPicks = [];
  renderGiftBox();
}
// SÜRÜKLE-BIRAK: Uç tutulup taşınır; taşırken sarkaç gibi hareketin tersine yatar.
// Kutuya bırakılınca en yakın zincir noktasına oturur ve sönümlü sallanır; kutu dışına bırakılan takılı uç çıkarılır.
function startGiftDrag(e, id, key) {
  if (e.button > 0 || giftDrag) return;
  const src = e.currentTarget;
  if (src.disabled) return;
  let grab = null;
  if (key) {
    const x = giftPicks.find((g) => g.key === key);
    const a = x && giftScreenPoint(x.s);
    if (a) grab = { dx: e.clientX - a.x, dy: e.clientY - a.y };
  }
  giftDrag = { id, key, src, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, lx: e.clientX, moved: false, rot: 0, push: 0, grab, ghost: null };
  document.addEventListener("pointermove", moveGiftDrag);
  document.addEventListener("pointerup", endGiftDrag);
  document.addEventListener("pointercancel", endGiftDrag);
}
function giftGhostAnchor(d) {
  const w = d.ghost.offsetWidth;
  return d.grab ? { x: d.x - d.grab.dx, y: d.y - d.grab.dy } : { x: d.x, y: d.y - w * 0.32 };
}
function moveGiftDrag(e) {
  const d = giftDrag;
  if (!d) return;
  d.x = e.clientX;
  d.y = e.clientY;
  if (!d.moved) {
    if (Math.hypot(d.x - d.x0, d.y - d.y0) < 6) return;
    if (!d.key && giftFull()) return endGiftDrag(e, true);
    d.moved = true;
    const c = giftCharm(d.id);
    const w = getElement("#gd-hung").getBoundingClientRect().width * 0.23;
    d.ghost = document.createElement("div");
    d.ghost.className = "gd-ghost";
    d.ghost.style.width = w + "px";
    d.ghost.style.setProperty("--top", c.top + "%");
    d.ghost.innerHTML = `<span class="gd-jump"></span><img src="${charmImage(c)}" alt="" draggable="false" />`;
    document.body.appendChild(d.ghost);
    const a0 = giftGhostAnchor(d);
    d.ghost.style.left = a0.x + "px";
    d.ghost.style.top = a0.y + "px";
    document.body.classList.add("gd-dragging");
    if (d.key) d.src.classList.add("is-lifted");
    const tick = () => {
      if (giftDrag !== d || d.dropping) return;
      d.push *= 0.82;
      d.rot += (Math.max(-30, Math.min(30, d.push)) - d.rot) * 0.16;
      const a = giftGhostAnchor(d);
      d.ghost.style.left = a.x + "px";
      d.ghost.style.top = a.y + "px";
      d.ghost.style.setProperty("--rot", d.rot.toFixed(2) + "deg");
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  e.preventDefault?.();
  d.push += -(d.x - d.lx) * 0.9;
  d.lx = d.x;
  const stage = getElement("#gd-stage");
  const r = stage.getBoundingClientRect();
  const over = d.x > r.left && d.x < r.right && d.y > r.top && d.y < r.bottom;
  stage.classList.toggle("is-target", over);
  if (over && !giftBoxOpen) openGiftBox();
}
function endGiftDrag(e, silent) {
  const d = giftDrag;
  document.removeEventListener("pointermove", moveGiftDrag);
  document.removeEventListener("pointerup", endGiftDrag);
  document.removeEventListener("pointercancel", endGiftDrag);
  if (!d) return;
  const stage = getElement("#gd-stage");
  stage.classList.remove("is-target");
  document.body.classList.remove("gd-dragging");
  if (!d.moved || silent === true) return void (giftDrag = null);
  giftSuppressClick = true;
  setTimeout(() => (giftSuppressClick = false), 0);
  d.dropping = true;
  const r = stage.getBoundingClientRect();
  const over = e.type === "pointerup" && d.x > r.left && d.x < r.right && d.y > r.top && d.y < r.bottom && giftBoxOpen;
  const ghost = d.ghost;
  const finish = (fn) => setTimeout(() => (ghost.remove(), (giftDrag = null), fn && fn()), 320);
  if (over) {
    const a = giftGhostAnchor(d);
    const s = nearestGiftS(a.x, a.y);
    const amp = Math.max(-16, Math.min(16, d.rot || 8)) || 8;
    let key = d.key;
    if (key) {
      const x = giftPicks.find((g) => g.key === key);
      if (x) x.s = s;
    } else {
      if (giftFull()) return finish();
      key = ++giftKey;
      giftPicks.push({ id: d.id, s, key });
    }
    settleGiftPicks(key);
    const target = giftScreenPoint(giftPicks.find((g) => g.key === key).s);
    ghost.classList.add("is-landing");
    ghost.style.left = target.x + "px";
    ghost.style.top = target.y + "px";
    ghost.style.setProperty("--rot", amp.toFixed(1) + "deg");
    finish(() => ((giftSwing = { key, amp }), renderGiftBox()));
  } else if (d.key) {
    // Kutudan çıkarılan uç küçülüp kaybolur.
    giftPicks = giftPicks.filter((g) => g.key !== d.key);
    ghost.classList.add("is-leaving");
    finish(renderGiftBox);
  } else {
    // Boşa bırakılan uç bölmesine geri döner.
    const b = d.src.getBoundingClientRect();
    ghost.classList.add("is-landing", "is-leaving");
    ghost.style.left = b.left + b.width / 2 + "px";
    ghost.style.top = b.top + b.height * 0.25 + "px";
    finish();
  }
}
// Kutudaki tasarım sepete tek bir "hediye kutusu" satırı olarak girer (id: 0, gift: {...}).
// Uçların fiyatı henüz yok; fiyat siparişten sonra bildirilir. Sipariş yönetim panelinde ayrıntısıyla görünür.
function addGiftToCart() {
  if (!giftPicks.length || giftFlying) return;
  const gift = {
    charms: giftPicks.map((x) => x.id).filter((id) => giftCharm(id)),
    length: giftLength,
    metal: giftMetal,
    message: (getElement("#gd-message")?.value || "").trim().slice(0, 160),
  };
  // Sepet sayısı kutu sepete inince artar (uçuş bitene kadar eski sayı görünür).
  const shown = getElement("#count")?.textContent;
  cart.push({ id: 0, qty: 1, gift });
  saveVisitorState();
  if (shown != null) getElement("#count").textContent = shown;
  trackEvent("add_to_cart", { currency: "TRY", value: 0, items: [{ item_id: "gift-box", item_name: "Hediyeni Tasarla", item_brand: "KİBELE", quantity: 1 }] });
  giftFlying = true;
  getElement("#gd-add").disabled = true;
  // Kutu ekranın ortasına getirilir; önce kapak kapanır (kurdele bağlanır), sonra kutu sepete uçar.
  const box = document.querySelector(".gd-box"),
    r = box?.getBoundingClientRect();
  const offscreen = r && (r.top < 70 || r.bottom > window.innerHeight);
  if (offscreen) box.scrollIntoView({ behavior: "smooth", block: "center" });
  const wasOpen = giftBoxOpen;
  setTimeout(() => {
    if (wasOpen) closeGiftBox(true);
    setTimeout(flyGiftBoxToCart, wasOpen ? 1250 : 0);
  }, offscreen ? 550 : 0);
}
// SEPETE UÇUŞ: Kapalı KİBELE kutusu yay çizerek küçülür ve üst menüdeki sepet simgesine iner; sayı zıplar, sonra sepet açılır.
let giftFlying = false;
function flyGiftBoxToCart() {
  const box = document.querySelector(".gd-box"),
    bag = getElement("#count")?.closest("button, a") || getElement("#count");
  const done = () => {
    updateCount();
    bag?.classList.add("is-bump");
    showToast(t("Your gift box is in your bag", "Hediye kutun sepetine eklendi"));
    setTimeout(() => window.location.assign("/cart"), 950);
  };
  if (!box || !bag || !box.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
  const from = box.getBoundingClientRect(),
    to = bag.getBoundingClientRect();
  const dx = to.left + to.width / 2 - (from.left + from.width / 2),
    dy = to.top + to.height / 2 - (from.top + from.height / 2),
    k = Math.max(0.04, Math.min(48 / from.width, 48 / from.height));
  box.style.transformOrigin = "50% 50%";
  box.style.zIndex = "60";
  box.style.position = "relative";
  box.style.pointerEvents = "none";
  const anim = box.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1, filter: "drop-shadow(0 20px 30px rgb(0 0 0 / .25))" },
      { transform: "translate(0,-4%) scale(1.04) rotate(-2deg)", opacity: 1, offset: 0.14 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 120}px) scale(${(1 + k) / 2.4}) rotate(6deg)`, opacity: 1, offset: 0.62 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(10deg)`, opacity: 0.2, filter: "drop-shadow(0 4px 6px rgb(0 0 0 / .2))" },
    ],
    { duration: 1300, easing: "cubic-bezier(.45,.05,.4,1)", fill: "forwards" },
  );
  anim.onfinish = () => {
    box.style.visibility = "hidden";
    done();
  };
}// Sepetteki hediye kutusu satırının kısa açıklaması (sepet ve sipariş için).
function giftLineLabel(g, tr = language === "tr") {
  const name = (c) => (tr ? c.tr : c.en);
  const metal = PRODUCTS_CONFIG.chain.metals.find((m) => m.key === g.metal);
  const charms = g.charms.map(giftCharm).filter(Boolean).map(name).join(", ");
  return [
    (tr ? "Uçlar: " : "Pendants: ") + charms,
    (tr ? "Zincir: " : "Chain: ") + g.length + " cm · " + (metal ? (tr ? metal.tr : metal.en) : g.metal),
    g.message ? (tr ? "Not: " : "Note: ") + g.message : "",
  ].filter(Boolean);
}
// #endregion
// #region 4.10 Yılbaşı kar yağışı (tek canvas, tıklamayı engellemez)
function initSnowfall() {
  if (!NEW_YEAR_SNOW || typeof document.createElement !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  canvas.className = "snowfall";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Tane görselleri bir kez çizilir: yumuşak beyaz nokta ve küçük kar kristali; açık zeminde görünsün diye hafif gölgeli
  const sprite = (r, crystal) => {
    const c = document.createElement("canvas"), s = Math.ceil(r * 2 + 8);
    c.width = c.height = s * dpr;
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    g.translate(s / 2, s / 2);
    g.shadowColor = "rgba(90,110,135,.45)";
    g.shadowBlur = 3;
    g.fillStyle = g.strokeStyle = "rgba(255,255,255,.96)";
    if (crystal) {
      g.lineWidth = Math.max(1, r / 5);
      g.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        g.beginPath();
        g.moveTo(0, 0); g.lineTo(0, -r);
        g.moveTo(0, -r * 0.55); g.lineTo(r * 0.28, -r * 0.78);
        g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.28, -r * 0.78);
        g.stroke();
      }
    } else {
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    }
    return { c, s };
  };
  const sprites = [sprite(1.6), sprite(2.4), sprite(3.2), sprite(6, true), sprite(8, true)];
  let w = 0, h = 0, flakes = [], last = 0, raf = 0;
  const make = (top) => {
    const kind = Math.random() < 0.14 ? 3 + (Math.random() < 0.4 ? 1 : 0) : Math.floor(Math.random() * 3);
    return { x: Math.random() * w, y: top ? -20 : Math.random() * h, k: kind, v: 18 + Math.random() * 30 + kind * 4,
      a: Math.random() * Math.PI * 2, sw: 10 + Math.random() * 22, rot: Math.random() * 6, o: 0.55 + Math.random() * 0.45 };
  };
  const resize = () => {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const want = Math.round(Math.min(110, (w * h) / 14000));
    while (flakes.length < want) flakes.push(make(false));
    flakes.length = want;
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.v * dt; f.a += dt * 0.8; f.rot += dt * 0.6;
      const x = f.x + Math.sin(f.a) * f.sw;
      if (f.y > h + 20) Object.assign(f, make(true));
      const sp = sprites[f.k];
      ctx.globalAlpha = f.o;
      if (f.k >= 3) {
        ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.rot);
        ctx.drawImage(sp.c, -sp.s / 2, -sp.s / 2, sp.s, sp.s); ctx.restore();
      } else ctx.drawImage(sp.c, x - sp.s / 2, f.y - sp.s / 2, sp.s, sp.s);
    }
    raf = requestAnimationFrame(frame);
  };
  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
  raf = requestAnimationFrame(frame);
}
// #endregion
// #region 4.11 Zultanit ışığı (fener açılınca taş yeşilden pembe-mora döner)
// Yalnızca aşağıdaki fotoğraflarda açılır. Her fotoğrafın yalnızca taşı boyanmış kopyası stone-light/<ad>-pink.jpg'dir
// (zincir, metal ve zemin aynıdır); fener açılınca bu kopya 1,2 sn'de belirir. Değerler: taşın merkezi x, y ve
// genişlik, yükseklik (fotoğrafın yüzdesi). Yeni fotoğraf eklemek için kopyayı üretip buraya bir satır eklenir.
const STONE_LIGHT = {
  "zultanite-cushion-necklace-line": [49.7, 73.5, 12.0, 9.1],
  "zultanite-emerald-necklace-line": [49.8, 69.8, 14.4, 16.4],
  "zultanite-pear-necklace-silver-v2-line": [50.0, 73.8, 8.0, 8.6],
  "zultanite-oval-necklace-line": [50.1, 72.3, 6.8, 6.1],
  "zultanite-long-pear-necklace-silver-fit": [50.0, 63.7, 11.2, 24.5],
  "zultanite-cushion-drop-necklace-silver-fit": [50.0, 73.1, 11.9, 9.3],
  "zultanite-rectangular-solitaire-necklace-silver-fit": [50.1, 70.1, 13.5, 15.2],
  "zultanite-checkerboard-cushion-necklace-silver-fit": [50.1, 71.1, 17.6, 13.9],
  "zultanite-oval-solitaire-necklace-silver-fit": [50.0, 70.5, 12.7, 13.6],
  "zultanite-pear-solitaire-necklace-silver-fit": [50.1, 70.9, 12.3, 13.7],
  "zultanite-shield-solitaire-necklace-silver-fit": [50.1, 70.5, 12.3, 10.3],
  "zultanite-heart-solitaire-necklace-silver-fit": [50.1, 70.7, 13.0, 10.2],
};
// Lüks minyatür spot: şampanya altını gövde, kristal mercek ve kristal damlalar (SVG, aşağıya bakar).
const STONE_LAMP_SVG = /* SVG */ `
  <svg class="stone-lamp-svg" viewBox="0 0 120 132" aria-hidden="true">
    <defs>
      <linearGradient id="slGold" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#7d6440"/><stop offset=".16" stop-color="#d8bf8e"/><stop offset=".34" stop-color="#fff5de"/>
        <stop offset=".5" stop-color="#e6cfa0"/><stop offset=".72" stop-color="#b3965f"/><stop offset="1" stop-color="#6a5333"/>
      </linearGradient>
      <linearGradient id="slGoldV" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#fff4da"/><stop offset=".55" stop-color="#d2b685"/><stop offset="1" stop-color="#7a6240"/>
      </linearGradient>
      <radialGradient id="slLens" cx=".45" cy=".3" r=".75">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#eef3fb"/><stop offset=".8" stop-color="#c4cfe2"/><stop offset="1" stop-color="#95a3bd"/>
      </radialGradient>
      <radialGradient id="slLensOn" cx=".5" cy=".5" r=".6">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fff6dc"/><stop offset="1" stop-color="#ffe2a2"/>
      </radialGradient>
      <linearGradient id="slCrystal" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e6eefa"/><stop offset="1" stop-color="#a9b7cf"/>
      </linearGradient>
    </defs>
    <!-- tavan rayı ve döner bağlantı -->
    <rect x="26" y="2" width="68" height="6" rx="3" fill="url(#slGold)" stroke="#6a5333" stroke-width=".5"/>
    <rect x="57" y="7" width="6" height="13" fill="url(#slGold)"/>
    <circle cx="60" cy="23" r="6.5" fill="url(#slGoldV)" stroke="#6a5333" stroke-width=".6"/>
    <circle cx="60" cy="23" r="2.2" fill="#fff8e6"/>
    <path d="M52 27 Q60 33 68 27 L66 32 Q60 35 54 32 Z" fill="url(#slGold)"/>
    <!-- kubbe gövde -->
    <path d="M60 31 C44 31 36 44 34 70 Q60 78 86 70 C84 44 76 31 60 31 Z" fill="url(#slGold)" stroke="#6a5333" stroke-width=".6"/>
    <path d="M47 40 C51 35 56 34 60 34" fill="none" stroke="#fffaf0" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    <path d="M40 56 Q60 61 80 56" fill="none" stroke="#fff3d6" stroke-width=".9" opacity=".8"/>
    <path d="M38 61 Q60 66.5 82 61" fill="none" stroke="#7d6440" stroke-width=".7" opacity=".7"/>
    <!-- fasetli kristal dizisi -->
    <g fill="url(#slCrystal)" stroke="#8793ab" stroke-width=".35">
      <path d="M38.5 65 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/><path d="M46 67.2 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/>
      <path d="M53.6 68.4 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/><path d="M61.2 68.4 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/>
      <path d="M68.8 67.2 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/><path d="M76.4 65 l2.6 -3.4 2.6 3.4 -2.6 3.4z"/>
    </g>
    <!-- kenar halkası ve kristal mercek -->
    <ellipse cx="60" cy="74" rx="28" ry="7" fill="url(#slGoldV)" stroke="#6a5333" stroke-width=".6"/>
    <ellipse class="stone-lamp-lens" cx="60" cy="75" rx="22" ry="4.8" fill="url(#slLens)"/>
    <ellipse class="stone-lamp-lens-on" cx="60" cy="75" rx="22" ry="4.8" fill="url(#slLensOn)"/>
    <path d="M45 75 L52 72.6 L60 72 L68 72.6 L75 75 L68 77.4 L60 78 L52 77.4 Z" fill="none" stroke="#ffffff" stroke-width=".6" opacity=".7"/>
    <!-- kristal damla -->
    <path d="M60 80 l3.2 6 -3.2 8.5 -3.2 -8.5z" fill="url(#slCrystal)" stroke="#8793ab" stroke-width=".4"/>
    <!-- ışıltılar -->
    <g class="stone-lamp-sparkles" fill="#ffffff">
      <path d="M41 61 l.8 2.4 2.4 .8 -2.4 .8 -.8 2.4 -.8 -2.4 -2.4 -.8 2.4 -.8z"/>
      <path d="M72 64 l.7 2 2 .7 -2 .7 -.7 2 -.7 -2 -2 -.7 2 -.7z"/>
      <path d="M60 83 l.7 2 2 .7 -2 .7 -.7 2 -.7 -2 -2 -.7 2 -.7z"/>
    </g>
  </svg>`;
const stoneLightKey = (src) => (String(src || "").match(/(?:^|\/)assets\/m\/([\w-]+)\.jpg(?:$|\?)/) || [])[1] || "";
function initStoneLight(box) {
  const main = box?.querySelector(".pdp-main"),
    img = main?.querySelector("#detail-main-image");
  if (!img || main.querySelector(".stone-lamp")) return;
  const key = () => stoneLightKey(img.getAttribute("src"));
  // Ürünün fotoğraflarından biri listede değilse fener hiç eklenmez.
  const thumbs = [...box.querySelectorAll(".pdp-thumbs img")].map((x) => sizedImage(x.getAttribute("src"), "m"));
  if (![img.getAttribute("src"), ...thumbs].some((src) => STONE_LIGHT[stoneLightKey(src)])) return;
  img.insertAdjacentHTML("afterend", `<img class="stone-light-img" alt="" aria-hidden="true" />`);
  main.insertAdjacentHTML(
    "beforeend",
    /* HTML */ `
      <div class="stone-light-beam" aria-hidden="true"></div>
      <div class="stone-light-glow" aria-hidden="true"></div>
      <div class="stone-lamp">
        <button type="button" class="stone-lamp-button" aria-pressed="false" onclick="toggleStoneLight(this)"
          aria-label="${t("Turn on the light, discover the magic of colour", "Işığı Aç, Rengin Büyüsünü Keşfet")}">${STONE_LAMP_SVG}</button>
        <span class="stone-lamp-caption">${t("Turn on the light, discover the magic of colour", "Işığı Aç, Rengin Büyüsünü Keşfet")}</span>
      </div>
    `,
  );
  const layer = main.querySelector(".stone-light-img");
  // Fotoğraf değişince (küçük resim, renk seçimi) boyalı kopya ve huzme konumu güncellenir; yakınlaştırma eşlenir.
  const sync = () => {
    const data = STONE_LIGHT[key()];
    main.classList.toggle("has-stone-light", Boolean(data));
    if (!data) {
      main.classList.remove("stone-lit");
      main.querySelector(".stone-lamp-button").setAttribute("aria-pressed", "false");
      return;
    }
    const pink = `/stone-light/${key()}-pink.jpg`;
    if (layer.getAttribute("src") !== pink) layer.src = pink;
    layer.style.transformOrigin = img.style.transformOrigin;
    layer.classList.toggle("tone-fade", img.classList.contains("tone-fade"));
    placeStoneBeam(main, img, data);
  };
  new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ["src", "style", "class"] });
  img.addEventListener("load", sync);
  window.addEventListener("resize", sync, { passive: true });
  sync();
}
// Taşın fotoğraftaki yerini kutudaki piksele çevirir (object-fit: cover ya da contain) ve huzmeyi oraya yöneltir.
function placeStoneBeam(main, img, [x, y, w, h]) {
  const bw = main.clientWidth,
    bh = main.clientHeight,
    nw = img.naturalWidth || 1122,
    nh = img.naturalHeight || 1402;
  const fit = getComputedStyle(img).objectFit === "contain" ? Math.min : Math.max;
  const scale = fit(img.clientWidth / nw, img.clientHeight / nh);
  const ox = img.offsetLeft + (img.clientWidth - nw * scale) / 2,
    oy = img.offsetTop + (img.clientHeight - nh * scale) / 2;
  const cx = ox + (x / 100) * nw * scale,
    cy = oy + (y / 100) * nh * scale,
    r = (Math.max(w * nw, h * nh) / 200) * scale;
  main.style.setProperty("--stone-x", cx + "px");
  main.style.setProperty("--stone-y", cy + "px");
  main.style.setProperty("--stone-r", Math.max(14, r) + "px");
  main.style.setProperty("--stone-bw", bw + "px");
  main.style.setProperty("--stone-bh", bh + "px");
}
function toggleStoneLight(button) {
  const main = button.closest(".pdp-main");
  const on = !main.classList.contains("stone-lit");
  main.classList.toggle("stone-lit", on);
  button.setAttribute("aria-pressed", String(on));
  trackEvent("stone_light", { state: on ? "on" : "off" });
}
// #endregion
// #endregion
// #region 5. Başlatıcılar (Init): sayfa açılınca çalışan ilk adımlar; her zaman dosyanın en sonunda kalır
initializePageFilters();
renderPageExtras();
initReveal();
startFeatureSlides();
initCookieConsent();
initSnowfall();
handlePaymentReturn();
// #endregion
