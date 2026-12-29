window.ResourceColony = window.ResourceColony || {};

ResourceColony.Engine = {
  state: null,
  lastTime: 0,
  uiTimer: 0,
  onUIUpdate: null,
  onToast: null,

  init(state, callbacks = {}) {
    this.state = state;
    this.onUIUpdate = callbacks.onUIUpdate || (() => {});
    this.onToast = callbacks.onToast || (() => {});
    this.recomputeStats();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  },

  loop(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const dt = this.state.paused ? 0 : rawDt * this.state.speed;
    if (dt > 0) {
      this.update(dt);
    }

    ResourceColony.Renderer.render(this.state);

    this.uiTimer += rawDt;
    if (this.uiTimer >= 0.15) {
      this.uiTimer = 0;
      this.onUIUpdate(this.state);
    }

    requestAnimationFrame((t) => this.loop(t));
  },

  update(dt) {
    const s = this.state;
    const cfg = ResourceColony.Config;
    s.elapsed += dt;

    // Countdown timer (5 min per level) & scoring loop
    if (typeof s.timeRemaining !== "number") s.timeRemaining = 300;
    if (typeof s.score !== "number") s.score = 0;
    if (!s.levelComplete && s.timeRemaining > 0) {
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);
    }

    // Colony happiness (0..100%)
    let happiness = 75;
    if (s.resources.food <= 0) happiness -= 35;
    else if (s.rates.food >= 0) happiness += 10;
    if (s.energyShortage) happiness -= 25;
    else if (s.rates.energy >= 0) happiness += 10;
    if (s.population > s.maxPopulation) happiness -= 20;
    else if (s.population < s.maxPopulation) happiness += 5;
    s.happiness = Math.max(0, Math.min(100, Math.round(happiness)));

    // Continuous scoring rewards balanced resources, stability & growth
    let scoreRate = 0.5;
    if (s.rates.food >= 0 && s.resources.food >= 20) scoreRate += 1.5;
    if (!s.energyShortage && s.rates.energy >= 0) scoreRate += 1.5;
    if (s.happiness >= 80) scoreRate += 1.5;
    scoreRate += s.population * 0.25 + s.research.length * 1.2;
    s.score += scoreRate * dt;

    // Dynamic environmental & colony events (progressive difficulty across levels 1-6)
    const lvlNum = (cfg.LEVELS.find((l) => l.id === s.currentLevel)?.num) || 1;
    s.eventTimer = (s.eventTimer ?? Math.max(18, 42 - lvlNum * 3)) - dt;
    if (s.eventTimer <= 0) {
      if (s.activeEvent) {
        s.activeEvent = null;
        s.hazardActive = false;
        s.eventTimer = Math.max(16, 38 - lvlNum * 3);
        this.onToast("Conditions normalized! Colony output restored.");
      } else {
        const pool = ["bonus", "migration", "drought", "solar_storm"];
        if (lvlNum >= 3) pool.push("contamination");
        if (lvlNum >= 4) pool.push("extreme_weather");
        const pick = pool[Math.floor(Math.random() * pool.length)];
        s.activeEvent = pick;
        s.eventTimer = 10 + lvlNum;
        s.hazardActive = pick === "solar_storm" || pick === "extreme_weather";

        if (pick === "drought") {
          this.onToast("⚠ Drought Incoming! Food production reduced temporarily.", "warn");
        } else if (pick === "solar_storm") {
          this.onToast("⚠ Solar Disturbance! Solar energy generation cut in half.", "warn");
        } else if (pick === "extreme_weather") {
          const stoneCost = Math.min(s.resources.stone, 5 + lvlNum * 2);
          s.resources.stone = Math.max(0, s.resources.stone - stoneCost);
          this.onToast(`⚠ Extreme Weather! Minor building damage (-${Math.round(stoneCost)} Stone for repairs).`, "error");
        } else if (pick === "contamination") {
          const lost = Math.min(s.resources.food, 8 + lvlNum * 2);
          s.resources.food = Math.max(0, s.resources.food - lost);
          this.onToast(`⚠ Resource Contamination! Lost ${Math.round(lost)} usable Food.`, "error");
        } else if (pick === "migration") {
          if (s.population < s.maxPopulation) {
            s.population += 1;
            this.spawnColonist();
            this.onToast(`Migration Event: +1 colonist joined your colony! (${s.population}/${s.maxPopulation})`);
          } else {
            this.onToast("Migration Event: Settlers passed by (no free housing).");
          }
          s.activeEvent = null;
          s.eventTimer = Math.max(16, 36 - lvlNum * 3);
        } else if (pick === "bonus") {
          this.onToast("✨ Production Bonus! Colony output boosted by +35% temporarily.");
        }
      }
    }

    // Check level completion objectives (unlocks next level)
    if (!s.levelComplete) {
      const lvlId = s.currentLevel || "verdant";
      const done =
        (lvlId === "verdant" && s.resources.wood >= 180 && s.population >= 8) ||
        (lvlId === "meadow" && s.resources.food >= 160 && s.population >= 10) ||
        (lvlId === "solar" && s.resources.stone >= 150 && s.resources.energy >= 120) ||
        (lvlId === "basin" && s.resources.wood >= 220 && s.resources.science >= 25) ||
        (lvlId === "iron" && s.resources.iron >= 110 && s.population >= 12) ||
        (lvlId === "obsidian" && s.resources.iron >= 150 && s.resources.science >= 60);
      if (done) {
        s.levelComplete = true;
        s.paused = true;
        s.score = (s.score || 0) + 500;
        ResourceColony.Menu?.completeLevel(lvlId, s.score || 0, s.happiness ?? 80);
        ResourceColony.Audio.playVictory();
        ResourceColony.Modals?.showEndScreen(s, true, "All objectives achieved with a stable colony!");
      } else {
        // Check losing conditions
        s.zeroFoodTimer = s.resources.food <= 0 ? (s.zeroFoodTimer || 0) + dt : 0;
        let failReason = "";
        if (s.zeroFoodTimer >= 20) failReason = "Food remained at zero for too long.";
        else if (s.population < 2) failReason = "Population fell below the survival limit.";
        else if (s.happiness <= 0) failReason = "Colony stability dropped to zero.";
        else if (s.timeRemaining <= 0) failReason = "The countdown timer expired before objectives were completed.";

        if (failReason) {
          s.levelComplete = true;
          s.paused = true;
          ResourceColony.Audio.playDefeat();
          ResourceColony.Modals?.showEndScreen(s, false, failReason);
        }
      }
    }

    // Day / night cycle
    s.timeOfDay += dt / cfg.DAY_DURATION;
    if (s.timeOfDay >= 1) {
      s.timeOfDay -= 1;
      s.day += 1;
      this.onToast(`Day ${s.day} has begun.`);
    }

    // Apply resource rates and clamp to [0, storageCap]
    this.recomputeStats();
    for (const key of Object.keys(s.resources)) {
      const cap = s.storageCap?.[key] ?? 9999;
      s.resources[key] = Math.min(cap, Math.max(0, s.resources[key] + s.rates[key] * dt));
    }

    // Periodic stability warnings for food, energy, and population
    s.warnTimer = (s.warnTimer || 0) - dt;
    if (s.warnTimer <= 0) {
      if (s.resources.food <= 0) {
        this.onToast("⚠ Warning: Food depleted! Colonists are starving.", "error");
        s.warnTimer = 10;
      } else if (s.energyShortage) {
        this.onToast("⚠ Warning: Energy shortage! Efficiency reduced to 50% and health declining.", "warn");
        s.warnTimer = 10;
      } else if (s.population > s.maxPopulation) {
        this.onToast("⚠ Warning: Overcrowded! Build Habitat Pods to house colonists.", "warn");
        s.warnTimer = 10;
      } else if (s.rates.food < 0 && s.resources.food < 30) {
        this.onToast("⚠ Warning: Food reserves running low. Build or staff a Hydro Farm.", "warn");
        s.warnTimer = 12;
      }
    }

    // Dynamic population growth/decline based on food, energy, and housing
    const hasHousing = s.population < s.maxPopulation;
    const foodOk = s.resources.food >= 15;
    const energyOk = s.resources.energy >= 5;
    let growthRatePerMin = 0;

    if (s.resources.food <= 0 || s.resources.energy <= 0) {
      growthRatePerMin = -2.0; // Starvation or power outage
    } else if (s.population > s.maxPopulation) {
      growthRatePerMin = -1.5; // Overcrowding
    } else if (hasHousing && foodOk && energyOk) {
      const growthMult = s.currentLevel === "solar" || s.currentLevel === "basin" ? 1.3 : 1;
      growthRatePerMin = (s.resources.food >= 60 && s.rates.food >= 0 ? 3.0 : 1.5) * growthMult;
    }
    s.growthRate = growthRatePerMin;

    if (growthRatePerMin !== 0) {
      s.growthTimer += (growthRatePerMin / 60) * dt;
      if (s.growthTimer >= 1) {
        s.growthTimer = 0;
        if (s.population < s.maxPopulation) {
          s.population += 1;
          this.spawnColonist();
          this.onToast(`New colonist arrived! (${s.population}/${s.maxPopulation})`);
        }
      } else if (s.growthTimer <= -1) {
        s.growthTimer = 0;
        if (s.population > 1) {
          s.population -= 1;
          if (s.colonists.length > s.population) s.colonists.pop();
          this.onToast(`A colonist left due to harsh conditions! (${s.population}/${s.maxPopulation})`, "warn");
        }
      }
    }

    // Keep visible citizen sprites synced with population count
    while (s.colonists.length < Math.min(s.population, 30)) {
      this.spawnColonist();
    }
    while (s.colonists.length > s.population && s.colonists.length > 0) {
      s.colonists.pop();
    }

    // Animate colonists wandering between tiles
    for (const c of s.colonists) {
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.08) {
        c.wait -= dt;
        if (c.wait <= 0) {
          const target = this.pickWalkTarget();
          c.tx = target.x;
          c.ty = target.y;
          c.wait = 1.2 + Math.random() * 2.4;
        }
      } else {
        c.x += (dx / dist) * c.speed * dt;
        c.y += (dy / dist) * c.speed * dt;
      }
    }

    // Update particles
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) s.particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) s.floatingTexts.splice(i, 1);
    }
  },

  pickWalkTarget() {
    const cfg = ResourceColony.Config;
    const built = [];
    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        if (this.state.grid[y][x].building) built.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    if (built.length > 0 && Math.random() < 0.85) {
      const pick = built[Math.floor(Math.random() * built.length)];
      return { x: pick.x + (Math.random() - 0.5) * 0.5, y: pick.y + (Math.random() - 0.5) * 0.5 };
    }
    return {
      x: 2 + Math.random() * (cfg.GRID_COLS - 4),
      y: 2 + Math.random() * (cfg.GRID_ROWS - 4),
    };
  },

  spawnColonist() {
    const cx = Math.floor(ResourceColony.Config.GRID_COLS / 2) + 0.5;
    const cy = Math.floor(ResourceColony.Config.GRID_ROWS / 2) + 0.5;
    this.state.colonists.push({
      x: cx,
      y: cy,
      tx: cx + (Math.random() - 0.5) * 2,
      ty: cy + (Math.random() - 0.5) * 2,
      speed: 1.2 + Math.random() * 0.6,
      wait: 0.5,
    });
  },

  hasTech(id) {
    return this.state.research.includes(id);
  },

  recomputeStats() {
    const s = this.state;
    const cfg = ResourceColony.Config;
    const rates = { wood: 0, stone: 0, food: 0, iron: 0, energy: 0, science: 0 };
    const storageCap = { wood: 250, stone: 250, food: 250, iron: 200, energy: 150, science: 150 };
    let housing = 0;
    let totalWorkersNeeded = 0;
    let farmCount = 0;
    let foodProduction = 0;

    // Slight solar dip at night
    const isNight = s.timeOfDay > 0.72 || s.timeOfDay < 0.12;
    const solarMult = (isNight ? (this.hasTech("solar_storage") ? 0.8 : 0.45) : 1) * (s.hazardActive ? 0.55 : 1);

    // First pass: count workers assigned/needed, housing & storage capacity
    let totalAssignedWorkers = 0;
    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        const tile = s.grid[y][x];
        if (!tile.building) continue;
        const def = cfg.BUILDINGS[tile.building.type];
        if (!def) continue;
        if (tile.building.type === "farm") farmCount += 1;
        const req = def.workers || 0;
        totalWorkersNeeded += req;
        if (typeof tile.building.assignedWorkers !== "number") {
          tile.building.assignedWorkers = req;
        }
        if (tile.building.assignedWorkers > req) {
          tile.building.assignedWorkers = req;
        }
        totalAssignedWorkers += tile.building.assignedWorkers;
        if (def.housing) {
          housing += def.housing + (tile.building.type === "habitat" && this.hasTech("colony_expansion") ? 2 : 0);
        }
        if (def.storageBonus) {
          for (const [res, amt] of Object.entries(def.storageBonus)) {
            storageCap[res] = (storageCap[res] || 0) + amt;
          }
        }
      }
    }
    // Trim assigned workers if population dropped below total assigned
    if (totalAssignedWorkers > s.population) {
      let excess = totalAssignedWorkers - s.population;
      for (let y = 0; y < cfg.GRID_ROWS && excess > 0; y++) {
        for (let x = 0; x < cfg.GRID_COLS && excess > 0; x++) {
          const b = s.grid[y][x].building;
          if (b && b.assignedWorkers > 0) {
            const take = Math.min(b.assignedWorkers, excess);
            b.assignedWorkers -= take;
            excess -= take;
            totalAssignedWorkers -= take;
          }
        }
      }
    }
    s.storageCap = storageCap;

    // Track assigned and unassigned workers
    const workerEfficiency = totalWorkersNeeded > 0 ? Math.min(1, totalAssignedWorkers / totalWorkersNeeded) : 1;
    s.workerEfficiency = workerEfficiency;
    s.workersNeeded = totalWorkersNeeded;
    s.workersAssigned = totalAssignedWorkers;
    s.workersUnassigned = Math.max(0, s.population - totalAssignedWorkers);
    s.farmCount = farmCount;

    let energyProduction = 0;
    let energyConsumption = 0;

    // Second pass: compute production & consumption
    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        const tile = s.grid[y][x];
        if (!tile.building) continue;
        const def = cfg.BUILDINGS[tile.building.type];
        if (!def) continue;

        const req = def.workers || 0;
        const assigned = tile.building.assignedWorkers ?? req;
        const eff = req > 0 ? Math.min(1, assigned / req) : 1;
        const bonus = def.bonusTerrain?.[tile.terrain] || {};
        for (const [res, amt] of Object.entries(def.produces || {})) {
          let val = (amt + (bonus[res] || 0)) * eff;
          if ((tile.building.type === "lumber" || tile.building.type === "farm") && this.hasTech("efficient_axes")) {
            val *= 1.35;
          }
          if ((tile.building.type === "quarry" || tile.building.type === "mine") && this.hasTech("deep_drilling")) {
            val *= 1.4;
          }
          if (tile.building.type === "solar" && res === "energy") {
            val *= solarMult * (this.hasTech("solar_storage") ? 1.35 : 1);
          }
          if (s.activeEvent === "drought" && res === "food") val *= 0.6;
          if (s.activeEvent === "bonus") val *= 1.35;
          rates[res] += val;
          if (res === "food") foodProduction += val;
          if (res === "energy") energyProduction += val;
        }

        const energyDemandMult = s.currentLevel === "basin" ? 1.25 : 1;
        for (const [res, amt] of Object.entries(def.consumes || {})) {
          const val = res === "energy" ? amt * energyDemandMult : amt;
          rates[res] -= val;
          if (res === "energy") energyConsumption += val;
        }
      }
    }

    // Detect energy shortage and apply output penalty to powered buildings
    const energyShortage = energyConsumption > energyProduction || s.resources.energy <= 0;
    s.energyProduction = energyProduction;
    s.energyConsumption = energyConsumption;
    s.energyShortage = energyShortage;
    if (energyShortage && energyConsumption > 0) {
      const penalty = s.currentLevel === "basin" ? 0.25 : 0.5;
      rates.wood *= penalty;
      rates.stone *= penalty;
      rates.iron *= penalty;
      rates.science *= penalty;
    }

    // Colonists eat food steadily (higher demand on Medium/Hard levels)
    const foodPerColonist =
      s.currentLevel === "iron" || s.currentLevel === "obsidian" ? 0.65 :
      s.currentLevel === "solar" || s.currentLevel === "basin" ? 0.55 : 0.45;
    const foodConsumption = s.population * foodPerColonist;
    rates.food = foodProduction - foodConsumption;

    s.foodProduction = foodProduction;
    s.foodConsumption = foodConsumption;
    s.rates = rates;
    s.maxPopulation = Math.max(6, housing);
  },

  canAfford(cost) {
    for (const [res, amt] of Object.entries(cost || {})) {
      if ((this.state.resources[res] || 0) < amt) return false;
    }
    return true;
  },

  payCost(cost) {
    for (const [res, amt] of Object.entries(cost || {})) {
      this.state.resources[res] -= amt;
    }
  },

  canPlaceBuilding(state, buildId, x, y) {
    const cfg = ResourceColony.Config;
    const def = cfg.BUILDINGS[buildId];
    const tile = state.grid[y]?.[x];
    if (!def || !tile || tile.building) return false;
    if (!def.allowedTerrain.includes(tile.terrain)) return false;
    return true;
  },

  placeBuilding(buildId, x, y) {
    const s = this.state;
    const cfg = ResourceColony.Config;
    const def = cfg.BUILDINGS[buildId];
    if (!def) return false;

    if (!this.canPlaceBuilding(s, buildId, x, y)) {
      ResourceColony.Audio.playError();
      this.onToast(`Cannot place ${def.name} on that tile.`, "warn");
      return false;
    }
    if (!this.canAfford(def.cost)) {
      ResourceColony.Audio.playError();
      this.onToast(`Not enough resources for ${def.name}.`, "error");
      return false;
    }

    this.payCost(def.cost);
    const autoAssign = Math.min(def.workers || 0, s.workersUnassigned || 0);
    s.grid[y][x].building = { type: buildId, level: 1, builtAt: s.elapsed, assignedWorkers: autoAssign };
    this.recomputeStats();
    ResourceColony.Audio.playBuild();

    // Level 1 two-step tutorial progression
    if ((s.currentLevel || "verdant") === "verdant" && !s.tutorialDone) {
      if (!s.tutorialStep && buildId === "farm") {
        s.tutorialStep = 1;
        this.onToast("Tutorial 1/2 complete! Next: build a Solar Array or Power Generator.");
      } else if (s.tutorialStep === 1 && (buildId === "solar" || buildId === "generator")) {
        s.tutorialStep = 2;
        s.tutorialDone = true;
        s.score = (s.score || 0) + 100;
        this.onToast("Tutorial complete! Balance food, energy, and population (+100 Score).");
      }
    }

    const ts = cfg.TILE_SIZE;
    this.spawnBurst(x * ts + ts / 2, y * ts + ts / 2, def.color, 10);
    this.spawnFloatingText(x * ts + ts / 2, y * ts + 10, `+ ${def.name}`, "#e2e8f0");
    this.onUIUpdate(s);
    return true;
  },

  assignWorker(x, y, delta) {
    const tile = this.state.grid[y]?.[x];
    if (!tile || !tile.building) return false;
    const def = ResourceColony.Config.BUILDINGS[tile.building.type];
    const req = def?.workers || 0;
    if (req <= 0) return false;

    const current = tile.building.assignedWorkers ?? 0;
    if (delta > 0) {
      if (current >= req) return false;
      if ((this.state.workersUnassigned || 0) <= 0) {
        this.onToast("No unassigned workers available.", "warn");
        return false;
      }
      tile.building.assignedWorkers = current + 1;
    } else if (delta < 0) {
      if (current <= 0) return false;
      tile.building.assignedWorkers = current - 1;
    }
    this.recomputeStats();
    this.onUIUpdate(this.state);
    return true;
  },

  demolish(x, y) {
    const tile = this.state.grid[y]?.[x];
    if (!tile || !tile.building) return false;
    if (tile.building.type === "hub") {
      this.onToast("Colony Hub cannot be demolished.", "warn");
      return false;
    }
    const def = ResourceColony.Config.BUILDINGS[tile.building.type];
    // Refund 50% of build cost
    for (const [res, amt] of Object.entries(def.cost || {})) {
      this.state.resources[res] += Math.floor(amt * 0.5);
    }
    tile.building = null;
    this.recomputeStats();
    ResourceColony.Audio.playDemolish();
    this.onToast(`${def.name} demolished (50% refunded).`);
    this.onUIUpdate(this.state);
    return true;
  },

  researchTech(techId) {
    const tech = ResourceColony.Config.TECHS.find((t) => t.id === techId);
    if (!tech || this.hasTech(techId)) return false;
    if (!this.canAfford(tech.cost)) {
      ResourceColony.Audio.playError();
      this.onToast(`Insufficient resources for ${tech.name}.`, "error");
      return false;
    }
    this.payCost(tech.cost);
    this.state.research.push(techId);
    this.recomputeStats();
    ResourceColony.Audio.playResearch();
    this.onToast(`Researched ${tech.name}!`);
    this.onUIUpdate(this.state);
    return true;
  },

  spawnBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 25 + Math.random() * 45;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 2,
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  },

  spawnFloatingText(x, y, text, color = "#fff") {
    this.state.floatingTexts.push({
      x,
      y,
      text,
      color,
      vy: -22,
      life: 1.2,
      maxLife: 1.2,
    });
  },
};
