import { json } from "../_lib/http.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, database: "unbound", error: "Binding D1 DB não encontrado neste ambiente." }, 503);
  try {
    const result = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
    const tables = (result.results || []).map(row => row.name);
    const required = ["admin_users","admin_sessions","login_attempts","participation_requests","editorial_posts","products","sponsors","audit_logs"];
    const missing = required.filter(name => !tables.includes(name));
    return json({ ok: missing.length === 0, database: "connected", schema: missing.length === 0 ? "ready" : "migration_pending", media_storage: env.MEDIA ? "bound" : "unbound", tables, missing });
  } catch {
    return json({ ok: false, database: "error", error: "Não foi possível consultar o banco D1." }, 503);
  }
}
