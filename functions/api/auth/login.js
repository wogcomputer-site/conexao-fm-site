import { json, readJson, sameOrigin, normalizeEmail, validEmail, clientIp, sha256, setSessionCookie } from "../../_lib/http.js";
import { verifyPassword, createSession } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  let body;
  try { body = await readJson(request, 3000); } catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (!validEmail(email) || password.length < 1 || password.length > 200) return json({ ok: false, error: "Informe e-mail e senha válidos." }, 400);

  const ipKey = await sha256(clientIp(request));
  const emailKey = await sha256(email);
  const attempts = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM login_attempts WHERE attempted_at >= datetime('now','-15 minutes') AND (email_key=? OR ip_key=?) AND succeeded=0"
  ).bind(emailKey, ipKey).first();
  if ((attempts?.total || 0) >= 8) return json({ ok: false, error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." }, 429);

  const user = await env.DB.prepare("SELECT id,name,email,password_hash,role,active FROM admin_users WHERE email=? COLLATE NOCASE LIMIT 1").bind(email).first();
  const valid = !!user && user.active === 1 && await verifyPassword(password, user.password_hash);
  await env.DB.prepare("INSERT INTO login_attempts (email_key,ip_key,succeeded) VALUES (?,?,?)").bind(emailKey, ipKey, valid ? 1 : 0).run();
  if (!valid) return json({ ok: false, error: "E-mail ou senha incorretos." }, 401);

  const session = await createSession(env, user.id, request);
  await env.DB.prepare("UPDATE admin_users SET last_login_at=datetime('now') WHERE id=?").bind(user.id).run();
  await env.DB.prepare("DELETE FROM login_attempts WHERE attempted_at < datetime('now','-30 days')").run();
  return json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } }, 200, {
    "set-cookie": setSessionCookie(session.token, session.maxAge)
  });
}
