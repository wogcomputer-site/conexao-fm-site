(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const nav = $("#sideNav");
  const view = $("#programmingView");
  const formWrap = $("#programmingFormWrap");
  const form = $("#programmingForm");
  const body = $("#programmingTableBody");
  const message = $("#programmingMessage");
  if (!nav || !view || !form || !body) return;

  const days = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
  let slots = [];

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin", cache: "no-store", ...options,
      headers: { ...(options.body ? {"content-type":"application/json"} : {}), ...(options.headers || {}) }
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) throw new Error(data.error || "Falha ao consultar a programação.");
    return data;
  }

  function say(text, kind = "") {
    message.textContent = text;
    message.className = "message " + kind;
  }

  function resetForm() {
    form.reset();
    form.elements.id.value = "";
    form.elements.active.checked = true;
    form.elements.display_order.value = "0";
    formWrap.hidden = true;
  }

  function editSlot(slot) {
    form.elements.id.value = slot.id;
    form.elements.title.value = slot.title || "";
    form.elements.host_name.value = slot.host_name || "";
    form.elements.weekday.value = String(slot.weekday);
    form.elements.start_time.value = slot.start_time || "";
    form.elements.end_time.value = slot.end_time || "";
    form.elements.display_order.value = String(slot.display_order || 0);
    form.elements.description.value = slot.description || "";
    form.elements.active.checked = slot.active === 1;
    formWrap.hidden = false;
    form.elements.title.focus();
  }

  function render() {
    body.replaceChildren();
    slots.forEach(slot => {
      const row = document.createElement("tr");
      const values = [
        slot.title,
        days[Number(slot.weekday)] || "—",
        String(slot.start_time) + "–" + String(slot.end_time),
        slot.host_name || "—",
        slot.active === 1 ? "Ativo" : "Oculto"
      ];
      values.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      const action = document.createElement("td");
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn btn-ghost";
      edit.textContent = "EDITAR";
      edit.addEventListener("click", () => editSlot(slot));
      action.append(edit);
      row.append(action);
      body.append(row);
    });
    if (!slots.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.textContent = "Nenhum programa cadastrado. Use NOVO PROGRAMA para iniciar a grade.";
      row.append(cell);
      body.append(row);
    }
  }

  async function load() {
    body.textContent = "Carregando programação…";
    try {
      const data = await api("/api/admin/programming");
      slots = Array.isArray(data.slots) ? data.slots : [];
      render();
    } catch (error) {
      body.replaceChildren();
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 6;
      cell.textContent = error.message;
      row.append(cell);
      body.append(row);
    }
  }

  function show() {
    $("#overviewView").hidden = true;
    $("#moduleView").hidden = true;
    $("#usersView").hidden = true;
    $("#requestsView").hidden = true;
    $("#contentView").hidden = true;
    $("#sponsorsView").hidden = true;
    $("#productsView").hidden = true;
    view.hidden = false;
    nav.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === "streaming"));
    $("#pageTitle").textContent = "Programação semanal";
    load();
  }

  nav.addEventListener("click", event => {
    const button = event.target.closest('[data-view="streaming"]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    show();
  }, true);

  $("#newProgrammingButton").addEventListener("click", () => {
    resetForm();
    formWrap.hidden = false;
    form.elements.title.focus();
  });
  $("#cancelProgrammingButton").addEventListener("click", resetForm);
  body.addEventListener("click", event => {
    const button = event.target.closest("button[data-id]");
    if (button) {
      const slot = slots.find(item => item.id === button.dataset.id);
      if (slot) editSlot(slot);
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    const data = new FormData(form);
    const id = String(data.get("id") || "");
    const payload = {
      title: data.get("title"),
      host_name: data.get("host_name"),
      weekday: Number(data.get("weekday")),
      start_time: data.get("start_time"),
      end_time: data.get("end_time"),
      display_order: Number(data.get("display_order") || 0),
      description: data.get("description"),
      active: form.elements.active.checked
    };
    try {
      await api("/api/admin/programming", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(id ? {...payload,id} : payload)
      });
      say(id ? "Programa atualizado." : "Programa cadastrado.", "success");
      resetForm();
      await load();
    } catch (error) {
      say(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  });
})();
