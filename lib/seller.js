// SATICI BİLGİLERİ (künye): Yasal sayfalar, Künye ve İletişim bu tek kaynaktan dolar.
// Boş bırakılan alan sayfalarda gösterilmez. Bilgiler girilince yalnızca bu dosya güncellenir.
export const SELLER = {
  brand: "KİBELE",
  website: "https://kibelejewelry.com",
  companyName: "Kibele Jewelry", // Ticari unvan (ör. "… Kuyumculuk Ltd. Şti." veya şahıs adı)
  address: "İsali Gaferli Avcılar Mahallesi, Müze Caddesi No:26, Göreme / Nevşehir", // Açık adres
  phone: "", // Müşteri hizmetleri telefonu
  whatsapp: "905050349650", // WhatsApp numarası, yalnızca rakam (ör. 905xxxxxxxxx)
  email: "kibelejewellery@gmail.com", // Müşteri hizmetleri e-postası
  kep: "", // KEP adresi (varsa)
  taxOffice: "", // Vergi dairesi
  taxNumber: "", // Vergi / T.C. kimlik no
  mersis: "", // MERSİS no (şirketse)
  etbis: "", // ETBİS kayıt no
  instagram: "https://www.instagram.com/kibele.jewelry", // Instagram adresi (tam URL)
  hosting: "Cloudflare, Inc. (yer sağlayıcı)",
};
const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const row = (en, tr, value, href) =>
  value
    ? `<div><dt data-en="${en}" data-tr="${tr}">${en}</dt><dd>${href ? `<a href="${esc(href)}">${esc(value)}</a>` : esc(value)}</dd></div>`
    : "";
/** <!-- SELLER_INFO -->: satıcı kimlik ve iletişim bilgileri. */
export function sellerInfoHtml() {
  const s = SELLER;
  const rows = [
    row("Seller", "Satıcı", s.companyName || s.brand),
    row("Brand", "Marka", s.companyName ? s.brand : ""),
    row("Address", "Adres", s.address),
    row("Phone", "Telefon", s.phone, s.phone && "tel:" + s.phone.replace(/[^\d+]/g, "")),
    row("WhatsApp", "WhatsApp", s.whatsapp && s.whatsapp.replace(/^(\d{2})(\d{3})(\d{3})(\d{2})(\d{2})$/, "+$1 $2 $3 $4 $5"), s.whatsapp && "https://wa.me/" + s.whatsapp),
    row("E-mail", "E-posta", s.email, s.email && "mailto:" + s.email),
    row("Registered e-mail (KEP)", "KEP adresi", s.kep),
    row("Tax office", "Vergi dairesi", s.taxOffice),
    row("Tax number", "Vergi no", s.taxNumber),
    row("MERSİS number", "MERSİS no", s.mersis),
    row("ETBİS registration", "ETBİS kayıt no", s.etbis),
    row("Instagram", "Instagram", s.instagram && "@" + s.instagram.replace(/\/$/, "").split("/").pop(), s.instagram),
    row("Website", "İnternet sitesi", s.website.replace("https://", ""), s.website),
    row("Hosting provider", "Yer sağlayıcı", s.hosting),
  ].join("");
  const complete = s.companyName && s.address && (s.phone || s.email);
  return (
    `<dl class="seller-info">${rows}</dl>` +
    (complete
      ? ""
      : `<p class="seller-note" data-en="Our full company details will be published here shortly." data-tr="Firma bilgilerimizin tamamı kısa süre içinde bu alanda yayınlanacaktır.">Our full company details will be published here shortly.</p>`)
  );
}
