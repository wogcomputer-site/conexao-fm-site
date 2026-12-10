import { json, sameOrigin } from "../../../_lib/http.js";
import { requirePermission } from "../../../_lib/admin.js";

const TYPES = ["news", "podcast", "video", "event", "community"];
const STATUSES = ["draft", "scheduled", "published", "archived"];
const slugify = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

export async function onRequestGet({ request, env }) {
  const access = await requirePermission(request, env, "content");
  if (access.response) return access.response;
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "all";
  if (!["all", ...STATUSES].includes(status)) return json({ ok: false, error: "Filtro inválido." }, 400);
  const sql = status === "all"
    ? "SELECT id,title,slug,summary,body,content_type,cover_url,media_url,status,scheduled_at,published_at,created_at,updated_at FROM editorial_posts ORDER BY updated_at DESC LIMIT 200"
    : "SELECT id,title,slug,summary,body,content_type,cover_url,media_url,status,scheduled_at,published_at,created_at,updated_at FROM editorial_posts WHERE status=? ORDER BY updated_at DESC LIMIT 200";
  const result = status === "all" ? await env.DB.prepare(sql).all() : await env.DB.prepare(sql).bind(status).all();
  return json({ ok: true, posts: result.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "content");
  if (access.response) return access.response;
  let body;
  try { if (!(request.headers.get("content-type") || "").includes("application/json")) throw new Error(); body = await request.json(); }
  catch { return json({ ok: false, error: "Envie os dados no formato JSON." }, 400); }
  const title = String(body.title || "").trim().slice(0, 180);
  const slug = slugify(body.slug || title);
  const summary = String(body.summary || "").trim().slice(0, 320);
  const content = String(body.body || "").trim().slice(0, 30000);
  const type = String(body.content_type || "news");
  const status = String(body.status || "draft");
  const cover = String(body.cover_url || "").trim().slice(0, 1000);
  const media = String(body.media_url || "").trim().slice(0, 1000);
  const scheduled = String(body.scheduled_at || "").trim();
  if (title.length < 3 || !slug || !TYPES.includes(type) || !STATUSES.includes(status)) return json({ ok: false, error: "Confira título, endereço, tipo e situação do conteúdo." }, 400);
  if (status === "scheduled" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(scheduled)) return json({ ok: false, error: "Informe data e hora para agendar a publicação." }, 400);
  const id = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO editorial_posts (id,title,slug,summary,body,content_type,cover_url,media_url,status,scheduled_at,published_at,created_by,updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,CASE WHEN ?='published' THEN datetime('now') ELSE NULL END,?,?)")
        .bind(id,title,slug,summary,content,type,cover||null,media||null,status,status==="scheduled"?scheduled.replace("T"," "):null,status,access.user.id,access.user.id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id,"content.created","editorial_post",id,JSON.stringify({title,slug,type,status}))
    ]);
    return json({ ok: true, id, message: "Conteúdo cadastrado." }, 201);
  } catch (error) {
    if (/UNIQUE constraint failed: editorial_posts.slug/i.test(String(error?.message||""))) return json({ok:false,error:"Este endereço já está em uso. Altere o slug."},409);
    console.error("[admin-content] create:",error?.message||error);
    return json({ok:false,error:"Não foi possível cadastrar o conteúdo."},503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, error: "Origem não permitida." }, 403);
  const access = await requirePermission(request, env, "content");
  if (access.response) return access.response;
  let body;
  try { if (!(request.headers.get("content-type") || "").includes("application/json")) throw new Error(); body = await request.json(); }
  catch { return json({ ok: false, error: "Envie os dados no formato JSON." }, 400); }
  const id=String(body.id||"").trim();
  const current=await env.DB.prepare("SELECT id,title,slug,summary,body,content_type,cover_url,media_url,status,scheduled_at FROM editorial_posts WHERE id=?").bind(id).first();
  if(!current) return json({ok:false,error:"Conteúdo não encontrado."},404);
  const title=body.title===undefined?current.title:String(body.title).trim().slice(0,180);
  const slug=slugify(body.slug===undefined?current.slug:body.slug||title);
  const summary=body.summary===undefined?current.summary:String(body.summary).trim().slice(0,320);
  const content=body.body===undefined?current.body:String(body.body).trim().slice(0,30000);
  const type=body.content_type===undefined?current.content_type:String(body.content_type);
  const status=body.status===undefined?current.status:String(body.status);
  const cover=body.cover_url===undefined?current.cover_url:String(body.cover_url).trim().slice(0,1000);
  const media=body.media_url===undefined?current.media_url:String(body.media_url).trim().slice(0,1000);
  const scheduled=body.scheduled_at===undefined?current.scheduled_at:String(body.scheduled_at).trim();
  if(title.length<3||!slug||!TYPES.includes(type)||!STATUSES.includes(status)) return json({ok:false,error:"Confira os campos obrigatórios do conteúdo."},400);
  if(status==="scheduled"&&!scheduled) return json({ok:false,error:"Informe data e hora para agendar a publicação."},400);
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE editorial_posts SET title=?,slug=?,summary=?,body=?,content_type=?,cover_url=?,media_url=?,status=?,scheduled_at=?,published_at=CASE WHEN ?='published' THEN COALESCE(published_at,datetime('now')) ELSE NULL END,updated_by=?,updated_at=datetime('now') WHERE id=?")
        .bind(title,slug,summary,content,type,cover||null,media||null,status,status==="scheduled"?String(scheduled).replace("T"," "):null,status,access.user.id,id),
      env.DB.prepare("INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?)")
        .bind(access.user.id,"content.updated","editorial_post",id,JSON.stringify({title,slug,type,status}))
    ]);
    return json({ok:true,message:"Conteúdo atualizado."});
  } catch(error) {
    if (/UNIQUE constraint failed: editorial_posts.slug/i.test(String(error?.message||""))) return json({ok:false,error:"Este endereço já está em uso. Altere o slug."},409);
    console.error("[admin-content] update:",error?.message||error);
    return json({ok:false,error:"Não foi possível atualizar o conteúdo."},503);
  }
}
