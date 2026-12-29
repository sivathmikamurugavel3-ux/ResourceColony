window.ResourceColony = window.ResourceColony || {};

ResourceColony.Menu = {
  overlay: null,
  canvas: null,
  ctx: null,
  animEnabled: true,
  visible: true,
  rafId: null,
  citizens: [],
  clouds: [],
  t: 0,

  getProgress() {
    try {
      const raw = localStorage.getItem(ResourceColony.Config.PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedCount: Math.max(1, Number(parsed.unlockedCount) || 1),
          completed: Array.isArray(parsed.completed) ? parsed.completed : [],
          bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
          stars: parsed.stars && typeof parsed.stars === "object" ? parsed.stars : {},
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        };
      }
    } catch {}
    return { unlockedCount: 1, completed: [], bestScores: {}, stars: {}, achievements: [] };
  },

  completeLevel(levelId, score = 0, happiness = 80) {
    const levels = ResourceColony.Config.LEVELS;
    const idx = levels.findIndex((l) => l.id === levelId);
    if (idx === -1) return;
    const progress = this.getProgress();
    if (!progress.completed.includes(levelId)) {
      progress.completed.push(levelId);
    }
    if (idx + 2 > progress.unlockedCount) {
      progress.unlockedCount = Math.min(levels.length, idx + 2);
    }
    // Save highest score and stars (1-3) without overwriting better records on replay
    const rounded = Math.floor(score);
    progress.bestScores[levelId] = Math.max(progress.bestScores[levelId] || 0, rounded);
    const earnedStars = happiness >= 85 ? 3 : happiness >= 65 ? 2 : 1;
    progress.stars[levelId] = Math.max(progress.stars[levelId] || 0, earnedStars);

    // Unlock milestone achievements
    const addAch = (id) => {
      if (!progress.achievements.includes(id)) progress.achievements.push(id);
    };
    addAch("First Colony Established");
    if (progress.completed.length >= 3) addAch("Frontier Builder");
    if (progress.completed.length >= levels.length) addAch("Master Colonist");
    if (earnedStars === 3) addAch("Thriving Utopia");

    try {
      localStorage.setItem(ResourceColony.Config.PROGRESS_KEY, JSON.stringify(progress));
    } catch {}
    this.renderLevels(this.onSelectLevelCb);
  },

  renderLevels(onSelectLevel) {
    const container = document.getElementById("level-categories");
    if (!container) return;
    this.onSelectLevelCb = onSelectLevel;

    const progress = this.getProgress();
    const categories = ["Easy", "Medium", "Hard"];
    let html = "";

    for (const cat of categories) {
      const catLevels = ResourceColony.Config.LEVELS.filter((l) => l.difficulty === cat);
      const cls = cat.toLowerCase();
      html += `<section class="level-category">
        <h3 class="level-category-title ${cls}">${cat}</h3>
        <div class="level-category-grid">`;

      for (const lvl of catLevels) {
        const isUnlocked = lvl.num <= progress.unlockedCount;
        const isCompleted = progress.completed.includes(lvl.id);
        const stateCls = !isUnlocked ? "locked" : isCompleted ? "completed" : "unlocked";
        const starCount = progress.stars[lvl.id] || 0;
        const best = progress.bestScores[lvl.id] || 0;
        const starsStr = starCount > 0 ? "★".repeat(starCount) + "☆".repeat(3 - starCount) : "";
        const statusText = !isUnlocked ? "🔒 Locked" : isCompleted ? `✓ ${starsStr} Replay` : "Unlocked";

        html += `
          <button class="level-card ${stateCls}" data-level="${lvl.id}" ${!isUnlocked ? "disabled" : ""}>
            <div class="level-card-top">
              <span class="level-tag ${cls}">Level ${lvl.num} • ${lvl.difficulty}</span>
              <span class="level-status ${stateCls}">${statusText}</span>
            </div>
            <h3>${lvl.name}</h3>
            <p>${lvl.desc}</p>
            <div class="level-bonus">Start: ${lvl.start.wood} Wood • ${lvl.start.stone} Stone • ${lvl.start.food} Food</div>
            <div class="level-goal">${lvl.goalText}${best > 0 ? ` • Best: ${best}` : ""}</div>
          </button>`;
      }

      html += `</div></section>`;
    }

    container.innerHTML = html;
    container.querySelectorAll(".level-card:not(.locked)").forEach((card) => {
      card.addEventListener("click", () => {
        const levelId = card.getAttribute("data-level");
        document.getElementById("levels-modal")?.classList.add("hidden");
        ResourceColony.Audio.playResearch();
        this.hide();
        onSelectLevel?.(levelId);
      });
    });
  },

  init(callbacks = {}) {
    this.overlay = document.getElementById("main-menu");
    this.canvas = document.getElementById("menu-bg-canvas");
    if (!this.overlay || !this.canvas) return;

    this.ctx = this.canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize());

    // Animated citizens walking along colony paths
    this.citizens = Array.from({ length: 12 }, (_, i) => ({
      x: 0.42 + (i / 12) * 0.52,
      y: 0.72 + (i % 3) * 0.035,
      speed: 0.015 + Math.random() * 0.02,
      dir: i % 2 === 0 ? 1 : -1,
      color: i % 3 === 0 ? "#38bdf8" : i % 3 === 1 ? "#34d399" : "#f59e0b",
    }));

    // Drifting clouds
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: Math.random(),
      y: 0.1 + (i % 3) * 0.08,
      scale: 0.7 + Math.random() * 0.7,
      speed: 0.008 + Math.random() * 0.008,
    }));

    // Wire menu buttons
    document.getElementById("menu-btn-play")?.addEventListener("click", () => {
      ResourceColony.Audio.playBuild();
      this.hide();
      callbacks.onPlay?.();
    });

    document.getElementById("menu-btn-levels")?.addEventListener("click", () => {
      this.renderLevels(callbacks.onSelectLevel);
      document.getElementById("levels-modal")?.classList.remove("hidden");
    });

    document.getElementById("menu-btn-howto")?.addEventListener("click", () => {
      document.getElementById("howto-modal")?.classList.remove("hidden");
    });

    document.getElementById("menu-btn-settings")?.addEventListener("click", () => {
      document.getElementById("settings-modal")?.classList.remove("hidden");
    });

    document.getElementById("menu-btn-exit")?.addEventListener("click", () => {
      document.getElementById("exit-modal")?.classList.remove("hidden");
    });

    // Initial level list render
    this.renderLevels(callbacks.onSelectLevel);

    // Settings controls
    const soundToggle = document.getElementById("setting-sound");
    soundToggle?.addEventListener("change", () => {
      ResourceColony.Audio.muted = !soundToggle.checked;
      const muteBtn = document.getElementById("btn-mute");
      if (muteBtn) muteBtn.textContent = ResourceColony.Audio.muted ? "🔇" : "🔊";
    });

    const animToggle = document.getElementById("setting-anim");
    animToggle?.addEventListener("change", () => {
      this.animEnabled = animToggle.checked;
    });

    const speedSel = document.getElementById("setting-speed");
    speedSel?.addEventListener("change", () => {
      callbacks.onDefaultSpeed?.(Number(speedSel.value) || 1);
    });

    this.loop();
  },

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  },

  show() {
    this.visible = true;
    this.overlay?.classList.remove("hidden");
  },

  hide() {
    this.visible = false;
    this.overlay?.classList.add("hidden");
  },

  loop() {
    if (this.visible) {
      if (this.animEnabled) this.t += 0.016;
      this.drawScene();
    }
    this.rafId = requestAnimationFrame(() => this.loop());
  },

  drawScene() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!w || !h) return;

    // Sky gradient (futuristic bright-dusk horizon)
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, "#0b1e38");
    sky.addColorStop(0.55, "#124264");
    sky.addColorStop(1, "#1e7a78");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun / orbital glow
    const sunX = w * 0.74;
    const sunY = h * 0.24;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, h * 0.26);
    glow.addColorStop(0, "rgba(254, 249, 195, 0.95)");
    glow.addColorStop(0.3, "rgba(56, 189, 248, 0.35)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, h * 0.26, 0, Math.PI * 2);
    ctx.fill();

    // Distant clouds
    ctx.fillStyle = "rgba(224, 242, 254, 0.16)";
    for (const c of this.clouds) {
      const cx = ((c.x + this.t * c.speed * 0.12) % 1.2 - 0.1) * w;
      const cy = c.y * h;
      const s = c.scale * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 1.4, s * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.6, cy - s * 0.15, s * 0.9, s * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rolling green hills
    ctx.fillStyle = "#164e3e";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.62);
    ctx.quadraticCurveTo(w * 0.25, h * 0.5, w * 0.52, h * 0.6);
    ctx.quadraticCurveTo(w * 0.78, h * 0.47, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foreground lush green landscape
    const ground = ctx.createLinearGradient(0, h * 0.62, 0, h);
    ground.addColorStop(0, "#1f6f4a");
    ground.addColorStop(1, "#123c2a");
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.32, h * 0.62, w * 0.68, h * 0.67);
    ctx.quadraticCurveTo(w * 0.88, h * 0.63, w, h * 0.68);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Glowing colony walkway
    ctx.fillStyle = "rgba(15, 35, 58, 0.75)";
    ctx.fillRect(w * 0.36, h * 0.72, w * 0.64, h * 0.08);
    ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
    ctx.fillRect(w * 0.36, h * 0.72, w * 0.64, 2);

    // Futuristic Colony Hub Dome & Towers
    this.drawDome(ctx, w * 0.62, h * 0.69, Math.min(w, h) * 0.13);
    this.drawTower(ctx, w * 0.48, h * 0.69, 44, 120);
    this.drawTower(ctx, w * 0.76, h * 0.69, 38, 100);

    // Solar Panel Array (shimmering)
    for (let i = 0; i < 4; i++) {
      this.drawSolarPanel(ctx, w * (0.43 + i * 0.042), h * 0.84, 34, 18, i);
    }

    // Green Hydro Farms
    for (let i = 0; i < 3; i++) {
      this.drawFarm(ctx, w * (0.72 + i * 0.075), h * 0.84, 58, 26);
    }

    // Animated Citizens walking on the walkway
    for (const c of this.citizens) {
      if (this.animEnabled) {
        c.x += c.speed * c.dir * 0.016;
        if (c.x > 0.96) c.dir = -1;
        if (c.x < 0.39) c.dir = 1;
      }
      const px = c.x * w;
      const bob = this.animEnabled ? Math.abs(Math.sin(this.t * 8 + c.x * 40)) * 2.5 : 0;
      const py = c.y * h - bob;

      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(px, c.y * h + 3, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(px - 2.5, py - 9, 5, 10);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(px, py - 12, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  drawDome(ctx, cx, baseY, r) {
    // Glass dome
    const domeGrad = ctx.createRadialGradient(cx - r * 0.25, baseY - r * 0.55, r * 0.1, cx, baseY, r);
    domeGrad.addColorStop(0, "rgba(224, 242, 254, 0.85)");
    domeGrad.addColorStop(0.55, "rgba(56, 189, 248, 0.45)");
    domeGrad.addColorStop(1, "rgba(14, 116, 144, 0.7)");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(cx, baseY, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Rib arches
    ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, baseY, r, Math.PI, 0);
    ctx.stroke();

    // Base platform
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(cx - r - 12, baseY - 6, (r + 12) * 2, 14);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(cx - r * 0.6, baseY - 3, r * 1.2, 3);
  },

  drawTower(ctx, cx, baseY, w, h) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(cx - w / 2, baseY - h, w, h);
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx - w / 2, baseY - h, 8, h);

    // Glowing windows
    ctx.fillStyle = "rgba(125, 211, 252, 0.75)";
    for (let y = baseY - h + 16; y < baseY - 12; y += 16) {
      ctx.fillRect(cx - w / 2 + 12, y, w - 20, 4);
    }

    // Antenna pulse
    const pulse = 0.5 + Math.sin(this.t * 4 + cx) * 0.5;
    ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
    ctx.beginPath();
    ctx.arc(cx, baseY - h - 8, 4, 0, Math.PI * 2);
    ctx.fill();
  },

  drawSolarPanel(ctx, x, y, w, h, idx) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + w / 2 - 2, y + h * 0.6, 4, 14);

    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, -0.25, 1, 0, 0);
    const shimmer = 0.25 + Math.sin(this.t * 2 + idx) * 0.12;
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(224, 242, 254, ${shimmer})`;
    ctx.fillRect(0, 0, w, h * 0.45);
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, w, h);
    ctx.restore();
  },

  drawFarm(ctx, x, y, w, h) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#16a34a";
    for (let r = 0; r < 3; r++) {
      ctx.fillRect(x + 4, y + 4 + r * 7, w - 8, 4);
    }
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  },
};
