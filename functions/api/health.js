import { json } from "../_lib/http.js";

const REQUIRED_COLUMNS = Object.freeze({
  admin_users: ["id", "name", "email", "password_hash", "role", "permissions_json", "active", "must_change_password"],
  admin_sessions: ["id", "user_id", "token_hash", "expires_at"],
  login_attempts: ["id", "email_key", "ip_key", "attempted_at", "succeeded"],
  participation_requests: ["id", "request_type", "name", "message", "status", "consent_at"],
  editorial_posts: ["id", "title", "slug", "body", "content_type", "status", "scheduled_at", "published_at"],
  products: ["id", "name", "slug", "category", "price_cents", "stock", "image_url", "active", "payment_url", "images_json"],
  sponsors: ["id", "name", "logo_url", "display_order", "active", "starts_at", "ends_at", "tier", "contract_value_cents", "status", "contact_name", "contact_email", "contact_phone", "deliverables_json", "contract_notes"],
  audit_logs: ["id", "actor_user_id", "action", "entity_type", "entity_id", "details_json", "created_at"],
  programming_slots: ["id", "title", "description", "host_name", "weekday", "start_time", "end_time", "active", "display_order", "created_by", "updated_by"]
});

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({
      ok: false,
      database: "unbound",
      schema: "unavailable",
      error: "Binding D1 DB não encontrado neste ambiente."
    }, 503);
  }

  try {
    const tableResult = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all();
    const tables = new Set((tableResult.results || []).map(row => row.name));
    const missingTables = Object.keys(REQUIRED_COLUMNS).filter(name => !tables.has(name));
    const missingColumns = {};

    for (const [table, required] of Object.entries(REQUIRED_COLUMNS)) {
      if (!tables.has(table)) continue;
      const result = await env.DB.prepare(`PRAGMA table_info("${table}")`).all();
      const available = new Set((result.results || []).map(column => column.name));
      const missing = required.filter(name => !available.has(name));
      if (missing.length) missingColumns[table] = missing;
    }

    const ready = missingTables.length === 0 && Object.keys(missingColumns).length === 0;
    return json({
      ok: ready,
      database: "connected",
      schema: ready ? "ready" : "migration_pending",
      media_storage: env.MEDIA ? "bound" : "unbound",
      missing_tables: missingTables,
      missing_columns: missingColumns
    }, ready ? 200 : 503);
  } catch (error) {
    console.error("[health] Falha ao verificar D1:", error?.message || error);
    return json({
      ok: false,
      database: "error",
      schema: "unavailable",
      error: "Não foi possível verificar a estrutura do banco D1."
    }, 503);
  }
}
