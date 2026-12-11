import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";

const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);
const validTime = value => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
const validDay = value => Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 6;

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "streaming");
  if (access.response) return access.response;
  const result = await env.DB.prepare(
    "SELECT id,title,description,host_name,weekday,start_time,end_time,active,display_order,created_at,updated_at FROM programming_slots ORDER BY weekday,start_time,display_order,title"
  ).all();
  return json({ ok: true, slots: result.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "streaming");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }
  const title = clean(body.title, 140);
  const description = clean(body.description, 1000);
  const host = clean(body.host_name, 120);
  const day = Number(body.weekday);
  const start = clean(body.start_time, 5);
  const end = clean(body.end_time, 5);
  const order = Number(body.display_order || 0);
  const active = body.active === false || body.active === 0 ? 0 : 1;
  if (title.length < 2 || !validDay(day) || !validTime(start) || !validTime(end) || start === end ||
      !Number.isInteger(order) || order < 0 || order > 9999) {
    return json({ ok: false, error: "Confira nome, dia, horários e ordem de exibição." }, 400);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO programming_slots (id,title,description,host_name,weekday,start_time,end_time,active,display_order,created_by,updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,title,description||null,host||null,day,start,end,active,order,access.user.id,access.user.id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id,"programming.created","programming_slot",id,JSON.stringify({title,weekday:day,start_time:start,end_time:end,active}))
    ]);
    return json({ ok: true, id, message: "Programa cadastrado." }, 201);
  } catch (error) {
    console.error("[admin-programming] create", error?.message || error);
    return json({ ok: false, error: "Não foi possível cadastrar. Confirme se a migration 0005 está aplicada no D1 Preview." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "streaming");
  if (access.response) return access.response;
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "JSON inválido." }, 400); }
  const id = clean(body.id, 80);
  const old = await env.DB.prepare("SELECT * FROM programming_slots WHERE id=?").bind(id).first();
  if (!old) return json({ ok: false, error: "Programa não encontrado." }, 404);
  const title = clean(body.title ?? old.title, 140);
  const description = clean(body.description ?? old.description, 1000);
  const host = clean(body.host_name ?? old.host_name, 120);
  const day = Number(body.weekday ?? old.weekday);
  const start = clean(body.start_time ?? old.start_time, 5);
  const end = clean(body.end_time ?? old.end_time, 5);
  const order = Number(body.display_order ?? old.display_order);
  const active = body.active === undefined ? old.active : (body.active === false || body.active === 0 ? 0 : 1);
  if (title.length < 2 || !validDay(day) || !validTime(start) || !validTime(end) || start === end ||
      !Number.isInteger(order) || order < 0 || order > 9999) {
    return json({ ok: false, error: "Confira nome, dia, horários e ordem de exibição." }, 400);
  }
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE programming_slots SET title=?,description=?,host_name=?,weekday=?,start_time=?,end_time=?,active=?,display_order=?,updated_by=?,updated_at=datetime('now') WHERE id=?")
        .bind(title,description||null,host||null,day,start,end,active,order,access.user.id,id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id,"programming.updated","programming_slot",id,JSON.stringify({title,weekday:day,start_time:start,end_time:end,active}))
    ]);
    return json({ ok: true, message: "Programa atualizado." });
  } catch (error) {
    console.error("[admin-programming] update", error?.message || error);
    return json({ ok: false, error: "Não foi possível atualizar o programa." }, 503);
  }
}
