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

  showEndScreen(state, isVictory, reason = "") {
    let modal = document.getElementById("end-screen-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "end-screen-modal";
      modal.className = "modal";
      document.body.appendChild(modal);
    }
    const levels = ResourceColony.Config.LEVELS || [];
    const idx = levels.findIndex((l) => l.id === state.currentLevel);
    const nextLvl = idx >= 0 && idx < levels.length - 1 ? levels[idx + 1] : null;
    const title = isVictory ? "🎉 Victory — Colony Thriving!" : "⚠ Colony Collapsed — Defeat";
    const color = isVictory ? "#34d399" : "#f87171";

    modal.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-content" style="text-align:center;max-width:440px;">
        <h2 style="color:${color};margin-bottom:6px;">${title}</h2>
        ${reason ? `<p style="color:#cbd5e1;font-size:13px;margin-bottom:12px;">${reason}</p>` : ""}
        <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:14px;font-size:13px;line-height:1.8;">
          <div><strong>Final Score:</strong> ★ ${Math.floor(state.score || 0)}</div>
          <div><strong>Population:</strong> ${state.population}/${state.maxPopulation}</div>
          <div><strong>Happiness:</strong> ${state.happiness ?? 0}%</div>
          <div><strong>Food / Energy:</strong> ${Math.floor(state.resources.food)} Food • ${Math.floor(state.resources.energy)} Energy</div>
        </div>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          <button id="end-btn-replay" class="ctrl-btn">↻ Replay Level</button>
          ${isVictory && nextLvl ? `<button id="end-btn-next" class="ctrl-btn accent">Next: ${nextLvl.name} →</button>` : ""}
          <button id="end-btn-menu" class="ctrl-btn">Main Menu</button>
        </div>
      </div>`;
    modal.classList.remove("hidden");

    document.getElementById("end-btn-replay")?.addEventListener("click", () => {
      modal.classList.add("hidden");
      ResourceColony.Menu?.onSelectLevelCb?.(state.currentLevel || "verdant");
    });
    document.getElementById("end-btn-next")?.addEventListener("click", () => {
      modal.classList.add("hidden");
      if (nextLvl) ResourceColony.Menu?.onSelectLevelCb?.(nextLvl.id);
    });
    document.getElementById("end-btn-menu")?.addEventListener("click", () => {
      modal.classList.add("hidden");
      ResourceColony.Menu?.show();
    });
  },
};
