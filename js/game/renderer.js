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

    // Draw tiles, roads, and buildings
    for (let y = 0; y < cfg.GRID_ROWS; y++) {
      for (let x = 0; x < cfg.GRID_COLS; x++) {
        const tile = state.grid[y][x];
        this.drawTerrain(ctx, tile, x * ts, y * ts, ts, state.elapsed);
        if (tile.road) {
          this.drawRoad(ctx, x * ts, y * ts, ts);
        }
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

    // Subtle drifting cloud shadows for environmental depth
    ctx.fillStyle = "rgba(8, 18, 32, 0.14)";
    for (let i = 0; i < 3; i++) {
      const cx = (((state.elapsed * (10 + i * 3)) + i * 340) % (this.canvas.width + 260)) - 130;
      const cy = 110 + i * 180;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 110 + i * 20, 46 + i * 8, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moving colony cargo rover along the central horizontal road
    const roverY = Math.floor(cfg.GRID_ROWS / 2) * ts + ts * 0.5;
    const roverX = ((state.elapsed * 32) % (this.canvas.width + 40)) - 20;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(roverX - 7, roverY + 2, 16, 7);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(roverX - 8, roverY - 4, 16, 8);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(roverX + 3, roverY - 3, 4, 6);

    // Subtle day/night atmospheric tint
    const dusk = Math.max(0, Math.sin(state.timeOfDay * Math.PI * 2 - Math.PI) * 0.24);
    if (dusk > 0.01) {
      ctx.fillStyle = `rgba(10, 20, 48, ${dusk.toFixed(3)})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  },

  drawRoad(ctx, px, py, ts) {
    ctx.fillStyle = "#334155";
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.fillStyle = "#475569";
    ctx.fillRect(px + 5, py + 5, ts - 10, ts - 10);
    // Center dashed lane mark
    ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
    ctx.fillRect(px + ts / 2 - 4, py + ts / 2 - 1, 8, 2);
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
      // Top-down futuristic command dome
      const pulse = 0.75 + Math.sin(elapsed * 3) * 0.25;
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(px + ts / 2, py + ts / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(224, 242, 254, ${pulse})`;
      ctx.beginPath();
      ctx.arc(px + ts / 2, py + ts / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === "farm") {
      ctx.fillStyle = "#14532d";
      ctx.fillRect(px + 10, py + 11, ts - 20, ts - 22);
      const sway = Math.sin(elapsed * 2.5 + tile.x) * 1.2;
      ctx.fillStyle = "#4ade80";
      for (let r = 0; r < 3; r++) {
        ctx.fillRect(px + 12 + sway, py + 14 + r * 8, ts - 24, 4);
      }
    } else if (b.type === "solar") {
      const shimmer = 0.35 + Math.sin(elapsed * 3 + tile.x + tile.y) * 0.2;
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(px + 10, py + 11, ts - 20, ts - 22);
      ctx.fillStyle = `rgba(224, 242, 254, ${shimmer})`;
      ctx.fillRect(px + 12, py + 13, ts - 24, 6);
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 10, py + 11, ts - 20, ts - 22);
    } else if (b.type === "generator") {
      const pulse = 0.55 + Math.sin(elapsed * 5 + tile.x) * 0.4;
      ctx.fillStyle = "#164e63";
      ctx.fillRect(px + 10, py + 10, ts - 20, ts - 20);
      ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
      ctx.beginPath();
      ctx.arc(px + ts / 2, py + ts / 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#67e8f9";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 10, py + 10, ts - 20, ts - 20);
    } else if (b.type === "storage") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(px + 10, py + 11, ts - 20, ts - 22);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(px + 13, py + 14, 9, 9);
      ctx.fillRect(px + 26, py + 14, 9, 9);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(px + 13, py + 26, 22, 6);
    } else if (b.type === "lumber") {
      ctx.fillText("🪵", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "quarry") {
      ctx.fillText("🪨", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "mine") {
      ctx.fillText("⛏", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "habitat") {
      ctx.fillText("🏠", px + ts / 2, py + ts / 2 + 1);
    } else if (b.type === "lab") {
      ctx.fillText("🧪", px + ts / 2, py + ts / 2 + 1);
    }
    ctx.textBaseline = "alphabetic";
  },
};
