import { json } from "../_lib/http.js";
export async function onRequestGet({env}){
 if(!env.DB)return json({ok:false,error:"Serviço indisponível."},503);
 try{
  const result=await env.DB.prepare("SELECT id,name,logo_url,website_url,description,tier,display_order FROM sponsors WHERE active=1 AND status='active' AND (starts_at IS NULL OR date(starts_at)<=date('now')) AND (ends_at IS NULL OR date(ends_at)>=date('now')) ORDER BY CASE tier WHEN 'gold' THEN 1 WHEN 'presenter' THEN 2 WHEN 'silver' THEN 3 ELSE 4 END,display_order,name").all();
  return json({ok:true,sponsors:result.results||[]});
 }catch(e){console.error("[public-sponsors]",e?.message||e);return json({ok:false,error:"Cadastro comercial ainda não está atualizado no banco."},503);}
}
