import { json, readJson, sameOrigin, normalizeEmail, validEmail } from "../../../_lib/http.js";
import { hashPassword } from "../../../_lib/auth.js";
import { requireSuperadmin, normalizePermissions, safeUser } from "../../../_lib/admin.js";

const ALLOWED_ROLES = ["admin", "editor", "moderator"];

export async function onRequestPatch({ request, env, params }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requireSuperadmin(request, env);
  if (access.response) return access.response;

  const id = String(params?.id || "");
  if (!id) return json({ ok: false, error: "Identificador de usuário inválido." }, 400);

  let body;
  try { body = await readJson(request, 8000); }
  catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }

  const current = await env.DB.prepare(
    "SELECT id,name,email,role,permissions_json,active,must_change_password,last_login_at,created_at FROM admin_users WHERE id=?"
  ).bind(id).first();
  if (!current) return json({ ok: false, error: "Usuário não encontrado." }, 404);
  if (current.role === "superadmin") return json({ ok: false, error: "A conta superadministradora principal não pode ser alterada por este recurso." }, 403);
  if (id === access.user.id && body.active === false) return json({ ok: false, error: "Você não pode desativar sua própria conta." }, 400);

  const name = body.name === undefined ? current.name : String(body.name).trim().slice(0, 100);
  const email = body.email === undefined ? current.email : normalizeEmail(body.email);
  const role = body.role === undefined ? current.role : String(body.role);
  const permissions = body.permissions === undefined ? JSON.parse(current.permissions_json || "[]") : normalizePermissions(body.permissions);
  const active = body.active === undefined ? current.active : (body.active === true ? 1 : body.active === false ? 0 : -1);
  const password = body.password === undefined ? "" : String(body.password);

  if (name.length < 2 || !validEmail(email)) return json({ ok: false, error: "Informe nome e e-mail válidos." }, 400);
  if (!ALLOWED_ROLES.includes(role)) return json({ ok: false, error: "Perfil administrativo inválido." }, 400);
  if (!permissions) return json({ ok: false, error: "A lista de permissões contém opções inválidas." }, 400);
  if (![0, 1].includes(active)) return json({ ok: false, error: "Estado de ativação inválido." }, 400);
  if (password && (password.length < 14 || password.length > 200)) return json({ ok: false, error: "A nova senha deve ter entre 14 e 200 caracteres." }, 400);

  try {
    const passwordHash = password ? await hashPassword(password) : null;
    const result = await env.DB.batch([
      env.DB.prepare(
        "UPDATE admin_users SET name=?,email=?,role=?,permissions_json=?,active=?,password_hash=COALESCE(?,password_hash),must_change_password=CASE WHEN ? IS NULL THEN must_change_password ELSE 1 END,updated_at=datetime('now') WHERE id=? AND role<>'superadmin'"
      ).bind(name, email, role, JSON.stringify(permissions), active, passwordHash, passwordHash, id),
      env.DB.prepare(
        "INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)"
      ).bind(access.user.id, "admin.user.updated", "admin_user", id, JSON.stringify({ email, role, permissions, active, password_changed: !!passwordHash }))
    ]);
    if (Number(result?.[0]?.meta?.changes || 0) !== 1) return json({ ok: false, error: "Não foi possível atualizar o usuário." }, 409);
    if (passwordHash || active === 0) {
      await env.DB.prepare("DELETE FROM admin_sessions WHERE user_id=?").bind(id).run();
    }
    const updated = await env.DB.prepare(
      "SELECT id,name,email,role,permissions_json,active,must_change_password,last_login_at,created_at FROM admin_users WHERE id=?"
    ).bind(id).first();
    return json({ ok: true, user: safeUser(updated) });
  } catch (error) {
    if (/UNIQUE constraint failed: admin_users.email/i.test(String(error?.message || ""))) {
      return json({ ok: false, error: "Este e-mail já está cadastrado por outro usuário." }, 409);
    }
    console.error("[admin-users] Falha ao atualizar usuário:", error?.message || error);
    return json({ ok: false, error: "Não foi possível atualizar o usuário." }, 503);
  }
}
