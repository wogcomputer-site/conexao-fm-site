const $ = (selector, root = document) => root.querySelector(selector);
const loginView = $("#loginView"), appView = $("#appView"), bootstrapForm = $("#bootstrapForm");
const loginForm = $("#loginForm"), loginMessage = $("#loginMessage");
const sideNav = $("#sideNav"), userArea = $("#userArea");
const bootstrapButton = $("#showBootstrapButton");
let cachedUsers = [];
let cachedSponsors = [];
let cachedProducts = [];

function message(target, text, kind = "") {
  target.textContent = text;
  target.className = "message " + kind;
}
async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin", cache: "no-store", ...options,
    headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) }
  });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || `Falha na solicitação (${response.status}).`);
  return data;
}

const uploadTasks = new Map();
async function uploadMedia(file, scope) {
  const form = new FormData();
  form.append("file", file);
  form.append("scope", scope);
  const response = await fetch("/api/admin/media/upload", { method: "POST", credentials: "same-origin", cache: "no-store", body: form });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || `Falha no envio (${response.status}).`);
  return data;
}
function bindMediaUpload(fileSelector, targetSelector, statusSelector, scope, taskKey) {
  const input = $(fileSelector), target = $(targetSelector), status = $(statusSelector);
  if (!input || !target || !status) return;
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    status.textContent = "Enviando arquivo ao armazenamento seguro…";
    status.className = "upload-status";
    const task = uploadMedia(file, scope).then(result => {
      target.value = result.url;
      status.textContent = "Arquivo armazenado no R2 e vinculado ao cadastro.";
      status.className = "upload-status success";
      return { ok: true };
    }).catch(error => {
      status.textContent = error.message;
      status.className = "upload-status error";
      return { ok: false, error };
    });

    uploadTasks.set(taskKey, task);
  });
}
async function waitForUploads(keys) {
  const pending = keys.map(key => [key, uploadTasks.get(key)]).filter(([, task]) => task);
  const results = await Promise.all(pending.map(([, task]) => task));
  const failed = results.find(result => !result.ok);
  if (failed) throw failed.error;
  pending.forEach(([key]) => uploadTasks.delete(key));
}
function showLogin() {
  loginView.hidden = false; appView.hidden = true; sideNav.hidden = true; userArea.hidden = true;
  loginForm.hidden = false; bootstrapForm.hidden = true;
  refreshBootstrapStatus();
}
function showApp(user) {
  loginView.hidden = true; appView.hidden = false; userArea.hidden = false;
  $("#userName").textContent = user.name + " · " + user.role;
  const mustChange = user.must_change_password === true || user.must_change_password === 1;
  $("#forcePasswordView").hidden = !mustChange;
  sideNav.hidden = mustChange;
  if (mustChange) {
    $("#overviewView").hidden = true; $("#moduleView").hidden = true; $("#usersView").hidden = true; $("#requestsView").hidden = true; $("#contentView").hidden = true; $("#sponsorsView").hidden = true; $("#productsView").hidden = true;
    return;
  }
  sideNav.querySelectorAll("[data-view]").forEach(item => {
    const view = item.dataset.view;
    const allowed = user.role === "superadmin" || (view !== "users" && Array.isArray(user.permissions) && user.permissions.includes(view));
    item.hidden = !allowed;
    item.classList.remove("active");
  });
  const canSeeDashboard = user.role === "superadmin" || (Array.isArray(user.permissions) && user.permissions.includes("dashboard"));
  $("#overviewView").hidden = !canSeeDashboard; $("#moduleView").hidden = true; $("#usersView").hidden = true; $("#requestsView").hidden = true; $("#contentView").hidden = true; $("#sponsorsView").hidden = true; $("#productsView").hidden = true;
  if (canSeeDashboard) {
    const button = sideNav.querySelector('[data-view="overview"]');
    button?.classList.add("active");
    $("#pageTitle").textContent = "Central de Operações";
    loadOverview();
  } else {
    const firstAllowed = sideNav.querySelector("[data-view]:not([hidden])");
    if (firstAllowed) firstAllowed.click();
  }
}
async function refreshBootstrapStatus() {
  try {
    const status = await api("/api/auth/bootstrap");
    bootstrapButton.hidden = !status.can_setup;
    if (status.reason === "secret_missing") {
      bootstrapButton.hidden = true; bootstrapButton.disabled = true;
      bootstrapButton.title = "BOOTSTRAP_SECRET não está configurada neste ambiente.";
      message(loginMessage, "Primeiro acesso protegido: a chave temporária não está configurada.", "error");
    } else {
      bootstrapButton.disabled = false; bootstrapButton.title = "";
      if (status.reason === "already_configured") { bootstrapButton.hidden = true; message(loginMessage, "O primeiro acesso já foi concluído. Entre com suas credenciais."); }
    }
  } catch (error) {
    bootstrapButton.hidden = true;
    message(loginMessage, "Não foi possível verificar o primeiro acesso: " + error.message, "error");
  }
}
async function loadOverview() {
  try {
    const data = await api("/api/admin/overview");
    $("#pendingCount").textContent = data.counts.pending_requests;
    $("#publishedCount").textContent = data.counts.published_posts;
    $("#productsCount").textContent = data.counts.active_products;
    $("#sponsorsCount").textContent = data.counts.active_sponsors;
  } catch (error) { $("#globalMessage").textContent = error.message; }
}
async function checkSession() {
  try { const data = await api("/api/auth/me"); showApp(data.user); }
  catch { showLogin(); }
}
async function loadRequests() {
  const body = $("#requestsTableBody"); body.textContent = "";
  try {
    const status = $("#requestStatusFilter").value;
    const data = await api("/api/admin/requests?status=" + encodeURIComponent(status));
    const labels = {music:"Pedido de música",prayer:"Pedido de oração",testimony:"Testemunho",announcement:"Comunicado",live_participation:"Participação ao vivo",other:"Outro"};
    const states = {pending:"Pendente",approved:"Aprovada",rejected:"Recusada",published:"Publicada",archived:"Arquivada"};
    (data.requests || []).forEach(item => {
      const row = document.createElement("tr");
      const values = [new Date(item.created_at.replace(" ","T")+"Z").toLocaleString("pt-BR"), labels[item.request_type] || item.request_type, item.name, item.city || "—", item.message, states[item.status] || item.status];
      values.forEach(value => { const cell=document.createElement("td"); cell.textContent=value; row.append(cell); });
      const action=document.createElement("td");
      const select=document.createElement("select");
      ["pending","approved","rejected","published","archived"].forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=states[value];option.selected=value===item.status;select.append(option);});
      const note=document.createElement("input"); note.placeholder="Nota de moderação"; note.value=item.moderation_note || ""; note.maxLength=1000;
      const save=document.createElement("button"); save.type="button"; save.className="btn btn-primary"; save.textContent="SALVAR";
      save.addEventListener("click",async()=>{save.disabled=true;try{await api("/api/admin/requests",{method:"PATCH",body:JSON.stringify({id:item.id,status:select.value,moderation_note:note.value})});message($("#requestsMessage"),"Solicitação atualizada.","success");await loadRequests();}catch(error){message($("#requestsMessage"),error.message,"error");}finally{save.disabled=false;}});
      action.append(select,note,save); row.append(action); body.append(row);
    });
    if (!(data.requests || []).length) {const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=7;cell.textContent="Nenhuma solicitação encontrada.";row.append(cell);body.append(row);}
  } catch(error) { const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=7;cell.textContent=error.message;row.append(cell);body.append(row); }
}
let cachedPosts = [];
function resetContentForm() { const form=$("#contentForm"); form.reset(); form.elements.id.value=""; uploadTasks.delete("content-cover"); uploadTasks.delete("content-media"); $("#contentFormWrap").hidden=true; $("#coverUploadStatus").textContent="JPG, PNG, WebP ou GIF · até 12 MB."; $("#mediaUploadStatus").textContent="MP3, M4A, OGG, MP4, WebM ou PDF, conforme os limites do sistema."; }
function fillContentForm(post) {
  const form=$("#contentForm"); form.elements.id.value=post.id||"";
  ["title","slug","content_type","status","summary","body","cover_url","media_url"].forEach(key=>{form.elements[key].value=post[key]||"";});
  form.elements.scheduled_at.value=post.scheduled_at ? String(post.scheduled_at).replace(" ","T").slice(0,16) : "";
  $("#contentFormWrap").hidden=false; form.elements.title.focus();
}
async function loadContent() {
  const body=$("#contentTableBody"); body.textContent="";
  try {
    const data=await api("/api/admin/content"); cachedPosts=data.posts||[];
    const types={news:"Notícia",podcast:"Podcast",video:"Vídeo",event:"Evento",community:"Comunidade"};
    const statuses={draft:"Rascunho",scheduled:"Agendado",published:"Publicado",archived:"Arquivado"};
    cachedPosts.forEach(post=>{
      const row=document.createElement("tr");
      [post.title,types[post.content_type]||post.content_type,statuses[post.status]||post.status,new Date(String(post.updated_at||post.created_at).replace(" ","T")+"Z").toLocaleString("pt-BR")].forEach(value=>{const cell=document.createElement("td");cell.textContent=value;row.append(cell);});
      const cell=document.createElement("td"),edit=document.createElement("button");edit.type="button";edit.className="btn btn-ghost content-edit";edit.dataset.id=post.id;edit.textContent="EDITAR";cell.append(edit);row.append(cell);body.append(row);
    });
    if(!cachedPosts.length){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=5;cell.textContent="Nenhum conteúdo cadastrado.";row.append(cell);body.append(row);}
  } catch(error){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=5;cell.textContent=error.message;row.append(cell);body.append(row);}
}

