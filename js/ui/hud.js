window.ResourceColony = window.ResourceColony || {};

ResourceColony.HUD = {
  resBar: null,
  dayEl: null,
  popEl: null,
  hoverEl: null,

  init() {
    this.resBar = document.getElementById("resource-bar");
    this.dayEl = document.getElementById("day-counter");
    this.popEl = document.getElementById("population-info");
    this.hoverEl = document.getElementById("hover-tile-info");
  },

  render(state) {
    if (!this.resBar) return;
    const cfg = ResourceColony.Config;

    let html = "";
    for (const [id, meta] of Object.entries(cfg.RESOURCES)) {
      const val = Math.floor(state.resources[id] || 0);
      const rate = state.rates[id] || 0;
      const sign = rate >= 0 ? "+" : "";
      const negClass = rate < 0 ? "negative" : "";
      html += `
        <div class="res-pill" title="${meta.name}">
          <span class="res-icon">${meta.icon}</span>
          <span class="res-val">${val}</span>
          <span class="res-rate ${negClass}">${sign}${rate.toFixed(1)}/s</span>
        </div>`;
    }
    this.resBar.innerHTML = html;

    const phase =
      state.timeOfDay < 0.25 ? "Dawn" :
      state.timeOfDay < 0.65 ? "Daylight" :
      state.timeOfDay < 0.8 ? "Dusk" : "Night";
    this.dayEl.textContent = `Day ${state.day} • ${phase}`;
    this.popEl.textContent = `Colonists: ${state.population} / ${state.maxPopulation}`;

    if (state.hoverTile) {
      const t = state.grid[state.hoverTile.y]?.[state.hoverTile.x];
      if (t) {
        const terr = cfg.TERRAIN[t.terrain].name;
        const bName = t.building ? ` • ${cfg.BUILDINGS[t.building.type].name}` : "";
        this.hoverEl.textContent = `Tile (${t.x}, ${t.y}) • ${terr}${bName}`;
      }
    } else {
      this.hoverEl.textContent = "Hover a tile to inspect";
    }
  },
};
