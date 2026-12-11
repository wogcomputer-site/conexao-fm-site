const $ = (selector, root = document) => root.querySelector(selector);
const audio = $("#audioPlayer");

const nav = $("#mainNav");
const menuToggle = $("#menuToggle");

// Metadados oficiais do AzuraCast: artista e título da faixa atual.
const nowPlayingUrl = "https://radio.conexaofm.online/api/nowplaying/1";
async function refreshNowPlaying() {
  const label = $("#persistentState");
  if (!label) return;
  try {
    const response = await fetch(nowPlayingUrl, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    const song = data?.now_playing?.song || data?.song || {};
    const artist = (song.artist || "").trim();
    const title = (song.title || "").trim();
    const text = (song.text || "").trim();
    label.textContent = artist && title ? artist + " — " + title : (text || "RÁDIO CONEXÃO FM • AO VIVO");
    label.title = label.textContent;
  } catch (error) {
    label.textContent = "TRANSMISSÃO AO VIVO";
    console.warn("Não foi possível consultar a música atual no AzuraCast:", error);
  }
}
refreshNowPlaying();
window.setInterval(refreshNowPlaying, 15000);


function paintPlayer() {
  const playing = audio && !audio.paused;
  [$("#persistentPlayButton")].filter(Boolean).forEach(button => {
    button.textContent = playing ? "Ⅱ" : "▶";
    button.setAttribute("aria-label", playing ? "Pausar rádio" : "Reproduzir rádio");
  });
}
async function toggleRadio() {
  if (!audio) return;
  if (audio.paused) {
    try { await audio.play(); }
    catch (error) {
      console.error("Falha ao iniciar a transmissão:", error);
    }
  } else audio.pause();
  paintPlayer();
}
if (audio) {
  audio.volume = .8;
  audio.addEventListener("play", paintPlayer);
  audio.addEventListener("pause", paintPlayer);
  audio.addEventListener("playing", paintPlayer);

}
document.addEventListener("click", event => {
  const button = event.target.closest("#playButton, #persistentPlayButton");
  if (button) { event.preventDefault(); toggleRadio(); }
});
const volume = $("#persistentVolume");
if (volume && audio) volume.addEventListener("input", event => { audio.volume = Number(event.target.value); });

if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));
}

