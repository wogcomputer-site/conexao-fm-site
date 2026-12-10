import { json, readJson, sameOrigin, normalizeEmail, validEmail, setSessionCookie } from "../../../_lib/http.js";
import { hashPassword, createSession } from "../../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  if (!env.BOOTSTRAP_SECRET) return json({ ok: false, error: "Configuração inicial ainda não habilitada pelo administrador do ambiente." }, 503);
  const supplied = request.headers.get("X-Bootstrap-Secret") || "";
  if (supplied.length !== env.BOOTSTRAP_SECRET.length || supplied !== env.BOOTSTRAP_SECRET) return json({ ok: false, error: "Chave de configuração inválida." }, 403);

  const existing = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_users WHERE role='superadmin'").first();
  if ((existing?.total || 0) > 0) return json({ ok: false, error: "O superadministrador inicial já foi criado." }, 409);

  let body;
  try { body = await readJson(request, 3000); } catch (error) { return json({ ok: false, error: error.message || "JSON inválido." }, 400); }
  const name = String(body.name || "").trim().slice(0, 100);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (name.length < 2 || !validEmail(email) || password.length < 14 || password.length > 200) {
    return json({ ok: false, error: "Informe nome, e-mail válido e senha com pelo menos 14 caracteres." }, 400);
  }
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare("INSERT INTO admin_users (id,name,email,password_hash,role,permissions_json,active,must_change_password) VALUES (?,?,?,?,?,?,1,0)")
      .bind(id, name, email, await hashPassword(password), "superadmin", JSON.stringify(["*"])).run();
  } catch {
    return json({ ok: false, error: "Não foi possível criar o superadministrador. Verifique se o e-mail já está cadastrado." }, 409);
  }
  const session = await createSession(env, id, request);
  await env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
    .bind(id, "bootstrap.superadmin.created", "admin_user", id, JSON.stringify({ email })).run();
  return json({ ok: true, message: "Superadministrador criado. Guarde suas credenciais em local seguro." }, 201, {
    "set-cookie": setSessionCookie(session.token, session.maxAge)
  });
}
