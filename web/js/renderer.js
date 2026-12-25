(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;

  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class Renderer {
    constructor() {
      this.stars = [];
      this.initBackground();
    }

    initBackground() {
      const rng = createRng(991427);
      const layers = [
        { count: 140, parallax: 0.14, minR: 0.6, maxR: 1.4, alpha: 0.55 },
        { count: 95, parallax: 0.3, minR: 0.9, maxR: 1.9, alpha: 0.72 },
        { count: 48, parallax: 0.52, minR: 1.2, maxR: 2.3, alpha: 0.9 }
      ];
      for (const layer of layers) {
        for (let i = 0; i < layer.count; i++) {
          const tint = rng();
          const color = tint < 0.18 ? "#9be7ff" : tint < 0.3 ? "#ffdca8" : tint < 0.38 ? "#c9b5ff" : "#e5f3ff";
          this.stars.push({
            x: rng() * 1800,
            y: rng() * 1200,
            r: layer.minR + rng() * (layer.maxR - layer.minR),
            parallax: layer.parallax,
            baseAlpha: layer.alpha * (0.5 + rng() * 0.5),
            phase: rng() * Math.PI * 2,
            color
          });
        }
      }
    }

    drawShipSprite(ctx, shipId, opts) {
      const ship = C.SHIPS[shipId] || C.SHIPS[C.DEFAULT_SHIP_ID];
      const o = opts || {};
      const scale = o.scale || 1;
      const thrust = o.thrust || 0;
      const boost = !!o.boost;
      const time = o.time || 0;
      const flash = o.flash || 0;

      ctx.save();
      ctx.scale(scale, scale);

      if (thrust > 0.05) {
        const flicker = 0.85 + Math.sin(time * 42) * 0.15;
        const len = (boost ? 28 : 16) * thrust * flicker;
        const plumeColor = boost ? "rgba(255, 224, 112, 0.92)" : "rgba(56, 226, 255, 0.88)";
        const nozzles = shipId === "titan" ? [-12, 0, 12] : shipId === "vanguard" ? [-9, 9] : [-6, 6];
        const yBase = shipId === "titan" ? 21 : 17;
        for (const nx of nozzles) {
          const w = shipId === "titan" ? 4.8 : 3.8;
          const grad = ctx.createLinearGradient(0, yBase, 0, yBase + len);
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.32, plumeColor);
          grad.addColorStop(1, "rgba(24, 142, 220, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(nx - w, yBase);
          ctx.lineTo(nx, yBase + len);
          ctx.lineTo(nx + w, yBase);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.lineJoin = "round";
      if (shipId === "viper") {
        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.wingColor;
        ctx.strokeStyle = "#6deeff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(7, -6);
        ctx.lineTo(22, 11);
        ctx.lineTo(18, 17);
        ctx.lineTo(8, 11);
        ctx.lineTo(5, 19);
        ctx.lineTo(0, 14);
        ctx.lineTo(-5, 19);
        ctx.lineTo(-8, 11);
        ctx.lineTo(-18, 17);
        ctx.lineTo(-22, 11);
        ctx.lineTo(-7, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ship.accent;
        ctx.beginPath();
        ctx.moveTo(-9, 1);
        ctx.lineTo(-18, 11);
        ctx.lineTo(-15, 14);
        ctx.lineTo(-8, 7);
        ctx.closePath();
        ctx.moveTo(9, 1);
        ctx.lineTo(18, 11);
        ctx.lineTo(15, 14);
        ctx.lineTo(8, 7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.hullColor;
        ctx.beginPath();
        ctx.moveTo(0, -23);
        ctx.lineTo(6, -5);
        ctx.lineTo(8, 12);
        ctx.lineTo(0, 16);
        ctx.lineTo(-8, 12);
        ctx.lineTo(-6, -5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#19b8ea";
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(3.4, -3);
        ctx.lineTo(2.4, 5);
        ctx.lineTo(-2.4, 5);
        ctx.lineTo(-3.4, -3);
        ctx.closePath();
        ctx.fill();
      } else if (shipId === "vanguard") {
        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.wingColor;
        ctx.strokeStyle = "#7cf2ff";
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(0, -26);
        ctx.lineTo(8, -12);
        ctx.lineTo(14, -18);
        ctx.lineTo(24, 6);
        ctx.lineTo(22, 18);
        ctx.lineTo(12, 14);
        ctx.lineTo(9, 20);
        ctx.lineTo(0, 15);
        ctx.lineTo(-9, 20);
        ctx.lineTo(-12, 14);
        ctx.lineTo(-22, 18);
        ctx.lineTo(-24, 6);
        ctx.lineTo(-14, -18);
        ctx.lineTo(-8, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ship.accent;
        ctx.fillRect(-16, -6, 3.6, 15);
        ctx.fillRect(12.4, -6, 3.6, 15);

        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.hullColor;
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.lineTo(7, -8);
        ctx.lineTo(9, 13);
        ctx.lineTo(0, 18);
        ctx.lineTo(-9, 13);
        ctx.lineTo(-7, -8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#22d3ee";
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(4.2, -5);
        ctx.lineTo(3, 5);
        ctx.lineTo(-3, 5);
        ctx.lineTo(-4.2, -5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.wingColor;
        ctx.strokeStyle = "#9fd8ff";
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(0, -29);
        ctx.lineTo(11, -18);
        ctx.lineTo(18, -22);
        ctx.lineTo(29, 2);
        ctx.lineTo(26, 20);
        ctx.lineTo(14, 22);
        ctx.lineTo(8, 17);
        ctx.lineTo(0, 22);
        ctx.lineTo(-8, 17);
        ctx.lineTo(-14, 22);
        ctx.lineTo(-26, 20);
        ctx.lineTo(-29, 2);
        ctx.lineTo(-18, -22);
        ctx.lineTo(-11, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ship.accent;
        ctx.beginPath();
        ctx.moveTo(-22, -4);
        ctx.lineTo(-15, -14);
        ctx.lineTo(-13, 14);
        ctx.lineTo(-21, 14);
        ctx.closePath();
        ctx.moveTo(22, -4);
        ctx.lineTo(15, -14);
        ctx.lineTo(13, 14);
        ctx.lineTo(21, 14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = flash > 0 ? "#ffffff" : ship.hullColor;
        ctx.beginPath();
        ctx.moveTo(0, -27);
        ctx.lineTo(10, -10);
        ctx.lineTo(11, 16);
        ctx.lineTo(0, 21);
        ctx.lineTo(-11, 16);
        ctx.lineTo(-10, -10);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#5be8ff";
        ctx.fillRect(-5, -13, 10, 5);
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(-3.5, 0, 7, 4);
      }

      ctx.restore();
    }

    drawNpcSprite(ctx, e, time) {
      const t = e.type;
      const flash = e.hitFlash > 0;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle + Math.PI / 2);

      ctx.fillStyle = t.color;
      ctx.globalAlpha = 0.55 + Math.sin(time * 24 + e.id) * 0.25;
      ctx.beginPath();
      ctx.arc(0, t.radius * 0.72, t.radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = flash ? "#ffffff" : t.color;
      ctx.fillStyle = flash ? "#ffffff" : t.coreColor;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";

      if (t.id === "skimmer") {
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(14, 10);
        ctx.lineTo(6, 6);
        ctx.lineTo(0, 14);
        ctx.lineTo(-6, 6);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(0, -2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (t.id === "corsair") {
        ctx.beginPath();
        ctx.moveTo(0, -21);
        ctx.lineTo(8, -5);
        ctx.lineTo(21, -2);
        ctx.lineTo(14, 12);
        ctx.lineTo(7, 8);
        ctx.lineTo(0, 19);
        ctx.lineTo(-7, 8);
        ctx.lineTo(-14, 12);
        ctx.lineTo(-21, -2);
        ctx.lineTo(-8, -5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(5, 1);
        ctx.lineTo(0, 7);
        ctx.lineTo(-5, 1);
        ctx.closePath();
        ctx.fill();
      } else if (t.id === "viperion") {
        // Fast twin-blade stalker unique to A-2 & A-3
        ctx.beginPath();
        ctx.moveTo(0, -25);
        ctx.lineTo(9, -12);
        ctx.lineTo(22, -16);
        ctx.lineTo(18, 6);
        ctx.lineTo(9, 14);
        ctx.lineTo(0, 21);
        ctx.lineTo(-9, 14);
        ctx.lineTo(-18, 6);
        ctx.lineTo(-22, -16);
        ctx.lineTo(-9, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = flash ? "#fff" : "#a8fff0";
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
      } else if (t.id === "sentinel") {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const r = i % 2 === 0 ? 25 : 21;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#e7dcff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-18, -14);
        ctx.lineTo(0, -27);
        ctx.lineTo(18, -14);
        ctx.stroke();
      } else if (t.id === "overlord") {
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(14, -22);
        ctx.lineTo(31, -10);
        ctx.lineTo(28, 12);
        ctx.lineTo(16, 26);
        ctx.lineTo(0, 32);
        ctx.lineTo(-16, 26);
        ctx.lineTo(-28, 12);
        ctx.lineTo(-31, -10);
        ctx.lineTo(-14, -22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#ffd19b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-22, -6);
        ctx.lineTo(0, -18);
        ctx.lineTo(22, -6);
        ctx.stroke();
        ctx.fillStyle = flash ? "#fff" : "#ff9b45";
        ctx.beginPath();
        ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff1cc";
        ctx.beginPath();
        ctx.arc(0, 2, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Archon Apex Boss (A-3)
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(15, -24);
        ctx.lineTo(34, -30);
        ctx.lineTo(40, -6);
        ctx.lineTo(32, 18);
        ctx.lineTo(18, 36);
        ctx.lineTo(0, 40);
        ctx.lineTo(-18, 36);
        ctx.lineTo(-32, 18);
        ctx.lineTo(-40, -6);
        ctx.lineTo(-34, -30);
        ctx.lineTo(-15, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "#ffcb47";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();

        const pulse = 9 + Math.sin(time * 6 + e.id) * 2;
        ctx.fillStyle = flash ? "#fff" : "#ff5266";
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff5be";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawBaseStation(ctx, time, isRepairing, player) {
      const bx = C.WORLD.baseX;
      const by = C.WORLD.baseY;
      const r = C.WORLD.safeRadius;

      const grad = ctx.createRadialGradient(bx, by, 40, bx, by, r);
      grad.addColorStop(0, "rgba(38, 198, 255, 0.14)");
      grad.addColorStop(0.84, "rgba(38, 198, 255, 0.045)");
      grad.addColorStop(1, "rgba(38, 198, 255, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = "rgba(72, 224, 255, 0.42)";
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -time * 14;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.font = "700 11px system-ui, Arial, sans-serif";
      ctx.fillStyle = "rgba(116, 232, 255, 0.68)";
      ctx.textAlign = "center";
      ctx.fillText("SECTOR A-1 · SAFE BASE", bx, by - r + 20);
      ctx.restore();

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(time * 0.12);

      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillStyle = "#142c44";
        ctx.strokeStyle = "#48b6d9";
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10, -76, 20, 44);
        ctx.strokeRect(-10, -76, 20, 44);
        ctx.fillStyle = Math.sin(time * 3 + i) > 0 ? "#4ef7ff" : "#15556e";
        ctx.beginPath();
        ctx.arc(0, -72, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = "rgba(92, 212, 248, 0.5)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#193954";
      ctx.strokeStyle = "#76ecff";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * 32;
        const py = Math.sin(a) * 32;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const corePulse = 12 + Math.sin(time * 2.5) * 2.2;
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, corePulse * 1.8);
      cg.addColorStop(0, "#e6ffff");
      cg.addColorStop(0.45, "#38e2ff");
      cg.addColorStop(1, "rgba(56, 226, 255, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, corePulse * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isRepairing && player && !player.dead) {
        ctx.save();
        ctx.strokeStyle = "rgba(78, 247, 200, 0.55)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * 65;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    drawJumpGate(ctx, gate, time, active) {
      const r = C.WORLD.gateRadius;
      ctx.save();
      ctx.translate(gate.x, gate.y);

      // Ambient wormhole halo
      const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, r * 1.15);
      halo.addColorStop(0, active ? "rgba(255, 255, 255, 0.42)" : "rgba(180, 240, 255, 0.16)");
      halo.addColorStop(0.48, gate.color + (active ? "66" : "36"));
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Outer dashed beacon ring
      ctx.save();
      ctx.rotate(time * 0.35);
      ctx.strokeStyle = gate.color;
      ctx.globalAlpha = active ? 0.95 : 0.55;
      ctx.lineWidth = active ? 3.5 : 2.2;
      ctx.setLineDash([20, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Inner counter-rotating swirl arcs
      ctx.save();
      ctx.rotate(-time * 1.25);
      ctx.strokeStyle = "#f2fdff";
      ctx.globalAlpha = active ? 0.9 : 0.55;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 56, start, start + 1.1);
        ctx.stroke();
      }
      ctx.restore();

      // Four anchor pylons
      ctx.save();
      ctx.rotate(time * 0.12);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillStyle = "#16293d";
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -r - 8);
        ctx.lineTo(11, -r - 8);
        ctx.lineTo(6, -r + 22);
        ctx.lineTo(-6, -r + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Core iris
      const coreR = 26 + Math.sin(time * 5) * 4;
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.55, gate.color);
      coreGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Label
      ctx.font = "800 12px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#040a14";
      ctx.fillText(gate.label, 1, r + 24);
      ctx.fillStyle = active ? "#ffffff" : gate.color;
      ctx.fillText(gate.label, 0, r + 23);
      if (active) {
        ctx.font = "700 10px system-ui, Arial, sans-serif";
        ctx.fillStyle = "#ffe285";
        ctx.fillText("TAP JUMP OR PRESS J", 0, r + 38);
      }
      ctx.restore();
    }

    drawGateIndicators(ctx, w, h, state, sector) {
      if (state.mode !== "playing" || !sector.gates.length) return;
      const pad = 28;
      for (const gate of sector.gates) {
        const sx = gate.x - state.camX;
        const sy = gate.y - state.camY;
        if (sx >= 16 && sx <= w - 16 && sy >= 16 && sy <= h - 16) continue;

        const cx = w / 2;
        const cy = h / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const rx = w / 2 - pad - 18;
        const ry = h / 2 - pad - 18;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const scale = Math.min(Math.abs(rx / (cos || 0.0001)), Math.abs(ry / (sin || 0.0001)));
        const ix = cx + cos * scale;
        const iy = cy + sin * scale;
        const distM = Math.round(Math.hypot(gate.x - state.player.x, gate.y - state.player.y));

        ctx.save();
        ctx.translate(ix, iy);
        ctx.fillStyle = "rgba(5, 16, 28, 0.82)";
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-28, -11, 56, 22, 6) : ctx.rect(-28, -11, 56, 22);
        ctx.fill();
        ctx.stroke();

        ctx.font = "800 9px system-ui, Arial, sans-serif";
        ctx.fillStyle = gate.color;
        ctx.textAlign = "center";
        ctx.fillText(gate.targetSector, 0, -1);
        ctx.font = "600 8px ui-monospace, monospace";
        ctx.fillStyle = "#cde4f2";
        ctx.fillText(`${distM}m`, 0, 8);
        ctx.restore();
      }
    }

    drawAsteroids(ctx, sector, viewLeft, viewTop, viewRight, viewBottom, time) {
      const pal = sector.palette;
      for (const a of sector.asteroids) {
        if (
          a.x + a.radius < viewLeft - 40 ||
          a.x - a.radius > viewRight + 40 ||
          a.y + a.radius < viewTop - 40 ||
          a.y - a.radius > viewBottom + 40
        ) {
          continue;
        }
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle + time * a.spin);

        const g = ctx.createRadialGradient(-a.radius * 0.3, -a.radius * 0.3, 4, 0, 0, a.radius);
        g.addColorStop(0, a.tint > 0.5 ? pal.rockLight : pal.rockLightAlt);
        g.addColorStop(0.55, pal.rockMid);
        g.addColorStop(1, pal.rockDark);
        ctx.fillStyle = g;
        ctx.strokeStyle = pal.rockStroke;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(8, 12, 22, 0.56)";
        for (const c of a.craters) {
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    renderWorld(ctx, w, h, state) {
      const sector = C.getSector(state.sectorId);
      const pal = sector.palette;
      const camX = state.camX;
      const camY = state.camY;
      const time = state.time;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, pal.bgCenter);
      bg.addColorStop(0.55, pal.bgMid);
      bg.addColorStop(1, pal.bgEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const s of this.stars) {
        const sx = (((s.x - camX * s.parallax) % w) + w) % w;
        const sy = (((s.y - camY * s.parallax) % h) + h) % h;
        const twinkle = 0.72 + Math.sin(time * 2.2 + s.phase) * 0.28;
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(-camX, -camY);

      const viewLeft = camX;
      const viewTop = camY;
      const viewRight = camX + w;
      const viewBottom = camY + h;

      for (const n of pal.nebulae) {
        if (n.x + n.rx < viewLeft || n.x - n.rx > viewRight || n.y + n.ry < viewTop || n.y - n.ry > viewBottom) {
          continue;
        }
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.scale(1, n.ry / n.rx);
        const ng = ctx.createRadialGradient(0, 0, 20, 0, 0, n.rx);
        ng.addColorStop(0, n.color);
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const gridSize = 240;
      const gxStart = Math.max(0, Math.floor(viewLeft / gridSize) * gridSize);
      const gyStart = Math.max(0, Math.floor(viewTop / gridSize) * gridSize);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = gxStart; x <= Math.min(C.WORLD.width, viewRight + gridSize); x += gridSize) {
        ctx.moveTo(x, Math.max(0, viewTop));
        ctx.lineTo(x, Math.min(C.WORLD.height, viewBottom));
      }
      for (let y = gyStart; y <= Math.min(C.WORLD.height, viewBottom + gridSize); y += gridSize) {
        ctx.moveTo(Math.max(0, viewLeft), y);
        ctx.lineTo(Math.min(C.WORLD.width, viewRight), y);
      }
      ctx.stroke();

      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, C.WORLD.width - 4, C.WORLD.height - 4);

      if (sector.hasBase) {
        this.drawBaseStation(
          ctx,
          time,
          state.inSafeZone && (state.player.hull < state.stats.maxHull || state.player.shield < state.stats.maxShield),
          state.player
        );
      }

      for (const gate of sector.gates) {
        if (gate.x + 170 < viewLeft || gate.x - 170 > viewRight || gate.y + 170 < viewTop || gate.y - 170 > viewBottom) {
          continue;
        }
        this.drawJumpGate(ctx, gate, time, state.activeGate === gate);
      }

      if (state.dest && !state.player.dead) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 226, 255, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.lineTo(state.dest.x, state.dest.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulse = 10 + Math.sin(time * 7) * 3;
        ctx.strokeStyle = "rgba(92, 235, 255, 0.8)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(state.dest.x, state.dest.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(state.dest.x, state.dest.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#baf7ff";
        ctx.fill();
        ctx.restore();
      }

      if (state.aim && state.aim.active && !state.player.dead) {
        const range = C.WORLD.aimConeRange;
        const a1 = state.aim.angle - C.WORLD.aimConeHalfAngle;
        const a2 = state.aim.angle + C.WORLD.aimConeHalfAngle;
        ctx.save();
        const ag = ctx.createRadialGradient(state.player.x, state.player.y, 16, state.player.x, state.player.y, range);
        ag.addColorStop(0, "rgba(56, 226, 255, 0.24)");
        ag.addColorStop(1, "rgba(56, 226, 255, 0.03)");
        ctx.fillStyle = ag;
        ctx.strokeStyle = "rgba(116, 240, 255, 0.8)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.arc(state.player.x, state.player.y, range, a1, a2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      this.drawAsteroids(ctx, sector, viewLeft, viewTop, viewRight, viewBottom, time);

      for (const ore of state.ores) {
        if (ore.x < viewLeft - 30 || ore.x > viewRight + 30 || ore.y < viewTop - 30 || ore.y > viewBottom + 30) continue;
        const bob = Math.sin(time * 3.2 + ore.phase) * 2.5;
        ctx.save();
        ctx.translate(ore.x, ore.y + bob);
        ctx.rotate(Math.PI / 4 + Math.sin(time * 1.6 + ore.phase) * 0.25);
        ctx.shadowColor = ore.type.glow;
        ctx.shadowBlur = 12;
        ctx.fillStyle = ore.type.color;
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = 1.2;
        const sz = ore.type.id === "solarite" ? 9.5 : ore.type.id === "nova" ? 8.5 : 6.8;
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
        ctx.strokeRect(-sz, -sz, sz * 2, sz * 2);
        ctx.restore();

        if (ore.magnetized) {
          ctx.save();
          ctx.strokeStyle = ore.type.color;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(ore.x, ore.y + bob);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const box of state.cargoBoxes) {
        if (box.x < viewLeft - 36 || box.x > viewRight + 36 || box.y < viewTop - 36 || box.y > viewBottom + 36) continue;
        const bob = Math.sin(time * 3.8 + box.phase) * 3;
        const alpha = box.life < 6 ? Math.max(0.25, box.life / 6) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(box.x, box.y + bob);
        ctx.shadowColor = "#ffc44d";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#8a5a20";
        ctx.strokeStyle = "#ffe39a";
        ctx.lineWidth = 1.5;
        ctx.fillRect(-10, -8, 20, 16);
        ctx.strokeRect(-10, -8, 20, 16);
        ctx.fillStyle = "#ffd66b";
        ctx.fillRect(-10, -2, 20, 3);
        ctx.fillRect(-2, -8, 4, 16);
        ctx.restore();

        if (box.magnetized) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 224, 130, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(box.x, box.y + bob);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const e of state.enemies) {
        if (e.x < viewLeft - 80 || e.x > viewRight + 80 || e.y < viewTop - 80 || e.y > viewBottom + 80) continue;

        if (state.aim && state.aim.active && state.aim.candidate === e) {
          ctx.save();
          ctx.strokeStyle = "#ffe277";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.type.radius + 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (state.target === e) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(time * 1.4);
          const br = e.type.radius + 13;
          ctx.strokeStyle = "#ff5e7b";
          ctx.lineWidth = 2;
          for (let q = 0; q < 4; q++) {
            const a = (q * Math.PI) / 2;
            ctx.beginPath();
            ctx.arc(0, 0, br, a - 0.34, a + 0.34);
            ctx.stroke();
          }
          ctx.restore();
        }

        this.drawNpcSprite(ctx, e, time);

        const barW = Math.max(36, e.type.radius * 1.85);
        const bx = e.x - barW / 2;
        const by = e.y - e.type.radius - 14;
        ctx.fillStyle = "rgba(8, 18, 30, 0.85)";
        ctx.fillRect(bx, by, barW, 3);
        ctx.fillStyle = "#5edcff";
        ctx.fillRect(bx, by, barW * Math.max(0, e.shield / e.maxShield), 3);

        ctx.fillStyle = "rgba(42, 16, 28, 0.85)";
        ctx.fillRect(bx, by + 4, barW, 3);
        ctx.fillStyle = "#ff5676";
        ctx.fillRect(bx, by + 4, barW * Math.max(0, e.hull / e.maxHull), 3);

        ctx.font = "700 9.5px system-ui, Arial, sans-serif";
        ctx.fillStyle = e.type.color;
        ctx.textAlign = "center";
        ctx.fillText(e.type.name, e.x, e.y + e.type.radius + 13);
      }

      if (state.target && !state.player.dead) {
        ctx.save();
        ctx.strokeStyle = state.firing ? "rgba(255, 92, 120, 0.32)" : "rgba(255, 92, 120, 0.16)";
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.lineTo(state.target.x, state.target.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (!state.player.dead) {
        const speed = Math.hypot(state.player.vx, state.player.vy);
        const thrust = Math.min(1, speed / Math.max(80, state.stats.speed * 0.72));
        ctx.save();
        ctx.translate(state.player.x, state.player.y);
        ctx.rotate(state.player.angle + Math.PI / 2);
        this.drawShipSprite(ctx, state.activeShipId, {
          scale: 1,
          thrust: Math.max(0.18, thrust),
          boost: state.boostTimer > 0,
          time,
          flash: state.player.hitFlash
        });
        ctx.restore();

        if (state.invulnTimer > 0 || state.player.shieldFlash > 0) {
          ctx.save();
          const a = state.invulnTimer > 0 ? 0.35 + Math.sin(time * 12) * 0.18 : state.player.shieldFlash * 0.65;
          ctx.strokeStyle = state.invulnTimer > 0 ? `rgba(104, 240, 255, ${a})` : `rgba(148, 126, 255, ${a})`;
          ctx.fillStyle = state.invulnTimer > 0 ? `rgba(56, 226, 255, ${a * 0.28})` : `rgba(138, 114, 255, ${a * 0.26})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(state.player.x, state.player.y, state.stats.ship.radius + 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const b of state.beams) {
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.lineCap = "round";
        if (b.siphon) {
          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.1;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = state.time * 120;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.globalAlpha = alpha * 0.62;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.7;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = "#f2fdff";
          ctx.lineWidth = b.width;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (const r of state.rockets) {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle + Math.PI / 2);
        ctx.shadowColor = "#ffb838";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#ffe5a0";
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(3.5, 4);
        ctx.lineTo(0, 7);
        ctx.lineTo(-3.5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (const sw of state.shockwaves) {
        const t = 1 - sw.life / sw.maxLife;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.8);
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r0 + (sw.r1 - sw.r0) * t, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of state.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.font = "800 12px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      for (const ft of state.floaters) {
        const a = Math.max(0, ft.life / ft.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = "#040a14";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Screen-space Jump Gate direction indicators
      this.drawGateIndicators(ctx, w, h, state, sector);

      // Hyperspace warp transition flash
      if (state.warpFlash > 0) {
        const a = Math.min(1, state.warpFlash);
        ctx.save();
        const wg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.72);
        wg.addColorStop(0, `rgba(255, 255, 255, ${a * 0.9})`);
        wg.addColorStop(0.5, state.warpColor || `rgba(56, 226, 255, ${a * 0.55})`);
        wg.addColorStop(1, `rgba(4, 10, 20, ${a * 0.3})`);
        ctx.globalAlpha = a;
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, w, h);

        // Radial speed streaks
        ctx.strokeStyle = "#e8fcff";
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 + time * 2;
          const r0 = 30 + (1 - a) * 180;
          const r1 = r0 + 180 * a;
          ctx.beginPath();
          ctx.moveTo(w / 2 + Math.cos(ang) * r0, h / 2 + Math.sin(ang) * r0);
          ctx.lineTo(w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    renderMinimap(ctx, w, h, state, viewW, viewH) {
      const sector = C.getSector(state.sectorId);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = sector.palette.bgEdge;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = sector.palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const sx = w / C.WORLD.width;
      const sy = h / C.WORLD.height;

      if (sector.hasBase) {
        ctx.strokeStyle = "rgba(56, 226, 255, 0.55)";
        ctx.fillStyle = "rgba(56, 226, 255, 0.14)";
        ctx.beginPath();
        ctx.arc(C.WORLD.baseX * sx, C.WORLD.baseY * sy, C.WORLD.safeRadius * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(112, 134, 152, 0.52)";
      for (const a of sector.asteroids) {
        ctx.beginPath();
        ctx.arc(a.x * sx, a.y * sy, Math.max(1.2, a.radius * sx), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#ffd66b";
      for (const b of state.cargoBoxes) {
        ctx.fillRect(b.x * sx - 1.2, b.y * sy - 1.2, 2.4, 2.4);
      }

      for (const e of state.enemies) {
        const isLocked = state.target === e;
        ctx.fillStyle = isLocked ? "#ffffff" : e.type.color;
        ctx.beginPath();
        ctx.arc(e.x * sx, e.y * sy, isLocked ? 3.2 : e.type.id === "archon" || e.type.id === "overlord" ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
        if (isLocked) {
          ctx.strokeStyle = "#ff5c77";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(e.x * sx, e.y * sy, 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Jump gate rings on minimap
      ctx.font = "800 8px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      for (const gate of sector.gates) {
        const gx = gate.x * sx;
        const gy = gate.y * sy;
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(gx, gy, 5.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = gate.color;
        ctx.fillText(gate.targetSector, gx, gy < 18 ? gy + 14 : gy - 8);
      }

      ctx.strokeStyle = "rgba(216, 248, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(state.camX * sx, state.camY * sy, viewW * sx, viewH * sy);

      if (state.dest) {
        ctx.fillStyle = "#38e2ff";
        ctx.beginPath();
        ctx.arc(state.dest.x * sx, state.dest.y * sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(state.player.x * sx, state.player.y * sy);
      ctx.rotate(state.player.angle + Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(3.2, 3.2);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(-3.2, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  NS.Renderer = new Renderer();
})(window);
