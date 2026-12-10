const $ = (s, root = document) => root.querySelector(s);
const loginView = $("#loginView"), appView = $("#appView"), bootstrapForm = $("#bootstrapForm");
const loginForm = $("#loginForm"), loginMessage = $("#loginMessage");
const sideNav = $("#sideNav"), userArea = $("#userArea");
const bootstrapButton = $("#showBootstrapButton");

function message(target, text, kind = "") { target.textContent = text; target.className = "message " + kind; }
async function api(path, options = {}) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store", ...options, headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) } });
  let data = {};
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new Error(data.error || `Falha na solicitação (${response.status}).`);
  return data;
}
function showLogin() {
  loginView.hidden = false; appView.hidden = true; sideNav.hidden = true; userArea.hidden = true;
  loginForm.hidden = false; bootstrapForm.hidden = true;
  refreshBootstrapStatus();
}
function showApp(user) {
  loginView.hidden = true; appView.hidden = false; sideNav.hidden = false; userArea.hidden = false;
  $("#userName").textContent = user.name + " · " + user.role;
  loadOverview();
}
async function refreshBootstrapStatus() {
  try {
    const status = await api("/api/auth/bootstrap");
    bootstrapButton.hidden = !status.can_setup;
    if (status.reason === "secret_missing") {
      bootstrapButton.hidden = false;
      bootstrapButton.disabled = true;
      bootstrapButton.title = "Configure BOOTSTRAP_SECRET no ambiente Preview do Cloudflare.";
      message(loginMessage, "Primeiro acesso pendente: falta configurar BOOTSTRAP_SECRET no Cloudflare Preview.", "error");
    } else {
      bootstrapButton.disabled = false;
      bootstrapButton.title = "";
      if (status.reason === "already_configured") {
        message(loginMessage, "O primeiro acesso já foi concluído. Entre com o e-mail e a senha cadastrados.", "");
      }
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
loginForm.addEventListener("submit", async event => {
  event.preventDefault(); const button = loginForm.querySelector("button"); button.disabled = true;
  message(loginMessage, "Validando acesso…");
  try {
    const data = Object.fromEntries(new FormData(loginForm));
    data.email = String(data.email || "").trim().toLowerCase();
    const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify(data) });
    message(loginMessage, "Acesso autorizado.", "success"); loginForm.reset(); showApp(result.user);
  } catch (error) { message(loginMessage, error.message, "error"); }
  finally { button.disabled = false; }
});
bootstrapForm.addEventListener("submit", async event => {
  event.preventDefault(); const button = bootstrapForm.querySelector('button[type="submit"]'); button.disabled = true;
  message($("#bootstrapMessage"), "Criando superadministrador…");
  try {
    const data = Object.fromEntries(new FormData(bootstrapForm));
    const secret = data.secret; delete data.secret;
    data.name = String(data.name || "").trim();
    data.email = String(data.email || "").trim().toLowerCase();
    const result = await api("/api/auth/bootstrap", { method: "POST", headers: { "X-Bootstrap-Secret": secret }, body: JSON.stringify(data) });
    message($("#bootstrapMessage"), result.message, "success"); bootstrapForm.reset(); await checkSession();
  } catch (error) { message($("#bootstrapMessage"), error.message, "error"); }
  finally { button.disabled = false; }
});
$("#showBootstrapButton").addEventListener("click", () => { loginForm.hidden = true; bootstrapForm.hidden = false; });
$("#backToLoginButton").addEventListener("click", () => { bootstrapForm.hidden = true; loginForm.hidden = false; refreshBootstrapStatus(); });
$("#logoutButton").addEventListener("click", async () => {
  try { await api("/api/auth/logout", { method: "POST" }); } finally { showLogin(); }
});
sideNav.addEventListener("click", event => {
  const button = event.target.closest("[data-view]"); if (!button) return;
  sideNav.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
  const view = button.dataset.view;
  $("#overviewView").hidden = view !== "overview"; $("#moduleView").hidden = view === "overview";
  const names = { requests: "Participações", content: "Conteúdo editorial", products: "Produtos", sponsors: "Patrocinadores" };
  $("#pageTitle").textContent = names[view] || "Central de Operações";
  $("#moduleTitle").textContent = names[view] || "";
  $("#moduleMessage").textContent = "O módulo será habilitado após a conclusão e validação dos endpoints correspondentes. Nenhum dado demonstrativo é exibido.";
});
checkSession();
