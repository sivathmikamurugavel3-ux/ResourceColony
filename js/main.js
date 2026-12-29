(function () {
  const cfg = ResourceColony.Config;
  const canvas = document.getElementById("game-canvas");
  canvas.width = cfg.GRID_COLS * cfg.TILE_SIZE;
  canvas.height = cfg.GRID_ROWS * cfg.TILE_SIZE;

  // Load saved colony or create a fresh map
  let state = ResourceColony.State.load() || ResourceColony.State.createNew();

  // Initialize subsystems
  ResourceColony.Renderer.init(canvas);
  ResourceColony.HUD.init();
  ResourceColony.BuildPanel.init();
  ResourceColony.Modals.init();

  const refreshUI = (s) => {
    ResourceColony.HUD.render(s);
    ResourceColony.BuildPanel.render(s);
  };

  ResourceColony.Engine.init(state, {
    onUIUpdate: refreshUI,
    onToast: (msg, type) => ResourceColony.Modals.showToast(msg, type),
  });

  // Coordinate helper for scaled canvas
  function getTileFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    const x = Math.floor(px / cfg.TILE_SIZE);
    const y = Math.floor(py / cfg.TILE_SIZE);
    if (x < 0 || y < 0 || x >= cfg.GRID_COLS || y >= cfg.GRID_ROWS) return null;
    return { x, y };
  }

  canvas.addEventListener("mousemove", (e) => {
    state.hoverTile = getTileFromEvent(e);
    ResourceColony.HUD.render(state);
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoverTile = null;
    ResourceColony.HUD.render(state);
  });

  canvas.addEventListener("click", (e) => {
    const pos = getTileFromEvent(e);
    if (!pos) return;
    if (state.selectedBuild) {
      ResourceColony.Engine.placeBuilding(state.selectedBuild, pos.x, pos.y);
      if (!e.shiftKey) {
        state.selectedBuild = null;
      }
      state.selectedTile = pos;
    } else {
      state.selectedTile = pos;
    }
    refreshUI(state);
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    state.selectedBuild = null;
    refreshUI(state);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      state.selectedBuild = null;
      document.getElementById("tech-modal").classList.add("hidden");
      refreshUI(state);
    } else if (e.code === "Space") {
      e.preventDefault();
      state.paused = !state.paused;
      updateSpeedButtons();
    }
  });

  // Top HUD buttons
  const btnPause = document.getElementById("btn-speed-pause");
  const btn1x = document.getElementById("btn-speed-1x");
  const btn2x = document.getElementById("btn-speed-2x");
  const btnTech = document.getElementById("btn-tech");
  const btnMute = document.getElementById("btn-mute");
  const btnSave = document.getElementById("btn-save");
  const btnReset = document.getElementById("btn-reset");

  function updateSpeedButtons() {
    btnPause.classList.toggle("active", state.paused);
    btn1x.classList.toggle("active", !state.paused && state.speed === 1);
    btn2x.classList.toggle("active", !state.paused && state.speed === 2);
  }

  btnPause.addEventListener("click", () => {
    state.paused = true;
    updateSpeedButtons();
  });
  btn1x.addEventListener("click", () => {
    state.paused = false;
    state.speed = 1;
    updateSpeedButtons();
  });
  btn2x.addEventListener("click", () => {
    state.paused = false;
    state.speed = 2;
    updateSpeedButtons();
  });
  btnTech.addEventListener("click", () => ResourceColony.Modals.openTech(state));
  btnMute.addEventListener("click", () => {
    const muted = ResourceColony.Audio.toggleMute();
    btnMute.textContent = muted ? "🔇" : "🔊";
  });
  btnSave.addEventListener("click", () => {
    const ok = ResourceColony.State.save(state);
    ResourceColony.Modals.showToast(ok ? "Colony saved." : "Could not save colony.");
  });
  btnReset.addEventListener("click", () => {
    if (!confirm("Start a brand new colony? Unsaved progress will be lost.")) return;
    localStorage.removeItem(cfg.SAVE_KEY);
    state = ResourceColony.State.createNew();
    ResourceColony.Engine.state = state;
    ResourceColony.Engine.recomputeStats();
    refreshUI(state);
    ResourceColony.Modals.showToast("New colony initialized.");
  });

  // Start paused while on the main menu
  state.paused = true;

  // Initialize main menu with animated colony background
  ResourceColony.Menu.init({
    onPlay: () => {
      state.paused = false;
      updateSpeedButtons();
      ResourceColony.Modals.showToast("Colony online! Select a building to expand.");
    },
    onSelectLevel: (level) => {
      localStorage.removeItem(cfg.SAVE_KEY);
      state = ResourceColony.State.createNew();
      if (level === "verdant") {
        state.resources = { wood: 120, stone: 80, food: 100, iron: 20, energy: 45, science: 0 };
      } else if (level === "solar") {
        state.resources = { wood: 90, stone: 90, food: 80, iron: 25, energy: 55, science: 0 };
      } else if (level === "iron") {
        state.resources = { wood: 65, stone: 60, food: 65, iron: 50, energy: 35, science: 0 };
      }
      state.paused = false;
      ResourceColony.Engine.state = state;
      ResourceColony.Engine.recomputeStats();
      refreshUI(state);
      updateSpeedButtons();
      const label = level === "verdant" ? "Verdant Valley" : level === "solar" ? "Solar Plateau" : "Iron Ridge";
      ResourceColony.Modals.showToast(`Loaded ${label}!`);
    },
    onDefaultSpeed: (spd) => {
      state.speed = spd;
      updateSpeedButtons();
    },
  });

  // Return to Main Menu button in HUD
  document.getElementById("btn-menu")?.addEventListener("click", () => {
    state.paused = true;
    updateSpeedButtons();
    ResourceColony.Menu.show();
  });

  // Initial render
  refreshUI(state);
  updateSpeedButtons();
})();
