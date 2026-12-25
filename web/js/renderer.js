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

  function withAlpha(color, alpha) {
    if (typeof color !== "string" || color[0] !== "#") return color;
    let h = color.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6) return color;
    const n = parseInt(h, 16);
    if (isNaN(n)) return color;
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function tracePoly(ctx, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  }

  function drawShipFlame(ctx, x, y, w, length, time, boost, tint) {
    const flicker = 0.84 + Math.sin(time * 44 + x * 0.9) * 0.13 + Math.sin(time * 73 + x) * 0.04;
    const len = Math.max(2, length * flicker);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, w * 2.8);
    glow.addColorStop(0, boost ? "rgba(255, 214, 122, 0.55)" : "rgba(96, 232, 255, 0.5)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, w * 2.8, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, boost ? "#fffdf0" : "#f2feff");
    g.addColorStop(0.28, boost ? "#ffd166" : tint);
    g.addColorStop(0.72, boost ? "rgba(255, 122, 48, 0.72)" : "rgba(34, 164, 255, 0.62)");
    g.addColorStop(1, "rgba(10, 40, 110, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 0.85, y + len * 0.45, x, y + len);
    ctx.quadraticCurveTo(x + w * 0.85, y + len * 0.45, x + w, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y);
    ctx.quadraticCurveTo(x - w * 0.25, y + len * 0.3, x, y + len * 0.5);
    ctx.quadraticCurveTo(x + w * 0.25, y + len * 0.3, x + w * 0.42, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawBeacon(ctx, x, y, r, color, time, speed, phase) {
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * speed + (phase || 0)));
    ctx.save();
    ctx.fillStyle = withAlpha(color, 0.2 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, r * 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha(color, pulse);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha("#ffffff", 0.8 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlowDot(ctx, x, y, radius, color, alpha) {
    const a = alpha == null ? 1 : alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, withAlpha("#ffffff", 0.95 * a));
    g.addColorStop(0.32, withAlpha(color, 0.85 * a));
    g.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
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
      const key = C.SHIPS[shipId] ? shipId : C.DEFAULT_SHIP_ID;
      const ship = C.SHIPS[key];
      const o = opts || {};
      const scale = o.scale || 1;
      const thrust = o.thrust || 0;
      const boost = !!o.boost;
      const time = o.time || 0;
      const F = (o.flash || 0) > 0;

      ctx.save();
      ctx.scale(scale, scale);

      if (thrust > 0.05) {
        const boostMult = boost ? 1.65 : 1;
        if (key === "viper") {
          drawShipFlame(ctx, -6.3, 18, 3.3, 17 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 6.3, 18, 3.3, 17 * thrust * boostMult, time, boost, ship.laserColor);
        } else if (key === "vanguard") {
          drawShipFlame(ctx, -9.4, 22.6, 4, 20 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 9.4, 22.6, 4, 20 * thrust * boostMult, time, boost, ship.laserColor);
        } else {
          drawShipFlame(ctx, -13, 24.4, 5.1, 24 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 0, 24.4, 5.4, 25 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 13, 24.4, 5.1, 24 * thrust * boostMult, time, boost, ship.laserColor);
        }
      }

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (key === "viper") {
        const wingG = ctx.createLinearGradient(-24, 0, 24, 18);
        wingG.addColorStop(0, F ? "#ffffff" : "#3b80ab");
        wingG.addColorStop(0.5, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#102d49");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#74ecff";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(9, 0);
        ctx.lineTo(25, 12);
        ctx.lineTo(23, 17);
        ctx.lineTo(13, 12);
        ctx.lineTo(9, 18);
        ctx.lineTo(4, 15);
        ctx.lineTo(-4, 15);
        ctx.lineTo(-9, 18);
        ctx.lineTo(-13, 12);
        ctx.lineTo(-23, 17);
        ctx.lineTo(-25, 12);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(10, 32, 54, 0.55)";
        tracePoly(ctx, [[11, 4], [20, 11], [18, 13], [11, 9]]); ctx.fill();
        tracePoly(ctx, [[-11, 4], [-20, 11], [-18, 13], [-11, 9]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[9.5, 1.5], [22, 11.2], [20.5, 12.2], [8.5, 3.2]]); ctx.fill();
        tracePoly(ctx, [[-9.5, 1.5], [-22, 11.2], [-20.5, 12.2], [-8.5, 3.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0d2238";
        ctx.strokeStyle = F ? "#ffffff" : "#58d6f5";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[21.5, 4], [24.3, 9.5], [23.2, 13], [20.5, 8]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-21.5, 4], [-24.3, 9.5], [-23.2, 13], [-20.5, 8]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(23.4, 5.8, 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.4, 5.8, 1.15, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.wingColor;
        ctx.strokeStyle = F ? "#ffffff" : "rgba(130, 240, 255, 0.8)";
        tracePoly(ctx, [[4.6, -10], [11, -2], [8.2, 1.5], [3.2, -5.5]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-4.6, -10], [-11, -2], [-8.2, 1.5], [-3.2, -5.5]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[7, -6.5], [10, -2.4], [8.8, -1.4], [6.4, -4.4]]); ctx.fill();
        tracePoly(ctx, [[-7, -6.5], [-10, -2.4], [-8.8, -1.4], [-6.4, -4.4]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#122b44";
        ctx.strokeStyle = F ? "#ffffff" : "#4cc9e8";
        ctx.lineWidth = 1;
        ctx.fillRect(-8.4, 11, 4.4, 7.2); ctx.strokeRect(-8.4, 11, 4.4, 7.2);
        ctx.fillRect(4, 11, 4.4, 7.2); ctx.strokeRect(4, 11, 4.4, 7.2);
        ctx.fillStyle = boost ? "#ffdf8e" : "#9ff5ff";
        ctx.beginPath(); ctx.ellipse(-6.2, 18.2, 2.1, 0.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(6.2, 18.2, 2.1, 0.9, 0, 0, Math.PI * 2); ctx.fill();

        const hullG = ctx.createLinearGradient(-8, 0, 8, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#234f70");
        hullG.addColorStop(0.28, F ? "#ffffff" : "#8cc9e0");
        hullG.addColorStop(0.54, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.78, F ? "#ffffff" : "#7fb4cd");
        hullG.addColorStop(1, F ? "#ffffff" : "#173a55");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#c5f8ff";
        ctx.lineWidth = 1.15;
        tracePoly(ctx, [[0, -26], [3.8, -17], [6.2, -7], [7.6, 4], [6.6, 14], [3, 19], [0, 16.5], [-3, 19], [-6.6, 14], [-7.6, 4], [-6.2, -7], [-3.8, -17]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(14, 48, 76, 0.8)";
        tracePoly(ctx, [[0, -21], [2.7, -8], [3, 10], [0, 16], [-3, 10], [-2.7, -8]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(168, 240, 255, 0.45)";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 14); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[0, -23.5], [2.6, -16.5], [1.5, -15.6], [0, -19.5], [-1.5, -15.6], [-2.6, -16.5]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0a1e33";
        ctx.fillRect(-5.5, 3.2, 1.4, 5.4); ctx.fillRect(4.1, 3.2, 1.4, 5.4);
        ctx.fillStyle = F ? "#ffffff" : "rgba(72, 240, 255, 0.7)";
        ctx.fillRect(-5.2, 3.4, 0.8, 4.8); ctx.fillRect(4.4, 3.4, 0.8, 4.8);

        const canG = ctx.createLinearGradient(0, -16, 0, -2);
        canG.addColorStop(0, F ? "#ffffff" : "#e8ffff");
        canG.addColorStop(0.4, F ? "#ffffff" : "#59d6f7");
        canG.addColorStop(1, F ? "#ffffff" : "#0a3c61");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#d2fbff";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -16.2], [2.5, -10.7], [2.2, -5], [0, -2.8], [-2.2, -5], [-2.5, -10.7]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          tracePoly(ctx, [[-0.7, -13.6], [0.5, -11.2], [-0.4, -8.2], [-1.5, -10.4]]); ctx.fill();
          drawBeacon(ctx, -21.5, 14.2, 1.15, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 21.5, 14.2, 1.15, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, -6.5, 0.9, ship.accent, time, 2.6);
        }
      } else if (key === "vanguard") {
        ctx.fillStyle = F ? "#ffffff" : "#173a5a";
        ctx.strokeStyle = F ? "#ffffff" : "#55cfe8";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, [[6.8, 8], [12.4, 8], [13, 20], [10.8, 23.5], [7.8, 23.5], [6.2, 20]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-6.8, 8], [-12.4, 8], [-13, 20], [-10.8, 23.5], [-7.8, 23.5], [-6.2, 20]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.fillRect(7.4, 14.2, 4.8, 1.2); ctx.fillRect(-12.2, 14.2, 4.8, 1.2);
        ctx.fillStyle = F ? "#ffffff" : "#0b1e32";
        ctx.fillRect(7.9, 21.8, 2.8, 2.6); ctx.fillRect(-10.7, 21.8, 2.8, 2.6);
        ctx.fillStyle = boost ? "#ffdf8e" : "#8ef2ff";
        ctx.beginPath(); ctx.ellipse(9.3, 23.2, 1.9, 0.85, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-9.3, 23.2, 1.9, 0.85, 0, 0, Math.PI * 2); ctx.fill();

        const wingG = ctx.createLinearGradient(-26, -10, 26, 20);
        wingG.addColorStop(0, F ? "#ffffff" : "#4a8eb8");
        wingG.addColorStop(0.45, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#102b45");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#7eeeff";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(9, -10);
        ctx.lineTo(13.5, -19);
        ctx.lineTo(19, -9);
        ctx.lineTo(27, 5);
        ctx.lineTo(23.5, 18);
        ctx.lineTo(14, 14);
        ctx.lineTo(9.5, 19.5);
        ctx.lineTo(4, 16);
        ctx.lineTo(-4, 16);
        ctx.lineTo(-9.5, 19.5);
        ctx.lineTo(-14, 14);
        ctx.lineTo(-23.5, 18);
        ctx.lineTo(-27, 5);
        ctx.lineTo(-19, -9);
        ctx.lineTo(-13.5, -19);
        ctx.lineTo(-9, -10);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(9, 30, 50, 0.58)";
        tracePoly(ctx, [[14, -6], [22, 5], [19.5, 13], [13.5, 7]]); ctx.fill();
        tracePoly(ctx, [[-14, -6], [-22, 5], [-19.5, 13], [-13.5, 7]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[14.2, -16.4], [18, -8.6], [24.6, 3.4], [23.4, 4.8], [16.8, -6.8], [13.2, -14.2]]); ctx.fill();
        tracePoly(ctx, [[-14.2, -16.4], [-18, -8.6], [-24.6, 3.4], [-23.4, 4.8], [-16.8, -6.8], [-13.2, -14.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0d2338";
        ctx.strokeStyle = F ? "#ffffff" : "#5bd8ef";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[17.4, -1], [21, -1], [20.5, 10.5], [16.6, 10.5]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-17.4, -1], [-21, -1], [-20.5, 10.5], [-16.6, 10.5]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : "#dffcff";
        ctx.fillRect(17.9, -8.2, 2.4, 8.2); ctx.fillRect(-20.3, -8.2, 2.4, 8.2);
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(19.1, -8.4, 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-19.1, -8.4, 1.35, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b2035";
        tracePoly(ctx, [[12.4, 8.6], [17.6, 8.2], [18.6, 13.4], [13.4, 14.2]]); ctx.fill();
        tracePoly(ctx, [[-12.4, 8.6], [-17.6, 8.2], [-18.6, 13.4], [-13.4, 14.2]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : "rgba(72, 226, 255, 0.8)";
        ctx.fillRect(13.2, 10.2, 3.8, 0.9); ctx.fillRect(-17, 10.2, 3.8, 0.9);

        const hullG = ctx.createLinearGradient(-9, 0, 9, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#274f70");
        hullG.addColorStop(0.3, F ? "#ffffff" : "#8ac2da");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.78, F ? "#ffffff" : "#7ba8c4");
        hullG.addColorStop(1, F ? "#ffffff" : "#17344f");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#c9f9ff";
        ctx.lineWidth = 1.2;
        tracePoly(ctx, [[0, -20], [4.6, -12], [8, -3], [9, 8], [7, 16], [3, 21], [0, 18.5], [-3, 21], [-7, 16], [-9, 8], [-8, -3], [-4.6, -12]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[3, -12], [5.6, -24.5], [8.4, -22.5], [7.4, -9], [4.6, -7]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-3, -12], [-5.6, -24.5], [-8.4, -22.5], [-7.4, -9], [-4.6, -7]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(15, 44, 70, 0.82)";
        tracePoly(ctx, [[0, -16], [3.3, -6], [4.4, 8], [0, 16], [-4.4, 8], [-3.3, -6]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[-4.4, 2], [0, -1.4], [4.4, 2], [4.4, 3.8], [0, 0.4], [-4.4, 3.8]]); ctx.fill();
        tracePoly(ctx, [[-3.8, 6], [0, 2.8], [3.8, 6], [3.8, 7.6], [0, 4.4], [-3.8, 7.6]]); ctx.fill();

        ctx.strokeStyle = F ? "#ffffff" : "rgba(180, 243, 255, 0.35)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(0, 13);
        ctx.moveTo(-6, -2); ctx.lineTo(-3.4, -2);
        ctx.moveTo(6, -2); ctx.lineTo(3.4, -2);
        ctx.stroke();

        const canG = ctx.createLinearGradient(0, -15, 0, -3);
        canG.addColorStop(0, F ? "#ffffff" : "#edffff");
        canG.addColorStop(0.42, F ? "#ffffff" : "#57e0f2");
        canG.addColorStop(1, F ? "#ffffff" : "#0a3f55");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#d5fdff";
        ctx.lineWidth = 0.85;
        tracePoly(ctx, [[0, -15.5], [2.8, -10.4], [2.5, -5.2], [0, -3.4], [-2.5, -5.2], [-2.8, -10.4]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          tracePoly(ctx, [[-0.8, -13.2], [0.5, -10.8], [-0.4, -8.2], [-1.6, -10.2]]); ctx.fill();
        }

        ctx.strokeStyle = F ? "#ffffff" : "#78e8ff";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -27.5); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, -28, 1.25, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#143652";
        ctx.strokeStyle = F ? "#ffffff" : "#69d9ee";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[4.8, 15], [12.5, 21], [11.8, 17.2], [6.8, 12.6]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-4.8, 15], [-12.5, 21], [-11.8, 17.2], [-6.8, 12.6]]); ctx.fill(); ctx.stroke();

        if (!F) {
          drawBeacon(ctx, -24.8, 14.2, 1.15, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 24.8, 14.2, 1.15, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 1.2, 0.9, ship.accent, time, 2.6);
        }
      } else {
        const wingG = ctx.createLinearGradient(-32, 0, 32, 22);
        wingG.addColorStop(0, F ? "#ffffff" : "#526f8f");
        wingG.addColorStop(0.32, F ? "#ffffff" : "#829eb8");
        wingG.addColorStop(0.62, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#14253a");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#a8d5f2";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(10, -17);
        ctx.lineTo(18, -23);
        ctx.lineTo(25, -13);
        ctx.lineTo(32, -2);
        ctx.lineTo(31, 13);
        ctx.lineTo(26, 20);
        ctx.lineTo(17, 18);
        ctx.lineTo(14, 24);
        ctx.lineTo(5, 21);
        ctx.lineTo(-5, 21);
        ctx.lineTo(-14, 24);
        ctx.lineTo(-17, 18);
        ctx.lineTo(-26, 20);
        ctx.lineTo(-31, 13);
        ctx.lineTo(-32, -2);
        ctx.lineTo(-25, -13);
        ctx.lineTo(-18, -23);
        ctx.lineTo(-10, -17);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(10, 26, 44, 0.62)";
        tracePoly(ctx, [[21, -8], [29, -2], [28.5, 11], [22, 15], [18, 8]]); ctx.fill();
        tracePoly(ctx, [[-21, -8], [-29, -2], [-28.5, 11], [-22, 15], [-18, 8]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[22, -4], [27, -1], [26.6, 2.2], [21.6, -0.8]]); ctx.fill();
        tracePoly(ctx, [[22, 3], [27, 6], [26.6, 9.2], [21.6, 6.2]]); ctx.fill();
        tracePoly(ctx, [[-22, -4], [-27, -1], [-26.6, 2.2], [-21.6, -0.8]]); ctx.fill();
        tracePoly(ctx, [[-22, 3], [-27, 6], [-26.6, 9.2], [-21.6, 6.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#12263b";
        ctx.strokeStyle = F ? "#ffffff" : "#7fb8dc";
        ctx.lineWidth = 1.1;
        ctx.fillRect(22, -12, 2.6, 10); ctx.fillRect(-24.6, -12, 2.6, 10);
        ctx.fillRect(26.2, -8, 2.4, 9); ctx.fillRect(-28.6, -8, 2.4, 9);
        ctx.beginPath(); ctx.arc(23.3, 0.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-23.3, 0.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(23.3, 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.3, 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(23.3, -12.5, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.3, -12.5, 1.4, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b1c30";
        tracePoly(ctx, [[17, 5], [20.5, 5], [20.5, 17], [16.3, 17]]); ctx.fill();
        tracePoly(ctx, [[-17, 5], [-20.5, 5], [-20.5, 17], [-16.3, 17]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(16.9, 7.2 + i * 3.1, 3.2, 1.1);
          ctx.fillRect(-20.1, 7.2 + i * 3.1, 3.2, 1.1);
        }

        const hullG = ctx.createLinearGradient(-15, 0, 15, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#2b4159");
        hullG.addColorStop(0.26, F ? "#ffffff" : "#7d9cb7");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.76, F ? "#ffffff" : "#7490aa");
        hullG.addColorStop(1, F ? "#ffffff" : "#172a40");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#d5e8f8";
        ctx.lineWidth = 1.35;
        tracePoly(ctx, [[0, -30], [6.4, -24], [11.5, -14], [14, -3], [14, 11], [10.6, 21], [5.4, 26], [0, 22.8], [-5.4, 26], [-10.6, 21], [-14, 11], [-14, -3], [-11.5, -14], [-6.4, -24]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(18, 42, 66, 0.88)";
        tracePoly(ctx, [[0, -25], [5, -16], [6.5, 6], [5.4, 20], [0, 23], [-5.4, 20], [-6.5, 6], [-5, -16]]);
        ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(190, 230, 250, 0.5)";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[0, -25], [5, -16], [6.5, 6], [5.4, 20], [0, 23], [-5.4, 20], [-6.5, 6], [-5, -16]]);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(92, 122, 150, 0.55)";
        tracePoly(ctx, [[0, -29], [4.2, -22], [5.8, -11], [0, -7], [-5.8, -11], [-4.2, -22]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(230, 247, 255, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-5.8, -11); ctx.lineTo(0, -7); ctx.lineTo(5.8, -11);
        ctx.moveTo(-6.5, 6); ctx.lineTo(0, 9); ctx.lineTo(6.5, 6);
        ctx.moveTo(-5.4, 20); ctx.lineTo(0, 23); ctx.lineTo(5.4, 20);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[-9.5, -8], [-7.4, -8], [-7, 16], [-9, 16]]); ctx.fill();
        tracePoly(ctx, [[9.5, -8], [7.4, -8], [7, 16], [9, 16]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b1e32";
        ctx.fillRect(-5, -2.4, 10, 4.6);
        ctx.fillStyle = F ? "#ffffff" : "#9feaff";
        for (let i = 0; i < 4; i++) ctx.fillRect(-4.1 + i * 2.15, -1.3, 1.35, 1.4);
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.fillRect(-1.2, 2.8, 2.4, 1.6);

        const canG = ctx.createLinearGradient(0, -21, 0, -11);
        canG.addColorStop(0, F ? "#ffffff" : "#f2fdff");
        canG.addColorStop(0.45, F ? "#ffffff" : "#7fdcf7");
        canG.addColorStop(1, F ? "#ffffff" : "#123e5a");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#dcfbff";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -20.5], [3, -16.2], [2.6, -12.2], [0, -11], [-2.6, -12.2], [-3, -16.2]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          tracePoly(ctx, [[-0.9, -18.3], [0.4, -16], [-0.4, -13.8], [-1.6, -15.8]]); ctx.fill();
        }

        ctx.strokeStyle = F ? "#ffffff" : "#8fb6d2";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -31); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, -31.5, 1.5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#12263b";
        ctx.strokeStyle = F ? "#ffffff" : "#7d94ab";
        ctx.lineWidth = 1;
        ctx.fillRect(-17, 18.5, 34, 5.2); ctx.strokeRect(-17, 18.5, 34, 5.2);
        ctx.fillStyle = F ? "#ffffff" : "#0a1828";
        for (const nx of [-13, 0, 13]) ctx.fillRect(nx - 3, 22.5, 6, 2.6);
        ctx.fillStyle = boost ? "#ffdf8e" : "#a9e7ff";
        for (const nx of [-13, 0, 13]) {
          ctx.beginPath(); ctx.ellipse(nx, 24.2, 2.4, 0.85, 0, 0, Math.PI * 2); ctx.fill();
        }

        if (!F) {
          drawBeacon(ctx, -30, 12.5, 1.35, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 30, 12.5, 1.35, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 14.5, 1.1, ship.accent, time, 2.4, 1.2);
          drawBeacon(ctx, -23.3, 0.5, 0.9, ship.laserColor, time, 3.0);
          drawBeacon(ctx, 23.3, 0.5, 0.9, ship.laserColor, time, 3.0, 1.5);
        }
      }

      ctx.restore();
    }

    drawNpcSprite(ctx, e, time) {
      const t = e.type;
      const flash = e.hitFlash > 0;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle + Math.PI / 2);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (t.id === "skimmer") this.drawSkimmerModel(ctx, t, e, time, flash);
      else if (t.id === "corsair") this.drawCorsairModel(ctx, t, e, time, flash);
      else if (t.id === "viperion") this.drawViperionModel(ctx, t, e, time, flash);
      else if (t.id === "sentinel") this.drawSentinelModel(ctx, t, e, time, flash);
      else if (t.id === "overlord") this.drawOverlordModel(ctx, t, e, time, flash);
      else if (t.id === "lancer") this.drawLancerModel(ctx, t, e, time, flash);
      else this.drawArchonModel(ctx, t, e, time, flash);
      ctx.restore();
    }

    drawEnemyFlame(ctx, x, y, w, len, color, phase, time, flash) {
      if (flash) return;
      const flicker = 0.8 + Math.sin(time * 36 + phase) * 0.16 + Math.sin(time * 61 + phase * 2.3) * 0.06;
      const L = len * flicker;
      ctx.save();
      ctx.fillStyle = withAlpha(color, 0.18);
      ctx.beginPath();
      ctx.ellipse(x, y + L * 0.25, w * 2.2, L * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x - w * 0.55, y + L * 0.55, x, y + L);
      ctx.quadraticCurveTo(x + w * 0.55, y + L * 0.55, x + w, y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, y);
      ctx.quadraticCurveTo(x - w * 0.2, y + L * 0.35, x, y + L * 0.58);
      ctx.quadraticCurveTo(x + w * 0.2, y + L * 0.35, x + w * 0.42, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawSkimmerModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.7;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -4.6, 10.5, 2.3, 8, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 4.6, 10.5, 2.3, 8, t.color, ph + 1.2, time, flash);

      const flap = 0.07 + Math.sin(time * 11 + ph) * 0.06;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 3.4, 2.2);
        ctx.rotate(side * (flap + 0.1));
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(0, -6, 14, 12);
        wg.addColorStop(0, flash ? "#ffffff" : "#2a6f50");
        wg.addColorStop(0.55, flash ? "#ffffff" : "#143f2e");
        wg.addColorStop(1, flash ? "#ffffff" : "#071814");
        ctx.fillStyle = wg;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(13.5, -4.5);
        ctx.lineTo(15.2, 6.5);
        ctx.lineTo(9.5, 11);
        ctx.lineTo(4, 8.5);
        ctx.lineTo(0.5, 5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.7);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(1.5, 1.6); ctx.lineTo(12, -2.2);
        ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
        tracePoly(ctx, [[13.2, 3.2], [17.2, 5.8], [13.4, 7.6]]);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#0e2b20";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      tracePoly(ctx, [[-2.8, 7.5], [0, 15.5], [2.8, 7.5]]);
      ctx.fill(); ctx.stroke();

      const bg = ctx.createLinearGradient(-6, -16, 6, 13);
      bg.addColorStop(0, flash ? "#ffffff" : "#5bca8e");
      bg.addColorStop(0.35, flash ? "#ffffff" : "#2a7a55");
      bg.addColorStop(1, flash ? "#ffffff" : "#0d2c1f");
      ctx.fillStyle = bg;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.35;
      tracePoly(ctx, [[0, -18], [4.4, -9], [6.4, -1], [5, 7], [2.8, 12], [0, 10.6], [-2.8, 12], [-5, 7], [-6.4, -1], [-4.4, -9]]);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = flash ? "#ffffff" : "rgba(6, 20, 14, 0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4.6, -5.2); ctx.lineTo(0, -3.4); ctx.lineTo(4.6, -5.2);
      ctx.moveTo(-5.2, 2.2); ctx.lineTo(0, 3.8); ctx.lineTo(5.2, 2.2);
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-3.6, -11); ctx.quadraticCurveTo(-7.6, -13.5, -6.4, -17);
      ctx.moveTo(3.6, -11); ctx.quadraticCurveTo(7.6, -13.5, 6.4, -17);
      ctx.stroke();

      if (!flash) {
        drawGlowDot(ctx, 0, -7.4, 6.2, t.color, 0.75 + Math.sin(time * 5 + ph) * 0.12);
        ctx.fillStyle = "#eafff4";
        ctx.beginPath(); ctx.ellipse(0, -7.4, 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(-2.9, -11.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(2.9, -11.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawCorsairModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.1;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -6.4, 14.5, 2.9, 10, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 6.4, 14.5, 2.9, 10, t.color, ph + 1.4, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#2e1018";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.1;
      tracePoly(ctx, [[3.2, 10], [10.5, 21], [9, 15], [5.2, 8]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-3.2, 10], [-10.5, 21], [-9, 15], [-5.2, 8]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(2, -8, 22, 16);
        wg.addColorStop(0, flash ? "#ffffff" : "#7d2a40");
        wg.addColorStop(0.48, flash ? "#ffffff" : "#471a29");
        wg.addColorStop(1, flash ? "#ffffff" : "#1a0a11");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ff8aa0";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(4, -4);
        ctx.lineTo(14.5, -9.5);
        ctx.lineTo(22.5, 1);
        ctx.lineTo(20.5, 15.5);
        ctx.lineTo(13, 12.5);
        ctx.lineTo(10, 17);
        ctx.lineTo(4, 13);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(12, 5, 10, 0.55)";
        tracePoly(ctx, [[11.5, 1], [18.6, 3.4], [17.8, 11.8], [12, 10]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : t.color;
        tracePoly(ctx, [[14.8, -8.8], [20.6, -0.4], [19.4, 0.6], [13.8, -6.6]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#1a0a11";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        tracePoly(ctx, [[18.2, -8.5], [21.6, -8.5], [21.6, 4.2], [17.8, 4.2]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffd0a8";
        ctx.fillRect(19.1, -14, 1.8, 6);
        ctx.fillStyle = flash ? "#ffffff" : "#ff9c6b";
        ctx.beginPath(); ctx.arc(20, -14.2, 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#3c1422";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[3.2, -11], [8.4, -21.5], [6.6, -11.5], [3.4, -7]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-3.2, -11], [-8.4, -21.5], [-6.6, -11.5], [-3.4, -7]]); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = withAlpha(t.color, 0.85);
        ctx.beginPath(); ctx.arc(8, -20.5, 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-8, -20.5, 1.25, 0, Math.PI * 2); ctx.fill();
      }

      const bg = ctx.createLinearGradient(-8, -20, 8, 16);
      bg.addColorStop(0, flash ? "#ffffff" : "#b14460");
      bg.addColorStop(0.36, flash ? "#ffffff" : "#5e2236");
      bg.addColorStop(1, flash ? "#ffffff" : "#1a0a12");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ff9ab0";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -20.5], [4.6, -12.5], [7.8, -2.5], [6.8, 9.5], [3, 17], [0, 14.8], [-3, 17], [-6.8, 9.5], [-7.8, -2.5], [-4.6, -12.5]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 4, 10, 0.75)";
      tracePoly(ctx, [[0, -16], [2.9, -7], [3.4, 9], [0, 14.5], [-3.4, 9], [-2.9, -7]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 150, 170, 0.38)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(0, 13);
      ctx.moveTo(-6.8, 9.5); ctx.lineTo(-3.6, 11);
      ctx.moveTo(6.8, 9.5); ctx.lineTo(3.6, 11);
      ctx.stroke();

      if (!flash) {
        const cg = ctx.createLinearGradient(0, -12, 0, -3);
        cg.addColorStop(0, "#ffe3ea");
        cg.addColorStop(0.45, "#ff6a88");
        cg.addColorStop(1, "#5b1126");
        ctx.fillStyle = cg;
        ctx.strokeStyle = "#ffd4de";
        ctx.lineWidth = 0.8;
        tracePoly(ctx, [[0, -11.4], [3, -7], [2.5, -3.4], [0, -2], [-2.5, -3.4], [-3, -7]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        tracePoly(ctx, [[-0.8, -9.6], [0.5, -7.6], [-0.4, -5.6], [-1.6, -7.2]]); ctx.fill();
        ctx.fillStyle = "#0b0509";
        ctx.fillRect(-4.6, 13.6, 2.2, 2.4); ctx.fillRect(2.4, 13.6, 2.2, 2.4);
        drawBeacon(ctx, -20, 13.2, 1.05, "#ff9f6b", time, 4.6, ph);
        drawBeacon(ctx, 20, 13.2, 1.05, "#ff9f6b", time, 4.6, ph + 0.6);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-4.6, 13.6, 2.2, 2.4); ctx.fillRect(2.4, 13.6, 2.2, 2.4);
      }
    }

    drawViperionModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.9;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -5.2, 15, 2.8, 13, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 5.2, 15, 2.8, 13, t.color, ph + 1.3, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#0b3330";
      ctx.strokeStyle = flash ? "#ffffff" : "#7bfff0";
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[2.6, 10], [9.5, 22], [6.4, 21.5], [2.4, 14]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-2.6, 10], [-9.5, 22], [-6.4, 21.5], [-2.4, 14]]); ctx.fill(); ctx.stroke();

      if (!flash) {
        const pulse = 0.35 + 0.3 * Math.max(0, Math.sin(time * 12 + ph));
        ctx.save();
        ctx.strokeStyle = withAlpha(t.color, pulse);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, -10);
        ctx.quadraticCurveTo(-8, -3 + Math.sin(time * 9 + ph) * 2, 0, -8);
        ctx.quadraticCurveTo(8, -3 - Math.sin(time * 9 + ph) * 2, 16, -10);
        ctx.stroke();
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(3, -18, 20, 12);
        wg.addColorStop(0, flash ? "#ffffff" : "#1d9088");
        wg.addColorStop(0.42, flash ? "#ffffff" : "#0f514d");
        wg.addColorStop(1, flash ? "#ffffff" : "#062220");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#8afff2";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(3, -3);
        ctx.lineTo(11.5, -19);
        ctx.lineTo(21.5, -16.5);
        ctx.lineTo(18.5, 1.5);
        ctx.lineTo(11.5, 12);
        ctx.lineTo(4.5, 9);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(4, 22, 21, 0.58)";
        tracePoly(ctx, [[9, -4], [15, -13.8], [17.4, -2.6], [12.6, 7]]); ctx.fill();
        if (!flash) {
          const glow = 0.55 + 0.3 * Math.sin(time * 8 + ph + side);
          ctx.strokeStyle = withAlpha("#b6fff7", glow);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(11.5, -18.6); ctx.lineTo(21.2, -16.2);
          ctx.stroke();
        }
        ctx.fillStyle = flash ? "#ffffff" : "#12706b";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        tracePoly(ctx, [[10.8, -14], [16.5, -24], [13.4, -15.5], [10.6, -11]]); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      const bg = ctx.createLinearGradient(-6, -24, 6, 15);
      bg.addColorStop(0, flash ? "#ffffff" : "#86fff1");
      bg.addColorStop(0.3, flash ? "#ffffff" : "#1c8b82");
      bg.addColorStop(1, flash ? "#ffffff" : "#06302d");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#a5fff5";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -25], [4.4, -14], [6.3, -3], [5.2, 8], [2.3, 15], [0, 13], [-2.3, 15], [-5.2, 8], [-6.3, -3], [-4.4, -14]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(4, 36, 34, 0.78)";
      tracePoly(ctx, [[0, -21], [2.6, -10], [3, 6], [0, 12.5], [-3, 6], [-2.6, -10]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.5);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(0, 11);
      ctx.moveTo(-4.4, -8); ctx.lineTo(-2.4, -5);
      ctx.moveTo(4.4, -8); ctx.lineTo(2.4, -5);
      ctx.stroke();

      if (!flash) {
        drawGlowDot(ctx, 0, -12.4, 5.8, t.color, 0.66 + Math.sin(time * 6 + ph) * 0.12);
        ctx.fillStyle = "#f0fffd";
        tracePoly(ctx, [[0, -15], [2.4, -11.6], [1.9, -9.4], [0, -8.6], [-1.9, -9.4], [-2.4, -11.6]]); ctx.fill();
        ctx.fillStyle = t.color;
        ctx.beginPath(); ctx.ellipse(-3.3, -14, 0.9, 1.6, -0.22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(3.3, -14, 0.9, 1.6, 0.22, 0, Math.PI * 2); ctx.fill();
        drawBeacon(ctx, -17.5, -15.4, 1, "#b6fff7", time, 5.0, ph);
        drawBeacon(ctx, 17.5, -15.4, 1, "#b6fff7", time, 5.0, ph + 0.8);
      }
    }

    drawSentinelModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.4;
      const edge = flash ? "#ffffff" : t.color;
      if (!flash) {
        ctx.save();
        ctx.fillStyle = withAlpha(t.color, 0.16 + 0.08 * Math.sin(time * 4 + ph));
        ctx.beginPath(); ctx.ellipse(0, 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(time * 0.55 + ph * 0.3);
      const sg = ctx.createLinearGradient(-25, -25, 25, 25);
      sg.addColorStop(0, flash ? "#ffffff" : "#5c4a9e");
      sg.addColorStop(0.5, flash ? "#ffffff" : "#2b1f58");
      sg.addColorStop(1, flash ? "#ffffff" : "#120c28");
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3 - 0.4;
        const a1 = a0 + 0.8;
        const rO = 25.2;
        const rI = 19.2;
        ctx.beginPath();
        ctx.arc(0, 0, rO, a0, a1);
        ctx.arc(0, 0, rI, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = sg;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.4;
        ctx.fill(); ctx.stroke();
        if (!flash) {
          ctx.strokeStyle = "rgba(224, 212, 255, 0.42)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, rO - 1.7, a0 + 0.1, a1 - 0.1);
          ctx.stroke();
        }
      }
      ctx.restore();

      const hexPts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        hexPts.push([Math.cos(a) * 18.2, Math.sin(a) * 18.2]);
      }
      const hg = ctx.createLinearGradient(-16, -18, 16, 18);
      hg.addColorStop(0, flash ? "#ffffff" : "#7b65c8");
      hg.addColorStop(0.36, flash ? "#ffffff" : "#3a2a72");
      hg.addColorStop(1, flash ? "#ffffff" : "#120c28");
      ctx.fillStyle = hg;
      ctx.strokeStyle = flash ? "#ffffff" : "#c7b4ff";
      ctx.lineWidth = 1.5;
      tracePoly(ctx, hexPts); ctx.fill(); ctx.stroke();

      const innerPts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        innerPts.push([Math.cos(a) * 12.4, Math.sin(a) * 12.4]);
      }
      ctx.fillStyle = flash ? "#ffffff" : "rgba(16, 10, 40, 0.7)";
      tracePoly(ctx, innerPts); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(210, 192, 255, 0.38)";
      ctx.lineWidth = 0.9;
      tracePoly(ctx, innerPts);
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = "rgba(198, 178, 255, 0.32)";
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.rotate(-time * 1.6 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const a = i * Math.PI + 0.3;
        ctx.beginPath(); ctx.arc(0, 0, 15.2, a, a + 1.8); ctx.stroke();
      }
      ctx.restore();

      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 3.4 + ph);
        drawGlowDot(ctx, 0, 0, 13 * pulse, t.color, 0.9);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 3.1 + 0.5 * Math.sin(time * 4 + ph), 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) {
          const a = time * 1.5 + ph + (i * Math.PI * 2) / 3;
          const nx = Math.cos(a) * 15.8;
          const ny = Math.sin(a) * 15.8;
          ctx.fillStyle = withAlpha(t.color, 0.65);
          ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f4efff";
          ctx.beginPath(); ctx.arc(nx, ny, 1.15, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawOverlordModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.8;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -19.5, 25, 3.6, 13, "#ff8b3d", ph, time, flash);
      this.drawEnemyFlame(ctx, -8.5, 28, 3.8, 15, "#ffb04d", ph + 1.1, time, flash);
      this.drawEnemyFlame(ctx, 8.5, 28, 3.8, 15, "#ffb04d", ph + 1.9, time, flash);
      this.drawEnemyFlame(ctx, 19.5, 25, 3.6, 13, "#ff8b3d", ph + 2.6, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#34201a";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[6, 20], [14, 32], [17, 29], [10, 18]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-6, 20], [-14, 32], [-17, 29], [-10, 18]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(8, -18, 34, 22);
        wg.addColorStop(0, flash ? "#ffffff" : "#a05a32");
        wg.addColorStop(0.4, flash ? "#ffffff" : "#5a3320");
        wg.addColorStop(1, flash ? "#ffffff" : "#1b100c");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffb066";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(9, -12);
        ctx.lineTo(21, -19);
        ctx.lineTo(32.5, -6);
        ctx.lineTo(31.5, 10);
        ctx.lineTo(25, 18.5);
        ctx.lineTo(18, 16);
        ctx.lineTo(14, 22);
        ctx.lineTo(8, 14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 8, 6, 0.6)";
        tracePoly(ctx, [[17, -10], [27, -5], [26.6, 9], [19, 12]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : t.color;
        tracePoly(ctx, [[21.5, -1.5], [26.4, 1.5], [26, 4.4], [21, 1.4]]); ctx.fill();
        tracePoly(ctx, [[21.5, 4], [26.4, 7], [26, 9.9], [21, 6.9]]); ctx.fill();

        ctx.fillStyle = flash ? "#ffffff" : "#1c0f0a";
        ctx.strokeStyle = flash ? "#ffffff" : "#d98a4a";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[22.2, -18.5], [26, -18.5], [26.4, -2.8], [21.8, -2.8]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffd29b";
        ctx.fillRect(23.1, -27, 2, 9);
        ctx.fillStyle = flash ? "#ffffff" : "#ff9b45";
        ctx.beginPath(); ctx.arc(24.1, -27.5, 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#1c0f0a";
        ctx.beginPath(); ctx.arc(24.1, -5.5, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      const hg = ctx.createLinearGradient(-20, -32, 20, 30);
      hg.addColorStop(0, flash ? "#ffffff" : "#c27a4c");
      hg.addColorStop(0.32, flash ? "#ffffff" : "#7a4a2d");
      hg.addColorStop(0.66, flash ? "#ffffff" : "#3c2318");
      hg.addColorStop(1, flash ? "#ffffff" : "#170d09");
      ctx.fillStyle = hg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffc081";
      ctx.lineWidth = 1.5;
      tracePoly(ctx, [[0, -34], [9, -25], [16, -18], [20, -4], [19, 10], [15, 22], [8, 29], [0, 26.5], [-8, 29], [-15, 22], [-19, 10], [-20, -4], [-16, -18], [-9, -25]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(16, 9, 6, 0.65)";
      tracePoly(ctx, [[0, -31], [6.6, -23], [9, -12], [0, -17], [-9, -12], [-6.6, -23]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 192, 129, 0.65)";
      ctx.lineWidth = 1;
      tracePoly(ctx, [[0, -31], [6.6, -23], [9, -12], [0, -17], [-9, -12], [-6.6, -23]]); ctx.stroke();

      const bg = ctx.createLinearGradient(-10, -8, 10, 10);
      bg.addColorStop(0, flash ? "#ffffff" : "#8a5636");
      bg.addColorStop(0.5, flash ? "#ffffff" : "#45291c");
      bg.addColorStop(1, flash ? "#ffffff" : "#1a0e09");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffbf84";
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[-8.5, -8], [8.5, -8], [11, 1.5], [7, 8], [-7, 8], [-11, 1.5]]);
      ctx.fill(); ctx.stroke();

      if (!flash) {
        ctx.fillStyle = "#ffd9a0";
        ctx.fillRect(-5.4, -3.6, 2.8, 1.8);
        ctx.fillRect(-1.4, -3.6, 2.8, 1.8);
        ctx.fillRect(2.6, -3.6, 2.8, 1.8);
        ctx.fillStyle = "rgba(255, 190, 120, 0.4)";
        ctx.fillRect(-6.4, 1.2, 12.8, 1.2);
      }

      ctx.save();
      ctx.rotate(time * 0.8 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
      ctx.lineWidth = 1.7;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 7.5, 10.2, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (!flash) {
        const pulse = 0.9 + 0.1 * Math.sin(time * 4.2 + ph);
        drawGlowDot(ctx, 0, 7.5, 12.5 * pulse, t.color, 0.95);
        ctx.fillStyle = "#fff7e0";
        ctx.beginPath(); ctx.arc(0, 7.5, 3.4 + 0.45 * Math.sin(time * 5 + ph), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha(t.color, 0.55);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-12.5, -9); ctx.lineTo(-15.5, 6); ctx.lineTo(-11, 21);
        ctx.moveTo(12.5, -9); ctx.lineTo(15.5, 6); ctx.lineTo(11, 21);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = withAlpha("#ffb45c", 0.55 + 0.25 * Math.sin(time * 4 + i));
          ctx.fillRect(-5.4 + i * 3.6, 18.8, 2.4, 1.8);
        }
        drawBeacon(ctx, 0, -22.5, 1.15, "#ffd08a", time, 3.2, ph);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 7.5, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawArchonModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.2;

      if (!flash) {
        const aura = 0.1 + 0.05 * Math.sin(time * 2.4 + ph);
        ctx.save();
        const ag = ctx.createRadialGradient(0, 0, 20, 0, 0, 52);
        ag.addColorStop(0, withAlpha(t.color, aura * 1.6));
        ag.addColorStop(0.6, withAlpha(t.color, aura));
        ag.addColorStop(1, withAlpha(t.color, 0));
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha("#ffcb47", 0.16 + 0.08 * Math.sin(time * 3 + ph));
        ctx.lineWidth = 1.4;
        ctx.setLineDash([12, 9]);
        ctx.lineDashOffset = -time * 16;
        ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const flameColors = ["#ff6b5e", "#ff8f4d", "#ff8f4d", "#ff6b5e"];
      this.drawEnemyFlame(ctx, -23, 29, 4.4, 15, flameColors[0], ph, time, flash);
      this.drawEnemyFlame(ctx, -10, 34, 4.8, 18, flameColors[1], ph + 1.2, time, flash);
      this.drawEnemyFlame(ctx, 10, 34, 4.8, 18, flameColors[2], ph + 1.9, time, flash);
      this.drawEnemyFlame(ctx, 23, 29, 4.4, 15, flameColors[3], ph + 2.7, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#240d19";
      ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
      ctx.lineWidth = 1.2;
      tracePoly(ctx, [[5, 24], [13, 38], [17, 35], [10, 21]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-5, 24], [-13, 38], [-17, 35], [-10, 21]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(6, -8, 42, 28);
        wg.addColorStop(0, flash ? "#ffffff" : "#5e2038");
        wg.addColorStop(0.42, flash ? "#ffffff" : "#35111f");
        wg.addColorStop(1, flash ? "#ffffff" : "#13060c");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(6, -2);
        ctx.lineTo(24, -10);
        ctx.lineTo(40, -4);
        ctx.lineTo(42, 10);
        ctx.lineTo(34, 22);
        ctx.lineTo(26, 20);
        ctx.lineTo(19, 30);
        ctx.lineTo(8, 22);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = flash ? "#ffffff" : "rgba(10, 4, 8, 0.62)";
        tracePoly(ctx, [[18, -3], [36, 1], [35, 12], [24, 15], [16, 8]]); ctx.fill();
        if (!flash) {
          const pulse = 0.45 + 0.3 * Math.sin(time * 4.6 + ph + side);
          ctx.strokeStyle = withAlpha(t.color, pulse);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(18, 1); ctx.lineTo(25, 5.5); ctx.lineTo(23, 10); ctx.lineTo(31, 14);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255, 203, 71, 0.7)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(25, -8.2); ctx.lineTo(39, -3);
          ctx.moveTo(34, 21); ctx.lineTo(30, 14);
          ctx.stroke();
        }

        ctx.fillStyle = flash ? "#ffffff" : "#1b0a12";
        ctx.strokeStyle = flash ? "#ffffff" : "#ff8a78";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[24, -13], [29.6, -13], [30, 4.6], [23.6, 4.6]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffb199";
        ctx.fillRect(25.2, -21.5, 2.1, 9);
        ctx.fillRect(27.4, -18.5, 1.9, 6);
        ctx.fillStyle = flash ? "#ffffff" : "#ff5266";
        ctx.beginPath(); ctx.arc(26.3, -22, 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const hg = ctx.createLinearGradient(6, -42, 34, -16);
        hg.addColorStop(0, flash ? "#ffffff" : "#7c2940");
        hg.addColorStop(0.5, flash ? "#ffffff" : "#3e1322");
        hg.addColorStop(1, flash ? "#ffffff" : "#180810");
        ctx.fillStyle = hg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(4, -25);
        ctx.lineTo(19, -27.5);
        ctx.lineTo(34, -40);
        ctx.lineTo(30.5, -23);
        ctx.lineTo(18.5, -16.5);
        ctx.lineTo(8, -17);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(10, 4, 8, 0.55)";
        tracePoly(ctx, [[12, -24.4], [28, -34.5], [25.5, -24.2], [15, -19.2]]); ctx.fill();
        if (!flash) {
          drawGlowDot(ctx, 32.6, -38.6, 4.6, t.color, 0.85);
          ctx.fillStyle = "#ffd7a3";
          ctx.beginPath(); ctx.arc(32.6, -38.6, 1.35, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      const hg2 = ctx.createLinearGradient(-18, -44, 18, 36);
      hg2.addColorStop(0, flash ? "#ffffff" : "#b13f58");
      hg2.addColorStop(0.28, flash ? "#ffffff" : "#6d2138");
      hg2.addColorStop(0.62, flash ? "#ffffff" : "#35101e");
      hg2.addColorStop(1, flash ? "#ffffff" : "#14060c");
      ctx.fillStyle = hg2;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffd27a";
      ctx.lineWidth = 1.6;
      tracePoly(ctx, [[0, -45], [7, -35], [13, -25], [17, -11], [16, 6], [12, 20], [8, 30], [0, 36], [-8, 30], [-12, 20], [-16, 6], [-17, -11], [-13, -25], [-7, -35]]);
      ctx.fill(); ctx.stroke();

      const inner = [[0, -38], [5.5, -28], [9.5, -14], [9, 5], [6, 17], [0, 25], [-6, 17], [-9, 5], [-9.5, -14], [-5.5, -28]];
      ctx.fillStyle = flash ? "#ffffff" : "rgba(12, 5, 9, 0.65)";
      tracePoly(ctx, inner); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 203, 71, 0.72)";
      ctx.lineWidth = 1.1;
      tracePoly(ctx, inner); ctx.stroke();

      if (!flash) {
        const pulse = 0.46 + 0.28 * Math.sin(time * 4 + ph);
        ctx.strokeStyle = withAlpha("#ff6b7f", pulse);
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-8, -18); ctx.lineTo(-3.8, -15.5);
        ctx.moveTo(8, -18); ctx.lineTo(3.8, -15.5);
        ctx.moveTo(-8.8, 3); ctx.lineTo(-4, 6.5);
        ctx.moveTo(8.8, 3); ctx.lineTo(4, 6.5);
        ctx.moveTo(-5.6, 18); ctx.lineTo(0, 22); ctx.lineTo(5.6, 18);
        ctx.stroke();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#ffcb47";
      tracePoly(ctx, [[0, -43.6], [2.6, -35.6], [0, -32.4], [-2.6, -35.6]]); ctx.fill();
      ctx.fillStyle = flash ? "#ffffff" : "#2a0d17";
      tracePoly(ctx, [[0, -39], [1.6, -35], [0, -33.2], [-1.6, -35]]); ctx.fill();

      if (!flash) {
        drawGlowDot(ctx, -3.7, -27.4, 4.4, t.color, 0.74);
        drawGlowDot(ctx, 3.7, -27.4, 4.4, t.color, 0.74);
        ctx.fillStyle = "#fff0e8";
        ctx.beginPath(); ctx.ellipse(-3.7, -27.4, 1.5, 2.1, -0.28, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(3.7, -27.4, 1.5, 2.1, 0.28, 0, Math.PI * 2); ctx.fill();
      }

      ctx.save();
      ctx.rotate(time * 0.85 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 203, 71, 0.78)";
      ctx.lineWidth = 1.7;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.save();
      ctx.rotate(-time * 1.15 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 120, 140, 0.62)";
      ctx.lineWidth = 1.35;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.arc(0, 0, 17.8, a, a + 1.45); ctx.stroke();
      }
      ctx.restore();

      if (!flash) {
        const pulse = 0.9 + 0.1 * Math.sin(time * 5 + ph);
        drawGlowDot(ctx, 0, -1, 15.5 * pulse, t.color, 0.95);
        ctx.fillStyle = "#ff5266";
        ctx.beginPath(); ctx.arc(0, -1, 6.2 + 0.8 * Math.sin(time * 5.4 + ph), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff2e6";
        ctx.beginPath(); ctx.arc(0, -1, 2.8, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 4; i++) {
          const a = time * 1.75 + ph + (i * Math.PI) / 2;
          const ox = Math.cos(a) * 20;
          const oy = Math.sin(a) * 20;
          const col = i % 2 === 0 ? "#ffcb47" : t.color;
          ctx.fillStyle = withAlpha(col, 0.35);
          ctx.beginPath(); ctx.arc(ox, oy, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(ox, oy, 1.65, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff5e0";
          ctx.beginPath(); ctx.arc(ox, oy, 0.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = withAlpha("#ff9b45", 0.55 + 0.25 * Math.sin(time * 4.2 + ph));
        ctx.fillRect(-4.8, 27.4, 3, 2);
        ctx.fillRect(1.8, 27.4, 3, 2);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, -1, 7, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawLancerModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.3;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -8.2, 21.5, 3.1, 13, "#ffb347", ph, time, flash);
      this.drawEnemyFlame(ctx, 8.2, 21.5, 3.1, 13, "#ffb347", ph + 1.4, time, flash);

      // Rear stabilizer fins
      ctx.fillStyle = flash ? "#ffffff" : "#33260f";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.1;
      tracePoly(ctx, [[-15, 10], [-25, 24], [-19, 26], [-9, 16]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[15, 10], [25, 24], [19, 26], [9, 16]]); ctx.fill(); ctx.stroke();

      // Twin outrigger hulls with capacitor cells and forward rail prongs
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(4, -22, 24, 22);
        wg.addColorStop(0, flash ? "#ffffff" : "#d6a64c");
        wg.addColorStop(0.35, flash ? "#ffffff" : "#7a5a24");
        wg.addColorStop(0.72, flash ? "#ffffff" : "#3a2a12");
        wg.addColorStop(1, flash ? "#ffffff" : "#171006");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffdf96";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(5.2, -18);
        ctx.lineTo(12.5, -15.5);
        ctx.lineTo(21, -5);
        ctx.lineTo(23, 9);
        ctx.lineTo(20.5, 20);
        ctx.lineTo(13.5, 21);
        ctx.lineTo(9, 14);
        ctx.lineTo(6.6, 3);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Armor panels and seams
        ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 10, 4, 0.56)";
        tracePoly(ctx, [[11.5, -11], [18.2, -3.4], [19.6, 7], [13, 9], [10.4, 1]]); ctx.fill();
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.5);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(8.4, -8); ctx.lineTo(16.6, -2);
        ctx.moveTo(8.8, 0); ctx.lineTo(18.8, 4);
        ctx.stroke();

        // Capacitor coils along the hull
        for (let c = 0; c < 3; c++) {
          const cy = -9 + c * 6.2;
          const lit = flash ? 1 : 0.45 + 0.55 * Math.max(0, Math.sin(time * 4.4 + ph - c * 0.7));
          ctx.fillStyle = flash ? "#ffffff" : withAlpha("#ffe6a3", 0.22 + lit * 0.55);
          ctx.fillRect(11.2 - c * 0.35, cy, 5.8, 2.3);
          if (!flash) {
            ctx.fillStyle = withAlpha(t.color, 0.32 + lit * 0.5);
            ctx.beginPath();
            ctx.arc(12.1 - c * 0.35, cy + 1.15, 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Forward rail prong
        ctx.fillStyle = flash ? "#ffffff" : "#241b0c";
        ctx.strokeStyle = flash ? "#ffffff" : "#ffd98c";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, [[8.2, -17], [11.8, -16], [10.8, -29], [8.4, -32], [7.2, -29]]); ctx.fill(); ctx.stroke();
        if (!flash) {
          ctx.strokeStyle = withAlpha(t.color, 0.55 + 0.3 * Math.sin(time * 5 + ph + side));
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(9.6, -30); ctx.lineTo(8.9, -19);
          ctx.stroke();
        }
        drawBeacon(ctx, 20.6, 16.5, 1.05, "#ffd98c", time, 4.2, ph + side * 0.9);
        ctx.restore();
      }

      // Central railgun capacitor housing
      const cg = ctx.createLinearGradient(-9, -8, 9, 16);
      cg.addColorStop(0, flash ? "#ffffff" : "#9a7230");
      cg.addColorStop(0.45, flash ? "#ffffff" : "#4d3717");
      cg.addColorStop(1, flash ? "#ffffff" : "#1a1207");
      ctx.fillStyle = cg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffe3a1";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -11], [7.4, -5], [8.6, 5], [5.6, 12], [0, 9.6], [-5.6, 12], [-8.6, 5], [-7.4, -5]]);
      ctx.fill(); ctx.stroke();

      // Twin magnetic rails
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const rg = ctx.createLinearGradient(2.2, -36, 5.4, -10);
        rg.addColorStop(0, flash ? "#ffffff" : "#ffe6ae");
        rg.addColorStop(0.45, flash ? "#ffffff" : "#a47b34");
        rg.addColorStop(1, flash ? "#ffffff" : "#3b2a10");
        ctx.fillStyle = rg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffe8b5";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[2.4, -9], [2.4, -34.5], [4.9, -36.5], [5.8, -34], [5.8, -9]]);
        ctx.fill(); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ry = -32 + k * 5.8;
          ctx.fillStyle = flash ? "#ffffff" : "#1e1608";
          ctx.fillRect(1.9, ry, 4.5, 1.9);
          ctx.fillStyle = flash ? "#ffffff" : withAlpha(t.color, 0.45 + 0.4 * Math.max(0, Math.sin(time * 6 + ph + k)));
          ctx.fillRect(4.5, ry + 0.35, 1.5, 1.2);
        }
        ctx.restore();
      }

      // Glowing charge channel between the rails
      if (!flash) {
        const charge = 0.55 + 0.45 * Math.max(0, Math.sin(time * 3.6 + ph));
        const beamG = ctx.createLinearGradient(0, -35, 0, -11);
        beamG.addColorStop(0, withAlpha("#fff4d2", 0.1 + charge * 0.35));
        beamG.addColorStop(0.55, withAlpha(t.color, 0.32 + charge * 0.55));
        beamG.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = beamG;
        ctx.fillRect(-1.8, -35, 3.6, 24);
        drawGlowDot(ctx, 0, -23, 4.2 + charge * 1.8, t.color, 0.95);
        ctx.fillStyle = "#fff8e6";
        ctx.beginPath(); ctx.ellipse(0, -23, 1.25, 3.4 + charge, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Fuselage spine and cockpit
      const bg = ctx.createLinearGradient(-7, -16, 7, 16);
      bg.addColorStop(0, flash ? "#ffffff" : "#e2b65c");
      bg.addColorStop(0.38, flash ? "#ffffff" : "#74541f");
      bg.addColorStop(1, flash ? "#ffffff" : "#231809");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffe4a8";
      ctx.lineWidth = 1.25;
      tracePoly(ctx, [[0, -16], [5.2, -10], [6.6, -1], [5.6, 8], [2.8, 15], [0, 13.4], [-2.8, 15], [-5.6, 8], [-6.6, -1], [-5.2, -10]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(20, 12, 4, 0.8)";
      tracePoly(ctx, [[0, -13], [2.6, -8.6], [2, -4.4], [-2, -4.4], [-2.6, -8.6]]); ctx.fill();
      if (!flash) {
        ctx.fillStyle = withAlpha("#fff1c7", 0.8);
        ctx.fillRect(-1.4, -8.4, 2.8, 1.5);
      }

      // Engine and bridge core
      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 4 + ph);
        drawGlowDot(ctx, 0, 6.5, 9.5 * pulse, t.color, 0.9);
        ctx.fillStyle = "#fff7dd";
        ctx.beginPath(); ctx.arc(0, 6.5, 2.5 + 0.4 * Math.sin(time * 5 + ph), 0, Math.PI * 2); ctx.fill();
        drawBeacon(ctx, 0, -1.2, 1.15, "#ffd98c", time, 4.6, ph);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 6.5, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawBaseStation(ctx, time, isRepairing, player) {
      const bx = C.WORLD.baseX;
      const by = C.WORLD.baseY;
      const r = C.WORLD.safeRadius;

      // Safe-zone energy field
      const grad = ctx.createRadialGradient(bx, by, 30, bx, by, r);
      grad.addColorStop(0, "rgba(38, 198, 255, 0.16)");
      grad.addColorStop(0.55, "rgba(34, 176, 240, 0.07)");
      grad.addColorStop(0.84, "rgba(38, 198, 255, 0.04)");
      grad.addColorStop(1, "rgba(38, 198, 255, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      const pulse = 0.5 + 0.5 * Math.sin(time * 1.8);
      const innerGlow = ctx.createRadialGradient(bx, by, 18, bx, by, 190);
      innerGlow.addColorStop(0, `rgba(78, 236, 255, ${0.09 + pulse * 0.04})`);
      innerGlow.addColorStop(0.55, "rgba(46, 186, 255, 0.045)");
      innerGlow.addColorStop(1, "rgba(46, 186, 255, 0)");
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(bx, by, 190, 0, Math.PI * 2);
      ctx.fill();

      // Zone boundary rings and navigation ticks
      ctx.save();
      ctx.strokeStyle = "rgba(64, 208, 246, 0.1)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(92, 226, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 11]);
      ctx.lineDashOffset = -time * 16;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "rgba(116, 238, 255, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 14]);
      ctx.lineDashOffset = time * 10;
      ctx.beginPath();
      ctx.arc(bx, by, r - 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "rgba(128, 236, 255, 0.45)";
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const major = i % 4 === 0;
        const len = major ? 14 : 6;
        const r0 = r + 3;
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0);
        ctx.lineTo(bx + Math.cos(a) * (r0 + len), by + Math.sin(a) * (r0 + len));
        ctx.stroke();
      }
      ctx.restore();

      // Header plate
      ctx.save();
      ctx.translate(bx, by);
      ctx.textAlign = "center";
      const plateY = -r + 26;
      ctx.fillStyle = "rgba(4, 14, 26, 0.82)";
      ctx.strokeStyle = "rgba(86, 226, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-96, plateY - 12, 192, 24, 12);
      else ctx.rect(-96, plateY - 12, 192, 24);
      ctx.fill();
      ctx.stroke();
      drawBeacon(ctx, -80, plateY, 2.1, isRepairing ? "#6dffc8" : "#5ee6ff", time, 3.4);
      ctx.font = "700 10.5px system-ui, Arial, sans-serif";
      ctx.fillStyle = "rgba(196, 243, 255, 0.92)";
      ctx.fillText("A-1 · REPAIR STATION", 9, plateY + 3.8);
      ctx.font = "600 8px system-ui, Arial, sans-serif";
      ctx.fillStyle = isRepairing ? "rgba(126, 255, 208, 0.85)" : "rgba(128, 214, 238, 0.6)";
      ctx.fillText(isRepairing ? "HULL & SHIELD RESTORING" : "SAFE ZONE · AUTO REPAIR", 0, plateY + 26);
      ctx.restore();

      ctx.save();
      ctx.translate(bx, by);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Station ambient halo
      const halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 104);
      halo.addColorStop(0, "rgba(64, 204, 255, 0.2)");
      halo.addColorStop(0.55, "rgba(42, 152, 232, 0.08)");
      halo.addColorStop(1, "rgba(42, 152, 232, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 104, 0, Math.PI * 2);
      ctx.fill();

      // Solar arrays on diagonals
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2 + Math.sin(time * 0.45 + i * 0.7) * 0.035);
        ctx.strokeStyle = "#28455f";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(0, -45);
        ctx.stroke();
        ctx.fillStyle = "#0e2a44";
        ctx.strokeStyle = "#3d7ea3";
        ctx.lineWidth = 1;
        ctx.fillRect(-19, -45, 16, 27);
        ctx.strokeRect(-19, -45, 16, 27);
        ctx.fillRect(3, -45, 16, 27);
        ctx.strokeRect(3, -45, 16, 27);
        const panelG = ctx.createLinearGradient(-19, -45, 19, -18);
        panelG.addColorStop(0, "rgba(78, 174, 224, 0.55)");
        panelG.addColorStop(0.5, "rgba(22, 78, 126, 0.58)");
        panelG.addColorStop(1, "rgba(10, 38, 66, 0.6)");
        ctx.fillStyle = panelG;
        ctx.fillRect(-19, -45, 16, 27);
        ctx.fillRect(3, -45, 16, 27);
        ctx.strokeStyle = "rgba(104, 190, 236, 0.42)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (const panelX of [-19, 3]) {
          for (let gx = 1; gx <= 3; gx++) {
            ctx.moveTo(panelX + gx * 4, -45);
            ctx.lineTo(panelX + gx * 4, -18);
          }
          for (let gy = 1; gy <= 3; gy++) {
            ctx.moveTo(panelX, -45 + gy * 6.75);
            ctx.lineTo(panelX + 16, -45 + gy * 6.75);
          }
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
        tracePoly(ctx, [[-19, -45], [-7, -45], [-19, -27]]);
        ctx.fill();
        tracePoly(ctx, [[3, -45], [15, -45], [3, -27]]);
        ctx.fill();
        ctx.fillStyle = "#173650";
        ctx.strokeStyle = "#4f9ec4";
        ctx.lineWidth = 0.9;
        ctx.fillRect(-5.5, -43, 11, 5);
        ctx.strokeRect(-5.5, -43, 11, 5);
        ctx.fillStyle = "#5ff2ff";
        ctx.beginPath();
        ctx.arc(0, -19.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rotating outer service ring
      ctx.save();
      ctx.rotate(time * 0.18);
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.14;
        const a1 = a0 + Math.PI / 4 - 0.28;
        ctx.fillStyle = "#16354f";
        ctx.beginPath();
        ctx.arc(0, 0, 58, a0 + 0.08, a1 - 0.08);
        ctx.arc(0, 0, 50, a1 - 0.08, a0 + 0.08, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(118, 212, 246, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = "rgba(155, 198, 228, 0.4)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, 54, a0 + 0.14, a1 - 0.14);
        ctx.stroke();
      }
      ctx.restore();

      // Cardinal docking arms (lower arm faces the repair bay)
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        const ag = ctx.createLinearGradient(-12, 0, 12, 0);
        ag.addColorStop(0, "#173650");
        ag.addColorStop(0.45, "#356a8e");
        ag.addColorStop(0.58, "#2a5878");
        ag.addColorStop(1, "#112a42");
        ctx.fillStyle = ag;
        ctx.strokeStyle = "#69c9ea";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-9, -28);
        ctx.lineTo(-12, -44);
        ctx.lineTo(-10, -66);
        ctx.lineTo(-7.5, -78);
        ctx.lineTo(7.5, -78);
        ctx.lineTo(10, -66);
        ctx.lineTo(12, -44);
        ctx.lineTo(9, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(8, 25, 42, 0.78)";
        ctx.strokeStyle = "rgba(120, 218, 248, 0.48)";
        ctx.lineWidth = 0.8;
        ctx.fillRect(-4.2, -64, 8.4, 13);
        ctx.strokeRect(-4.2, -64, 8.4, 13);
        ctx.fillStyle = i === 2 ? "#5fe6ff" : "rgba(95, 230, 255, 0.7)";
        ctx.fillRect(-4.2, -49, 8.4, 1.7);
        ctx.fillRect(-4.2, -38, 8.4, 1.2);

        // Wing pods along arm
        ctx.fillStyle = "#1b405e";
        ctx.strokeStyle = "#61b9dd";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[-11, -52], [-18, -47], [-18, -39], [-11, -41]]);
        ctx.fill();
        ctx.stroke();
        tracePoly(ctx, [[11, -52], [18, -47], [18, -39], [11, -41]]);
        ctx.fill();
        ctx.stroke();

        // Docking clamp tip
        ctx.fillStyle = i === 2 ? "#1d5a6e" : "#143550";
        ctx.strokeStyle = i === 2 ? "#8dffe2" : "#80e6ff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-7.5, -78);
        ctx.lineTo(-10.5, -72);
        ctx.lineTo(-6, -67);
        ctx.lineTo(6, -67);
        ctx.lineTo(10.5, -72);
        ctx.lineTo(7.5, -78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        drawBeacon(ctx, 0, -72.5, 2.1, i === 2 ? "#6dffc8" : "#5fe6ff", time, 3.4, i * 0.7);
        ctx.restore();
      }

      // Inner counter-rotating ring
      ctx.save();
      ctx.rotate(-time * 0.5);
      for (let i = 0; i < 4; i++) {
        const a0 = (i * Math.PI) / 2 + 0.3;
        ctx.strokeStyle = "rgba(136, 236, 255, 0.62)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 40, a0, a0 + 0.86);
        ctx.stroke();
        const lx = Math.cos(a0 + 0.86) * 40;
        const ly = Math.sin(a0 + 0.86) * 40;
        ctx.fillStyle = "#e9fdff";
        ctx.beginPath();
        ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Central hub armor
      const hg = ctx.createRadialGradient(-8, -10, 4, 0, 0, 34);
      hg.addColorStop(0, "#4e7fa2");
      hg.addColorStop(0.45, "#264c6c");
      hg.addColorStop(1, "#0e2439");
      ctx.fillStyle = hg;
      ctx.strokeStyle = "#9be6ff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const hx = Math.cos(a) * 31;
        const hy = Math.sin(a) * 31;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(182, 236, 255, 0.38)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 22.5, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = "rgba(148, 214, 238, 0.55)";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 27, Math.sin(a) * 27, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Radar sweep on hub deck
      ctx.save();
      ctx.rotate(time * 0.75);
      const sweep = ctx.createLinearGradient(0, 0, 27, 0);
      sweep.addColorStop(0, "rgba(96, 244, 255, 0)");
      sweep.addColorStop(1, "rgba(110, 246, 255, 0.3)");
      ctx.fillStyle = sweep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 27, -0.46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Core reactor
      const corePulse = 11.5 + Math.sin(time * 2.5) * 2;
      const cg = ctx.createRadialGradient(0, 0, 1.5, 0, 0, corePulse * 1.9);
      cg.addColorStop(0, "#f4ffff");
      cg.addColorStop(0.28, "#9ff6ff");
      cg.addColorStop(0.55, "#38e2ff");
      cg.addColorStop(1, "rgba(56, 226, 255, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, corePulse * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(232, 254, 255, 0.92)";
      ctx.beginPath();
      ctx.arc(0, 0, 3.4 + Math.sin(time * 3.2) * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Docking control dish
      ctx.fillStyle = "#1d405c";
      ctx.strokeStyle = "#77d6f4";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-21, 19, 7.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2d6486";
      ctx.beginPath();
      ctx.ellipse(-21, 18, 5.2, 3.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(200, 246, 255, 0.7)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-21, 18);
      ctx.lineTo(-16.5, 13);
      ctx.stroke();
      ctx.fillStyle = "#aef8ff";
      ctx.beginPath();
      ctx.arc(-16.3, 12.8, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting maintenance pods
      for (let i = 0; i < 3; i++) {
        const oa = time * (0.42 + i * 0.08) + i * 2.15;
        const orad = 69 + Math.sin(time * 0.8 + i * 1.7) * 5 + i * 5;
        const ox = Math.cos(oa) * orad;
        const oy = Math.sin(oa) * orad;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(oa + Math.PI / 2);
        ctx.fillStyle = "rgba(94, 238, 255, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d7f8ff";
        ctx.strokeStyle = "#5cd6f5";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -4.4], [3.4, 2.2], [0, 4.1], [-3.4, 2.2]]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffb84d";
        ctx.beginPath();
        ctx.arc(0, 5.4, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Slow station scan pulse
      const scanT = (time * 0.14) % 1;
      ctx.strokeStyle = `rgba(94, 232, 255, ${(1 - scanT) * 0.16})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + scanT * 150, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      if (isRepairing && player && !player.dead) {
        const dx = player.x - bx;
        const dy = player.y - by;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const perpX = -uy;
        const perpY = ux;
        ctx.save();
        ctx.lineCap = "round";
        for (let k = -1; k <= 1; k++) {
          const sx = bx + ux * 34 + perpX * 16 * k;
          const sy = by + uy * 34 + perpY * 16 * k;
          const tx = player.x - ux * (8 + Math.abs(k) * 4) + perpX * 6 * k;
          const ty = player.y - uy * (8 + Math.abs(k) * 4) + perpY * 6 * k;
          ctx.strokeStyle = "rgba(78, 247, 200, 0.16)";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.strokeStyle = "rgba(88, 250, 200, 0.78)";
          ctx.lineWidth = k === 0 ? 2.4 : 1.7;
          ctx.setLineDash(k === 0 ? [12, 7] : [7, 9]);
          ctx.lineDashOffset = -time * (k === 0 ? 95 : 70) + k * 11;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(235, 255, 246, 0.75)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }

        // Repair field around the docked ship
        const rr = 44 + Math.sin(time * 5) * 3;
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.strokeStyle = "rgba(78, 247, 200, 0.16)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(110, 255, 212, 0.82)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([9, 9]);
        ctx.lineDashOffset = -time * 42;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) {
          const ma = time * 1.7 + (i * Math.PI) / 2;
          const mr = rr - 7 + Math.sin(time * 3.1 + i) * 3;
          const mx = Math.cos(ma) * mr;
          const my = Math.sin(ma) * mr;
          ctx.fillStyle = "rgba(120, 255, 214, 0.24)";
          ctx.beginPath();
          ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#d8fff1";
          ctx.beginPath();
          ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
      }
    }

    drawJumpGate(ctx, gate, time, active) {
      const r = C.WORLD.gateRadius;
      ctx.save();
      ctx.translate(gate.x, gate.y);

      // Ambient wormhole halo
      const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, r * 1.2);
      halo.addColorStop(0, active ? "rgba(255, 255, 255, 0.42)" : "rgba(180, 240, 255, 0.16)");
      halo.addColorStop(0.48, gate.color + (active ? "66" : "36"));
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Rotating armored ring segments
      ctx.save();
      ctx.rotate(-time * 0.55);
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.17;
        const a1 = a0 + Math.PI / 4 - 0.34;
        ctx.fillStyle = "rgba(11, 25, 42, 0.82)";
        ctx.beginPath();
        ctx.arc(0, 0, 87, a0, a1);
        ctx.arc(0, 0, 78, a1, a0, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = withAlpha(gate.color, active ? 0.85 : 0.5);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = "rgba(170, 232, 250, 0.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, 82.5, a0 + 0.12, a1 - 0.12);
        ctx.stroke();
        const ma = (a0 + a1) / 2;
        const lx = Math.cos(ma) * 82.5;
        const ly = Math.sin(ma) * 82.5;
        const blink = 0.3 + 0.7 * Math.abs(Math.sin(time * 2.6 + i * 0.8));
        ctx.fillStyle = withAlpha(gate.color, 0.28 * blink);
        ctx.beginPath();
        ctx.arc(lx, ly, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha("#ffffff", 0.45 + 0.5 * blink);
        ctx.beginPath();
        ctx.arc(lx, ly, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Outer dashed beacon ring
      ctx.save();
      ctx.rotate(time * 0.35);
      ctx.strokeStyle = "rgba(64, 208, 246, 0.12)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = gate.color;
      ctx.globalAlpha = active ? 0.95 : 0.55;
      ctx.lineWidth = active ? 3.4 : 2.2;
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
        ctx.fillStyle = withAlpha(gate.color, 0.55);
        ctx.fillRect(-2.2, -r - 4, 4.4, 8);
        ctx.fillStyle = withAlpha("#ffffff", 0.75);
        ctx.beginPath();
        ctx.arc(0, -r - 8, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Orbiting energy motes
      for (let i = 0; i < 6; i++) {
        const ma = time * (1.1 + i * 0.08) + (i * Math.PI) / 3;
        const mr = 34 + (i % 3) * 9 + Math.sin(time * 2 + i) * 3;
        const mx = Math.cos(ma) * mr;
        const my = Math.sin(ma) * mr;
        ctx.fillStyle = withAlpha(gate.color, 0.3);
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(mx, my, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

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
      ctx.strokeStyle = withAlpha(gate.color, active ? 0.9 : 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Label plate
      const labelY = r + 23;
      const plateW = gate.label.length * 7.4 + 22;
      ctx.fillStyle = "rgba(4, 12, 22, 0.76)";
      ctx.strokeStyle = withAlpha(gate.color, active ? 0.8 : 0.38);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-plateW / 2, labelY - 12, plateW, 17, 8);
      else ctx.rect(-plateW / 2, labelY - 12, plateW, 17);
      ctx.fill();
      ctx.stroke();

      ctx.font = "800 12px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#040a14";
      ctx.fillText(gate.label, 1, labelY + 1);
      ctx.fillStyle = active ? "#ffffff" : gate.color;
      ctx.fillText(gate.label, 0, labelY);
      if (active) {
        const hintY = labelY + 18;
        ctx.fillStyle = "rgba(4, 10, 18, 0.72)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-78, hintY - 10, 156, 14, 7);
        else ctx.rect(-78, hintY - 10, 156, 14);
        ctx.fill();
        ctx.font = "700 10px system-ui, Arial, sans-serif";
        ctx.fillStyle = "#ffe285";
        ctx.fillText("TAP JUMP OR PRESS J", 0, hintY + 1);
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

        ctx.fillStyle = "rgba(3, 7, 16, 0.32)";
        ctx.beginPath();
        ctx.ellipse(a.radius * 0.16, a.radius * 0.2, a.radius * 1.04, a.radius * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(a.angle + time * a.spin);

        const g = ctx.createRadialGradient(-a.radius * 0.36, -a.radius * 0.4, 2, 0, 0, a.radius * 1.18);
        g.addColorStop(0, a.tint > 0.5 ? pal.rockLight : pal.rockLightAlt);
        g.addColorStop(0.42, pal.rockMid);
        g.addColorStop(0.82, pal.rockDark);
        g.addColorStop(1, "rgba(4, 8, 18, 0.95)");
        ctx.fillStyle = g;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        for (let i = 0; i < a.verts.length; i++) {
          const v0 = a.verts[i];
          const v1 = a.verts[(i + 1) % a.verts.length];
          const mx = (v0.x + v1.x) * 0.5;
          const my = (v0.y + v1.y) * 0.5;
          const facing = (-mx * 0.6 - my * 0.8) / Math.max(1, a.radius);
          ctx.fillStyle = facing > 0.04
            ? "rgba(255, 255, 255, " + Math.min(0.15, facing * 0.2).toFixed(3) + ")"
            : "rgba(2, 6, 16, " + Math.min(0.24, -facing * 0.28).toFixed(3) + ")";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(v0.x, v0.y);
          ctx.lineTo(v1.x, v1.y);
          ctx.closePath();
          ctx.fill();
        }

        for (const c of a.craters) {
          ctx.fillStyle = "rgba(6, 10, 20, 0.55)";
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
          ctx.lineWidth = Math.max(0.7, c.r * 0.22);
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r * 0.94, Math.PI * 0.95, Math.PI * 1.9);
          ctx.stroke();
        }

        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = Math.max(1.4, a.radius * 0.09);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, a.radius - 1.8), Math.PI * 1.05, Math.PI * 1.72);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = pal.rockStroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    drawSectorBackdrop(ctx, w, h, sector, camX, camY, time) {
      const nx = camX / C.WORLD.width - 0.5;
      const ny = camY / C.WORLD.height - 0.5;
      const unit = Math.min(w, h);
      ctx.save();

      if (sector.id === "A-1") {
        // Ringed ocean world in the Home Frontier sky
        const px = w * 0.8 - nx * 120;
        const py = h * 0.24 - ny * 80;
        const pr = unit * 0.24;

        const glow = ctx.createRadialGradient(px, py, pr * 0.85, px, py, pr * 1.48);
        glow.addColorStop(0, "rgba(74, 188, 232, 0.17)");
        glow.addColorStop(1, "rgba(74, 188, 232, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.48, 0, Math.PI * 2);
        ctx.fill();

        // Rear ring plane
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.34);
        const ringG = ctx.createLinearGradient(-pr * 1.8, 0, pr * 1.8, 0);
        ringG.addColorStop(0, "rgba(130, 214, 240, 0.05)");
        ringG.addColorStop(0.3, "rgba(160, 228, 250, 0.36)");
        ringG.addColorStop(0.55, "rgba(92, 170, 214, 0.18)");
        ringG.addColorStop(0.8, "rgba(190, 238, 255, 0.32)");
        ringG.addColorStop(1, "rgba(130, 214, 240, 0.04)");
        ctx.strokeStyle = ringG;
        ctx.lineWidth = pr * 0.11;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.72, pr * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(196, 240, 255, 0.28)";
        ctx.lineWidth = pr * 0.04;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.98, pr * 0.54, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Planet disc
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const pg = ctx.createRadialGradient(px - pr * 0.38, py - pr * 0.4, pr * 0.08, px, py, pr * 1.12);
        pg.addColorStop(0, "rgba(150, 226, 245, 0.86)");
        pg.addColorStop(0.38, "rgba(62, 140, 190, 0.76)");
        pg.addColorStop(0.76, "rgba(22, 66, 112, 0.72)");
        pg.addColorStop(1, "rgba(6, 22, 46, 0.74)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(214, 246, 255, 0.16)";
        ctx.lineWidth = pr * 0.075;
        for (let i = 0; i < 5; i++) {
          const byy = py - pr * 0.56 + i * pr * 0.28;
          ctx.beginPath();
          ctx.ellipse(px + (i % 2 ? pr * 0.1 : -pr * 0.08), byy, pr * 0.9, pr * 0.12, -0.12, 0, Math.PI);
          ctx.stroke();
        }
        const term = ctx.createLinearGradient(px - pr, py - pr * 0.4, px + pr, py + pr * 0.7);
        term.addColorStop(0, "rgba(0, 0, 0, 0)");
        term.addColorStop(0.55, "rgba(2, 8, 20, 0.2)");
        term.addColorStop(1, "rgba(2, 8, 20, 0.78)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        // Front ring arc
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.34);
        ctx.strokeStyle = "rgba(170, 232, 252, 0.34)";
        ctx.lineWidth = pr * 0.09;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.72, pr * 0.46, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = "rgba(190, 242, 255, 0.42)";
        ctx.lineWidth = Math.max(1.2, pr * 0.025);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.05, Math.PI * 1.68);
        ctx.stroke();

        // Small moon
        const mx = px - pr * 1.35;
        const my = py + pr * 0.95;
        const mg = ctx.createRadialGradient(mx - 5, my - 5, 1, mx, my, pr * 0.24);
        mg.addColorStop(0, "rgba(210, 238, 250, 0.8)");
        mg.addColorStop(0.6, "rgba(116, 158, 190, 0.55)");
        mg.addColorStop(1, "rgba(28, 50, 76, 0.5)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, pr * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(20, 42, 64, 0.36)";
        ctx.beginPath();
        ctx.arc(mx - pr * 0.05, my + pr * 0.04, pr * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx + pr * 0.07, my - pr * 0.03, pr * 0.03, 0, Math.PI * 2);
        ctx.fill();
      } else if (sector.id === "A-2") {
        // Aurora ribbons across the Nebula Corridor
        for (let b = 0; b < 3; b++) {
          const yBase = h * (0.26 + b * 0.13) - ny * (50 + b * 16);
          const wave = Math.sin(time * 0.25 + b * 1.3) * 18;
          const rg = ctx.createLinearGradient(0, yBase - 40, w, yBase + 60);
          rg.addColorStop(0, "rgba(28, 190, 168, 0)");
          rg.addColorStop(0.32, "rgba(32, 204, 178, 0.11)");
          rg.addColorStop(0.62, "rgba(126, 104, 224, 0.1)");
          rg.addColorStop(1, "rgba(32, 204, 178, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(-40, yBase - 34 - nx * 70);
          ctx.quadraticCurveTo(w * 0.45, yBase - 82 + wave, w + 40, yBase - 18 - nx * 90);
          ctx.lineTo(w + 40, yBase + 6 - nx * 90);
          ctx.quadraticCurveTo(w * 0.45, yBase - 36 + wave, -40, yBase - 4 - nx * 70);
          ctx.closePath();
          ctx.fill();
        }

        // Teal gas giant with storm bands
        const px = w * 0.2 - nx * 90;
        const py = h * 0.78 - ny * 70;
        const pr = unit * 0.3;
        const glow = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.5);
        glow.addColorStop(0, "rgba(80, 210, 190, 0.15)");
        glow.addColorStop(1, "rgba(80, 210, 190, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.05, px, py, pr * 1.15);
        pg.addColorStop(0, "rgba(126, 230, 214, 0.8)");
        pg.addColorStop(0.35, "rgba(38, 142, 152, 0.75)");
        pg.addColorStop(0.72, "rgba(42, 64, 142, 0.7)");
        pg.addColorStop(1, "rgba(10, 20, 54, 0.75)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 6; i++) {
          const yy = py - pr * 0.72 + i * pr * 0.26;
          ctx.fillStyle = i % 2 ? "rgba(186, 255, 240, 0.08)" : "rgba(90, 110, 230, 0.10)";
          ctx.beginPath();
          ctx.ellipse(px, yy, pr * 1.05, pr * 0.09, 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(190, 255, 244, 0.22)";
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.22, py + pr * 0.1, pr * 0.26, pr * 0.15, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(22, 64, 92, 0.3)";
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.22, py + pr * 0.1, pr * 0.14, pr * 0.07, -0.25, 0, Math.PI * 2);
        ctx.fill();
        const term = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
        term.addColorStop(0, "rgba(0,0,0,0)");
        term.addColorStop(1, "rgba(2, 8, 18, 0.75)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.42);
        ctx.strokeStyle = "rgba(150, 240, 224, 0.26)";
        ctx.lineWidth = pr * 0.06;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.55, pr * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = "rgba(170, 250, 236, 0.38)";
        ctx.lineWidth = Math.max(1.2, pr * 0.022);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.12, Math.PI * 1.86);
        ctx.stroke();
      } else if (sector.id === "A-3") {
        // Apex Rift: accretion singularity
        const px = w * 0.74 - nx * 110;
        const py = h * 0.28 - ny * 70;
        const pr = unit * 0.145;

        const halo = ctx.createRadialGradient(px, py, pr * 0.4, px, py, pr * 3.4);
        halo.addColorStop(0, "rgba(255, 96, 70, 0.20)");
        halo.addColorStop(0.45, "rgba(210, 54, 64, 0.09)");
        halo.addColorStop(1, "rgba(160, 30, 60, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.4, 0, Math.PI * 2);
        ctx.fill();

        const diskG = ctx.createLinearGradient(px - pr * 2.4, py, px + pr * 2.4, py);
        diskG.addColorStop(0, "rgba(255, 150, 60, 0.05)");
        diskG.addColorStop(0.28, "rgba(255, 122, 58, 0.46)");
        diskG.addColorStop(0.5, "rgba(255, 226, 160, 0.78)");
        diskG.addColorStop(0.72, "rgba(255, 100, 72, 0.46)");
        diskG.addColorStop(1, "rgba(255, 90, 60, 0.05)");
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.26 + Math.sin(time * 0.18) * 0.04);
        ctx.strokeStyle = diskG;
        ctx.lineWidth = pr * 0.32;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.05, pr * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 220, 170, 0.62)";
        ctx.lineWidth = pr * 0.07;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.62, pr * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 146, 86, 0.34)";
        ctx.lineWidth = pr * 0.11;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.09, 0.25, Math.PI - 0.25);
        ctx.stroke();
        ctx.restore();

        const core = ctx.createRadialGradient(px, py, pr * 0.25, px, py, pr);
        core.addColorStop(0, "rgba(2, 2, 8, 0.98)");
        core.addColorStop(0.72, "rgba(8, 4, 14, 0.96)");
        core.addColorStop(0.9, "rgba(96, 20, 34, 0.85)");
        core.addColorStop(1, "rgba(255, 118, 74, 0.55)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(190, 120, 255, 0.24)";
        ctx.lineWidth = Math.max(1.4, pr * 0.05);
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.055, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 126, 80, 0.14)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.8, -0.7, 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.05, 2.1, 3.4);
        ctx.stroke();
      } else {
        // Shard Belt: shattered crystal world with a molten amber core
        const px = w * 0.78 - nx * 110;
        const py = h * 0.72 - ny * 70;
        const pr = unit * 0.2;
        const breathe = 1 + Math.sin(time * 0.55) * 0.03;

        // Outer jade and amber haze
        const haze = ctx.createRadialGradient(px, py, pr * 0.7, px, py, pr * 2.25);
        haze.addColorStop(0, "rgba(84, 224, 168, 0.16)");
        haze.addColorStop(0.5, "rgba(128, 214, 96, 0.08)");
        haze.addColorStop(1, "rgba(84, 224, 168, 0)");
        ctx.fillStyle = haze;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.25, 0, Math.PI * 2);
        ctx.fill();

        // Rear debris ring
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        const ringG = ctx.createLinearGradient(-pr * 2.2, 0, pr * 2.2, 0);
        ringG.addColorStop(0, "rgba(140, 255, 196, 0.04)");
        ringG.addColorStop(0.28, "rgba(150, 240, 190, 0.24)");
        ringG.addColorStop(0.52, "rgba(255, 208, 110, 0.24)");
        ringG.addColorStop(0.78, "rgba(150, 240, 190, 0.18)");
        ringG.addColorStop(1, "rgba(140, 255, 196, 0.04)");
        ctx.strokeStyle = ringG;
        ctx.lineWidth = pr * 0.16;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.92, pr * 0.46, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(190, 255, 220, 0.2)";
        ctx.lineWidth = pr * 0.035;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.22, pr * 0.56, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Glowing molten interior
        const core = ctx.createRadialGradient(px - pr * 0.1, py + pr * 0.08, pr * 0.05, px, py, pr * 1.02);
        core.addColorStop(0, "rgba(255, 244, 200, 0.96)");
        core.addColorStop(0.28, "rgba(255, 190, 84, 0.9)");
        core.addColorStop(0.58, "rgba(210, 116, 38, 0.78)");
        core.addColorStop(0.85, "rgba(66, 40, 18, 0.8)");
        core.addColorStop(1, "rgba(10, 26, 22, 0.85)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();

        // Fractured crystal crust plates clipped to the planet disc
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const plates = [
          [[-1.0, -0.86], [-0.1, -1.02], [0.24, -0.52], [-0.34, -0.16], [-0.72, -0.44]],
          [[0.12, -1.02], [0.86, -0.72], [0.62, -0.2], [0.18, -0.32]],
          [[0.9, -0.6], [1.04, 0.14], [0.56, 0.36], [0.5, -0.22]],
          [[0.52, 0.36], [0.86, 0.72], [0.2, 0.94], [0.02, 0.44], [0.28, 0.26]],
          [[-0.02, 0.96], [-0.62, 0.82], [-0.5, 0.3], [-0.14, 0.34]],
          [[-0.84, 0.7], [-1.02, 0.04], [-0.66, -0.12], [-0.42, 0.26], [-0.56, 0.56]],
          [[-0.68, -0.24], [-0.24, -0.14], [-0.18, 0.22], [-0.46, 0.24]],
          [[0.26, -0.1], [0.52, -0.14], [0.46, 0.24], [0.16, 0.2]]
        ];
        for (let i = 0; i < plates.length; i++) {
          const plate = plates[i];
          const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
          if (i % 2 === 0) {
            pg.addColorStop(0, "rgba(104, 196, 156, 0.94)");
            pg.addColorStop(0.5, "rgba(38, 108, 88, 0.94)");
            pg.addColorStop(1, "rgba(12, 46, 42, 0.96)");
          } else {
            pg.addColorStop(0, "rgba(138, 212, 152, 0.94)");
            pg.addColorStop(0.5, "rgba(52, 122, 84, 0.94)");
            pg.addColorStop(1, "rgba(16, 50, 38, 0.96)");
          }
          ctx.fillStyle = pg;
          ctx.strokeStyle = "rgba(206, 255, 222, 0.28)";
          ctx.lineWidth = Math.max(0.9, pr * 0.018);
          ctx.beginPath();
          ctx.moveTo(px + plate[0][0] * pr, py + plate[0][1] * pr);
          for (let k = 1; k < plate.length; k++) {
            ctx.lineTo(px + plate[k][0] * pr, py + plate[k][1] * pr);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Glowing fissures between crust plates
        ctx.strokeStyle = "rgba(255, 216, 130, " + (0.42 + 0.16 * Math.sin(time * 0.8)).toFixed(3) + ")";
        ctx.lineWidth = Math.max(1, pr * 0.03);
        ctx.beginPath();
        ctx.moveTo(px - pr * 0.72, py - pr * 0.44);
        ctx.lineTo(px - pr * 0.34, py - pr * 0.16);
        ctx.lineTo(px + pr * 0.24, py - pr * 0.52);
        ctx.moveTo(px - pr * 0.34, py - pr * 0.16);
        ctx.lineTo(px - pr * 0.18, py + pr * 0.22);
        ctx.lineTo(px + pr * 0.02, py + pr * 0.44);
        ctx.moveTo(px + pr * 0.24, py - pr * 0.52);
        ctx.lineTo(px + pr * 0.5, py - pr * 0.22);
        ctx.stroke();

        // Terminator shade
        const term = ctx.createLinearGradient(px - pr * 0.6, py - pr, px + pr, py + pr);
        term.addColorStop(0, "rgba(0, 0, 0, 0)");
        term.addColorStop(0.5, "rgba(2, 10, 12, 0.1)");
        term.addColorStop(1, "rgba(2, 8, 10, 0.72)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        // Rim light
        ctx.strokeStyle = "rgba(190, 255, 218, 0.42)";
        ctx.lineWidth = Math.max(1.2, pr * 0.024);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.04, Math.PI * 1.7);
        ctx.stroke();

        // Front debris ring arc
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        ctx.strokeStyle = "rgba(164, 248, 202, 0.26)";
        ctx.lineWidth = pr * 0.12;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.92, pr * 0.46, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();

        // Orbiting crystal shards
        for (let i = 0; i < 11; i++) {
          const ang = (i / 11) * Math.PI * 2 + time * (0.025 + (i % 3) * 0.006) + i * 0.37;
          const dist = pr * (1.34 + (((i * 37) % 10) / 10) * 0.62);
          const sx = px + Math.cos(ang) * dist * 1.06;
          const sy = py + Math.sin(ang) * dist * 0.55 - pr * 0.05;
          const sz = pr * (0.055 + (((i * 13) % 7) / 7) * 0.075);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 1.7 + i);
          ctx.fillStyle = i % 3 === 0 ? "rgba(255, 208, 120, 0.62)" : "rgba(120, 226, 174, 0.56)";
          ctx.strokeStyle = "rgba(214, 255, 228, 0.42)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, -sz * 1.7);
          ctx.lineTo(sz * 0.8, -sz * 0.2);
          ctx.lineTo(sz * 0.35, sz * 1.45);
          ctx.lineTo(-sz * 0.65, sz * 0.8);
          ctx.lineTo(-sz * 0.8, -sz * 0.35);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Small pale crystal moon
        const mx = px - pr * 1.5;
        const my = py - pr * 1.06;
        const mg = ctx.createRadialGradient(mx - 4, my - 4, 1, mx, my, pr * 0.22);
        mg.addColorStop(0, "rgba(226, 255, 238, 0.82)");
        mg.addColorStop(0.55, "rgba(128, 190, 166, 0.58)");
        mg.addColorStop(1, "rgba(32, 62, 58, 0.5)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, pr * 0.17 * breathe, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawAmbientMotes(ctx, w, h, sector, camX, camY, time) {
      const id = sector.id;
      const count = 26;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const seed = (i * 7919 + (id === "A-2" ? 131 : id === "A-3" ? 257 : id === "A-4" ? 389 : 17)) % 1000;
        const rx = ((seed * 37) % 100) / 100;
        const ry = ((seed * 61 + 13) % 100) / 100;
        const ph = (seed % 31) * 0.21;
        let x;
        let y;
        let size;
        let color;
        let alpha;
        if (id === "A-1") {
          const drift = time * (6 + (seed % 5) * 2);
          x = ((((rx * (w + 80) + drift - camX * 0.16) % (w + 80)) + (w + 80)) % (w + 80)) - 40;
          y = ((((ry * (h + 60) - drift * 0.35 - camY * 0.12) % (h + 60)) + (h + 60)) % (h + 60)) - 30;
          size = 0.8 + (seed % 4) * 0.35;
          color = i % 3 === 0 ? "#bff4ff" : "#89c9e8";
          alpha = 0.08 + 0.12 * Math.abs(Math.sin(time * 0.9 + ph));
        } else if (id === "A-2") {
          const drift = time * (9 + (seed % 6) * 2);
          x = ((((rx * (w + 100) + drift * 0.6 - camX * 0.2) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 80) - drift - camY * 0.16) % (h + 80)) + (h + 80)) % (h + 80)) - 40;
          size = 1.1 + (seed % 4) * 0.5;
          color = i % 2 === 0 ? "#7cf5df" : "#b79cff";
          alpha = 0.1 + 0.16 * Math.abs(Math.sin(time * 1.2 + ph));
        } else if (id === "A-3") {
          const drift = time * (14 + (seed % 7) * 3);
          x = ((((rx * (w + 100) + Math.sin(time * 0.5 + ph) * 24 - camX * 0.22) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 90) - drift - camY * 0.18) % (h + 90)) + (h + 90)) % (h + 90)) - 45;
          size = 1.0 + (seed % 4) * 0.45;
          color = i % 3 === 0 ? "#ffd08a" : i % 3 === 1 ? "#ff7d58" : "#ff5c77";
          alpha = 0.1 + 0.2 * Math.abs(Math.sin(time * 2.1 + ph));
        } else {
          const drift = time * (8 + (seed % 5) * 3);
          x = ((((rx * (w + 100) + drift * 0.55 + Math.sin(time * 0.7 + ph) * 18 - camX * 0.18) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 90) - drift - camY * 0.15) % (h + 90)) + (h + 90)) % (h + 90)) - 45;
          size = 0.9 + (seed % 4) * 0.5;
          color = i % 3 === 0 ? "#ffd68a" : i % 3 === 1 ? "#9cffca" : "#d6fff0";
          alpha = 0.1 + 0.18 * Math.abs(Math.sin(time * 1.6 + ph));
        }
        if (alpha < 0.04) continue;
        if (id !== "A-1") {
          ctx.globalAlpha = alpha * 0.35;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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

      this.drawSectorBackdrop(ctx, w, h, sector, camX, camY, time);

      for (const s of this.stars) {
        const sx = (((s.x - camX * s.parallax) % w) + w) % w;
        const sy = (((s.y - camY * s.parallax) % h) + h) % h;
        const tw = Math.sin(time * 2.2 + s.phase);
        const twinkle = 0.72 + tw * 0.28;
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.parallax > 0.4 && s.r > 1.75) {
          ctx.globalAlpha = s.baseAlpha * Math.max(0, tw) * 0.55;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx - s.r * 3.2, sy);
          ctx.lineTo(sx + s.r * 3.2, sy);
          ctx.moveTo(sx, sy - s.r * 3.2);
          ctx.lineTo(sx, sy + s.r * 3.2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      this.drawAmbientMotes(ctx, w, h, sector, camX, camY, time);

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
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, n.rx * 0.62, 0, Math.PI * 2);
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

      // Major grid lines every 960px
      const majorSize = gridSize * 4;
      const mxStart = Math.max(0, Math.floor(viewLeft / majorSize) * majorSize);
      const myStart = Math.max(0, Math.floor(viewTop / majorSize) * majorSize);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = mxStart; x <= Math.min(C.WORLD.width, viewRight + majorSize); x += majorSize) {
        ctx.moveTo(x, Math.max(0, viewTop));
        ctx.lineTo(x, Math.min(C.WORLD.height, viewBottom));
      }
      for (let y = myStart; y <= Math.min(C.WORLD.height, viewBottom + majorSize); y += majorSize) {
        ctx.moveTo(Math.max(0, viewLeft), y);
        ctx.lineTo(Math.min(C.WORLD.width, viewRight), y);
      }
      ctx.stroke();

      // Navigation crosshair ticks at major intersections
      ctx.strokeStyle = pal.border;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = mxStart; x <= Math.min(C.WORLD.width, viewRight + majorSize); x += majorSize) {
        for (let y = myStart; y <= Math.min(C.WORLD.height, viewBottom + majorSize); y += majorSize) {
          if (x < viewLeft - 20 || x > viewRight + 20 || y < viewTop - 20 || y > viewBottom + 20) continue;
          ctx.moveTo(x - 7, y);
          ctx.lineTo(x + 7, y);
          ctx.moveTo(x, y - 7);
          ctx.lineTo(x, y + 7);
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, C.WORLD.width - 4, C.WORLD.height - 4);

      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45;
      ctx.strokeRect(10, 10, C.WORLD.width - 20, C.WORLD.height - 20);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3;
      const bracket = 86;
      const edge = 14;
      ctx.beginPath();
      ctx.moveTo(edge + bracket, edge); ctx.lineTo(edge, edge); ctx.lineTo(edge, edge + bracket);
      ctx.moveTo(C.WORLD.width - edge - bracket, edge); ctx.lineTo(C.WORLD.width - edge, edge); ctx.lineTo(C.WORLD.width - edge, edge + bracket);
      ctx.moveTo(edge, C.WORLD.height - edge - bracket); ctx.lineTo(edge, C.WORLD.height - edge); ctx.lineTo(edge + bracket, C.WORLD.height - edge);
      ctx.moveTo(C.WORLD.width - edge, C.WORLD.height - edge - bracket); ctx.lineTo(C.WORLD.width - edge, C.WORLD.height - edge); ctx.lineTo(C.WORLD.width - edge - bracket, C.WORLD.height - edge);
      ctx.stroke();
      ctx.globalAlpha = 1;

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
        const sz = ore.type.id === "solarite" ? 9.5 : ore.type.id === "nova" ? 8.5 : 6.8;
        const cy = ore.y + bob;

        const aura = 0.55 + 0.25 * Math.sin(time * 4 + ore.phase);
        ctx.fillStyle = withAlpha(ore.type.glow, 0.12 * aura);
        ctx.beginPath();
        ctx.arc(ore.x, cy, sz * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha(ore.type.glow, 0.2 * aura);
        ctx.beginPath();
        ctx.arc(ore.x, cy, sz * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(ore.x, cy);
        ctx.rotate(Math.PI / 4 + Math.sin(time * 1.6 + ore.phase) * 0.25);
        ctx.lineJoin = "round";
        let pts;
        if (ore.type.id === "gold") {
          pts = [[0, -sz * 1.05], [sz * 0.72, -sz * 0.62], [sz * 0.95, 0], [sz * 0.62, sz * 0.72], [0, sz * 1.02], [-sz * 0.66, sz * 0.68], [-sz * 0.96, 0], [-sz * 0.7, -sz * 0.64]];
        } else if (ore.type.id === "cyan") {
          pts = [[0, -sz * 1.28], [sz * 0.62, -sz * 0.36], [sz * 0.52, sz * 0.62], [0, sz * 1.16], [-sz * 0.52, sz * 0.62], [-sz * 0.62, -sz * 0.36]];
        } else if (ore.type.id === "nova") {
          pts = [[0, -sz * 1.3], [sz * 0.86, 0], [0, sz * 1.3], [-sz * 0.86, 0]];
        } else {
          pts = [[0, -sz * 1.22], [sz * 0.66, -sz * 0.66], [sz * 1.22, 0], [sz * 0.66, sz * 0.66], [0, sz * 1.22], [-sz * 0.66, sz * 0.66], [-sz * 1.22, 0], [-sz * 0.66, -sz * 0.66]];
        }
        ctx.fillStyle = ore.type.color;
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = 1.2;
        tracePoly(ctx, pts);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        tracePoly(ctx, [[0, -sz * 0.98], [sz * 0.52, 0], [0, sz * 0.9], [-sz * 0.52, 0]]);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 252, 230, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 0.9);
        ctx.lineTo(0, sz * 0.85);
        ctx.moveTo(-sz * 0.48, 0);
        ctx.lineTo(sz * 0.48, 0);
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.beginPath();
        ctx.arc(-sz * 0.28, -sz * 0.42, Math.max(1, sz * 0.13), 0, Math.PI * 2);
        ctx.fill();

        const spark = 0.35 + 0.5 * Math.abs(Math.sin(time * 2.6 + ore.phase));
        ctx.strokeStyle = withAlpha("#fffbe6", spark * 0.8);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sz * 0.56, -sz * 1.16);
        ctx.lineTo(sz * 0.56, -sz * 0.62);
        ctx.moveTo(sz * 0.29, -sz * 0.89);
        ctx.lineTo(sz * 0.83, -sz * 0.89);
        ctx.stroke();
        ctx.restore();

        if (ore.magnetized) {
          ctx.save();
          ctx.strokeStyle = ore.type.color;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(ore.x, cy);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const box of state.cargoBoxes) {
        if (box.x < viewLeft - 36 || box.x > viewRight + 36 || box.y < viewTop - 36 || box.y > viewBottom + 36) continue;
        const bob = Math.sin(time * 3.8 + box.phase) * 3;
        const alpha = box.life < 6 ? Math.max(0.25, box.life / 6) : 1;
        const cy = box.y + bob;
        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.fillStyle = "rgba(255, 196, 77, 0.08)";
        ctx.beginPath();
        ctx.arc(box.x, cy, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 196, 77, 0.14)";
        ctx.beginPath();
        ctx.arc(box.x, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(box.x, cy);
        ctx.fillStyle = "rgba(2, 6, 14, 0.3)";
        ctx.beginPath();
        ctx.ellipse(1.5, 10.5, 12, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const cg = ctx.createLinearGradient(0, -8, 0, 8);
        cg.addColorStop(0, "#c98a36");
        cg.addColorStop(0.5, "#8a5a20");
        cg.addColorStop(1, "#4c2f12");
        ctx.fillStyle = cg;
        ctx.strokeStyle = "#ffe39a";
        ctx.lineWidth = 1.5;
        ctx.fillRect(-10, -8, 20, 16);
        ctx.strokeRect(-10, -8, 20, 16);
        ctx.strokeStyle = "rgba(48, 26, 8, 0.72)";
        ctx.lineWidth = 1;
        ctx.strokeRect(-7.6, -5.8, 15.2, 11.6);
        ctx.fillStyle = "#ffd66b";
        ctx.fillRect(-10, -2, 20, 3);
        ctx.fillRect(-2, -8, 4, 16);
        ctx.fillStyle = "rgba(48, 26, 8, 0.55)";
        ctx.fillRect(-10, 1, 20, 0.8);
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        tracePoly(ctx, [[-10, -8], [-2.5, -8], [-10, 1.4]]);
        ctx.fill();
        ctx.fillStyle = "#fff0bd";
        for (const rv of [[-8.4, -6.4], [8.4, -6.4], [-8.4, 6.4], [8.4, 6.4]]) {
          ctx.beginPath();
          ctx.arc(rv[0], rv[1], 1.05, 0, Math.PI * 2);
          ctx.fill();
        }
        const blink = 0.3 + 0.7 * Math.abs(Math.sin(time * 4.2 + box.phase));
        ctx.fillStyle = withAlpha("#ff7b5c", 0.28 * blink);
        ctx.beginPath();
        ctx.arc(0, -9.2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha("#ffd7a8", 0.25 + 0.75 * blink);
        ctx.beginPath();
        ctx.arc(0, -9.2, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (box.magnetized) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 224, 130, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(box.x, cy);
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
          const inv = state.invulnTimer > 0;
          const a = inv ? 0.35 + Math.sin(time * 12) * 0.18 : state.player.shieldFlash * 0.65;
          const col = inv ? "104, 240, 255" : "148, 126, 255";
          const r = state.stats.ship.radius + 14;
          const aa = Math.max(0, a);
          ctx.save();
          ctx.translate(state.player.x, state.player.y);
          ctx.strokeStyle = `rgba(${col}, ${aa * 0.24})`;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          const sg = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
          sg.addColorStop(0, `rgba(${col}, ${aa * 0.06})`);
          sg.addColorStop(0.72, `rgba(${col}, ${aa * 0.22})`);
          sg.addColorStop(1, `rgba(${col}, ${aa * 0.34})`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${col}, ${aa * 0.85})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.rotate(time * 1.8);
          ctx.strokeStyle = `rgba(255, 255, 255, ${aa * 0.7})`;
          ctx.lineWidth = 1.6;
          for (let q = 0; q < 3; q++) {
            const qa = (q * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(0, 0, r - 2.2, qa, qa + 0.72);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      for (const b of state.beams) {
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.lineCap = "round";
        if (b.siphon) {
          ctx.globalAlpha = alpha * 0.22;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 4.4;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.1;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = state.time * 120;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 4.2;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.66;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.6;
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

          ctx.globalAlpha = alpha * 0.8;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x1, b.y1, b.width * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const r of state.rockets) {
        const flicker = 0.82 + Math.sin(time * 42 + r.x * 0.1) * 0.18;
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle + Math.PI / 2);

        const fg = ctx.createLinearGradient(0, 6, 0, 27 * flicker);
        fg.addColorStop(0, "rgba(255, 246, 206, 0.95)");
        fg.addColorStop(0.34, "rgba(255, 178, 66, 0.8)");
        fg.addColorStop(0.74, "rgba(255, 92, 40, 0.34)");
        fg.addColorStop(1, "rgba(255, 60, 20, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-3.4, 5.8);
        ctx.quadraticCurveTo(-2.5, 14 * flicker, 0, 26 * flicker);
        ctx.quadraticCurveTo(2.5, 14 * flicker, 3.4, 5.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(255, 184, 56, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff8a3d";
        tracePoly(ctx, [[-3.2, 2.6], [-5.8, 7], [-3.4, 6.1]]);
        ctx.fill();
        tracePoly(ctx, [[3.2, 2.6], [5.8, 7], [3.4, 6.1]]);
        ctx.fill();

        const rg = ctx.createLinearGradient(-4, 0, 4, 0);
        rg.addColorStop(0, "#ffb86b");
        rg.addColorStop(0.45, "#fff1c4");
        rg.addColorStop(1, "#ff9a4d");
        ctx.fillStyle = rg;
        ctx.strokeStyle = "#fff6d6";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -10.6);
        ctx.lineTo(3.6, 4);
        ctx.lineTo(2.6, 7);
        ctx.lineTo(-2.6, 7);
        ctx.lineTo(-3.6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff5d5d";
        tracePoly(ctx, [[0, -10.6], [1.9, -4.2], [-1.9, -4.2]]);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        tracePoly(ctx, [[0, -9.2], [1.1, -5], [-1.1, -5]]);
        ctx.fill();
        ctx.restore();
      }

      for (const sw of state.shockwaves) {
        const t = 1 - sw.life / sw.maxLife;
        const sr = sw.r0 + (sw.r1 - sw.r0) * t;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.26);
        ctx.lineWidth = 8 * (1 - t) + 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.55);
        ctx.lineWidth = Math.max(0.8, (1 - t) * 1.3);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of state.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        const pr = pt.size * (0.4 + 0.6 * a);
        if (pr > 2.2) {
          ctx.globalAlpha = a * 0.22;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2);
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

      // Subtle screen-space vignette for depth
      const vg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.38,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vg.addColorStop(0, "rgba(0, 0, 0, 0)");
      vg.addColorStop(0.72, "rgba(2, 6, 16, 0.16)");
      vg.addColorStop(1, "rgba(1, 4, 12, 0.44)");
      ctx.save();
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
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
      const pal = sector.palette;
      ctx.clearRect(0, 0, w, h);

      // Deep-space map background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 4, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, pal.bgCenter);
      bg.addColorStop(0.6, pal.bgMid);
      bg.addColorStop(1, pal.bgEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Faint nebula footprints
      const sx = w / C.WORLD.width;
      const sy = h / C.WORLD.height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      for (const n of pal.nebulae) {
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(n.x * sx, n.y * sy, n.rx * sx, n.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tactical grid
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        ctx.moveTo((w * i) / 4, 0);
        ctx.lineTo((w * i) / 4, h);
        ctx.moveTo(0, (h * i) / 4);
        ctx.lineTo(w, (h * i) / 4);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(180, 232, 255, 0.12)";
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Safe zone + base icon
      if (sector.hasBase) {
        const bxs = C.WORLD.baseX * sx;
        const bys = C.WORLD.baseY * sy;
        const br = Math.max(9, C.WORLD.safeRadius * sx);
        const pulse = 0.7 + 0.3 * Math.abs(Math.sin(state.time * 2));
        ctx.fillStyle = "rgba(56, 226, 255, 0.12)";
        ctx.strokeStyle = "rgba(86, 232, 255, " + (0.55 * pulse).toFixed(3) + ")";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(bxs, bys, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#9ff3ff";
        ctx.beginPath();
        ctx.arc(bxs, bys, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(160, 244, 255, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bxs, bys, 4.6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Asteroid field
      ctx.save();
      ctx.fillStyle = pal.rockStroke;
      ctx.globalAlpha = 0.55;
      for (const a of sector.asteroids) {
        ctx.beginPath();
        ctx.arc(a.x * sx, a.y * sy, Math.max(1.1, a.radius * sx), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Ore scatter
      if (state.ores && state.ores.length) {
        ctx.save();
        for (const ore of state.ores) {
          ctx.fillStyle = ore.type.color;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.arc(ore.x * sx, ore.y * sy, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Cargo crates
      const cratePulse = 0.65 + 0.35 * Math.abs(Math.sin(state.time * 3.4));
      ctx.save();
      ctx.fillStyle = "#ffd66b";
      ctx.globalAlpha = cratePulse;
      for (const b of state.cargoBoxes) {
        ctx.fillRect(b.x * sx - 1.3, b.y * sy - 1.3, 2.6, 2.6);
      }
      ctx.restore();

      // Hostiles
      for (const e of state.enemies) {
        const ex = e.x * sx;
        const ey = e.y * sy;
        const isLocked = state.target === e;
        const isBig = e.type.id === "archon" || e.type.id === "overlord" || e.type.id === "lancer";
        if (isBig) {
          const sz = e.type.id === "archon" ? 2.4 : e.type.id === "overlord" ? 2.0 : 1.8;
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = isLocked ? "#ffffff" : e.type.color;
          ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = isLocked ? "#ffffff" : e.type.color;
          ctx.beginPath();
          ctx.arc(ex, ey, isLocked ? 2.9 : 2, 0, Math.PI * 2);
          ctx.fill();
        }
        if (isLocked) {
          const lr = 5.4 + Math.sin(state.time * 6) * 0.7;
          ctx.strokeStyle = "#ff5c77";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ex, ey, lr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Jump gates
      ctx.font = "800 8px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      for (const gate of sector.gates) {
        const gx = gate.x * sx;
        const gy = gate.y * sy;
        ctx.fillStyle = withAlpha(gate.color, 0.24);
        ctx.beginPath();
        ctx.arc(gx, gy, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.fillStyle = gate.color;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.6, 0, Math.PI * 2);
        ctx.fill();
        const ly = gy < 20 ? gy + 15 : gy - 9;
        ctx.fillStyle = "rgba(4, 12, 22, 0.72)";
        ctx.fillRect(gx - 12.5, ly - 7, 25, 10);
        ctx.fillStyle = gate.color;
        ctx.fillText(gate.targetSector, gx, ly + 1.5);
      }

      // Camera viewport
      const vx = state.camX * sx;
      const vy = state.camY * sy;
      const vw = viewW * sx;
      const vh = viewH * sy;
      ctx.fillStyle = "rgba(190, 244, 255, 0.06)";
      ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeStyle = "rgba(216, 248, 255, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(vx, vy, vw, vh);

      // Destination marker
      if (state.dest) {
        const dx = state.dest.x * sx;
        const dy = state.dest.y * sy;
        const dp = 0.5 + 0.5 * Math.sin(state.time * 6);
        ctx.strokeStyle = "rgba(94, 236, 255, " + (0.35 + dp * 0.45).toFixed(3) + ")";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2 + dp * 2.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#38e2ff";
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player blip
      const plx = state.player.x * sx;
      const ply = state.player.y * sy;
      ctx.fillStyle = "rgba(100, 236, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(plx, ply, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(plx, ply);
      ctx.rotate(state.player.angle + Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(40, 170, 220, 0.9)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3.4, 3.4);
      ctx.lineTo(0, 1.6);
      ctx.lineTo(-3.4, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Map frame, corner brackets and sector tag
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(0.7, 0.7, w - 1.4, h - 1.4);
      ctx.strokeStyle = "rgba(210, 246, 255, 0.55)";
      ctx.lineWidth = 1.2;
      const cb = 9;
      const eo = 3.5;
      ctx.beginPath();
      ctx.moveTo(eo, eo + cb); ctx.lineTo(eo, eo); ctx.lineTo(eo + cb, eo);
      ctx.moveTo(w - eo - cb, eo); ctx.lineTo(w - eo, eo); ctx.lineTo(w - eo, eo + cb);
      ctx.moveTo(eo, h - eo - cb); ctx.lineTo(eo, h - eo); ctx.lineTo(eo + cb, h - eo);
      ctx.moveTo(w - eo - cb, h - eo); ctx.lineTo(w - eo, h - eo); ctx.lineTo(w - eo, h - eo - cb);
      ctx.stroke();

      ctx.font = "800 8px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(4, 12, 22, 0.68)";
      ctx.fillRect(5, h - 16, 27, 11);
      ctx.fillStyle = "rgba(188, 240, 255, 0.85)";
      ctx.fillText(sector.id, 8, h - 8);
      ctx.textAlign = "center";
    }
  }

  NS.Renderer = new Renderer();
})(window);
