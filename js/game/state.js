window.ResourceColony = window.ResourceColony || {};

ResourceColony.State = {
  createNew() {
    const cfg = ResourceColony.Config;
    const grid = [];

    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      const row = [];
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        row.push({
          x,
          y,
          terrain: this.pickTerrain(x, y, cfg.GRID_COLS, cfg.GRID_ROWS),
          building: null,
          variant: Math.floor(Math.random() * 100),
        });
      }
      grid.push(row);
    }

    // Place Colony Hub and starter infrastructure (farm, solar generator, storage) in the center
    const cx = Math.floor(cfg.GRID_COLS / 2);
    const cy = Math.floor(cfg.GRID_ROWS / 2);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const t = grid[cy + dy]?.[cx + dx];
        if (t) t.terrain = "grass";
      }
    }
    grid[cy][cx].building = { type: "hub", level: 1, builtAt: 0 };
    if (grid[cy][cx - 1]) grid[cy][cx - 1].building = { type: "farm", level: 1, builtAt: 0 };
    if (grid[cy][cx + 1]) grid[cy][cx + 1].building = { type: "solar", level: 1, builtAt: 0 };
    if (grid[cy + 1]?.[cx]) grid[cy + 1][cx].building = { type: "storage", level: 1, builtAt: 0 };

    // Mark road tiles around the central colony plaza
    const roadCoords = [
      [cx - 2, cy], [cx + 2, cy], [cx, cy - 1], [cx, cy + 2],
      [cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1],
    ];
    for (const [rx, ry] of roadCoords) {
      if (grid[ry]?.[rx]) grid[ry][rx].road = true;
    }

    // Seed a few nearby starter resource tiles
    if (grid[cy - 2]?.[cx - 3]) grid[cy - 2][cx - 3].terrain = "forest";
    if (grid[cy - 1]?.[cx - 3]) grid[cy - 1][cx - 3].terrain = "forest";
    if (grid[cy + 1]?.[cx + 3]) grid[cy + 1][cx + 3].terrain = "rock";
    if (grid[cy + 2]?.[cx + 3]) grid[cy + 2][cx + 3].terrain = "ore";

    const colonists = [];
    for (let i = 0; i < 4; i++) {
      colonists.push({
        x: cx + 0.5 + (Math.random() - 0.5) * 1.4,
        y: cy + 0.5 + (Math.random() - 0.5) * 1.4,
        tx: cx + 0.5,
        ty: cy + 0.5,
        speed: 1.2 + Math.random() * 0.6,
        wait: Math.random() * 2,
      });
    }

    return {
      day: 1,
      timeOfDay: 0.25, // 0..1 (0.25 morning)
      speed: 1,
      paused: false,
      resources: {
        wood: 90,
        stone: 60,
        food: 80,
        iron: 20,
        energy: 40,
        science: 0,
      },
      rates: {
        wood: 0,
        stone: 0,
        food: 0,
        iron: 0,
        energy: 0,
        science: 0,
      },
      population: 4,
      maxPopulation: 6,
      growthTimer: 0,
      research: [],
      grid,
      colonists,
      selectedBuild: null,
      selectedTile: null,
      hoverTile: null,
      floatingTexts: [],
      particles: [],
      elapsed: 0,
    };
  },

  pickTerrain(x, y, cols, rows) {
    // Keep edges more scenic
    const edgeWater = (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) && Math.random() < 0.35;
    if (edgeWater) return "water";
    const r = Math.random();
    if (r < 0.52) return "grass";
    if (r < 0.74) return "forest";
    if (r < 0.87) return "rock";
    if (r < 0.94) return "ore";
    return "water";
  },

  save(state) {
    try {
      const payload = {
        day: state.day,
        timeOfDay: state.timeOfDay,
        resources: state.resources,
        population: state.population,
        research: state.research,
        grid: state.grid,
      };
      localStorage.setItem(ResourceColony.Config.SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(ResourceColony.Config.SAVE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      const base = this.createNew();
      if (!saved || !Array.isArray(saved.grid)) return null;
      base.day = saved.day || 1;
      base.timeOfDay = typeof saved.timeOfDay === "number" ? saved.timeOfDay : 0.25;
      base.resources = { ...base.resources, ...(saved.resources || {}) };
      base.population = saved.population || 4;
      base.research = Array.isArray(saved.research) ? saved.research : [];
      base.grid = saved.grid;
      return base;
    } catch {
      return null;
    }
  },
};
