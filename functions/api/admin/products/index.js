import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";

const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);
const slugify = value => clean(value, 180).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 160);
const validImage = value => !value || /^https:\/\//i.test(value) || (/^\/api\/media\?key=/.test(value) && /\.(jpg|png|webp|gif)$/i.test(value));
const validPaymentUrl = value => !value || /^https:\/\//i.test(value);

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "products");
  if (access.response) return access.response;
  const result = await env.DB.prepare(
    "SELECT id,name,slug,description,category,price_cents,stock,image_url,payment_url,images_json,active,created_at,updated_at FROM products ORDER BY updated_at DESC LIMIT 300"
  ).all();
  return json({ ok: true, products: result.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "products");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }

  const name = clean(body.name, 160);
  const slug = slugify(body.slug || name);
  const description = clean(body.description, 3000);
  const category = clean(body.category, 80);
  const price = Number(body.price_cents);
  const stock = Number(body.stock);
  const image = clean(body.image_url, 1000);
  const payment = clean(body.payment_url, 1000);
  const images = Array.isArray(body.images) ? body.images.slice(0, 5).map(value => clean(value, 1000)) : [];
  const requestedActive = body.active === true || body.active === 1;
  if (name.length < 2 || !slug || category.length < 2 || !Number.isSafeInteger(price) || price < 0 ||
      !Number.isSafeInteger(stock) || stock < 0 || !validImage(image) || !validPaymentUrl(payment) || (images.length > 0 && images.length < 3) || images.some(value => !validImage(value))) {
    return json({ ok: false, error: "Confira nome, categoria, preço, estoque e imagem do produto." }, 400);
  }
  const active = requestedActive && stock > 0 ? 1 : 0;
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO products (id,name,slug,description,category,price_cents,stock,image_url,payment_url,images_json,active) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id, name, slug, description || null, category, price, stock, image || images[0] || null, payment || null, JSON.stringify(images), active),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id, "product.created", "product", id, JSON.stringify({ name, category, price_cents: price, stock, active }))
    ]);
    return json({ ok: true, id, message: "Produto cadastrado." }, 201);
  } catch (error) {
    if (/UNIQUE constraint failed: products.slug/i.test(String(error?.message || ""))) return json({ ok: false, error: "Este endereço já está em uso. Altere o slug." }, 409);
    console.error("[admin-products] create:", error?.message || error);
    return json({ ok: false, error: "Não foi possível cadastrar o produto." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "products");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }
  const id = clean(body.id, 80);
  const old = await env.DB.prepare("SELECT * FROM products WHERE id=?").bind(id).first();
  if (!old) return json({ ok: false, error: "Produto não encontrado." }, 404);

  const name = clean(body.name ?? old.name, 160);
  const slug = slugify(body.slug === undefined ? old.slug : (body.slug || name));
  const description = clean(body.description ?? old.description, 3000);
  const category = clean(body.category ?? old.category, 80);
  const price = Number(body.price_cents ?? old.price_cents);
  const stock = Number(body.stock ?? old.stock);
  const image = clean(body.image_url ?? old.image_url, 1000);
  const payment = clean(body.payment_url ?? old.payment_url, 1000);
  let images = [];
  try { images = body.images === undefined ? JSON.parse(old.images_json || "[]") : (Array.isArray(body.images) ? body.images.slice(0, 5).map(value => clean(value, 1000)) : []); } catch { images = []; }
  const requestedActive = body.active === undefined ? old.active === 1 : (body.active === true || body.active === 1);
  if (name.length < 2 || !slug || category.length < 2 || !Number.isSafeInteger(price) || price < 0 ||
      !Number.isSafeInteger(stock) || stock < 0 || !validImage(image) || !validPaymentUrl(payment) || (images.length > 0 && images.length < 3) || images.some(value => !validImage(value))) {
    return json({ ok: false, error: "Dados inválidos. Confira nome, categoria, preço, estoque e imagem." }, 400);
  }
  const active = requestedActive && stock > 0 ? 1 : 0;
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE products SET name=?,slug=?,description=?,category=?,price_cents=?,stock=?,image_url=?,payment_url=?,images_json=?,active=?,updated_at=datetime('now') WHERE id=?")
        .bind(name, slug, description || null, category, price, stock, image || images[0] || null, payment || null, JSON.stringify(images), active, id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id, "product.updated", "product", id, JSON.stringify({ name, category, price_cents: price, stock, active }))
    ]);
    return json({ ok: true, message: "Produto atualizado." });
  } catch (error) {
    if (/UNIQUE constraint failed: products.slug/i.test(String(error?.message || ""))) return json({ ok: false, error: "Este endereço já está em uso. Altere o slug." }, 409);
    console.error("[admin-products] update:", error?.message || error);
    return json({ ok: false, error: "Não foi possível atualizar o produto." }, 503);
  }
}
