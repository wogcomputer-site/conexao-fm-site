import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";

const TIERS = ["gold", "silver", "bronze", "presenter"];
const STATUSES = ["prospect", "active", "paused", "expired"];
const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);
const cents = value => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
};
const validLogo = value =>
  /^https:/i.test(value) ||
  (value.startsWith("/api/media?key=") && /\.(jpg|png|webp|gif)$/i.test(value));

function safe(row) {
  let deliverables = [];
  try { deliverables = JSON.parse(row.deliverables_json || "[]"); } catch {}
  return { ...row, deliverables, active: row.active === 1 };
}

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "sponsors");
  if (access.response) return access.response;
  const result = await env.DB.prepare(
    "SELECT id,name,logo_url,website_url,description,display_order,active,starts_at,ends_at,tier,contract_value_cents,status,contact_name,contact_email,contact_phone,deliverables_json,contract_notes,created_at FROM sponsors ORDER BY CASE tier WHEN 'gold' THEN 1 WHEN 'presenter' THEN 2 WHEN 'silver' THEN 3 ELSE 4 END,display_order,name"
  ).all();
  return json({ ok: true, sponsors: (result.results || []).map(safe) });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "sponsors");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }

  const name = clean(body.name, 140);
  const logo = clean(body.logo_url, 1000);
  const website = clean(body.website_url, 1000);
  const description = clean(body.description, 1200);
  const tier = clean(body.tier, 20);
  const status = clean(body.status || "prospect", 20);
  const value = cents(body.contract_value_cents ?? 0);
  const order = Number(body.display_order || 0);
  const email = clean(body.contact_email, 254);
  const phone = clean(body.contact_phone, 40);
  const contact = clean(body.contact_name, 120);
  const notes = clean(body.contract_notes, 2000);
  const deliverables = Array.isArray(body.deliverables)
    ? body.deliverables.map(item => clean(item, 200)).filter(Boolean).slice(0, 30) : [];
  const starts = clean(body.starts_at, 30) || null;
  const ends = clean(body.ends_at, 30) || null;

  if (name.length < 2 || !validLogo(logo) || !TIERS.includes(tier) || !STATUSES.includes(status) ||
      value === null || !Number.isInteger(order) || order < 0 || order > 9999) {
    return json({ ok: false, error: "Confira nome, URL segura da logomarca, cota, situação, valor e ordem." }, 400);
  }
  if (website && !/^https:\/\//i.test(website)) return json({ ok: false, error: "O endereço do site deve começar com https://." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "E-mail comercial inválido." }, 400);
  if (starts && ends && starts > ends) return json({ ok: false, error: "A data final deve ser posterior à data inicial." }, 400);

  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO sponsors (id,name,logo_url,website_url,description,display_order,active,starts_at,ends_at,tier,contract_value_cents,status,contact_name,contact_email,contact_phone,deliverables_json,contract_notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id, name, logo, website || null, description || null, order, status === "active" ? 1 : 0, starts, ends, tier, value, status, contact || null, email || null, phone || null, JSON.stringify(deliverables), notes || null),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id, "sponsor.created", "sponsor", id, JSON.stringify({ name, tier, status, contract_value_cents: value }))
    ]);
    return json({ ok: true, id, message: "Patrocinador cadastrado." }, 201);
  } catch (error) {
    console.error("[sponsors] create", error?.message || error);
    return json({ ok: false, error: "Não foi possível cadastrar o patrocinador. Verifique se a migração comercial 0002 já foi aplicada no D1 Preview." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "sponsors");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }

  const id = clean(body.id, 80);
  const old = await env.DB.prepare("SELECT * FROM sponsors WHERE id=?").bind(id).first();
  if (!old) return json({ ok: false, error: "Patrocinador não encontrado." }, 404);
  const name = clean(body.name ?? old.name, 140);
  const logo = clean(body.logo_url ?? old.logo_url, 1000);
  const website = clean(body.website_url ?? old.website_url, 1000);
  const description = clean(body.description ?? old.description, 1200);
  const tier = clean(body.tier ?? old.tier, 20);
  const status = clean(body.status ?? old.status, 20);
  const value = cents(body.contract_value_cents ?? old.contract_value_cents);
  const order = Number(body.display_order ?? old.display_order);
  const starts = clean(body.starts_at ?? old.starts_at, 30) || null;
  const ends = clean(body.ends_at ?? old.ends_at, 30) || null;
  let deliverables = [];
  try { deliverables = Array.isArray(body.deliverables) ? body.deliverables.map(item => clean(item, 200)).filter(Boolean).slice(0, 30) : JSON.parse(old.deliverables_json || "[]"); } catch {}
  const contact = clean(body.contact_name ?? old.contact_name, 120);
  const email = clean(body.contact_email ?? old.contact_email, 254);
  const phone = clean(body.contact_phone ?? old.contact_phone, 40);
  const notes = clean(body.contract_notes ?? old.contract_notes, 2000);

  if (name.length < 2 || !validLogo(logo) || !TIERS.includes(tier) || !STATUSES.includes(status) ||
      value === null || !Number.isInteger(order) || order < 0 || order > 9999) {
    return json({ ok: false, error: "Dados inválidos. Confira nome, logomarca, cota, situação e valor." }, 400);
  }
  if (website && !/^https:\/\//i.test(website)) return json({ ok: false, error: "O endereço do site deve começar com https://." }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "E-mail comercial inválido." }, 400);
  if (starts && ends && starts > ends) return json({ ok: false, error: "A data final deve ser posterior à inicial." }, 400);

  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE sponsors SET name=?,logo_url=?,website_url=?,description=?,display_order=?,active=?,starts_at=?,ends_at=?,tier=?,contract_value_cents=?,status=?,contact_name=?,contact_email=?,contact_phone=?,deliverables_json=?,contract_notes=? WHERE id=?")
        .bind(name, logo, website || null, description || null, order, status === "active" ? 1 : 0, starts, ends, tier, value, status, contact || null, email || null, phone || null, JSON.stringify(deliverables), notes || null, id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id, "sponsor.updated", "sponsor", id, JSON.stringify({ name, tier, status, contract_value_cents: value }))
    ]);
    return json({ ok: true, message: "Patrocinador atualizado." });
  } catch (error) {
    console.error("[sponsors] update", error?.message || error);
    return json({ ok: false, error: "Falha ao atualizar patrocinador. Confirme a migração 0002 no D1 Preview." }, 503);
  }
}
