const money = cents => (Number(cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function productImages(product) {
  let images=[];
  try { images=JSON.parse(product.images_json || "[]"); } catch {}
  if(!Array.isArray(images)) images=[];
  const all=[product.image_url,...images].filter(value=>typeof value==="string" && value.trim());
  return [...new Set(all)].slice(0,5);
}

function buyProduct(product) {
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
}

function ensureProductModal() {
  let modal=document.querySelector("#productDetailModal");
  if(modal) return modal;
  modal=document.createElement("section");
  modal.id="productDetailModal";
  modal.className="product-detail-modal";
  modal.hidden=true;
  modal.setAttribute("role","dialog");
  modal.setAttribute("aria-modal","true");
  modal.setAttribute("aria-labelledby","productDetailName");
  modal.innerHTML='<div class="product-detail-backdrop" data-close></div><div class="product-detail-panel"><button type="button" class="product-detail-close" aria-label="Fechar" data-close>×</button><div class="product-detail-gallery"><img class="product-detail-main-image" alt=""><div class="product-detail-thumbnails"></div></div><div class="product-detail-info"><small class="product-detail-category"></small><h2 id="productDetailName"></h2><p class="product-detail-description"></p><strong class="product-detail-price"></strong><span class="product-detail-stock"></span><button type="button" class="store-buy-button product-detail-buy">COMPRAR</button></div></div>';
  document.body.append(modal);
  modal.addEventListener("click",event=>{if(event.target.closest("[data-close]")) modal.hidden=true;});
  document.addEventListener("keydown",event=>{if(event.key==="Escape" && !modal.hidden) modal.hidden=true;});
  return modal;
}

function showProductDetails(product) {
  const modal=ensureProductModal();
  const images=productImages(product);
  const main=modal.querySelector(".product-detail-main-image");
  const thumbs=modal.querySelector(".product-detail-thumbnails");
  const setImage=src=>{main.src=src;main.alt=product.name;};
  thumbs.replaceChildren();
  if(images.length){
    setImage(images[0]);
    images.forEach((src,index)=>{
      const button=document.createElement("button");
      button.type="button";button.className="product-detail-thumb"+(index===0?" active":"");
      const img=document.createElement("img");img.src=src;img.alt=product.name+" — imagem "+(index+1);img.loading="lazy";
      button.append(img);button.addEventListener("click",()=>{setImage(src);thumbs.querySelectorAll("button").forEach(item=>item.classList.toggle("active",item===button));});
      thumbs.append(button);
    });
  }else{
    main.removeAttribute("src");main.alt="Imagem não cadastrada";
  }
  modal.querySelector(".product-detail-category").textContent=product.category||"Produto oficial";
  modal.querySelector("#productDetailName").textContent=product.name;
  modal.querySelector(".product-detail-description").textContent=product.description||"Consulte a Rádio Conexão FM para mais informações.";
  modal.querySelector(".product-detail-price").textContent=money(product.price_cents);
  const stock=Number(product.stock||0),stockLabel=modal.querySelector(".product-detail-stock");
  stockLabel.textContent=stock>0?(stock===1?"Última unidade disponível":"Disponível — "+stock+" unidades"):"Indisponível no momento";
  stockLabel.className="product-detail-stock "+(stock>0?"available":"unavailable");
  const buy=modal.querySelector(".product-detail-buy");
  buy.classList.toggle("unavailable",stock<=0);
  buy.onclick=()=>buyProduct(product);
  modal.hidden=false;
  modal.querySelector(".product-detail-close").focus();
}

function productCard(product) {
  const card = document.createElement("article");
  card.className = "product-card store-product-card";
  card.tabIndex=0;
  card.setAttribute("role","button");
  card.setAttribute("aria-label","Ver detalhes de "+product.name);
  const images=productImages(product);
  if (images.length) {
    const image = document.createElement("img");
    image.className = "store-product-image";
    image.src = images[0];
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
  const details=document.createElement("span");
  details.className="store-product-details-link";
  details.textContent="VER DETALHES E FOTOS";
  card.append(category,name);
  if(description.textContent) card.append(description);
  card.append(price,status,details);
  card.addEventListener("click",()=>showProductDetails(product));
  card.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();showProductDetails(product);}});
  return card;
}

let storeLoadInProgress=false;
async function loadStoreProducts() {
  const grid=document.querySelector("#storeProducts");
  const notice=document.querySelector("#storeNotice");
  if(!grid || storeLoadInProgress) return;
  storeLoadInProgress=true;
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),10000);
  try {
    const response=await fetch("/api/products",{headers:{Accept:"application/json"},cache:"no-store",signal:controller.signal});
    const data=await response.json();
    if(!response.ok || !data.ok || !Array.isArray(data.products)) throw new Error(data.error || "Não foi possível carregar o catálogo.");
    const fragment=document.createDocumentFragment();
    data.products.forEach(product=>fragment.append(productCard(product)));
    grid.replaceChildren(fragment);
    if(!data.products.length){
      notice.hidden=false;
      notice.querySelector("strong").textContent="Loja em implantação";
      notice.querySelector("span").textContent="Novos produtos oficiais serão disponibilizados em breve.";
    } else {
      notice.hidden=true;
    }
  } catch(error) {
    grid.replaceChildren();
    notice.hidden=false;
    notice.querySelector("strong").textContent="Não foi possível carregar a loja";
    notice.querySelector("span").textContent=error.name==="AbortError"
      ?"A conexão demorou mais que o esperado. Estamos tentando novamente."
      :(error.message || "Verifique sua conexão e tente novamente.");
  } finally {
    window.clearTimeout(timeout);
    storeLoadInProgress=false;
  }
}

window.initStorePage = function initStorePage() {
  const grid=document.querySelector("#storeProducts");
  if(!grid || grid.dataset.storeInitialized==="true") return;
  grid.dataset.storeInitialized="true";
  loadStoreProducts();
  window.setInterval(()=>{if(document.visibilityState==="visible" && document.querySelector("#storeProducts")===grid)loadStoreProducts();},15000);
};
