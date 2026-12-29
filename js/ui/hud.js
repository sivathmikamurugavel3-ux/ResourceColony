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
      const cap = state.storageCap?.[id] ?? 250;
      const isFull = val >= cap;
      const fullStyle = isFull ? "border-color:#f59e0b;" : "";
      const rate = state.rates[id] || 0;
      const sign = rate >= 0 ? "+" : "";
      const negClass = rate < 0 ? "negative" : "";
      if (id === "food") {
        const prod = (state.foodProduction || 0).toFixed(1);
        const cons = (state.foodConsumption || 0).toFixed(1);
        html += `
        <div class="res-pill" style="${fullStyle}" title="Food: ${val}/${cap} • +${prod}/s produced, -${cons}/s consumed (${state.farmCount || 0} farms, ${Math.round((state.workerEfficiency ?? 1) * 100)}% worker efficiency)">
          <span class="res-icon">${meta.icon}</span>
          <span class="res-val">${val}/${cap}</span>
          <span class="res-rate ${negClass}">${sign}${rate.toFixed(1)}/s</span>
          <span class="res-rate" style="color:#94a3b8;font-size:10px;">(+${prod}/-${cons})</span>
        </div>`;
      } else if (id === "energy") {
        const gen = (state.energyProduction || 0).toFixed(1);
        const cons = (state.energyConsumption || 0).toFixed(1);
        const shortage = state.energyShortage ? " ⚠" : "";
        const borderStyle = state.energyShortage ? "border-color:#f87171;" : fullStyle;
        html += `
        <div class="res-pill" style="${borderStyle}" title="Energy: ${val}/${cap} • +${gen}/s generated, -${cons}/s consumed${state.energyShortage ? " (SHORTAGE: powered buildings at 50%)" : ""}">
          <span class="res-icon">${meta.icon}</span>
          <span class="res-val">${val}/${cap}${shortage}</span>
          <span class="res-rate ${negClass}">${sign}${rate.toFixed(1)}/s</span>
          <span class="res-rate" style="color:#94a3b8;font-size:10px;">(+${gen}/-${cons})</span>
        </div>`;
      } else {
        html += `
        <div class="res-pill" style="${fullStyle}" title="${meta.name}: ${val}/${cap}${isFull ? " (Storage Full — build a Storage Depot)" : ""}">
          <span class="res-icon">${meta.icon}</span>
          <span class="res-val">${val}/${cap}</span>
          <span class="res-rate ${negClass}">${sign}${rate.toFixed(1)}/s</span>
        </div>`;
      }
    }
    this.resBar.innerHTML = html;

    const phase =
      state.timeOfDay < 0.25 ? "Dawn" :
      state.timeOfDay < 0.65 ? "Daylight" :
      state.timeOfDay < 0.8 ? "Dusk" : "Night";
    const lvl = (cfg.LEVELS || []).find((l) => l.id === state.currentLevel) || (cfg.LEVELS || [])[0];
    const lvlLabel = lvl ? `L${lvl.num}: ${lvl.name} (${lvl.difficulty})` : "Level 1";
    const secs = Math.max(0, Math.ceil(state.timeRemaining ?? 300));
    const mm = String(Math.floor(secs / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    const happy = state.happiness ?? 80;
    const score = Math.floor(state.score ?? 0);

    this.dayEl.textContent = `${lvlLabel} • Day ${state.day} (${phase}) • ⏱ ${mm}:${ss} • 😊 ${happy}% • ★ ${score}`;
    const gRate = typeof state.growthRate === "number" ? state.growthRate : 0;
    const gSign = gRate > 0 ? "+" : "";
    const gLabel = gRate > 0 ? "Growing" : gRate < 0 ? "Declining" : "Stable";
    const freeBeds = Math.max(0, state.maxPopulation - state.population);
    const assigned = state.workersAssigned ?? 0;
    const idle = state.workersUnassigned ?? Math.max(0, state.population - assigned);
    this.popEl.textContent = `Colonists: ${state.population}/${state.maxPopulation} (Free: ${freeBeds}) • Workers: ${assigned} assigned, ${idle} idle • Growth: ${gSign}${gRate.toFixed(1)}/min (${gLabel})`;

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
