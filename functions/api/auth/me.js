import { json } from "../../_lib/http.js";
import { getSessionUser } from "../../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Banco D1 não está vinculado a este ambiente." }, 503);
  const user = await getSessionUser(request, env);
  if (!user) return json({ ok: false, user: null }, 401);
  return json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: user.permissions, must_change_password: user.must_change_password } });
}
