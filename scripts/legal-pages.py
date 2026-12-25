import html, os
OUT = "/Users/bayramerciyas/Downloads/kibelejewelryclaude/templates/legal"
os.makedirs(OUT, exist_ok=True)
A = lambda s: html.escape(s, quote=True)

def el(tag, en, tr, cls=""):
    c = f' class="{cls}"' if cls else ""
    return f'<{tag}{c} data-en="{A(en)}" data-tr="{A(tr)}">{en}</{tag}>'

def render(slug, intro, blocks, note=True):
    out = [f"<!-- YASAL / YARDIM SAYFASI: {slug}. Metin lib/legalgen ile üretildi; satıcı bilgileri lib/seller.js. -->",
           '<article class="legal-doc">']
    if intro:
        out.append(el("p", intro[0], intro[1], "legal-lead"))
    for b in blocks:
        kind = b[0]
        if kind == "h":
            out.append(el("h2", b[1], b[2]))
        elif kind == "p":
            out.append(el("p", b[1], b[2]))
        elif kind == "ul":
            out.append("<ul>" + "".join(el("li", en, tr) for en, tr in b[1]) + "</ul>")
        elif kind == "seller":
            out.append("<!-- SELLER_INFO -->")
        elif kind == "raw":
            out.append(b[1])
    if note:
        out.append(el("p", "Last updated: 25 December 2026", "Son güncelleme: 25 Aralık 2026", "legal-date"))
    out.append("</article>")
    open(f"{OUT}/{slug}.html", "w").write("\n".join(out) + "\n")

L = lambda en, tr, href: f'<a href="{href}" data-en="{A(en)}" data-tr="{A(tr)}">{en}</a>'

# 1. KULLANIM KOŞULLARI
render("terms", ("By using kibelejewelry.com you accept the terms below. Please read them carefully.",
                 "kibelejewelry.com sitesini kullanarak aşağıdaki koşulları kabul etmiş olursunuz. Lütfen dikkatle okuyun."), [
    ("h", "1. Parties and scope", "1. Taraflar ve kapsam"),
    ("p", "These terms govern the use of kibelejewelry.com (the “Site”), operated by the seller whose details are given below and in the Imprint.",
          "Bu koşullar, bilgileri aşağıda ve Künye sayfasında yer alan satıcı tarafından işletilen kibelejewelry.com (“Site”) kullanımını düzenler."),
    ("seller",),
    ("h", "2. Use of the Site", "2. Sitenin kullanımı"),
    ("p", "You agree to use the Site only for lawful purposes, not to disrupt its operation, not to copy content by automated means and not to provide false information when creating an account or placing an order.",
          "Siteyi yalnızca hukuka uygun amaçlarla kullanmayı, işleyişini bozmamayı, içerikleri otomatik yollarla kopyalamamayı ve üyelik ya da sipariş sırasında gerçeğe aykırı bilgi vermemeyi kabul edersiniz."),
    ("h", "3. Membership", "3. Üyelik"),
    ("p", "You are responsible for keeping your password confidential and for all activity under your account. Please let us know without delay if you notice unauthorised use.",
          "Şifrenizin gizliliğinden ve hesabınız üzerinden yapılan tüm işlemlerden siz sorumlusunuz. Yetkisiz bir kullanım fark ederseniz lütfen gecikmeden bize bildirin."),
    ("h", "4. Products, prices and stock", "4. Ürünler, fiyatlar ve stok"),
    ("p", "We take care to present products accurately; small differences in colour or tone may occur because of screen settings and the handmade nature of the pieces. Prices include VAT. In case of an obvious pricing or stock error, we may cancel the order and refund any payment in full.",
          "Ürünleri doğru tanıtmaya özen gösteririz; ekran ayarları ve el işçiliği nedeniyle renk ve tonlarda küçük farklılıklar olabilir. Fiyatlara KDV dahildir. Açık bir fiyat veya stok hatası durumunda siparişi iptal edebilir, ödenen tutarın tamamını iade ederiz."),
    ("h", "5. Intellectual property", "5. Fikri mülkiyet"),
    ("p", "All designs, photos, texts, logos and the KİBELE brand on the Site belong to the seller and may not be copied, reproduced or used commercially without written permission.",
          "Sitedeki tüm tasarımlar, fotoğraflar, metinler, logolar ve KİBELE markası satıcıya aittir; yazılı izin olmadan kopyalanamaz, çoğaltılamaz ve ticari amaçla kullanılamaz."),
    ("h", "6. Purchases", "6. Satın alma"),
    ("p", "Orders are subject to the Pre-information Form and the Distance Sales Agreement, which you confirm before completing your order. Your right of withdrawal is explained on the Returns and Right of Withdrawal page.",
          "Siparişler, siparişi tamamlamadan önce onayladığınız Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi hükümlerine tabidir. Cayma hakkınız İade ve Cayma Hakkı sayfasında açıklanmıştır."),
    ("h", "7. Personal data", "7. Kişisel veriler"),
    ("p", "Your personal data is processed as described in the KVKK Information Notice and the Privacy and Cookie Policy.",
          "Kişisel verileriniz KVKK Aydınlatma Metni ile Gizlilik ve Çerez Politikası’nda açıklandığı şekilde işlenir."),
    ("h", "8. Changes and governing law", "8. Değişiklikler ve uygulanacak hukuk"),
    ("p", "We may update these terms; the current version is always published on this page. Turkish law applies. For consumer disputes, the Consumer Arbitration Committees and Consumer Courts are competent within the limits set by law.",
          "Bu koşulları güncelleyebiliriz; geçerli sürüm her zaman bu sayfada yayımlanır. Türk hukuku uygulanır. Tüketici uyuşmazlıklarında kanunda belirtilen parasal sınırlar içinde Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir."),
])