function escapeHTML(value) { return String(value||"").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char])); }
function dateLabel(value) { if(!value)return ""; const d=new Date(String(value).replace(" ","T")+"Z"); return Number.isNaN(d.getTime())?"":d.toLocaleDateString("pt-BR"); }
async function loadPublicContent() {
  const homeGrid=$("#homeNewsGrid"), newsGrid=$("#newsPageGrid"), detail=$("#newsDetail");
  if(homeGrid||newsGrid||detail){
    try{
      const params=new URLSearchParams(location.search);
      const slug=params.get("slug");
      const url=slug?"/api/content?slug="+encodeURIComponent(slug):"/api/content";
      const response=await fetch(url,{cache:"no-store"}), data=await response.json();
      if(!response.ok)throw new Error(data.error||"Não foi possível carregar as publicações.");
      if(detail&&data.post){
        const post=data.post;document.title=post.title+" | Rádio Conexão FM";
        $("#newsDetailTitle").textContent=post.title;
        $("#newsDetailSummary").textContent=post.summary||"";
        $("#newsDetailDate").textContent=dateLabel(post.published_at);
        const image=$("#newsDetailCover");
        if(post.cover_url){image.src=post.cover_url;image.alt=post.title;image.hidden=false;}
        const body=$("#newsDetailBody");body.textContent="";
        String(post.body||"").split(/\r?\n/).filter(Boolean).forEach(paragraph=>{const p=document.createElement("p");p.textContent=paragraph;body.append(p);});
        const media=$("#newsDetailMedia");
        if(post.media_url){const link=document.createElement("a");link.href=post.media_url;link.target="_blank";link.rel="noopener";link.className="btn btn-primary";link.textContent=post.content_type==="podcast"?"OUVIR CONTEÚDO ↗":"ASSISTIR CONTEÚDO ↗";media.append(link);}
      } else {
        const posts=data.posts||[];
        const render=(target,items)=>{if(!target)return;target.textContent="";items.forEach(post=>{const card=document.createElement("article");card.className="news-card";const link=document.createElement("a");link.href="noticia.html?slug="+encodeURIComponent(post.slug);if(post.cover_url){const img=document.createElement("img");img.src=post.cover_url;img.alt="";img.loading="lazy";link.append(img);}else{const cover=document.createElement("div");cover.className="news-card-placeholder";cover.textContent="CONEXÃO FM";link.append(cover);}const content=document.createElement("div");content.className="news-card-content";const type=document.createElement("span");type.className="news-type";type.textContent=({news:"NOTÍCIA",podcast:"PODCAST",video:"VÍDEO",event:"EVENTO",community:"COMUNIDADE"})[post.content_type]||"PUBLICAÇÃO";const title=document.createElement("h3");title.textContent=post.title;const summary=document.createElement("p");summary.textContent=post.summary||"";const date=document.createElement("small");date.textContent=dateLabel(post.published_at);content.append(type,title,summary,date);link.append(content);card.append(link);target.append(card);});if(!items.length)target.innerHTML='<p class="loading-copy">Novidades em breve. Continue conectado à Rádio Conexão FM!</p>';};
        render(homeGrid,posts.slice(0,3));render(newsGrid,posts);
      }
    }catch(error){[homeGrid,newsGrid,detail].filter(Boolean).forEach(el=>{el.textContent="Não foi possível carregar o conteúdo neste momento.";});console.warn(error);}
  }
  const sponsorTargets=[$("#homeGoldSponsor"),$("#homeSilverSponsors"),$("#homeBronzeSponsors"),$("#partnersPageGrid")].filter(Boolean);
  if(sponsorTargets.length){
    try{
      const response=await fetch("/api/sponsors",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Falha ao carregar parceiros.");
      const sponsors=data.sponsors||[];
      const makeCard=s=>{const link=document.createElement("a");link.className="sponsor-logo-card tier-"+s.tier;link.href=s.website_url||"#";if(s.website_url){link.target="_blank";link.rel="noopener";}const img=document.createElement("img");img.src=s.logo_url;img.alt=s.name;img.loading="lazy";const name=document.createElement("span");name.textContent=s.name;link.append(img,name);return link;};
      const renderTier=(target,items,emptyText)=>{if(!target)return;target.textContent="";items.forEach(s=>target.append(makeCard(s)));if(!items.length&&emptyText){const p=document.createElement("p");p.className="loading-copy";p.textContent=emptyText;target.append(p);}};
      renderTier($("#homeGoldSponsor"),sponsors.filter(s=>s.tier==="gold"||s.tier==="presenter"),"Em breve, conheça nosso patrocinador oficial.");
      renderTier($("#homeSilverSponsors"),sponsors.filter(s=>s.tier==="silver"),"");
      renderTier($("#homeBronzeSponsors"),sponsors.filter(s=>s.tier==="bronze"),"");
      const directory=$("#partnersPageGrid");
      if(directory){directory.textContent="";const groups=[["OURO · PATROCINADOR OFICIAL",sponsors.filter(s=>s.tier==="gold"||s.tier==="presenter")],["PRATA · PARCEIROS",sponsors.filter(s=>s.tier==="silver")],["BRONZE · APOIADORES",sponsors.filter(s=>s.tier==="bronze")]];
        groups.forEach(([label,items])=>{if(!items.length)return;const section=document.createElement("section");section.className="partner-tier-section";const heading=document.createElement("h2");heading.textContent=label;const grid=document.createElement("div");grid.className="partners-page-grid";items.forEach(s=>grid.append(makeCard(s)));section.append(heading,grid);directory.append(section);});
        if(!sponsors.length){const p=document.createElement("p");p.className="loading-copy";p.textContent="Em breve, empresas parceiras estarão presentes nesta área.";directory.append(p);}
      }
    }catch(error){sponsorTargets.forEach(el=>el.textContent="Conheça nossos parceiros em breve.");console.warn(error);}
  }
}
let storeModuleLoading=false;
function initializeStoreModule() {
  if (!$("#storeProducts")) return;
  if (typeof window.initStorePage === "function") { window.initStorePage(); return; }
  if (storeModuleLoading) return;
  storeModuleLoading=true;
  const script=document.createElement("script");
  script.src="/loja.js?v=1.1.1-spa-fix-1";
  script.async=true;
  script.onload=()=>{storeModuleLoading=false;if(typeof window.initStorePage==="function")window.initStorePage();};
  script.onerror=()=>{storeModuleLoading=false;const notice=$("#storeNotice");if(notice){notice.hidden=false;notice.querySelector("strong").textContent="Falha ao iniciar a loja";notice.querySelector("span").textContent="Não foi possível carregar o módulo da loja. Tente novamente."; }};
  document.head.append(script);
}
function initProgrammingPage() {
  const root = document.querySelector("#weeklySchedule");
  if (!root || root.dataset.loaded === "true") return;
  root.dataset.loaded = "true";
  const days = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
  const esc = value => String(value || "");
  async function load() {
    try {
      const response = await fetch("/api/programming", { cache: "no-store", headers: {Accept:"application/json"} });
      const data = await response.json();
      if (!response.ok || !data.ok || !Array.isArray(data.slots)) throw new Error(data.error || "Não foi possível carregar a grade.");
      root.replaceChildren();
      if (!data.slots.length) {
        const notice = document.createElement("div");
        notice.className = "notice-card";
        const title = document.createElement("strong");
        title.textContent = "Programação em atualização";
        const detail = document.createElement("span");
        detail.textContent = "A equipe da Rádio Conexão FM está preparando os horários oficiais. A transmissão musical continua no ar.";
        notice.append(title,detail);
        root.append(notice);
        return;
      }
      days.forEach((day, index) => {
        const items = data.slots.filter(slot => Number(slot.weekday) === index);
        if (!items.length) return;
        const card = document.createElement("article");
        card.className = "feature-card";
        const icon = document.createElement("b");
        icon.textContent = "♫";
        const heading = document.createElement("h2");
        heading.textContent = day;
        card.append(icon,heading);
        items.forEach(slot => {
          const item = document.createElement("div");
          item.className = "schedule-program";
          const name = document.createElement("strong");
          name.textContent = esc(slot.start_time) + " – " + esc(slot.end_time) + " · " + esc(slot.title);
          item.append(name);
          if (slot.host_name) {
            const host = document.createElement("p");
            host.textContent = "Apresentação: " + slot.host_name;
            item.append(host);
          }
          if (slot.description) {
            const description = document.createElement("p");
            description.textContent = slot.description;
            item.append(description);
          }
          card.append(item);
        });
        root.append(card);
      });
    } catch (error) {
      root.replaceChildren();
      const notice = document.createElement("div");
      notice.className = "notice-card";
      const title = document.createElement("strong");
      title.textContent = "Programação temporariamente indisponível";
      const detail = document.createElement("span");
      detail.textContent = error.message || "Tente novamente em instantes.";
      notice.append(title,detail);
      root.append(notice);
    }
  }
  load();
};

function initializePageContent() {
  loadPublicContent();
  initializeStoreModule();
  initProgrammingPage();
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
  const form = $("#requestForm");
  if (form && !form.dataset.bound) {
    form.dataset.bound = "true";
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]');
      const status=$("#requestFormMessage"); button.disabled=true;
      status.textContent="Enviando sua participação…";
      const data=new FormData(form);
      const payload={type:data.get("tipo"),name:data.get("nome"),city:data.get("cidade"),contact:data.get("telefone"),message:data.get("mensagem"),consent:data.get("consent")==="yes",website:data.get("website")};
      try {
        const response=await fetch("/api/participation",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
        const result=await response.json().catch(()=>({}));
        if(!response.ok) throw new Error(result.error || "Não foi possível enviar sua solicitação.");
        form.reset(); status.textContent=result.message || "Solicitação recebida com sucesso."; status.className="message success";
      } catch(error) { status.textContent=error.message; status.className="message error"; }
      finally { button.disabled=false; }
    });
  }
  const share = $("#shareButton");
  if (share && !share.dataset.bound) {
    share.dataset.bound = "true";
    share.addEventListener("click", async () => {
      const shareData = { title: "Rádio Conexão FM", text: "A Rádio que Conecta Você! Ouça a Rádio Conexão FM.", url: window.location.origin + "/" };
      if (navigator.share) { try { await navigator.share(shareData); } catch {} }
      else { try { await navigator.clipboard.writeText(shareData.url); share.textContent = "LINK COPIADO ✓"; } catch { window.prompt("Copie o link da Rádio Conexão FM:", shareData.url); } }
    });
  }
}
function updateNavigation(path) {
  if (!nav) return;
  nav.querySelectorAll("a").forEach(link => {
    const active = new URL(link.href, location.href).pathname === path;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  nav.classList.remove("open");
  if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
}
async function navigate(url, addHistory = true) {
  const target = new URL(url, location.href);
  if (target.origin !== location.origin) { location.href = target.href; return; }
  try {
    const response = await fetch(target.href, { headers: { "X-Requested-With": "RadioConexaoSPA" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const documentText = await response.text();
    const nextDoc = new DOMParser().parseFromString(documentText, "text/html");
    const nextMain = $("main", nextDoc);
    const currentMain = $("main");
    if (!nextMain || !currentMain) throw new Error("Conteúdo principal não encontrado");
    currentMain.replaceWith(nextMain);
    document.title = nextDoc.title || document.title;
    const nextDescription = $('meta[name="description"]', nextDoc);
    const currentDescription = $('meta[name="description"]');
    if (nextDescription && currentDescription) currentDescription.content = nextDescription.content;
    if (addHistory) history.pushState({}, "", target.pathname + target.search + target.hash);
    updateNavigation(target.pathname);
    initializePageContent();
    window.scrollTo({ top: 0, behavior: "instant" });
    paintPlayer();
  } catch (error) {
    console.error("Navegação interna não concluída:", error);
    location.href = target.href;
  }
}
document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.target === "_blank" || link.hasAttribute("download")) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname === location.pathname && url.hash) return;
  if (!/\.html?$/.test(url.pathname) && url.pathname !== "/") return;
  event.preventDefault();
  navigate(url.href);
});
window.addEventListener("popstate", () => navigate(location.href, false));
initializePageContent();
paintPlayer();