let productGallery = [];
let productCoverIndex = 0;
const productGalleryUploads = new Set();

function syncProductGallery() {
  const form=$("#productForm");
  if(productGallery.length>5) productGallery=productGallery.slice(0,5);
  if(!productGallery.length) productCoverIndex=0;
  else if(productCoverIndex<0 || productCoverIndex>=productGallery.length) productCoverIndex=0;
  const validImages=productGallery.map(item=>String(item?.url||"").trim()).filter(Boolean);
  form.elements.images_json.value=JSON.stringify(validImages);
  form.elements.cover_index.value=String(productCoverIndex);
  form.elements.image_url.value=String(productGallery[productCoverIndex]?.url||"").trim() || validImages[0] || "";
}
function renderProductGallery() {
  const host=$("#productGallerySlots"); host.replaceChildren();
  productGallery.forEach((item,index)=>{
    const card=document.createElement("div"); card.className="product-gallery-slot";
    const top=document.createElement("div"); top.className="product-gallery-slot-top";
    const label=document.createElement("strong"); label.textContent="Imagem "+(index+1);
    const coverLabel=document.createElement("label"); coverLabel.className="product-cover-choice";
    const radio=document.createElement("input"); radio.type="radio";radio.name="product_cover_choice";radio.checked=index===productCoverIndex;radio.setAttribute("aria-label","Definir imagem "+(index+1)+" como capa");
    radio.addEventListener("change",()=>{productCoverIndex=index;syncProductGallery();renderProductGallery();});
    coverLabel.append(radio,document.createTextNode(" Usar como capa"));
    top.append(label,coverLabel);
    const controls=document.createElement("div");controls.className="product-gallery-slot-controls";
    const url=document.createElement("input");url.type="text";url.inputMode="url";url.placeholder="https://… ou /api/media?key=…";url.value=item.url;url.maxLength=1000;url.setAttribute("aria-label","Link da imagem "+(index+1));
    url.addEventListener("change",()=>{item.url=url.value.trim();syncProductGallery();renderProductGallery();});
    const file=document.createElement("input");file.type="file";file.accept="image/jpeg,image/png,image/webp,image/gif";file.setAttribute("aria-label","Enviar imagem "+(index+1)+" ao R2");
    file.addEventListener("change",async()=>{
      const selected=file.files?.[0];if(!selected)return;
      const status=$("#productUploadStatus");status.textContent="Enviando imagem "+(index+1)+" ao R2…";
      const task=(async()=>{try{const result=await uploadMedia(selected,"products");item.url=result.url;syncProductGallery();renderProductGallery();status.textContent="Imagem enviada ao R2. Você pode escolher outra capa ou remover a foto.";}
      catch(error){status.textContent=error.message||"Falha no envio da imagem.";throw error;}})();
      productGalleryUploads.add(task);
      try{await task;}catch{}finally{productGalleryUploads.delete(task);}
    });
    const remove=document.createElement("button");remove.type="button";remove.className="btn btn-ghost product-image-remove";remove.textContent="EXCLUIR FOTO";
    remove.addEventListener("click",()=>{productGallery.splice(index,1);if(productCoverIndex===index)productCoverIndex=0;else if(productCoverIndex>index)productCoverIndex--;syncProductGallery();renderProductGallery();});
    const preview=document.createElement("img");preview.className="product-gallery-preview";preview.alt="Prévia da imagem "+(index+1);preview.hidden=!item.url;if(item.url)preview.src=item.url;
    controls.append(url,file,remove);card.append(top,preview,controls);host.append(card);
  });
  $("#addProductImageButton").disabled=productGallery.length>=5;
  $("#addProductImageButton").textContent=productGallery.length>=5?"LIMITE DE 5 IMAGENS ATINGIDO":"+ ADICIONAR IMAGEM";
  syncProductGallery();
}
function resetProductForm() {
  const form=$("#productForm");form.reset();form.elements.id.value="";
  form.elements.price.value="0";form.elements.stock.value="0";
  productGallery=[];productCoverIndex=0;syncProductGallery();renderProductGallery();
  uploadTasks.delete("product-gallery");$("#productFormWrap").hidden=true;
  $("#productUploadStatus").textContent="Você pode cadastrar até cinco links de imagem ou enviar arquivos ao R2.";
}
function fillProductForm(product) {
  const form=$("#productForm");form.elements.id.value=product.id;
  ["name","slug","category","description","payment_url"].forEach(key=>form.elements[key].value=product[key]||"");
  let images=[];try{images=JSON.parse(product.images_json||"[]");}catch{}
  if(!Array.isArray(images))images=[];
  if(!images.length&&product.image_url)images=[product.image_url];
  productGallery=images.slice(0,5).map(url=>({url:String(url)}));
  productCoverIndex=Math.max(0,productGallery.findIndex(item=>item.url===product.image_url));
  form.elements.price.value=(Number(product.price_cents||0)/100).toFixed(2);
  form.elements.stock.value=String(product.stock??0);
  form.elements.active.checked=product.active===1&&Number(product.stock)>0;
  renderProductGallery();$("#productFormWrap").hidden=false;form.elements.name.focus();
}
async function loadProducts() {
  const body=$("#productsTableBody"); body.textContent="";
  try {
    const data=await api("/api/admin/products"); cachedProducts=data.products||[];
    cachedProducts.forEach(product=>{
      const row=document.createElement("tr");
      const nameCell=document.createElement("td");
      if(product.image_url){const img=document.createElement("img");img.src=product.image_url;img.alt="";img.loading="lazy";img.style.cssText="width:54px;height:48px;object-fit:contain;vertical-align:middle;margin-right:9px;border-radius:5px;background:#06142d";nameCell.append(img);}
      nameCell.append(document.createTextNode(product.name)); row.append(nameCell);
      [product.category,(Number(product.price_cents||0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}),String(product.stock),product.active===1?"Ativo":"Inativo"].forEach(value=>{const cell=document.createElement("td");cell.textContent=value;row.append(cell);});
      const cell=document.createElement("td"),edit=document.createElement("button");edit.type="button";edit.className="btn btn-ghost product-edit";edit.dataset.id=product.id;edit.textContent="EDITAR";cell.append(edit);row.append(cell);body.append(row);
    });
    if(!cachedProducts.length){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=6;cell.textContent="Nenhum produto cadastrado.";row.append(cell);body.append(row);}
  } catch(error){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=6;cell.textContent=error.message;row.append(cell);body.append(row);}
}