# 2. KVKK AYDINLATMA METNİ
render("kvkk", ("This notice is provided under Article 10 of the Personal Data Protection Law No. 6698 (KVKK).",
                "Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi uyarınca aydınlatma yükümlülüğümüz kapsamında hazırlanmıştır."), [
    ("h", "1. Data controller", "1. Veri sorumlusu"),
    ("seller",),
    ("h", "2. Personal data we process", "2. İşlenen kişisel veriler"),
    ("ul", [
        ("Identity: name and surname", "Kimlik: ad soyad"),
        ("Contact: e-mail address, phone number, delivery address", "İletişim: e-posta adresi, telefon numarası, teslimat adresi"),
        ("Customer transaction: order, cart, wishlist and gift-note details", "Müşteri işlem: sipariş, sepet, istek listesi ve hediye notu bilgileri"),
        ("Transaction security: account password (stored encrypted), session and IP records", "İşlem güvenliği: hesap şifresi (şifrelenmiş olarak), oturum ve IP kayıtları"),
        ("Marketing: newsletter preference, only with your consent", "Pazarlama: bülten tercihi, yalnızca onayınızla"),
        ("Usage data: pages visited and site interactions, only if you accept analytics cookies", "Kullanım verileri: ziyaret edilen sayfalar ve site etkileşimleri, yalnızca analiz çerezlerini kabul ederseniz"),
    ]),
    ("h", "3. Purposes and legal grounds", "3. İşleme amaçları ve hukuki sebepler"),
    ("ul", [
        ("Creating your membership, taking, delivering and invoicing your orders, and handling returns — necessary for the performance of a contract (KVKK art. 5/2-c).",
         "Üyeliğinizin oluşturulması, siparişlerinizin alınması, teslimi, faturalandırılması ve iade süreçleri — sözleşmenin ifası için gerekli olması (KVKK m. 5/2-c)."),
        ("Meeting obligations under tax, consumer and e-commerce law — legal obligation (art. 5/2-ç).",
         "Vergi, tüketici ve elektronik ticaret mevzuatından doğan yükümlülüklerin yerine getirilmesi — hukuki yükümlülük (m. 5/2-ç)."),
        ("Keeping the Site and your account secure and answering your requests — legitimate interest (art. 5/2-f).",
         "Sitenin ve hesabınızın güvenliğinin sağlanması ile taleplerinizin yanıtlanması — meşru menfaat (m. 5/2-f)."),
        ("Sending commercial e-mails and running analytics tools — your explicit consent (art. 5/1), which you can withdraw at any time.",
         "Ticari elektronik ileti gönderimi ve analiz araçlarının çalıştırılması — açık rızanız (m. 5/1); rızanızı dilediğiniz zaman geri alabilirsiniz."),
    ]),
    ("h", "4. Transfers", "4. Aktarım"),
    ("p", "Your data may be shared, only as far as necessary, with cargo companies for delivery, payment and banking institutions for payment, our hosting and infrastructure provider, accounting and legal advisers, and authorised public bodies when required by law. If you consent to analytics cookies, usage data is transferred to Google LLC (Google Analytics 4) and Microsoft Corporation (Clarity), whose servers may be located abroad; this transfer relies on your explicit consent (art. 9).",
          "Verileriniz yalnızca gerekli olduğu ölçüde; teslimat için kargo şirketleri, ödeme için ödeme ve bankacılık kuruluşları, barındırma ve altyapı hizmet sağlayıcımız, muhasebe ve hukuk danışmanlarımız ve kanunen yetkili kamu kurumlarıyla paylaşılabilir. Analiz çerezlerine onay vermeniz halinde kullanım verileri, sunucuları yurt dışında bulunabilen Google LLC (Google Analytics 4) ve Microsoft Corporation (Clarity) ile paylaşılır; bu aktarım açık rızanıza dayanır (m. 9)."),
    ("h", "5. Collection method", "5. Toplama yöntemi"),
    ("p", "Data is collected electronically through the membership, order and contact forms on the Site and through cookies.",
          "Veriler; Sitedeki üyelik, sipariş ve iletişim formları ile çerezler aracılığıyla elektronik ortamda toplanır."),
    ("h", "6. Retention", "6. Saklama süresi"),
    ("p", "We keep your data for as long as your membership continues and for the periods required by law (for example, 10 years for commercial and tax records), and then delete, destroy or anonymise it.",
          "Verilerinizi üyeliğiniz devam ettiği sürece ve mevzuatta öngörülen süreler boyunca (örneğin ticari ve vergisel kayıtlar için 10 yıl) saklar, ardından siler, yok eder veya anonim hale getiririz."),
    ("h", "7. Your rights", "7. Haklarınız"),
    ("p", "Under Article 11 of the KVKK you may ask whether your data is processed, request information, learn the purpose and recipients, request correction or deletion, object to results arising from automated analysis, and claim compensation for damage caused by unlawful processing.",
          "KVKK’nın 11. maddesi uyarınca verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, işleme amacını ve aktarıldığı kişileri öğrenme, düzeltilmesini veya silinmesini isteme, otomatik analiz sonucu aleyhinize bir sonuca itiraz etme ve kanuna aykırı işleme nedeniyle zararın giderilmesini talep etme haklarına sahipsiniz."),
    ("p", "You can send your request in writing or by e-mail using the contact details above. We will answer within 30 days at the latest.",
          "Taleplerinizi yukarıdaki iletişim bilgilerini kullanarak yazılı olarak veya e-posta ile iletebilirsiniz. Başvurunuz en geç 30 gün içinde yanıtlanır."),
])

