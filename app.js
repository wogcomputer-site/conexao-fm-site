const $ = (s) => document.querySelector(s);
const audio = $("#audioPlayer");
const playButton = $("#playButton");
const state = $("#playerState");
const menuToggle = $("#menuToggle");
const nav = $("#mainNav");
if (menuToggle && nav) {
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));
}
if (audio) {
  audio.volume = .8;
  const volume = $("#volume");
  if (volume) volume.addEventListener("input", e => {
    audio.volume = Number(e.target.value);
    const value = $("#volumeValue");
    if (value) value.textContent = `${Math.round(audio.volume * 100)}%`;
  });
  if (playButton) playButton.addEventListener("click", async () => {
    if (!audio.src) return;
    if (audio.paused) {
      try { await audio.play(); playButton.textContent = "Ⅱ"; if (state) state.textContent = "REPRODUZINDO"; }
      catch { if (state) state.textContent = "NÃO FOI POSSÍVEL REPRODUZIR"; }
    } else { audio.pause(); playButton.textContent = "▶"; if (state) state.textContent = "PAUSADO"; }
  });
  audio.addEventListener("ended", () => { if (playButton) playButton.textContent = "▶"; if (state) state.textContent = "FAIXA FINALIZADA"; });
}
const requestForm = $("#requestForm");
if (requestForm) requestForm.addEventListener("submit", e => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const lines = ["Olá, Rádio Conexão FM! Quero participar da programação.", `Tipo: ${data.get("tipo")}`, `Nome: ${data.get("nome")}`, `Cidade/UF: ${data.get("cidade") || "Não informado"}`, `WhatsApp: ${data.get("telefone") || "Não informado"}`, `Mensagem: ${data.get("mensagem")}`];
  window.open(`https://wa.me/5527996660570?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
});
const year = $("#year");
if (year) year.textContent = new Date().getFullYear();
const shareButton = $("#shareButton");
if (shareButton) shareButton.addEventListener("click", async () => {
  const shareData = { title: "Rádio Conexão FM", text: "A Rádio que Conecta Você! Ouça a Rádio Conexão FM.", url: window.location.origin + "/" };
  if (navigator.share) { try { await navigator.share(shareData); } catch {} }
  else { try { await navigator.clipboard.writeText(shareData.url); shareButton.textContent = "LINK COPIADO ✓"; } catch { window.prompt("Copie o link da Rádio Conexão FM:", shareData.url); } }
});
