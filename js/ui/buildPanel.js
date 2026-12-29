window.ResourceColony = window.ResourceColony || {};

ResourceColony.BuildPanel = {
  menuEl: null,
  inspectorEl: null,

  init() {
    this.menuEl = document.getElementById("build-menu");
    this.inspectorEl = document.getElementById("tile-inspector");
  },

  render(state) {
    if (!this.menuEl) return;
    const cfg = ResourceColony.Config;

    let html = "";
    for (const [id, def] of Object.entries(cfg.BUILDINGS)) {
      if (def.unique) continue;
      const selected = state.selectedBuild === id ? "selected" : "";
      const costParts = Object.entries(def.cost).map(([res, amt]) => {
        const meta = cfg.RESOURCES[res];
        const missing = (state.resources[res] || 0) < amt ? "missing" : "";
        return `<span class="${missing}">${meta.icon} ${amt}</span>`;
      });

      html += `
        <button class="build-card ${selected}" data-build="${id}">
          <div class="build-card-header">
            <span class="build-name">${def.name}</span>
            <span class="build-role">${def.role}</span>
          </div>
          <div class="build-desc">${def.desc}</div>
          <div class="build-costs">${costParts.join("")}</div>
        </button>`;
    }

    this.menuEl.innerHTML = html;
    this.menuEl.querySelectorAll(".build-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-build");
        state.selectedBuild = state.selectedBuild === id ? null : id;
        this.render(state);
      });
    });

    this.renderInspector(state);
  },

  renderInspector(state) {
    if (!this.inspectorEl) return;
    if (!state.selectedTile) {
      this.inspectorEl.innerHTML = `<p class="muted">Click any tile on the map to inspect resources, structures, or demolish.</p>`;
      return;
    }

    const cfg = ResourceColony.Config;
    const tile = state.grid[state.selectedTile.y]?.[state.selectedTile.x];
    if (!tile) return;

    const terr = cfg.TERRAIN[tile.terrain];
    let html = `<div><strong>Terrain:</strong> ${terr.name} (${tile.x}, ${tile.y})</div>`;

    if (tile.building) {
      const def = cfg.BUILDINGS[tile.building.type];
      html += `
        <div style="margin-top:4px;"><strong>Structure:</strong> ${def.name}</div>
        <div class="muted" style="margin-top:2px;">${def.desc}</div>`;
      if (tile.building.type !== "hub") {
        html += `
          <div class="inspector-actions">
            <button id="btn-demolish" class="ctrl-btn danger">Demolish (50% Refund)</button>
          </div>`;
      }
    } else {
      html += `<div class="muted" style="margin-top:4px;">Empty tile — select a structure from the Build Menu to construct here.</div>`;
    }

    this.inspectorEl.innerHTML = html;
    const demoBtn = document.getElementById("btn-demolish");
    if (demoBtn) {
      demoBtn.addEventListener("click", () => {
        ResourceColony.Engine.demolish(tile.x, tile.y);
      });
    }
  },
};
