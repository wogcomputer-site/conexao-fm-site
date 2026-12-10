const money = cents => (Number(cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function productCard(product) {
  const card = document.createElement("article");
  card.className = "product-card store-product-card";

  if (product.image_url) {
    const image = document.createElement("img");
    image.className = "store-product-image";
    image.src = product.image_url;
    image.alt = product.name;
    image.loading = "lazy";
    card.append(image);
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "product-placeholder";
    placeholder.textContent = "✦";
    card.append(placeholder);
  }

  const category = document.createElement("small");
  category.className = "store-product-category";
  category.textContent = product.category || "Produto oficial";
  const name = document.createElement("strong");
  name.className = "store-product-name";
  name.textContent = product.name;
  const description = document.createElement("p");
  description.className = "store-product-description";
  description.textContent = product.description || "";
  const price = document.createElement("span");
  price.className = "store-product-price";
  price.textContent = money(product.price_cents);
  const stock = Number(product.stock || 0);
  const status = document.createElement("span");
  status.className = stock >= 1 ? "store-stock available" : "store-stock unavailable";
  status.textContent = stock >= 1 ? (stock === 1 ? "Última unidade" : "Disponível") : "Indisponível";

  const buy = document.createElement("button");
  buy.type = "button";
  buy.className = stock >= 1 ? "store-buy-button" : "store-buy-button unavailable";
  buy.textContent = "COMPRAR";
  buy.addEventListener("click", () => {
    if (Number(product.stock || 0) <= 0) {
      window.alert("Produto indisponível no momento. O estoque está zerado.");
      return;
    }
    const paymentUrl = String(product.payment_url || "").trim();
    if (!/^https:\/\//i.test(paymentUrl)) {
      window.alert("O pagamento deste produto ainda não está configurado. Entre em contato com a Rádio Conexão FM.");
      return;
    }
    window.open(paymentUrl, "_blank", "noopener,noreferrer");
  });

  card.append(category, name);
  if (description.textContent) card.append(description);
  card.append(price, status, buy);
  return card;
}

async function loadStoreProducts() {
  const grid = document.querySelector("#storeProducts");
  const notice = document.querySelector("#storeNotice");
  if (!grid) return;
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" } });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Não foi possível carregar o catálogo.");
    grid.replaceChildren();
    (data.products || []).forEach(product => grid.append(productCard(product)));
    if (!(data.products || []).length) {
      notice.hidden = false;
      notice.querySelector("span").textContent = "Novos produtos oficiais serão disponibilizados em breve.";
    } else {
      notice.hidden = true;
    }
  } catch (error) {
    notice.hidden = false;
    notice.querySelector("strong").textContent = "Catálogo temporariamente indisponível";
    notice.querySelector("span").textContent = error.message || "Tente novamente mais tarde.";
  }
}

loadStoreProducts();
