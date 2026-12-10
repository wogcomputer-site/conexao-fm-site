import { json, readCookie, sha256 } from "./http.js";

const COOKIE = "rcfm_session";
const SESSION_SECONDS = 60 * 60 * 8;

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, key, 256);
  const hex = bytes => [...bytes].map(v => v.toString(16).padStart(2, "0")).join("");
  return `pbkdf2$210000$${hex(salt)}$${hex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  const [kind, roundsText, saltHex, expected] = String(stored || "").split("$");
  if (kind !== "pbkdf2" || !saltHex || !expected) return false;
  const rounds = Number(roundsText);
  if (!Number.isInteger(rounds) || rounds < 100000 || rounds > 500000) return false;
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map(v => parseInt(v, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256);
  const actual = [...new Uint8Array(bits)].map(v => v.toString(16).padStart(2, "0")).join("");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function timingSafeEqual(a, b) {
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return diff === 0;
}

export async function createSession(env, userId, request) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map(v => v.toString(16).padStart(2, "0")).join("");
  const tokenHash = await sha256(token);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString();
  await env.DB.prepare("INSERT INTO admin_sessions (id,user_id,token_hash,expires_at,ip_hash,user_agent) VALUES (?,?,?,?,?,?)")
    .bind(id, userId, tokenHash, expiresAt, await sha256(request.headers.get("CF-Connecting-IP") || "unknown"), (request.headers.get("User-Agent") || "").slice(0, 300)).run();
  return { token, maxAge: SESSION_SECONDS };
}

export async function getSessionUser(request, env) {
  const token = readCookie(request, COOKIE);
  if (!token || !env.DB) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT u.id,u.name,u.email,u.role,u.permissions_json,u.must_change_password,s.id AS session_id FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > datetime('now') AND u.active=1 LIMIT 1"
  ).bind(tokenHash).first();
  if (!row) return null;
  await env.DB.prepare("UPDATE admin_sessions SET last_seen_at=datetime('now') WHERE id=?").bind(row.session_id).run();
  let permissions = [];
  try { permissions = JSON.parse(row.permissions_json || "[]"); } catch {}
  return { id: row.id, name: row.name, email: row.email, role: row.role, permissions, must_change_password: !!row.must_change_password, session_id: row.session_id };
}

export async function requireUser(request, env) {
  const user = await getSessionUser(request, env);
  return user || null;
}

export function unauthorized() {
  return json({ ok: false, error: "Sessão inválida ou expirada. Entre novamente." }, 401);
}

export { COOKIE, SESSION_SECONDS };
