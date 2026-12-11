window.initProgrammingPage = function initProgrammingPage() {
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
window.initProgrammingPage();
