const $ = (s) => document.querySelector(s);
const audio = $("#audioPlayer");
const playButton = $("#playButton");

const title = $("#trackTitle");
const artist = $("#trackArtist");
const state = $("#playerState");
let playlist = [];
let current = 0;
let objectUrl = null;

$("#menuToggle").addEventListener("click", () => {
  const nav = $("#mainNav");
  const open = nav.classList.toggle("open");
  $("#menuToggle").setAttribute("aria-expanded", String(open));
});
document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => {
  $("#mainNav").classList.remove("open");
  $("#menuToggle").setAttribute("aria-expanded", "false");
}));

$("#volume").addEventListener("input", e => {
  audio.volume = Number(e.target.value);
  $("#volumeValue").textContent = `${Math.round(audio.volume * 100)}%`;
});
audio.volume = .8;

playButton.addEventListener("click", async () => {
  if (!audio.src) return;
  if (audio.paused) {
    try { await audio.play(); playButton.textContent = "Ⅱ"; state.textContent = "REPRODUZINDO NO SEU NAVEGADOR"; }
    catch { state.textContent = "NÃO FOI POSSÍVEL REPRODUZIR"; }
  } else {
    audio.pause(); playButton.textContent = "▶"; state.textContent = "PAUSADO";
  }
});
audio.addEventListener("ended", () => {
  if (current + 1 < playlist.length) { current += 1; loadTrack(); audio.play(); }
  else { playButton.textContent = "▶"; state.textContent = "FAIXA FINALIZADA"; }
});

$("#requestForm").addEventListener("submit", e => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const lines = [
    "Olá, Rádio Conexão FM! Quero participar da programação.",
    `Tipo: ${data.get("tipo")}`,
    `Nome: ${data.get("nome")}`,
    `Cidade/UF: ${data.get("cidade") || "Não informado"}`,
    `WhatsApp: ${data.get("telefone") || "Não informado"}`,
    `Mensagem: ${data.get("mensagem")}`
  ];
  window.open(`https://wa.me/5527996660570?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
});
$("#year").textContent = new Date().getFullYear();

const shareButton = $("#shareButton");
if (shareButton) {
  shareButton.addEventListener("click", async () => {
    const shareData = {
      title: "Rádio Conexão FM",
      text: "A Rádio que Conecta Você! Ouça a Rádio Conexão FM.",
      url: window.location.href.split("#")[0]
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (error) { /* usuário cancelou o compartilhamento */ }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.url);
        shareButton.innerHTML = "LINK COPIADO ✓";
        setTimeout(() => shareButton.innerHTML = 'COMPARTILHAR <span>↗</span>', 2200);
      } catch {
        window.prompt("Copie o link da Rádio Conexão FM:", shareData.url);
      }
    }
  });
}