# 3. GİZLİLİK VE ÇEREZ POLİTİKASI
render("privacy", ("How we protect your privacy and which cookies we use on kibelejewelry.com.",
                   "Gizliliğinizi nasıl koruduğumuz ve kibelejewelry.com’da hangi çerezleri kullandığımız."), [
    ("h", "Our approach", "Yaklaşımımız"),
    ("p", "We collect only the data needed to run the Site and fulfil your orders. We never sell your data. Details of processing are in the KVKK Information Notice.",
          "Yalnızca Sitenin çalışması ve siparişlerinizin yerine getirilmesi için gereken verileri toplarız. Verilerinizi asla satmayız. İşlemeye ilişkin ayrıntılar KVKK Aydınlatma Metni’nde yer alır."),
    ("h", "What is a cookie?", "Çerez nedir?"),
    ("p", "Cookies and similar technologies (such as local storage) are small files saved in your browser so the Site can remember you and work properly.",
          "Çerezler ve benzeri teknolojiler (yerel depolama gibi), Sitenin sizi hatırlaması ve düzgün çalışması için tarayıcınıza kaydedilen küçük dosyalardır."),
    ("h", "Strictly necessary", "Zorunlu çerezler"),
    ("p", "A session cookie keeps you signed in; your bag, wishlist, language and cookie choice are stored only in your own browser. These cannot be switched off because the Site cannot work without them, and they do not require consent.",
          "Oturum çerezi oturumunuzun açık kalmasını sağlar; sepetiniz, istek listeniz, dil ve çerez tercihiniz yalnızca kendi tarayıcınızda saklanır. Site bunlar olmadan çalışamayacağı için kapatılamaz ve onay gerektirmez."),
    ("h", "Analytics (only with consent)", "Analiz çerezleri (yalnızca onayla)"),
    ("p", "If you accept, we use Google Analytics 4 (Google LLC) and Microsoft Clarity (Microsoft Corporation) to understand how the Site is used: pages visited, clicks and scrolling, device and browser, approximate location and shopping steps. Clarity masks what you type into form fields. This data may be processed on servers outside Türkiye. If you do not consent, these tools are never loaded.",
          "Onay vermeniz halinde Sitenin nasıl kullanıldığını anlamak için Google Analytics 4 (Google LLC) ve Microsoft Clarity (Microsoft Corporation) kullanırız: ziyaret edilen sayfalar, tıklama ve kaydırma hareketleri, cihaz ve tarayıcı, yaklaşık konum ve alışveriş adımları. Clarity, form alanlarına yazdıklarınızı gizler. Bu veriler Türkiye dışındaki sunucularda işlenebilir. Onay vermezseniz bu araçlar hiç yüklenmez."),
    ("h", "Advertising", "Reklam çerezleri"),
    ("p", "We do not use advertising or cross-site tracking cookies.", "Reklam veya siteler arası takip çerezi kullanmıyoruz."),
    ("h", "Managing your choice", "Tercihinizi yönetme"),
    ("p", "You can change your choice at any time with the “Cookie preferences” link in the footer, or delete cookies from your browser settings.",
          "Tercihinizi dilediğiniz zaman alt bilgideki “Çerez tercihleri” bağlantısından değiştirebilir veya tarayıcı ayarlarınızdan çerezleri silebilirsiniz."),
    ("raw", '<p><button type="button" class="button dark" onclick="openCookiePrefs()" data-en="Cookie preferences" data-tr="Çerez tercihleri">Cookie preferences</button></p>'),
    ("h", "Contact", "İletişim"),
    ("seller",),
])