function resetSponsorForm(){const f=$("#sponsorForm");f.reset();f.elements.id.value="";uploadTasks.delete("sponsor-logo");f.elements.contract_value.value="0";f.elements.display_order.value="0";$("#sponsorFormWrap").hidden=true;$("#logoUploadStatus").textContent="JPG, PNG, WebP ou GIF · até 12 MB."; }
function fillSponsorForm(s){const f=$("#sponsorForm");f.elements.id.value=s.id;["name","logo_url","website_url","tier","status","starts_at","ends_at","display_order","contact_name","contact_email","contact_phone","description","contract_notes"].forEach(k=>f.elements[k].value=s[k]??"");f.elements.contract_value.value=(Number(s.contract_value_cents||0)/100).toFixed(2);f.elements.deliverables.value=(s.deliverables||[]).join("\n");$("#sponsorFormWrap").hidden=false;f.elements.name.focus();}
async function loadSponsors(){
 const body=$("#sponsorsTableBody");body.textContent="";
 try{const data=await api("/api/admin/sponsors");cachedSponsors=data.sponsors||[];const tiers={gold:"Ouro",silver:"Prata",bronze:"Bronze",presenter:"Especial"},states={prospect:"Prospecção",active:"Ativo",paused:"Pausado",expired:"Vencido"};
 cachedSponsors.forEach(s=>{const row=document.createElement("tr");const brand=document.createElement("td");const img=document.createElement("img");img.src=s.logo_url;img.alt="";img.style.cssText="width:76px;height:38px;object-fit:contain;vertical-align:middle;margin-right:8px";brand.append(img,document.createTextNode(s.name));row.append(brand);[tiers[s.tier]||s.tier,(Number(s.contract_value_cents||0)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}),(s.starts_at||"—")+" até "+(s.ends_at||"—"),states[s.status]||s.status].forEach(v=>{const td=document.createElement("td");td.textContent=v;row.append(td);});const td=document.createElement("td"),edit=document.createElement("button");edit.type="button";edit.className="btn btn-ghost sponsor-edit";edit.dataset.id=s.id;edit.textContent="EDITAR";td.append(edit);row.append(td);body.append(row);});
 if(!cachedSponsors.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="Nenhum patrocinador cadastrado.";tr.append(td);body.append(tr);}
 }catch(e){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent=e.message;tr.append(td);body.append(tr);}
}
async function loadUsers() {
  const body = $("#usersTableBody"); body.textContent = "";
  try {
    const data = await api("/api/admin/users"); cachedUsers = data.users || [];
    if (!cachedUsers.length) {
      const row = document.createElement("tr"), cell = document.createElement("td");
      cell.colSpan = 5; cell.textContent = "Nenhum usuário administrativo cadastrado.";
      row.append(cell); body.append(row); return;
    }
    cachedUsers.forEach(user => {
      const row = document.createElement("tr");
      [user.name, user.email, ({admin:"Administrador",editor:"Editor",moderator:"Moderador"})[user.role] || user.role, user.active ? "Ativo" : "Inativo"].forEach(value => {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      });
      const actionCell = document.createElement("td");
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "btn btn-ghost user-edit";
      edit.dataset.id = user.id; edit.textContent = "EDITAR"; actionCell.append(edit); row.append(actionCell); body.append(row);
    });
  } catch (error) {
    const row = document.createElement("tr"), cell = document.createElement("td");
    cell.colSpan = 5; cell.textContent = error.message; row.append(cell); body.append(row);
  }
}
function resetUserForm() {
  const form = $("#userForm"); form.reset(); form.elements.id.value = "";
  $("#userFormWrap").hidden = true; form.elements.active.checked = true; form.elements.password.required = false;
}
loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]'); button.disabled = true;
  message(loginMessage, "Validando acesso…");
  try {
    const data = Object.fromEntries(new FormData(loginForm));
    data.email = String(data.email || "").trim().toLowerCase();
    await api("/api/auth/login", { method: "POST", body: JSON.stringify(data) });
    loginForm.reset(); await checkSession();
  } catch (error) { message(loginMessage, error.message, "error"); }
  finally { button.disabled = false; }
});
bootstrapForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = bootstrapForm.querySelector('button[type="submit"]'); button.disabled = true;
  message($("#bootstrapMessage"), "Criando superadministrador…");
  try {
    const data = Object.fromEntries(new FormData(bootstrapForm));
    const secret = data.secret; delete data.secret;
    data.name = String(data.name || "").trim(); data.email = String(data.email || "").trim().toLowerCase();
    const result = await api("/api/auth/bootstrap", { method: "POST", headers: {"X-Bootstrap-Secret":secret}, body: JSON.stringify(data) });
    message($("#bootstrapMessage"), result.message, "success"); bootstrapForm.reset(); await checkSession();
  } catch (error) { message($("#bootstrapMessage"), error.message, "error"); }
  finally { button.disabled = false; }
});
$("#showBootstrapButton").addEventListener("click", () => { loginForm.hidden = true; bootstrapForm.hidden = false; });
$("#backToLoginButton").addEventListener("click", () => { bootstrapForm.hidden = true; loginForm.hidden = false; refreshBootstrapStatus(); });
$("#logoutButton").addEventListener("click", async () => {
  try { await api("/api/auth/logout", {method:"POST"}); } finally { showLogin(); }
});
sideNav.addEventListener("click", event => {
  const button = event.target.closest("[data-view]"); if (!button || button.hidden) return;
  sideNav.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
  const view = button.dataset.view;
  $("#usersView").hidden = view !== "users"; $("#requestsView").hidden = view !== "requests"; $("#contentView").hidden = view !== "content"; $("#sponsorsView").hidden = view !== "sponsors"; $("#productsView").hidden = view !== "products"; $("#overviewView").hidden = view !== "overview";
  $("#moduleView").hidden = view === "overview" || view === "users" || view === "requests" || view === "content" || view === "sponsors" || view === "products";
  if (view === "users") { $("#pageTitle").textContent = "Usuários e permissões"; loadUsers(); return; }
  if (view === "requests") { $("#pageTitle").textContent = "Participações"; loadRequests(); return; }
  if (view === "content") { $("#pageTitle").textContent = "Conteúdo editorial"; loadContent(); return; }
  if (view === "sponsors") { $("#pageTitle").textContent = "Patrocinadores e parceiros"; loadSponsors(); return; }
  if (view === "products") { $("#pageTitle").textContent = "Produtos"; loadProducts(); return; }
  const names = {requests:"Participações",content:"Conteúdo editorial",products:"Produtos",sponsors:"Patrocinadores"};
  $("#pageTitle").textContent = names[view] || "Central de Operações";
  $("#moduleTitle").textContent = names[view] || "";
  $("#moduleMessage").textContent = "O módulo será habilitado após a conclusão e validação dos endpoints correspondentes. Nenhum dado demonstrativo é exibido.";
});
$("#requestStatusFilter").addEventListener("change", loadRequests);
$("#newSponsorButton").addEventListener("click",()=>{resetSponsorForm();$("#sponsorFormWrap").hidden=false;$("#sponsorForm").elements.name.focus();});
bindMediaUpload('#sponsorForm input[name="logo_file"]','#sponsorForm input[name="logo_url"]',"#logoUploadStatus","sponsors","sponsor-logo");
bindMediaUpload('#contentForm input[name="cover_file"]','#contentForm input[name="cover_url"]',"#coverUploadStatus","content","content-cover");
bindMediaUpload('#contentForm input[name="media_file"]','#contentForm input[name="media_url"]',"#mediaUploadStatus","content","content-media");
$("#cancelSponsorButton").addEventListener("click",resetSponsorForm);
$("#sponsorsTableBody").addEventListener("click",event=>{const b=event.target.closest(".sponsor-edit");if(!b)return;const s=cachedSponsors.find(x=>x.id===b.dataset.id);if(s)fillSponsorForm(s);});
$("#sponsorForm").addEventListener("submit",async event=>{
 event.preventDefault();const f=event.currentTarget,button=f.querySelector('button[type="submit"]');button.disabled=true;const d=new FormData(f),id=String(d.get("id")||"");
 const value=Math.round(Number(d.get("contract_value")||0)*100);
 const payload={name:d.get("name"),logo_url:d.get("logo_url"),website_url:d.get("website_url"),tier:d.get("tier"),status:d.get("status"),contract_value_cents:value,starts_at:d.get("starts_at"),ends_at:d.get("ends_at"),display_order:Number(d.get("display_order")||0),contact_name:d.get("contact_name"),contact_email:d.get("contact_email"),contact_phone:d.get("contact_phone"),description:d.get("description"),deliverables:String(d.get("deliverables")||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean),contract_notes:d.get("contract_notes")};
 try{await waitForUploads(["sponsor-logo"]);payload.logo_url=f.elements.logo_url.value;await api("/api/admin/sponsors",{method:id?"PATCH":"POST",body:JSON.stringify(id?{...payload,id}:payload)});message($("#sponsorsMessage"),id?"Patrocinador atualizado.":"Patrocinador cadastrado.","success");resetSponsorForm();await loadSponsors();}
 catch(e){message($("#sponsorsMessage"),e.message,"error");}
 finally{button.disabled=false;}
});

