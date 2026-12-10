const $ = (selector, root = document) => root.querySelector(selector);
const loginView = $("#loginView"), appView = $("#appView"), bootstrapForm = $("#bootstrapForm");
const loginForm = $("#loginForm"), loginMessage = $("#loginMessage");
const sideNav = $("#sideNav"), userArea = $("#userArea");
const bootstrapButton = $("#showBootstrapButton");
let cachedUsers = [];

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
    $("#overviewView").hidden = true; $("#moduleView").hidden = true; $("#usersView").hidden = true; $("#requestsView").hidden = true;
    return;
  }
  sideNav.querySelectorAll("[data-view]").forEach(item => {
    const view = item.dataset.view;
    const allowed = user.role === "superadmin" || (view !== "users" && Array.isArray(user.permissions) && user.permissions.includes(view));
    item.hidden = !allowed;
    item.classList.remove("active");
  });
  const canSeeDashboard = user.role === "superadmin" || (Array.isArray(user.permissions) && user.permissions.includes("dashboard"));
  $("#overviewView").hidden = !canSeeDashboard; $("#moduleView").hidden = true; $("#usersView").hidden = true; $("#requestsView").hidden = true;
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
  $("#usersView").hidden = view !== "users"; $("#requestsView").hidden = view !== "requests"; $("#overviewView").hidden = view !== "overview";
  $("#moduleView").hidden = view === "overview" || view === "users" || view === "requests";
  if (view === "users") { $("#pageTitle").textContent = "Usuários e permissões"; loadUsers(); return; }
  if (view === "requests") { $("#pageTitle").textContent = "Participações"; loadRequests(); return; }
  const names = {requests:"Participações",content:"Conteúdo editorial",products:"Produtos",sponsors:"Patrocinadores"};
  $("#pageTitle").textContent = names[view] || "Central de Operações";
  $("#moduleTitle").textContent = names[view] || "";
  $("#moduleMessage").textContent = "O módulo será habilitado após a conclusão e validação dos endpoints correspondentes. Nenhum dado demonstrativo é exibido.";
});
$("#requestStatusFilter").addEventListener("change", loadRequests);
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