# 4. ÖN BİLGİLENDİRME FORMU
render("pre-information", ("This form is provided under the Law on Consumer Protection No. 6502 and the Distance Contracts Regulation, before you place your order.",
                           "Bu form, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca siparişinizden önce bilginize sunulur."), [
    ("h", "1. Seller", "1. Satıcı"),
    ("seller",),
    ("h", "2. Product and price", "2. Ürün ve fiyat"),
    ("p", "The basic features, quantity, options (size, colour, chain length) and VAT-inclusive price of the products you order are shown on the product page, in your bag and in the order summary before you confirm.",
          "Sipariş ettiğiniz ürünlerin temel nitelikleri, adedi, seçenekleri (ölçü, renk, zincir uzunluğu) ve KDV dahil fiyatı ürün sayfasında, sepetinizde ve onaydan önceki sipariş özetinde gösterilir."),
    ("h", "3. Delivery", "3. Teslimat"),
    ("p", "Delivery is free on all orders over 5,000 TL; for smaller orders any delivery fee is shown in the order summary before you confirm. Products are delivered to the address you specify within the legal period of 30 days at the latest.",
          "5000 TL üzeri tüm siparişlerde teslimat ücretsizdir; daha düşük tutarlı siparişlerde varsa teslimat ücreti onaydan önce sipariş özetinde gösterilir. Ürünler, belirttiğiniz adrese yasal süre olan en geç 30 gün içinde teslim edilir."),
    ("h", "4. Payment", "4. Ödeme"),
    ("p", "The payment method and its steps are shown during checkout. Your payment is processed securely through the payment institution.",
          "Ödeme yöntemi ve adımları sipariş sırasında gösterilir. Ödemeniz ödeme kuruluşu aracılığıyla güvenli şekilde alınır."),
    ("h", "5. Right of withdrawal", "5. Cayma hakkı"),
    ("p", "You may withdraw from the contract within 14 days of delivery without giving any reason and without paying a penalty. How to use this right is explained on the Returns and Right of Withdrawal page.",
          "Ürünü teslim aldığınız tarihten itibaren 14 gün içinde herhangi bir gerekçe göstermeden ve cezai şart ödemeden sözleşmeden cayabilirsiniz. Bu hakkın nasıl kullanılacağı İade ve Cayma Hakkı sayfasında açıklanmıştır."),
    ("h", "6. Exceptions to withdrawal", "6. Cayma hakkının istisnaları"),
    ("ul", [
        ("Products made to your personal wishes, such as pieces designed in “Design your gift”, engraved or made-to-measure jewelry.",
         "Kişisel istekleriniz doğrultusunda hazırlanan ürünler: “Hediyeni Tasarla” ile tasarlanan, isim yazılan veya özel ölçüyle üretilen takılar."),
        ("Earrings and piercing jewelry whose protective packaging has been opened, as their return is not suitable for health and hygiene reasons.",
         "Koruyucu ambalajı açılmış küpeler ve piercing takıları; iadesi sağlık ve hijyen açısından uygun değildir."),
    ]),
    ("h", "7. Complaints and disputes", "7. Şikâyet ve uyuşmazlıklar"),
    ("p", "You can send complaints using the contact details above. Within the monetary limits announced each year by the Ministry of Trade, you may apply to the Consumer Arbitration Committee or the Consumer Court at your place of residence or where the transaction took place.",
          "Şikâyetlerinizi yukarıdaki iletişim bilgileriyle bize iletebilirsiniz. Ticaret Bakanlığı’nca her yıl ilan edilen parasal sınırlar içinde yerleşim yerinizdeki veya işlemin yapıldığı yerdeki Tüketici Hakem Heyeti’ne ya da Tüketici Mahkemesi’ne başvurabilirsiniz."),
])

