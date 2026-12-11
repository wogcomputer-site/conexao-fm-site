import { json, readJson, sameOrigin } from "../_lib/http.js";

const TYPES = new Map([
  ["Pedido de música", "music"],
  ["Pedido de oração", "prayer"],
  ["Testemunho", "testimony"],
  ["Comunicado", "announcement"],
  ["Quero falar ao vivo", "live_participation"],
  ["Outro", "other"]
]);

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Serviço temporariamente indisponível." }, 503);
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  let body;
  try { body = await readJson(request, 5000); }
  catch (error) { return json({ ok: false, error: error.message || "Dados inválidos." }, 400); }

  // Campo-armadilha simples para reduzir envios automatizados.
  if (String(body.website || "").trim()) return json({ ok: true, message: "Recebemos sua mensagem." }, 201);
  const requestType = TYPES.get(String(body.type || ""));
  const name = String(body.name || "").trim().slice(0, 80);
  const city = String(body.city || "").trim().slice(0, 80);
  const contact = String(body.contact || "").trim().slice(0, 40);
  const message = String(body.message || "").trim().slice(0, 1200);
  if (!requestType || name.length < 2 || message.length < 3 || body.consent !== true) {
    return json({ ok: false, error: "Confira os campos obrigatórios e autorize o uso dos dados para atendimento." }, 400);
  }

  const id = crypto.randomUUID();
  try {
    await env.DB.prepare(
      "INSERT INTO participation_requests (id,request_type,name,city,contact,message,status,consent_at) VALUES (?,?,?,?,?,?,'pending',datetime('now'))"
    ).bind(id, requestType, name, city || null, contact || null, message).run();
    return json({ ok: true, message: "Sua participação foi recebida. Nossa equipe fará a análise." }, 201);
  } catch (error) {
    console.error("[participation] Falha ao registrar solicitação:", error?.message || error);
    return json({ ok: false, error: "Não foi possível registrar sua solicitação agora. Tente novamente." }, 503);
  }
}
