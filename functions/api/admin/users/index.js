import { json, readJson, sameOrigin, normalizeEmail, validEmail } from "../../../_lib/http.js";
import { hashPassword } from "../../../_lib/auth.js";
import { requireSuperadmin, normalizePermissions, safeUser } from "../../../_lib/admin.js";

const ALLOWED_ROLES = ["admin", "editor", "moderator"];

export async function onRequestGet({ request, env }) {
  const access = await requireSuperadmin(request, env);
  if (access.response) return access.response;
  const result = await env.DB.prepare(
    "SELECT id,name,email,role,permissions_json,active,must_change_password,last_login_at,created_at FROM admin_users ORDER BY created_at DESC"
  ).all();
  return json({ ok: true, users: (result.results || []).map(safeUser) });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requireSuperadmin(request, env);
  if (access.response) return access.response;

  let body;
  try { body = await readJson(request, 8000); }
  catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }

  const name = String(body.name || "").trim().slice(0, 100);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  const role = String(body.role || "editor");
  const permissions = normalizePermissions(body.permissions || []);
  if (name.length < 2 || !validEmail(email) || password.length < 14 || password.length > 200) {
    return json({ ok: false, error: "Informe nome, e-mail válido e senha com pelo menos 14 caracteres." }, 400);
  }
  if (!ALLOWED_ROLES.includes(role)) return json({ ok: false, error: "Perfil administrativo inválido." }, 400);
  if (!permissions) return json({ ok: false, error: "A lista de permissões contém opções inválidas." }, 400);

  const id = crypto.randomUUID();
  try {
    const passwordHash = await hashPassword(password);
    const results = await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO admin_users (id,name,email,password_hash,role,permissions_json,active,must_change_password) VALUES (?,?,?,?,?,?,1,1)"
      ).bind(id, name, email, passwordHash, role, JSON.stringify(permissions)),
      env.DB.prepare(
        "INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)"
      ).bind(access.user.id, "admin.user.created", "admin_user", id, JSON.stringify({ email, role, permissions }))
    ]);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) throw new Error("Cadastro não confirmado pelo banco.");
    return json({ ok: true, user: { id, name, email, role, permissions, active: true, must_change_password: true } }, 201);
  } catch (error) {
    if (/UNIQUE constraint failed: admin_users.email/i.test(String(error?.message || ""))) {
      return json({ ok: false, error: "Este e-mail já está cadastrado." }, 409);
    }
    console.error("[admin-users] Falha ao criar usuário:", error?.message || error);
    return json({ ok: false, error: "Não foi possível cadastrar o usuário. Verifique os dados e tente novamente." }, 503);
  }
}