# 5. MESAFELİ SATIŞ SÖZLEŞMESİ
render("distance-sales", ("This agreement is concluded electronically between the seller and the buyer when the buyer confirms the order on kibelejewelry.com.",
                          "Bu sözleşme, alıcının kibelejewelry.com üzerinden siparişini onaylamasıyla satıcı ile alıcı arasında elektronik ortamda kurulur."), [
    ("h", "Article 1 — Parties", "Madde 1 — Taraflar"),
    ("p", "SELLER:", "SATICI:"),
    ("seller",),
    ("p", "BUYER: the person whose name, address and contact details are entered in the order form.",
          "ALICI: Sipariş formunda adı, adresi ve iletişim bilgileri yer alan kişi."),
    ("h", "Article 2 — Subject", "Madde 2 — Konu"),
    ("p", "The subject of this agreement is the sale and delivery of the products whose features and VAT-inclusive prices are stated in the order summary, under Law No. 6502 and the Distance Contracts Regulation.",
          "Bu sözleşmenin konusu, nitelikleri ve KDV dahil satış fiyatı sipariş özetinde belirtilen ürünlerin 6502 sayılı Kanun ve Mesafeli Sözleşmeler Yönetmeliği hükümlerine göre satışı ve teslimidir."),
    ("h", "Article 3 — Product, price and delivery", "Madde 3 — Ürün, fiyat ve teslimat"),
    ("p", "Products, quantities, options, prices, delivery fee (free over 5,000 TL) and the delivery address are as shown in the order summary and the order confirmation sent to the buyer. Products are delivered within 30 days at the latest.",
          "Ürünler, adetleri, seçenekleri, fiyatları, teslimat ücreti (5000 TL üzeri ücretsiz) ve teslimat adresi; sipariş özetinde ve alıcıya gönderilen sipariş onayında gösterildiği gibidir. Ürünler en geç 30 gün içinde teslim edilir."),
    ("h", "Article 4 — General provisions", "Madde 4 — Genel hükümler"),
    ("ul", [
        ("The buyer confirms having read the Pre-information Form and given the necessary confirmation electronically.",
         "Alıcı, Ön Bilgilendirme Formu’nu okuduğunu ve gerekli teyidi elektronik ortamda verdiğini kabul eder."),
        ("The seller delivers the product complete, in accordance with the order and with its warranty documents, if any.",
         "Satıcı, ürünü siparişe uygun, eksiksiz ve varsa garanti belgeleriyle birlikte teslim eder."),
        ("If the product cannot be supplied, the seller informs the buyer before the delivery period expires and refunds any amount paid within 14 days.",
         "Ürünün tedarik edilememesi halinde satıcı, teslim süresi dolmadan alıcıyı bilgilendirir ve ödenen tutarı 14 gün içinde iade eder."),
        ("The buyer should check the package on delivery and ask the cargo officer to record any damage.",
         "Alıcı, teslim sırasında paketi kontrol etmeli ve hasar varsa kargo görevlisine tutanak tutturmalıdır."),
    ]),
    ("h", "Article 5 — Right of withdrawal", "Madde 5 — Cayma hakkı"),
    ("p", "The buyer may withdraw within 14 days of delivery without giving a reason. Notice is given to the seller in writing or by e-mail; the product is returned within 10 days of the notice. The seller refunds all payments, including the delivery fee, within 14 days of receiving the notice, using the original payment method. Return shipping is free with the cargo company designated by the seller.",
          "Alıcı, teslimden itibaren 14 gün içinde gerekçe göstermeden cayabilir. Bildirim satıcıya yazılı olarak veya e-posta ile yapılır; ürün bildirimden itibaren 10 gün içinde geri gönderilir. Satıcı, bildirimin kendisine ulaşmasından itibaren 14 gün içinde teslimat ücreti dahil tüm ödemeleri, ödemenin yapıldığı araçla iade eder. Satıcının belirlediği kargo firmasıyla iade gönderimi ücretsizdir."),
    ("h", "Article 6 — Exceptions", "Madde 6 — İstisnalar"),
    ("p", "The right of withdrawal does not apply to products prepared according to the buyer’s personal wishes (Design your gift, engraving, special sizes) or to earrings and piercing jewelry whose protective packaging has been opened (Regulation art. 15).",
          "Alıcının kişisel istekleri doğrultusunda hazırlanan ürünlerde (Hediyeni Tasarla, isim yazma, özel ölçü) ve koruyucu ambalajı açılmış küpe ve piercing takılarında cayma hakkı kullanılamaz (Yönetmelik m. 15)."),
    ("h", "Article 7 — Defective products", "Madde 7 — Ayıplı ürün"),
    ("p", "If the product is defective, the buyer may use the rights in Article 11 of Law No. 6502: withdrawal from the contract, a price reduction, free repair or replacement with a non-defective product.",
          "Ürünün ayıplı olması halinde alıcı, 6502 sayılı Kanun’un 11. maddesindeki haklarını kullanabilir: sözleşmeden dönme, bedelden indirim, ücretsiz onarım veya ayıpsız misliyle değişim."),
    ("h", "Article 8 — Disputes", "Madde 8 — Uyuşmazlıklar"),
    ("p", "Within the monetary limits announced each year, the Consumer Arbitration Committees, and above them the Consumer Courts, at the buyer’s or seller’s place are competent.",
          "Her yıl ilan edilen parasal sınırlar içinde alıcının veya satıcının yerleşim yerindeki Tüketici Hakem Heyetleri, bu sınırların üzerinde Tüketici Mahkemeleri yetkilidir."),
    ("h", "Article 9 — Entry into force", "Madde 9 — Yürürlük"),
    ("p", "This agreement enters into force when the buyer confirms the order. A copy is kept by the seller and can be requested by the buyer at any time.",
          "Bu sözleşme, alıcının siparişi onaylamasıyla yürürlüğe girer. Bir örneği satıcı tarafından saklanır ve alıcı dilediği zaman talep edebilir."),
])

