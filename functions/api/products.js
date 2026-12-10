import { json } from "../_lib/http.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, error: "Catálogo temporariamente indisponível." }, 503);
  try {
    const result = await env.DB.prepare(
      "SELECT id,name,description,category,price_cents,stock,image_url,payment_url,images_json FROM products WHERE active=1 OR stock<=0 ORDER BY category,name LIMIT 200"
    ).all();
    return json({ ok: true, products: result.results || [] }, 200, {
      "cache-control": "public, max-age=30, s-maxage=60"
    });
  } catch (error) {
    console.error("[public-products]", error?.message || error);
    return json({ ok: false, error: "Não foi possível carregar os produtos." }, 503);
  }
}
