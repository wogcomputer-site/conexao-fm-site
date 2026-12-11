import { json } from "../_lib/http.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ok:false,error:"Conteúdo indisponível."},503);
  const url=new URL(request.url);
  const type=url.searchParams.get("type");
  const slug=url.searchParams.get("slug");
  const allowed=["news","podcast","video","event","community"];
  if(type&&!allowed.includes(type)) return json({ok:false,error:"Tipo inválido."},400);
  const now=new Date().toISOString().slice(0,19).replace("T"," ");
  if(slug){
    const post=await env.DB.prepare("SELECT id,title,slug,summary,body,content_type,cover_url,media_url,published_at FROM editorial_posts WHERE slug=? AND (status='published' OR (status='scheduled' AND scheduled_at<=?))").bind(slug,now).first();
    return post?json({ok:true,post}):json({ok:false,error:"Conteúdo não encontrado."},404);
  }
  const sql=type
    ? "SELECT id,title,slug,summary,body,content_type,cover_url,media_url,published_at FROM editorial_posts WHERE content_type=? AND (status='published' OR (status='scheduled' AND scheduled_at<=?)) ORDER BY COALESCE(published_at,scheduled_at) DESC LIMIT 50"
    : "SELECT id,title,slug,summary,body,content_type,cover_url,media_url,published_at FROM editorial_posts WHERE status='published' OR (status='scheduled' AND scheduled_at<=?) ORDER BY COALESCE(published_at,scheduled_at) DESC LIMIT 50";
  const result=type?await env.DB.prepare(sql).bind(type,now).all():await env.DB.prepare(sql).bind(now).all();
  return json({ok:true,posts:result.results||[]});
}