# 6. İADE VE CAYMA HAKKI
render("returns", ("Changed your mind? You can return your piece within 14 days of delivery.",
                   "Fikrinizi mi değiştirdiniz? Ürününüzü teslimden itibaren 14 gün içinde iade edebilirsiniz."), [
    ("h", "How to return", "Nasıl iade ederim?"),
    ("ul", [
        ("Let us know within 14 days of delivery, using the contact details below, with your order number.",
         "Teslimden itibaren 14 gün içinde sipariş numaranızla birlikte aşağıdaki iletişim bilgilerinden bize haber verin."),
        ("Send the piece back within 10 days of your notice, in its original box and with its accessories. Return shipping is free with our designated cargo company.",
         "Ürünü bildiriminizden itibaren 10 gün içinde orijinal kutusu ve aksesuarlarıyla geri gönderin. Anlaşmalı kargo firmamızla iade gönderimi ücretsizdir."),
        ("We refund the full amount, including the delivery fee, within 14 days of your notice, to the payment method you used.",
         "Teslimat ücreti dahil tüm tutarı, bildiriminizden itibaren 14 gün içinde ödemeyi yaptığınız araca iade ederiz."),
    ]),
    ("h", "Exchanges", "Değişim"),
    ("p", "For a different ring size or colour, contact us; we arrange the exchange according to stock.",
          "Farklı yüzük ölçüsü veya renk için bizimle iletişime geçin; değişimi stok durumuna göre yaparız."),
    ("h", "Pieces that cannot be returned", "İade edilemeyen ürünler"),
    ("ul", [
        ("Pieces made to your personal wishes: Design your gift boxes, engraved or made-to-measure jewelry.",
         "Kişisel isteğinize göre hazırlanan ürünler: Hediyeni Tasarla kutuları, isim yazılan veya özel ölçüyle üretilen takılar."),
        ("Earrings and piercing jewelry whose hygiene packaging has been opened.",
         "Hijyen ambalajı açılmış küpeler ve piercing takıları."),
    ]),
    ("h", "Damaged or defective pieces", "Hasarlı veya kusurlu ürün"),
    ("p", "If your parcel arrives damaged, please have the cargo officer record it on delivery. For any defect, you can use your rights under Article 11 of Law No. 6502: refund, price reduction, free repair or replacement.",
          "Paketiniz hasarlı ulaşırsa lütfen teslim sırasında kargo görevlisine tutanak tutturun. Her türlü kusur için 6502 sayılı Kanun’un 11. maddesindeki haklarınızı kullanabilirsiniz: iade, bedelden indirim, ücretsiz onarım veya değişim."),
    ("h", "Contact", "İletişim"),
    ("seller",),
])