$("#newProductButton").addEventListener("click",()=>{resetProductForm();$("#productFormWrap").hidden=false;$("#productForm").elements.name.focus();});
$("#cancelProductButton").addEventListener("click",resetProductForm);
$("#addProductImageButton").addEventListener("click",()=>{if(productGallery.length>=5)return;productGallery.push({url:""});renderProductGallery();});
$("#productsTableBody").addEventListener("click",event=>{const button=event.target.closest(".product-edit");if(!button)return;const product=cachedProducts.find(item=>item.id===button.dataset.id);if(product)fillProductForm(product);});
$("#productForm").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
  const data=new FormData(form),id=String(data.get("id")||"");
  const payload={name:data.get("name"),slug:data.get("slug"),category:data.get("category"),description:data.get("description"),price_cents:Math.round(Number(data.get("price")||0)*100),stock:Number(data.get("stock")||0),image_url:data.get("image_url"),payment_url:data.get("payment_url"),active:form.elements.active.checked};
  if(!payload.slug)delete payload.slug;
  try{
    if(productGalleryUploads.size){message($("#productsMessage"),"Aguarde o envio das imagens ao R2…","info");await Promise.all([...productGalleryUploads]);}
    payload.images=productGallery.map(item=>String(item.url||"").trim()).filter(Boolean);
    const selectedCover=String(productGallery[productCoverIndex]?.url||"").trim();
    payload.image_url=selectedCover || payload.images[0] || "";
    const result=await api("/api/admin/products",{method:id?"PATCH":"POST",body:JSON.stringify(id?{...payload,id}:payload)});
    message($("#productsMessage"),result.message|| (id?"Produto atualizado.":"Produto cadastrado."),"success");
    resetProductForm();await loadProducts();await loadOverview();
  }catch(error){message($("#productsMessage"),error.message,"error");}
  finally{button.disabled=false;}
});

