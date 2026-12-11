import { json, readJson, sameOrigin, normalizeEmail, validEmail, setSessionCookie, sha256 } from "../../_lib/http.js";
import { hashPassword } from "../../_lib/auth.js";

const SESSION_SECONDS = 60 * 60 * 8;

// O status informa apenas se o primeiro cadastro pode ser iniciado.
// Nunca expõe a chave de configuração nem dados de usuários.
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, can_setup: false, reason: "database_unbound" }, 503);
  try {
    const row = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users WHERE role='superadmin'").first();
    const canSetup = Number(row?.total || 0) === 0;
    if (!canSetup) return json({ ok: true, can_setup: false, reason: "already_configured" });
    if (!env.BOOTSTRAP_SECRET) return json({ ok: true, can_setup: false, reason: "secret_missing" });
    return json({ ok: true, can_setup: true, reason: "ready" });
  } catch (error) {
    console.error("[bootstrap] Falha ao consultar estado do primeiro acesso:", error?.message || error);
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

  let stage = "check_existing_superadmin";
  try {
    const existing = await env.DB.prepare("SELECT id FROM admin_users WHERE role='superadmin' LIMIT 1").first();
    if (existing) return json({ ok: false, error: "O primeiro acesso já foi concluído. Entre com a conta superadministradora existente." }, 409);

    // Prepara os dados fora da transação; as três gravações abaixo serão atômicas.
    const id = crypto.randomUUID();
    stage = "hash_password_pbkdf2";
    const passwordHash = await hashPassword(password);
    stage = "generate_session_token";
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = [...tokenBytes].map(value => value.toString(16).padStart(2, "0")).join("");
    stage = "hash_session_token";
    const tokenHash = await sha256(token);
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString().replace("T", " ").slice(0, 19);
    stage = "hash_client_ip";
    const ipHash = await sha256(request.headers.get("CF-Connecting-IP") || "unknown");
    const userAgent = (request.headers.get("User-Agent") || "").slice(0, 300);

    stage = "d1_batch_create_user_session_audit";
    const results = await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO admin_users (id,name,email,password_hash,role,permissions_json,active,must_change_password) SELECT ?,?,?,?,'superadmin',?,1,0 WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE role='superadmin')"
      ).bind(id, name, email, passwordHash, JSON.stringify(["*"])),
      env.DB.prepare(
        "INSERT INTO admin_sessions (id,user_id,token_hash,expires_at,ip_hash,user_agent) SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM admin_users WHERE id=? AND role='superadmin')"
      ).bind(sessionId, id, tokenHash, expiresAt, ipHash, userAgent, id),
      env.DB.prepare(
        "INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM admin_users WHERE id=? AND role='superadmin')"
      ).bind(id, "bootstrap.superadmin.created", "admin_user", id, JSON.stringify({ email }), id)
    ]);

    stage = "validate_d1_batch_results";
    if (!Number(results?.[0]?.meta?.changes || 0)) {
      return json({ ok: false, error: "O primeiro acesso já foi concluído em outra sessão. Entre com a conta superadministradora existente." }, 409);
    }
    if (Number(results?.[1]?.meta?.changes || 0) !== 1 || Number(results?.[2]?.meta?.changes || 0) !== 1) {
      throw new Error("A transação de criação não concluiu todas as gravações esperadas.");
    }

    stage = "issue_session_cookie";
    return json(
      { ok: true, message: "Superadministrador criado. Você já pode administrar a Rádio Conexão FM." },
      201,
      { "set-cookie": setSessionCookie(token, SESSION_SECONDS) }
    );
  } catch (error) {
    const message = String(error?.message || "");
    console.error("[bootstrap] Falha ao criar superadministrador:", {
      name: error?.name || "Error",
      message
    });
    if (/UNIQUE constraint failed: admin_users.email/i.test(message)) {
      return json({ ok: false, error: "Este e-mail já está cadastrado. Informe outro endereço de e-mail." }, 409);
    }
    if (/no such table|no such column/i.test(message)) {
      return json({ ok: false, error: "A estrutura do banco D1 está incompleta. Verifique a migração inicial antes de repetir o cadastro." }, 503);
    }
    // O segredo de bootstrap já foi validado antes de entrar neste bloco.
    // Retorna diagnóstico limitado para permitir suporte mesmo quando o painel de logs falhar.
    const safeMessage = message.replace(/[\r\n\t]+/g, " ").slice(0, 180);
    const diagnostic = `Etapa: ${stage} | Tipo: ${error?.name || "Error"} | Detalhe: ${safeMessage || "sem mensagem"}`;
    return json({
      ok: false,
      error: "Não foi possível concluir o primeiro acesso. " + diagnostic
    }, 503);
  }
}