# 7. KÜNYE
render("imprint", ("Information about the operator of kibelejewelry.com, provided under the Law on the Regulation of Electronic Commerce No. 6563.",
                   "6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun uyarınca kibelejewelry.com’un işletmecisine ilişkin bilgiler."), [
    ("seller",),
    ("h", "Precious metal and quality", "Değerli metal ve kalite"),
    ("p", "Our silver pieces are made of 925 sterling silver. For plated pieces, the plating (gold or rose) is stated on the product page.",
          "Gümüş takılarımız 925 ayar gümüşten üretilir. Kaplamalı ürünlerde kaplama türü (altın veya rose) ürün sayfasında belirtilir."),
])

# 8. İLETİŞİM
render("contact", ("We are happy to help with orders, sizes, gifts and anything else.",
                   "Siparişler, ölçüler, hediyeler ve aklınıza takılan her konuda yardımcı olmaktan mutluluk duyarız."), [
    ("seller",),
    ("h", "Before you write", "Yazmadan önce"),
    ("p", "Many answers are already in our Frequently Asked Questions. For an order, please add your order number to your message.",
          "Pek çok sorunun yanıtı Sıkça Sorulan Sorular sayfamızda. Bir siparişle ilgili yazıyorsanız lütfen sipariş numaranızı ekleyin."),
    ("raw", '<p class="legal-links">' + L("Frequently asked questions", "Sıkça sorulan sorular", "/faq") + " · " + L("Order tracking", "Sipariş takibi", "/order-tracking") + "</p>"),
], note=False)

