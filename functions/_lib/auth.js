import { readCookie, sha256 } from "./http.js";
const COOKIE = "rcfm_session";
const SESSION_SECONDS = 60 * 60 * 8;
const PASSWORD_SCHEME = "pbkdf2-chain-v1";
const PASSWORD_ITERATIONS_PER_STAGE = 100000;
const PASSWORD_STAGES = 3;
const PASSWORD_KEY_LENGTH = 256;

async function pbkdf2Stage(passwordBytes, salt, stage) {
  const material = await crypto.subtle.importKey("raw", passwordBytes, "PBKDF2", false, ["deriveBits"]);
  const stageSalt = new Uint8Array(salt.length + 1);
  stageSalt.set(salt);
  stageSalt[stageSalt.length - 1] = stage;
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: stageSalt, iterations: PASSWORD_ITERATIONS_PER_STAGE },
    material,
    PASSWORD_KEY_LENGTH
  );
  return new Uint8Array(bits);
}

function toHex(bytes) {
  return [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  return new Uint8Array(hex.match(/.{2}/g).map(value => parseInt(value, 16)));
}

async function derivePassword(password, salt) {
  let value = new TextEncoder().encode(password);
  for (let stage = 1; stage <= PASSWORD_STAGES; stage++) {
    value = await pbkdf2Stage(value, salt, stage);
  }
  return value;
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePassword(password, salt);
  return PASSWORD_SCHEME + "$" + PASSWORD_ITERATIONS_PER_STAGE * PASSWORD_STAGES + "$" + toHex(salt) + "$" + toHex(derived);
}

export async function verifyPassword(password, stored) {
  const [scheme, roundsText, saltHex, expectedHex] = String(stored || "").split("$");
  if (scheme !== PASSWORD_SCHEME || !saltHex || !expectedHex || !/^[a-f0-9]{32}$/.test(saltHex) || !/^[a-f0-9]{64}$/.test(expectedHex)) return false;
  if (Number(roundsText) !== PASSWORD_ITERATIONS_PER_STAGE * PASSWORD_STAGES) return false;
  const actual = toHex(await derivePassword(password, fromHex(saltHex)));
  let difference = actual.length ^ expectedHex.length;
  for (let index = 0; index < Math.max(actual.length, expectedHex.length); index++) {
    difference |= (actual.charCodeAt(index) || 0) ^ (expectedHex.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export async function createSession(env, userId, request) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map(v => v.toString(16).padStart(2, "0")).join("");
  const tokenHash = await sha256(token);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString().replace("T", " ").slice(0, 19);
  await env.DB.prepare("INSERT INTO admin_sessions (id,user_id,token_hash,expires_at,ip_hash,user_agent) VALUES (?,?,?,?,?,?)")
    .bind(id, userId, tokenHash, expiresAt, await sha256(request.headers.get("CF-Connecting-IP") || "unknown"), (request.headers.get("User-Agent") || "").slice(0, 300)).run();
  return { token, maxAge: SESSION_SECONDS };
}

export async function getSessionUser(request, env) {
  const token = readCookie(request, COOKIE);
  if (!token || !env.DB) return null;
  const row = await env.DB.prepare("SELECT u.id,u.name,u.email,u.role,u.permissions_json,u.must_change_password,s.id AS session_id FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > datetime('now') AND u.active=1 LIMIT 1").bind(await sha256(token)).first();
  if (!row) return null;
  await env.DB.prepare("UPDATE admin_sessions SET last_seen_at=datetime('now') WHERE id=?").bind(row.session_id).run();
  let permissions = [];
  try { permissions = JSON.parse(row.permissions_json || "[]"); } catch {}
  return { id: row.id, name: row.name, email: row.email, role: row.role, permissions, must_change_password: !!row.must_change_password, session_id: row.session_id };
}

export { COOKIE, SESSION_SECONDS };
