import { json } from "../_lib/http.js";

function parseRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value || "");
  if (!match || (!match[1] && !match[2])) return null;
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return null;
  return { start, end: Math.min(end, size - 1) };
}

export async function onRequestGet({ request, env }) {
  if (!env.MEDIA) return json({ ok: false, error: "Armazenamento indisponível." }, 503);
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|gif|mp3|m4a|ogg|mp4|webm|pdf)$/i.test(key)) {
    return json({ ok: false, error: "Arquivo não encontrado." }, 404);
  }
  const object = await env.MEDIA.head(key);
  if (!object) return json({ ok: false, error: "Arquivo não encontrado." }, 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("x-content-type-options", "nosniff");
  headers.set("cache-control", "public, max-age=86400");
  headers.set("accept-ranges", "bytes");
  const rangeHeader = request.headers.get("range");
  let options;
  let status = 200;
  if (rangeHeader) {
    const range = parseRange(rangeHeader, object.size);
    if (!range) return new Response(null, { status: 416, headers: { "content-range": `bytes */${object.size}`, "accept-ranges": "bytes" } });
    options = { range: { offset: range.start, length: range.end - range.start + 1 } };
    headers.set("content-range", `bytes ${range.start}-${range.end}/${object.size}`);
    headers.set("content-length", String(range.end - range.start + 1));
    status = 206;
  } else {
    headers.set("content-length", String(object.size));
  }
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const body = await env.MEDIA.get(key, options);
  if (!body) return json({ ok: false, error: "Arquivo não encontrado." }, 404);
  return new Response(body.body, { status, headers });
}

export async function onRequestHead(context) {
  return onRequestGet(context);
}
