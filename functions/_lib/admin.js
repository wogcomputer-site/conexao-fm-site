import { json } from "./http.js";
import { getSessionUser } from "./auth.js";

export const ADMIN_PERMISSIONS = Object.freeze([
  "dashboard", "requests", "content", "products", "sponsors",
  "users", "streaming", "settings", "reports"
]);

export async function requireSuperadmin(request, env) {
  if (!env.DB) return { response: json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503) };
  const user = await getSessionUser(request, env);
  if (!user) return { response: json({ ok: false, error: "Autenticação necessária." }, 401) };
  if (user.must_change_password) return { response: json({ ok: false, error: "Altere sua senha antes de acessar a administração." }, 403) };
  if (user.role !== "superadmin") return { response: json({ ok: false, error: "Apenas o superadministrador pode gerenciar usuários." }, 403) };
  return { user };
}

export function normalizePermissions(value) {
  if (!Array.isArray(value)) return null;
  const permissions = [...new Set(value.map(item => String(item)))];
  if (permissions.some(item => !ADMIN_PERMISSIONS.includes(item))) return null;
  return permissions;
}

export function safeUser(row) {
  let permissions = [];
  try { permissions = JSON.parse(row.permissions_json || "[]"); } catch {}
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    permissions,
    active: row.active === 1,
    must_change_password: row.must_change_password === 1,
    last_login_at: row.last_login_at,
    created_at: row.created_at
  };
}

export async function requirePermission(request, env, permission) {
  if (!env.DB) return { response: json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503) };
  const user = await getSessionUser(request, env);
  if (!user) return { response: json({ ok: false, error: "Autenticação necessária." }, 401) };
  if (user.must_change_password) return { response: json({ ok: false, error: "Altere sua senha antes de acessar a administração." }, 403) };
  const allowed = user.role === "superadmin" || (Array.isArray(user.permissions) && user.permissions.includes(permission));
  if (!allowed) return { response: json({ ok: false, error: "Permissão insuficiente para este módulo." }, 403) };
  return { user };
}
