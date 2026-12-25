import { collectionPages, informationPages } from "./page-config.js";
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
/** Ortak kabuk tek yerde tutulur: logo, menü, sepet, alt bölüm ve scriptler. */
export function createPageRenderer({
  shell,
  productList,
  collectionLayout,
  materialsContent,
  worldContent,
  accountContent = "",
  utilityLayout = "",
  utilityContent = {},
  productLayout = "",
}) {
  const home = shell.replace("<!-- PRODUCT_LIST -->", productList);
  function renderInner(config, content, path, kind = "collection", layout = collectionLayout) {
    let main = layout.replace("<!-- PAGE_CONTENT -->", content);
    const tokens = {
      TITLE_EN: config.en,
      TITLE_TR: config.tr,
      DESCRIPTION_EN: config.descriptionEn,
      DESCRIPTION_TR: config.descriptionTr,
    };
    for (const [name, value] of Object.entries(tokens))
      main = main.replaceAll("{{" + name + "}}", escapeHtml(value));
    let html = home
      .replace(/<main>[\s\S]*?<\/main>/, main)
      .replace(
        /<body[^>]*>/,
        `<body class="inner-page" data-page-kind="${kind}" data-default-category="${config.category || "All"}" data-default-material="${config.material || "All"}" data-default-series="${config.series || ""}">`,
      )
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(config.tr || config.en)} — KİBELE</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${escapeHtml(config.tr || config.en)} — KİBELE"`)
      // Büyük açılış fotoğrafı yalnızca ana sayfada; iç sayfalarda önceden yüklenmez.
      .replace(/<link\s+rel="preload"\s+as="image"\s+href="[^"]*"\s*\/?>/, "")
      .replace(/(<meta\s+name="description"\s+content=")[^"]*"/, `$1${escapeHtml(config.descriptionTr || config.descriptionEn)}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/, `$1${escapeHtml(config.descriptionTr || config.descriptionEn)}"`);
    html = html.replace(/<nav id="main-nav"[\s\S]*?<\/nav>/, (menu) =>
      menu.replace(`href="${path}"`, `href="${path}" aria-current="page"`),
    );
    html = html.replace('class="skip" href="#categories"', 'class="skip" href="#page-main"');
    return { html, status: 200 };
  }
  return {
    home,
    collection(slug) {
      const config = Object.hasOwn(collectionPages, slug) ? collectionPages[slug] : null;
      if (!config) {
        return {
          html: home
            .replace(
              /<main>[\s\S]*?<\/main>/,
              '<main id="page-main" class="not-found"><h1>Page not found / Sayfa bulunamadı</h1><a class="button dark" href="/">Ana sayfaya dön / Back to home</a></main>',
            )
            .replace(
              '<body data-page-kind="home"',
              '<body class="inner-page" data-page-kind="info"',
            ),
          status: 404,
        };
      }
      return renderInner(config, productList, "/collections/" + slug);
    },
    account(content) {
      return renderInner(
        informationPages.account,
        accountContent.replace("<!-- ACCOUNT_CONTENT -->", content),
        "/account",
        "info",
      );
    },
    /** Club üyesinin Hesabım sayfası: "Ana sayfa / Hesabım / Genel bakış" yolu. */
    memberAccount(content) {
      const page = renderInner(informationPages.account, content, "/account", "member");
      page.html = page.html
        .replace(
          '<a href="/collections/all" data-en="Jewelry" data-tr="Takılar">Jewelry</a>',
          '<a href="/account" data-en="My account" data-tr="Hesabım">My account</a>',
        )
        .replace(
          /(<span aria-current="page") data-en="My account" data-tr="Hesabım">My account<\/span>/,
          '$1 data-en="Overview" data-tr="Genel bakış">Overview</span>',
        )
        .replace(
          /<span class="eyebrow" data-en="THE KİBELE COLLECTION"[\s\S]*?<\/span>\s*/,
          "",
        );
      return page;
    },
    /** Favoriler, sepet ve oturum açma: görselsiz, ortalanmış yardımcı sayfalar. */
    utility(slug) {
      return renderInner(
        informationPages[slug],
        utilityContent[slug] || "",
        "/" + slug,
        slug,
        utilityLayout,
      );
    },
    /** Ürün sayfası (/products/:id): kabuk sunucuda, ürün bilgileri tarayıcıda doldurulur. */
    product(id) {
      const productId = /^\d+$/.test(String(id)) ? String(id) : "0";
      const page = renderInner(
        { en: "Product", tr: "Ürün", descriptionEn: "KİBELE jewelry", descriptionTr: "KİBELE takı" },
        "",
        "/products/" + productId,
        "product",
        productLayout.replaceAll("{{PRODUCT_ID}}", productId),
      );
      return page;
    },
    information(slug) {
      const config = informationPages[slug];
      return renderInner(
        config,
        slug === "materials" ? materialsContent : worldContent,
        "/" + slug,
        "info",
      );
    },
  };
}
