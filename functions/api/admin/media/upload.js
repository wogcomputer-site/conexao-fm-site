import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";

const TYPES = new Map([
  ["image/jpeg", { ext: "jpg", max: 12 * 1024 * 1024 }],
  ["image/png", { ext: "png", max: 12 * 1024 * 1024 }],
  ["image/webp", { ext: "webp", max: 12 * 1024 * 1024 }],
  ["image/gif", { ext: "gif", max: 12 * 1024 * 1024 }],
  ["audio/mpeg", { ext: "mp3", max: 30 * 1024 * 1024 }],
  ["audio/mp4", { ext: "m4a", max: 30 * 1024 * 1024 }],
  ["audio/ogg", { ext: "ogg", max: 30 * 1024 * 1024 }],
  ["video/mp4", { ext: "mp4", max: 50 * 1024 * 1024 }],
  ["video/webm", { ext: "webm", max: 50 * 1024 * 1024 }],
  ["application/pdf", { ext: "pdf", max: 15 * 1024 * 1024 }]
]);
const SCOPES = new Set(["content", "products", "sponsors"]);

function validSignature(type, bytes) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  if (type === "image/gif") return String.fromCharCode(...bytes.slice(0, 3)) === "GIF";
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (type === "application/pdf") return String.fromCharCode(...bytes.slice(0, 4)) === "%PDF";
  if (type === "audio/mpeg") return (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (type === "audio/mp4" || type === "video/mp4") return String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
  if (type === "audio/ogg") return String.fromCharCode(...bytes.slice(0, 4)) === "OggS";
  if (type === "video/webm") return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  return false;
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  if (!env.MEDIA) return json({ ok: false, error: "Armazenamento R2 não está vinculado ao ambiente Preview." }, 503);
  let form;
  try { form = await request.formData(); }
  catch { return json({ ok: false, error: "Envie um arquivo válido no formulário." }, 400); }

  const scope = String(form.get("scope") || "");
  if (!SCOPES.has(scope)) return json({ ok: false, error: "Módulo de destino inválido." }, 400);
  const access = await requirePermission(request, env, scope);
  if (access.response) return access.response;

  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function" || !file.size) return json({ ok: false, error: "Selecione um arquivo." }, 400);
  const type = String(file.type || "").toLowerCase();
  const policy = TYPES.get(type);
  if (!policy) return json({ ok: false, error: "Formato não permitido. Use imagem, áudio, vídeo MP4/WebM ou PDF compatível." }, 415);
  if (file.size > policy.max) return json({ ok: false, error: "Arquivo acima do limite permitido para este formato." }, 413);

  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!validSignature(type, header)) return json({ ok: false, error: "O conteúdo do arquivo não corresponde ao formato informado." }, 415);

  const now = new Date();
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${policy.ext}`;
  try {
    await env.MEDIA.put(key, file.stream(), {
      httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
      customMetadata: { originalName: String(file.name || "arquivo").slice(0, 180), uploadedBy: access.user.id, scope }
    });
    await env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
      .bind(access.user.id, "media.uploaded", "r2_object", key, JSON.stringify({ scope, contentType: type, size: file.size }))
      .run();
    return json({ ok: true, key, url: `/api/media?key=${encodeURIComponent(key)}`, contentType: type, size: file.size }, 201);
  } catch (error) {
    try { await env.MEDIA.delete(key); } catch {}
    console.error("[media-upload]", error?.message || error);
    return json({ ok: false, error: "Não foi possível armazenar o arquivo no R2." }, 503);
  }
}
