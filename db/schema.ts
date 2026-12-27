import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  material: text("material").notNull(),
  stone: text("stone").notNull().default(""),
  series: text("series").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull().default(0),
  active: integer("active").notNull().default(1),
  images: text("images").notNull(),
  tag: text("tag").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
  // Türkçe vitrin: site Türkçeyken gösterilir; boşsa İngilizce alan / EUR fiyatı kullanılır.
  nameTr: text("name_tr").notNull().default(""),
  descriptionTr: text("description_tr").notNull().default(""),
  stoneTr: text("stone_tr").notNull().default(""),
  priceTryCents: integer("price_try_cents").notNull().default(0),
  // Kaplama: "" (yok), "gold" (altın kaplama), "rose" (rose kaplama), "rhodium" (rodyum kaplama). Ana maden material alanındadır;
  // ör. altın kaplama 925 ayar gümüş = material "Silver" + plating "gold" (Altın filtresinde çıkmaz).
  plating: text("plating").notNull().default(""),
  // Ürün ağırlığı (gram), serbest metin: ör. "4,2" veya "4,2 gr". Boşsa ürün sayfasında satır gösterilmez.
  weight: text("weight").notNull().default(""),
});
export const adminMembers = sqliteTable("admin_members", {
  userId: text("user_id").primaryKey(),
  createdAt: text("created_at").notNull(),
});
export const storeSettings = sqliteTable("store_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
export const imageFiles = sqliteTable("image_files", {
  id: text("id").primaryKey(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});
// Club üyeleri: şifre yalnızca PBKDF2 özeti olarak saklanır; ilgi alanları JSON dizi metnidir.
export const members = sqliteTable("members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  newsletter: integer("newsletter").notNull().default(0),
  title: text("title").notNull().default(""),
  firstName: text("first_name").notNull().default(""),
  lastName: text("last_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  birthDate: text("birth_date").notNull().default(""),
  interests: text("interests").notNull().default("[]"),
  // Google ile giriş yapan üyenin Google hesap kimliği ("sub"). Yalnızca Google ile katılanlarda şifre boştur.
  googleSub: text("google_sub").notNull().default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
// E-postayla giriş kodu: üye başına tek aktif kod; 6 haneli kodun yalnızca SHA-256 özeti, 10 dakika ve 5 deneme geçerli.
export const memberLoginCodes = sqliteTable("member_login_codes", {
  memberId: integer("member_id").primaryKey(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});
// Oturumlar: tarayıcıdaki çerezin yalnızca SHA-256 özeti tutulur.
export const memberSessions = sqliteTable("member_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  memberId: integer("member_id").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});
// Şifre sıfırlama: e-postayla gönderilen bağlantıdaki belirtecin yalnızca SHA-256 özeti, 1 saat geçerli.
export const memberPasswordResets = sqliteTable("member_password_resets", {
  tokenHash: text("token_hash").primaryKey(),
  memberId: integer("member_id").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});
// Siparişler: sitedeki siparişler (channel "web") ve panelden girilen site dışı satışlar (channel "manual").
// items: [{ productId, name, size, qty, unitPriceTry, unitPrice }] JSON metni. Durum: new, confirmed, shipped, cancelled.
// İptal edilen siparişin stoku geri eklenir. Tutarlar kuruş/cent cinsindendir.
export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  channel: text("channel").notNull().default("web"),
  status: text("status").notNull().default("new"),
  memberId: integer("member_id"),
  customerName: text("customer_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  city: text("city").notNull().default(""),
  postalCode: text("postal_code").notNull().default(""),
  country: text("country").notNull().default(""),
  note: text("note").notNull().default(""),
  items: text("items").notNull(),
  currency: text("currency").notNull().default("TRY"),
  totalCents: integer("total_cents").notNull().default(0),
  totalTryCents: integer("total_try_cents").notNull().default(0),
  paymentRef: text("payment_ref").notNull().default(""), // iyzico:<paymentId> (kartla ödendiyse)
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
