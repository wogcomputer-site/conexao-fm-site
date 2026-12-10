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

function initializePageContent() {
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
