import { json, sameOrigin } from "../../../../_lib/http.js";
import { requirePermission } from "../../../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "requests");
  if (access.response) return access.response;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "all";
  const allowed = ["all", "pending", "approved", "rejected", "published", "archived"];
  if (!allowed.includes(status)) return json({ ok: false, error: "Filtro inválido." }, 400);
  const query = status === "all"
    ? "SELECT id,request_type,name,city,contact,message,status,moderation_note,created_at,reviewed_at FROM participation_requests ORDER BY created_at DESC LIMIT 200"
    : "SELECT id,request_type,name,city,contact,message,status,moderation_note,created_at,reviewed_at FROM participation_requests WHERE status=? ORDER BY created_at DESC LIMIT 200";
  const result = status === "all"
    ? await env.DB.prepare(query).all()
    : await env.DB.prepare(query).bind(status).all();
  return json({ ok: true, requests: result.results || [] });
}

export async function onRequestPatch({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "requests");
  if (access.response) return access.response;
  let body;
  try {
    const type = request.headers.get("content-type") || "";
    if (!type.toLowerCase().includes("application/json")) throw new Error("Formato inválido.");
    body = await request.json();
  } catch { return json({ ok: false, error: "Envie os dados no formato JSON." }, 400); }

  const id = String(body.id || "").trim();
  const status = String(body.status || "");
  const note = String(body.moderation_note || "").trim().slice(0, 1000);
  if (!id || !["approved", "rejected", "published", "archived", "pending"].includes(status)) {
    return json({ ok: false, error: "Solicitação ou situação inválida." }, 400);
  }
  const existing = await env.DB.prepare("SELECT id FROM participation_requests WHERE id=?").bind(id).first();
  if (!existing) return json({ ok: false, error: "Solicitação não encontrada." }, 404);
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE participation_requests SET status=?,moderation_note=?,reviewed_by=?,reviewed_at=datetime('now') WHERE id=?")
        .bind(status, note || null, access.user.id, id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id, "participation.moderated", "participation_request", id, JSON.stringify({ status, moderation_note: note }))
    ]);
    return json({ ok: true, message: "Solicitação atualizada." });
  } catch (error) {
    console.error("[admin-requests] Falha ao moderar solicitação:", error?.message || error);
    return json({ ok: false, error: "Não foi possível atualizar a solicitação." }, 503);
  }
}
