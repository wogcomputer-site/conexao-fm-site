import { json } from "../../_lib/http.js";
import { getSessionUser } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  const user = await getSessionUser(request, env);
  if (!user) return json({ ok: false, error: "Acesso administrativo necessário." }, 401);
  if (!["superadmin", "admin"].includes(user.role)) return json({ ok: false, error: "Permissão insuficiente." }, 403);
  const [pending, posts, products, sponsors] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM participation_requests WHERE status='pending'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM editorial_posts WHERE status='published'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM products WHERE active=1").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM sponsors WHERE active=1 AND (starts_at IS NULL OR starts_at<=datetime('now')) AND (ends_at IS NULL OR ends_at>=datetime('now'))").first()
  ]);
  return json({ ok: true, counts: { pending_requests: pending?.total || 0, published_posts: posts?.total || 0, active_products: products?.total || 0, active_sponsors: sponsors?.total || 0 } });
}
