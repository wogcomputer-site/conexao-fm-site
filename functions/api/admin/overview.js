import { json } from "../../_lib/http.js";
import { requirePermission } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "dashboard");
  if (access.response) return access.response;
  const [pending, posts, products, sponsors] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM participation_requests WHERE status='pending'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM editorial_posts WHERE status='published'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM products WHERE active=1").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM sponsors WHERE active=1 AND (starts_at IS NULL OR date(starts_at)<=date('now')) AND (ends_at IS NULL OR date(ends_at)>=date('now'))").first()
  ]);
  return json({ ok: true, counts: { pending_requests: pending?.total || 0, published_posts: posts?.total || 0, active_products: products?.total || 0, active_sponsors: sponsors?.total || 0 } });
}
