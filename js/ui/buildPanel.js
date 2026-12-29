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
      const req = def.workers || 0;
      const assigned = tile.building.assignedWorkers ?? req;
      const effPct = req > 0 ? Math.round((assigned / req) * 100) : 100;
      html += `
        <div style="margin-top:4px;"><strong>Structure:</strong> ${def.name}</div>
        <div class="muted" style="margin-top:2px;">${def.desc}</div>`;
      if (req > 0) {
        html += `
          <div style="margin-top:8px;padding:6px 8px;background:rgba(15,23,42,0.55);border-radius:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span><strong>Workers:</strong> ${assigned}/${req} (${effPct}%)</span>
              <span>
                <button id="btn-worker-minus" class="ctrl-btn" style="padding:2px 7px;">−</button>
                <button id="btn-worker-plus" class="ctrl-btn" style="padding:2px 7px;">+</button>
              </span>
            </div>
            <div class="muted" style="font-size:11px;margin-top:3px;">Unassigned colonists: ${state.workersUnassigned ?? 0}</div>
          </div>`;
      }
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
    document.getElementById("btn-worker-minus")?.addEventListener("click", () => {
      ResourceColony.Engine.assignWorker(tile.x, tile.y, -1);
    });
    document.getElementById("btn-worker-plus")?.addEventListener("click", () => {
      ResourceColony.Engine.assignWorker(tile.x, tile.y, 1);
    });
    const demoBtn = document.getElementById("btn-demolish");
    if (demoBtn) {
      demoBtn.addEventListener("click", () => {
        ResourceColony.Engine.demolish(tile.x, tile.y);
      });
    }
  },
};
