window.ResourceColony = window.ResourceColony || {};

ResourceColony.Modals = {
  toastContainer: null,
  techModal: null,
  techList: null,

  init() {
    this.toastContainer = document.getElementById("toast-container");
    this.techModal = document.getElementById("tech-modal");
    this.techList = document.getElementById("tech-list");

    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => {
        const target = document.getElementById(el.getAttribute("data-close"));
        if (target) target.classList.add("hidden");
      });
    });
  },

  openTech(state) {
    this.renderTech(state);
    this.techModal.classList.remove("hidden");
  },

  renderTech(state) {
    const cfg = ResourceColony.Config;
    let html = "";
    for (const tech of cfg.TECHS) {
      const done = state.research.includes(tech.id);
      const canAfford = ResourceColony.Engine.canAfford(tech.cost);
      const costStr = Object.entries(tech.cost)
        .map(([res, amt]) => `${cfg.RESOURCES[res].icon} ${amt}`)
        .join("  ");

      html += `
        <div class="tech-card ${done ? "researched" : ""}">
          <h3>${tech.name}</h3>
          <p>${tech.desc}</p>
          <div class="tech-cost">${done ? "✓ Researched" : costStr}</div>
          ${
            done
              ? ""
              : `<button class="ctrl-btn ${canAfford ? "accent" : ""}" data-tech="${tech.id}">Research</button>`
          }
        </div>`;
    }
    this.techList.innerHTML = html;
    this.techList.querySelectorAll("[data-tech]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-tech");
        if (ResourceColony.Engine.researchTech(id)) {
          this.renderTech(state);
        }
      });
    });
  },

  showToast(message, type = "info") {
    if (!this.toastContainer) return;
    const div = document.createElement("div");
    div.className = `toast ${type}`;
    div.textContent = message;
    this.toastContainer.appendChild(div);
    setTimeout(() => div.remove(), 2900);
  },
};
