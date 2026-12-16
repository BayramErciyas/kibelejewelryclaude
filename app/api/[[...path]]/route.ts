import { env } from "cloudflare:workers";
import { handleCatalog } from "../../../lib/catalog-service.js";
import { handleMembers } from "../../../lib/member-service.js";
import { handleOrders } from "../../../lib/order-service.js";
export const dynamic = "force-dynamic";
// /api/members/* üyelik, /api/orders* ve /api/admin/orders*, /api/admin/sales sipariş hizmetine;
// diğer tüm /api istekleri katalog hizmetine gider.
const ORDER_PATH = /^\/api\/(orders(\/|$)|admin\/orders(\/|$)|admin\/sales$)/;
const handle = (request: Request) => {
  const path = new URL(request.url).pathname;
  if (path.startsWith("/api/members/")) return handleMembers(request, env);
  if (ORDER_PATH.test(path)) return handleOrders(request, env);
  return handleCatalog(request, env);
};
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
