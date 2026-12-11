import { json } from "../_lib/http.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, error: "Programação indisponível." }, 503);
  try {
    const result = await env.DB.prepare(
      "SELECT id,title,description,host_name,weekday,start_time,end_time,display_order FROM programming_slots WHERE active=1 ORDER BY weekday,start_time,display_order,title"
    ).all();
    return json({ ok: true, slots: result.results || [] }, 200, {
      "cache-control": "public, max-age=60, s-maxage=60"
    });
  } catch (error) {
    console.error("[public-programming]", error?.message || error);
    return json({ ok: false, error: "A grade ainda não está disponível." }, 503);
  }
}