# 9. SSS
faq = [
    ("What are your pieces made of?", "Takılarınız neyden yapılıyor?",
     "Our silver pieces are 925 sterling silver. Plated pieces are coated with gold or rose; the plating is stated on each product page.",
     "Gümüş takılarımız 925 ayar gümüştür. Kaplamalı ürünler altın veya rose ile kaplanır; kaplama bilgisi her ürün sayfasında yazar."),
    ("How do I find my ring size?", "Yüzük ölçümü nasıl bulurum?",
     "Women's rings come in sizes 9 to 18, men's rings in EU sizes 50 to 58 mm. For a reliable fit, have a jeweler measure your finger; our size guide in the footer can help.",
     "Kadın yüzükleri 9–18, erkek yüzükleri AB ölçüsüyle 50–58 mm arasındadır. Güvenilir bir ölçü için parmağınızı bir kuyumcuya ölçtürün; alt bilgideki ölçü rehberi de yardımcı olur."),
    ("Is delivery free?", "Kargo ücretsiz mi?",
     "Delivery is free on all orders over 5,000 TL. For smaller orders, any delivery fee is shown before you confirm your order.",
     "5000 TL üzeri tüm siparişlerde teslimat ücretsizdir. Daha düşük tutarlı siparişlerde varsa teslimat ücreti siparişi onaylamadan önce gösterilir."),
    ("When will my order arrive?", "Siparişim ne zaman gelir?",
     "We prepare and ship your order as soon as possible; delivery takes place within the legal period of 30 days at the latest. You can follow your order on the Order tracking page.",
     "Siparişinizi en kısa sürede hazırlayıp kargoya veririz; teslimat yasal süre olan en geç 30 gün içinde gerçekleşir. Siparişinizi Sipariş takibi sayfasından izleyebilirsiniz."),
    ("Does my order come in a gift box?", "Siparişim hediye kutusunda mı gelir?",
     "Yes. Every piece is delivered in a free KİBELE gift box. You can also design your own gift with Design your gift and add a personal note.",
     "Evet. Her takı ücretsiz KİBELE hediye kutusunda gönderilir. Hediyeni Tasarla ile kendi hediyenizi tasarlayıp kişisel bir not da ekleyebilirsiniz."),
    ("Can I return or exchange a piece?", "İade veya değişim yapabilir miyim?",
     "Yes, within 14 days of delivery. Personalised pieces and opened earrings cannot be returned. Details are on the Returns and Right of Withdrawal page.",
     "Evet, teslimden itibaren 14 gün içinde. Kişiye özel hazırlanan ürünler ve ambalajı açılmış küpeler iade edilemez. Ayrıntılar İade ve Cayma Hakkı sayfasında."),
    ("Is payment secure?", "Ödeme güvenli mi?",
     "Payments are processed through the payment institution; your card details are not stored on our site.",
     "Ödemeler ödeme kuruluşu aracılığıyla alınır; kart bilgileriniz sitemizde saklanmaz."),
    ("How should I care for my jewelry?", "Takılarımın bakımını nasıl yapmalıyım?",
     "Store each piece in its own soft pouch, keep it away from perfume, chlorine and harsh chemicals, and wipe it with a soft, lint-free cloth.",
     "Her takıyı ayrı, yumuşak bir kesede saklayın; parfüm, klor ve sert kimyasallardan uzak tutun ve tüy bırakmayan yumuşak bir bezle silin."),
]
blocks = []
for qe, qt, ae, at in faq:
    blocks.append(("raw", f'<details class="faq-item"><summary data-en="{A(qe)}" data-tr="{A(qt)}">{qe}</summary><p data-en="{A(ae)}" data-tr="{A(at)}">{ae}</p></details>'))
blocks.append(("raw", '<p class="legal-links">' + L("Still have a question? Contact us", "Başka bir sorunuz mu var? Bize ulaşın", "/contact") + "</p>"))
render("faq", None, blocks, note=False)

# 10. SİPARİŞ TAKİBİ (liste tarayıcıda dolar: public/app.js renderOrderTracking)
open(f"{OUT}/order-tracking.html", "w").write(
    '<!-- SİPARİŞ TAKİBİ: Oturumdaki üyenin siparişleri /api/orders/mine üzerinden public/app.js ile dolar. -->\n'
    '<article class="legal-doc">\n'
    + el("p", "Follow the status of the orders you placed with your account.", "Hesabınızla verdiğiniz siparişlerin durumunu buradan izleyebilirsiniz.", "legal-lead") + "\n"
    '<div id="order-tracking"></div>\n</article>\n')
print("ok", sorted(os.listdir(OUT)))
