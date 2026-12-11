import { json, readJson, sameOrigin } from "../../_lib/http.js";
import { getSessionUser, hashPassword, verifyPassword } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const user = await getSessionUser(request, env);
  if (!user) return json({ ok: false, error: "Sua sessão expirou. Entre novamente." }, 401);

  let body;
  try { body = await readJson(request, 3000); }
  catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }

  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");
  if (newPassword.length < 14 || newPassword.length > 200) {
    return json({ ok: false, error: "A nova senha deve ter entre 14 e 200 caracteres." }, 400);
  }

  const record = await env.DB.prepare("SELECT password_hash FROM admin_users WHERE id=? AND active=1").bind(user.id).first();
  if (!record || !(await verifyPassword(currentPassword, record.password_hash))) {
    return json({ ok: false, error: "A senha atual está incorreta." }, 403);
  }

  try {
    const passwordHash = await hashPassword(newPassword);
    await env.DB.batch([
      env.DB.prepare("UPDATE admin_users SET password_hash=?,must_change_password=0,updated_at=datetime('now') WHERE id=?").bind(passwordHash, user.id),
      env.DB.prepare("DELETE FROM admin_sessions WHERE user_id=? AND id<>?").bind(user.id, user.session_id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)").bind(user.id, "admin.password.changed", "admin_user", user.id, JSON.stringify({ forced: !!user.must_change_password }))
    ]);
    return json({ ok: true, message: "Senha alterada com sucesso." });
  } catch (error) {
    console.error("[change-password] Falha ao alterar senha:", error?.message || error);
    return json({ ok: false, error: "Não foi possível alterar a senha." }, 503);
  }
}
