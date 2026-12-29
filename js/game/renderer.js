window.ResourceColony = window.ResourceColony || {};

ResourceColony.Renderer = {
  canvas: null,
  ctx: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  },

  render(state) {
    const ctx = this.ctx;
    const cfg = ResourceColony.Config;
    const ts = cfg.TILE_SIZE;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw tiles
    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        const tile = state.grid[y][x];
        this.drawTerrain(ctx, tile, x * ts, y * ts, ts, state.elapsed);
        if (tile.building) {
          this.drawBuilding(ctx, tile, x * ts, y * ts, ts, state.elapsed);
        }
      }
    }

    // Subtle grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= cfg.GRID_COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * ts, 0);
      ctx.lineTo(x * ts, cfg.GRID_ROWS * ts);
      ctx.stroke();
    }
    for (let y = 0; y <= cfg.GRID_ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * ts);
      ctx.lineTo(cfg.GRID_COLS * ts, y * ts);
      ctx.stroke();
    }

    // Draw colonists
    for (const c of state.colonists) {
      const px = c.x * ts;
      const py = c.y * ts;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(px, py + 4, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(px, py - 2.6, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selected tile outline
    if (state.selectedTile) {
      const { x, y } = state.selectedTile;
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
    }

    // Hover & build placement preview
    if (state.hoverTile) {
      const { x, y } = state.hoverTile;
      const tile = state.grid[y]?.[x];
      if (tile) {
        if (state.selectedBuild) {
          const valid = ResourceColony.Engine.canPlaceBuilding(state, state.selectedBuild, x, y);
          ctx.fillStyle = valid ? "rgba(52, 211, 153, 0.32)" : "rgba(248, 113, 113, 0.38)";
          ctx.fillRect(x * ts, y * ts, ts, ts);
          ctx.strokeStyle = valid ? "#34d399" : "#f87171";
          ctx.lineWidth = 2;
          ctx.strokeRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
        } else {
          ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
        }
      }
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Subtle day/night atmospheric tint
    const dusk = Math.max(0, Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI) * 0.24);
    if (dusk > 0.01) {
      ctx.fillStyle = `rgba(10, 20, 48, ${dusk.toFixed(3)})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  },

  drawTerrain(ctx, tile, px, py, ts, elapsed) {
    const t = tile.terrain;
    const base = ResourceColony.Config.TERRAIN[t].color;
    ctx.fillStyle = base;
    ctx.fillRect(px, py, ts, ts);

    if (t === "grass") {
      ctx.fillStyle = "rgba(74, 150, 88, 0.28)";
      ctx.fillRect(px + (tile.variant % 26) + 6, py + ((tile.variant * 3) % 24) + 6, 4, 4);
      ctx.fillRect(px + ((tile.variant * 7) % 30) + 4, py + ((tile.variant * 5) % 28) + 8, 3, 3);
    } else if (t === "forest") {
      // Stylized pine trees
      const offsets = [
        [14, 16],
        [32, 18],
        [22, 30],
      ];
      for (const [ox, oy] of offsets) {
        ctx.fillStyle = "#122b1c";
        ctx.beginPath();
        ctx.arc(px + ox, py + oy + 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2d6a4f";
        ctx.beginPath();
        ctx.moveTo(px + ox, py + oy - 9);
        ctx.lineTo(px + ox - 7, py + oy + 4);
        ctx.lineTo(px + ox + 7, py + oy + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (t === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 34);
      ctx.lineTo(px + 18, py + 14);
      ctx.lineTo(px + 33, py + 16);
      ctx.lineTo(px + 38, py + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.moveTo(px + 18, py + 14);
      ctx.lineTo(px + 26, py + 15);
      ctx.lineTo(px + 21, py + 28);
      ctx.closePath();
      ctx.fill();
    } else if (t === "ore") {
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 36);
      ctx.lineTo(px + 20, py + 12);
      ctx.lineTo(px + 38, py + 18);
      ctx.lineTo(px + 36, py + 36);
      ctx.closePath();
      ctx.fill();
      // Metallic iron veins
      ctx.fillStyle = "#60a5fa";
      ctx.fillRect(px + 18, py + 20, 5, 4);
      ctx.fillRect(px + 27, py + 24, 6, 4);
    } else if (t === "water") {
      const wave = Math.sin(elapsed * 2.2 + tile.x * 0.8 + tile.y * 0.6) * 2;
      ctx.fillStyle = "rgba(125, 211, 252, 0.25)";
      ctx.fillRect(px + 8 + wave, py + 15, 16, 2.5);
      ctx.fillRect(px + 20 - wave, py + 30, 14, 2.5);
    }
  },

  drawBuilding(ctx, tile, px, py, ts, elapsed) {
    const b = tile.building;
    const def = ResourceColony.Config.BUILDINGS[b.type];
    if (!def) return;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(px + 7, py + 11, ts - 12, ts - 12);

    // Base pad
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(px + 5, py + 5, ts - 10, ts - 10);

    // Structure body
    ctx.fillStyle = def.color;
    ctx.fillRect(px + 8, py + 8, ts - 16, ts - 16);

    // Highlight strip
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(px + 8, py + 8, ts - 16, 5);

    // Simple icon/detail by building type
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (b.type === "hub") {
      const pulse = 0.75 + Math.sin(elapsed * 3) * 0.25;
      ctx.fillStyle = `rgba(224, 242, 254, ${pulse})`;
      ctx.beginPath();
      ctx.arc(px + ts / 2, py + ts / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === "lumber") {
      ctx.fillText("🪵", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "quarry") {
      ctx.fillText("🪨", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "farm") {
      ctx.fillText("🌾", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "mine") {
      ctx.fillText("⛏", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "solar") {
      ctx.fillText("⚡", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "habitat") {
      ctx.fillText("🏠", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "lab") {
      ctx.fillText("🧪", px + ts / 2, py + ts / 2 + 1);
    }
    ctx.textBaseline = "alphabetic";
  },
};