$("#newContentButton").addEventListener("click",()=>{resetContentForm();$("#contentFormWrap").hidden=false;$("#contentForm").elements.title.focus();});
$("#cancelContentButton").addEventListener("click",resetContentForm);
$("#contentTableBody").addEventListener("click",event=>{const button=event.target.closest(".content-edit");if(!button)return;const post=cachedPosts.find(item=>item.id===button.dataset.id);if(post)fillContentForm(post);});
$("#contentForm").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;
  const data=new FormData(form),id=String(data.get("id")||"");
  const payload={title:data.get("title"),slug:data.get("slug"),content_type:data.get("content_type"),status:data.get("status"),summary:data.get("summary"),body:data.get("body"),cover_url:data.get("cover_url"),media_url:data.get("media_url"),scheduled_at:data.get("scheduled_at")};
  if(!payload.slug)delete payload.slug;
  try{await waitForUploads(["content-cover","content-media"]);payload.cover_url=form.elements.cover_url.value;payload.media_url=form.elements.media_url.value;await api(id?"/api/admin/content":"/api/admin/content",{method:id?"PATCH":"POST",body:JSON.stringify(id?{...payload,id}:payload)});message($("#contentMessage"),id?"Conteúdo atualizado.":"Conteúdo cadastrado.","success");resetContentForm();await loadContent();}
  catch(error){message($("#contentMessage"),error.message,"error");}
  finally{button.disabled=false;}
});
$("#newUserButton").addEventListener("click", () => {
  resetUserForm(); $("#userForm").elements.password.required = true;
  $("#userFormWrap").hidden = false; $("#userForm").elements.name.focus();
});
$("#cancelUserButton").addEventListener("click", resetUserForm);
$("#usersTableBody").addEventListener("click", event => {
  const button = event.target.closest(".user-edit"); if (!button) return;
  const user = cachedUsers.find(item => item.id === button.dataset.id); if (!user) return;
  const form = $("#userForm"); resetUserForm();
  form.elements.id.value = user.id; form.elements.name.value = user.name; form.elements.email.value = user.email;
  form.elements.role.value = user.role; form.elements.active.checked = user.active;
  form.elements.password.value = ""; form.elements.password.required = false;
  form.querySelectorAll('input[name="permissions"]').forEach(input => { input.checked = user.permissions.includes(input.value); });
  $("#userFormWrap").hidden = false; form.elements.name.focus();
});
$("#userForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  const id = form.elements.id.value;
  const payload = {
    name: form.elements.name.value.trim(), email: form.elements.email.value.trim().toLowerCase(),
    role: form.elements.role.value, password: form.elements.password.value,
    permissions: [...form.querySelectorAll('input[name="permissions"]:checked')].map(input => input.value),
    active: form.elements.active.checked
  };
  if (!id && payload.password.length < 14) {
    message($("#usersMessage"), "A senha inicial deve ter pelo menos 14 caracteres.", "error"); button.disabled = false; return;
  }
  if (id && !payload.password) delete payload.password;
  try {
    await api(id ? "/api/admin/users/" + encodeURIComponent(id) : "/api/admin/users", {method:id ? "PATCH" : "POST", body:JSON.stringify(payload)});
    message($("#usersMessage"), id ? "Usuário atualizado." : "Usuário cadastrado. Ele deverá alterar a senha no primeiro acesso.", "success");
    resetUserForm(); await loadUsers();
  } catch (error) { message($("#usersMessage"), error.message, "error"); }
  finally { button.disabled = false; }
});
$("#forcePasswordForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector('button[type="submit"]');
  const currentPassword = form.elements.currentPassword.value;
  const newPassword = form.elements.newPassword.value;
  if (newPassword !== form.elements.confirmPassword.value) {
    message($("#passwordChangeMessage"), "A confirmação não corresponde à nova senha.", "error"); return;
  }
  button.disabled = true;
  try {
    const result = await api("/api/auth/change-password", {method:"POST",body:JSON.stringify({currentPassword,newPassword})});
    message($("#passwordChangeMessage"), result.message, "success"); form.reset(); await checkSession();
  } catch (error) { message($("#passwordChangeMessage"), error.message, "error"); }
  finally { button.disabled = false; }
});
checkSession();
