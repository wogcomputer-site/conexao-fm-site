import { json, readJson, sameOrigin, normalizeEmail, validEmail, setSessionCookie } from "../../_lib/http.js";
import { hashPassword, createSession } from "../../_lib/auth.js";

// O status informa apenas se o primeiro cadastro pode ser iniciado.
// Nunca expõe a chave de configuração nem dados de usuários.
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, can_setup: false, reason: "database_unbound" }, 503);
  if (!env.BOOTSTRAP_SECRET) return json({ ok: true, can_setup: false, reason: "secret_missing" });
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users WHERE role='superadmin'").first();
    const canSetup = Number(row?.total || 0) === 0;
    return json({ ok: true, can_setup: canSetup, reason: canSetup ? "ready" : "already_configured" });
  } catch {
    return json({ ok: false, can_setup: false, reason: "schema_unavailable" }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  if (!env.BOOTSTRAP_SECRET) return json({ ok: false, error: "A chave BOOTSTRAP_SECRET não está configurada no ambiente Preview do Cloudflare." }, 503);

  const supplied = request.headers.get("X-Bootstrap-Secret") || "";
  if (supplied.length !== env.BOOTSTRAP_SECRET.length || supplied !== env.BOOTSTRAP_SECRET) {
    return json({ ok: false, error: "Chave de configuração inválida. Confira o segredo BOOTSTRAP_SECRET no Cloudflare Preview." }, 403);
  }

  let body;
  try { body = await readJson(request, 3000); }
  catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }

  const name = String(body.name || "").trim().slice(0, 100);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (name.length < 2 || !validEmail(email) || password.length < 14 || password.length > 200) {
    return json({ ok: false, error: "Informe nome, e-mail válido e senha com pelo menos 14 caracteres." }, 400);
  }

  try {
    const existing = await env.DB.prepare("SELECT id FROM admin_users WHERE role='superadmin' LIMIT 1").first();
    if (existing) return json({ ok: false, error: "O primeiro acesso já foi concluído. Entre com a conta superadministradora existente." }, 409);

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const inserted = await env.DB.prepare(
      "INSERT INTO admin_users (id,name,email,password_hash,role,permissions_json,active,must_change_password) SELECT ?,?,?,?,'superadmin',?,1,0 WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE role='superadmin')"
    ).bind(id, name, email, passwordHash, JSON.stringify(["*"])).run();

    if (!inserted.meta?.changes) {
      return json({ ok: false, error: "O primeiro acesso foi concluído em outra sessão. Entre com a conta superadministradora existente." }, 409);
    }

    const session = await createSession(env, id, request);
    await env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
      .bind(id, "bootstrap.superadmin.created", "admin_user", id, JSON.stringify({ email })).run();

    return json(
      { ok: true, message: "Superadministrador criado. Você já pode administrar a Rádio Conexão FM." },
      201,
      { "set-cookie": setSessionCookie(session.token, session.maxAge) }
    );
  } catch (error) {
    const message = String(error?.message || "");
    if (/UNIQUE constraint failed: admin_users.email/i.test(message)) {
      return json({ ok: false, error: "Este e-mail já está cadastrado. Informe outro endereço de e-mail." }, 409);
    }
    return json({ ok: false, error: "Não foi possível concluir o primeiro acesso. Verifique se a migração inicial do banco D1 foi aplicada." }, 503);
  }
}
