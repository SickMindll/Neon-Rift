(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Storage = NS.Storage;
  const Audio = NS.Audio;
  const Renderer = NS.Renderer;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rand(lo, hi) {
    return lo + Math.random() * (hi - lo);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function angleDiff(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
  }

  class OrbitGame {
    constructor(canvas, minimapCanvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.minimapCanvas = minimapCanvas;
      this.miniCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
      this.cb = callbacks || {};

      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = 1;

      const loaded = Storage.load();
      this.hasExistingSave = loaded.hasExisting;
      const s = loaded.data;

      this.state = {
        mode: "title", // "title" | "playing"
        paused: false,
        time: 0,
        sectorId: s.sectorId || C.WORLD.defaultSectorId,
        camX: C.WORLD.baseX - this.viewW / 2,
        camY: C.WORLD.baseY - this.viewH / 2,
        credits: s.credits,
        xp: s.xp,
        kills: s.kills,
        level: C.getLevelInfo(s.xp).level,
        activeShipId: s.activeShipId,
        ownedShipIds: s.ownedShipIds.slice(),
        activeAmmoId: s.activeAmmoId || C.DEFAULT_AMMO_ID,
        ammo: Object.assign({ x2: 0, x3: 0, sab: 0 }, s.ammo),
        upgrades: Object.assign({}, s.upgrades),
        missions: Missions.normalize(s.missions),
        career: Achievements.normalizeStats(s.stats),
        achievements: Achievements.normalizeState(s.achievements),
        settings: Object.assign({}, s.settings),
        stats: C.computeShipStats(s.activeShipId, s.upgrades),
        player: {
          x: s.player.x,
          y: s.player.y,
          vx: 0,
          vy: 0,
          angle: -Math.PI / 2,
          hull: s.player.hull,
          shield: s.player.shield,
          dead: false,
          hitFlash: 0,
          shieldFlash: 0
        },
        inSafeZone: false,
        inCombat: false,
        activeGate: null,
        warpFlash: 0,
        warpColor: null,
        lastDamageAt: -99,
        lastCombatAt: -99,
        dest: null,
        target: null,
        firing: false,
        fireClock: 0,
        boostTimer: 0,
        boostCooldown: 0,
        rocketCooldown: 0,
        invulnTimer: 0,
        respawnTimer: 0,
        aim: { active: false, angle: -Math.PI / 2, candidate: null },
        enemies: [],
        ores: [],
        cargoBoxes: [],
        beams: [],
        telegraphs: [],
        rockets: [],
        particles: [],
        shockwaves: [],
        floaters: []
      };

      Audio.setEnabled(this.state.settings.audio);
      Achievements.markSector(this.state.career, this.state.sectorId);
      Achievements.syncAnnounced(this.state.achievements, this.getAchievementEntries());

      this.input = {
        joyX: 0,
        joyY: 0,
        keys: {}
      };

      this.npcSerial = 0;
      this.rafId = null;
      this.lastFrame = 0;
      this.uiTimer = 0;
      this.saveTimer = 0;
      this.miniTimer = 0;
      this.lastSavedX = s.player.x;
      this.lastSavedY = s.player.y;
      this.cycleIndex = 0;
      this.sectorEpoch = 0;
      this.prevGateId = null;

      this.populateSector(this.state.sectorId);
      this.resize();
      if (this.state.player.hull <= 0) {
        this.state.sectorId = C.WORLD.defaultSectorId;
        this.populateSector(this.state.sectorId);
        this.state.player.hull = this.state.stats.maxHull;
        this.state.player.shield = this.state.stats.maxShield;
        this.state.player.x = C.WORLD.baseX;
        this.state.player.y = C.WORLD.baseY + 95;
      }
      this.snapCamera();
    }

    getCurrentSector() {
      return C.getSector(this.state.sectorId);
    }

    haptic(ms) {
      if (!this.state.settings.haptics) return;
      try {
        if (global.OrbitNative && typeof global.OrbitNative.vibrate === "function") {
          global.OrbitNative.vibrate(ms);
        } else if (navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (_err) {}
    }

    resize() {
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.viewW = Math.max(320, global.innerWidth);
      this.viewH = Math.max(240, global.innerHeight);
      this.canvas.width = Math.round(this.viewW * this.dpr);
      this.canvas.height = Math.round(this.viewH * this.dpr);
      this.canvas.style.width = this.viewW + "px";
      this.canvas.style.height = this.viewH + "px";
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    snapCamera() {
      this.state.camX = clamp(this.state.player.x - this.viewW / 2, 0, Math.max(0, C.WORLD.width - this.viewW));
      this.state.camY = clamp(this.state.player.y - this.viewH / 2, 0, Math.max(0, C.WORLD.height - this.viewH));
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastFrame = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    launch() {
      Audio.unlock();
      Audio.uiClick();
      this.state.mode = "playing";
      this.state.paused = false;
      this.snapCamera();
      const sector = this.getCurrentSector();
      this.notifyHud();
      this.toast(`SECTOR ${sector.id} · ${sector.name.toUpperCase()}`, "cyan");
    }

    setPaused(flag) {
      this.state.paused = !!flag;
      if (flag) {
        this.input.keys = {};
        this.input.joyX = 0;
        this.input.joyY = 0;
        this.saveNow();
      }
      this.notifyHud();
    }

    toast(text, tone) {
      if (this.cb.onToast) this.cb.onToast(text, tone || "cyan");
    }

    chooseWeightedOre(sector) {
      const weights = sector.oreWeights;
      const entries = Object.entries(weights);
      const total = entries.reduce((sum, pair) => sum + pair[1], 0);
      let roll = Math.random() * total;
      for (const [id, w] of entries) {
        roll -= w;
        if (roll <= 0) return id;
      }
      return "gold";
    }

    spawnPointInBand(sector, minR, maxR, awayFromPlayer) {
      for (let i = 0; i < 32; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = rand(minR, maxR);
        const x = clamp(C.WORLD.baseX + Math.cos(a) * r, 120, C.WORLD.width - 120);
        const y = clamp(C.WORLD.baseY + Math.sin(a) * r, 120, C.WORLD.height - 120);
        if (sector.hasBase && dist(x, y, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 90) continue;
        let nearGate = false;
        for (const g of sector.gates) {
          if (dist(x, y, g.x, g.y) < C.WORLD.gateRadius + 160) {
            nearGate = true;
            break;
          }
        }
        if (nearGate) continue;
        if (awayFromPlayer && dist(x, y, this.state.player.x, this.state.player.y) < 520) continue;
        return { x, y };
      }
      return { x: C.WORLD.baseX + 520, y: C.WORLD.baseY + 520 };
    }

    spawnNpc(typeId, awayFromPlayer) {
      const sector = this.getCurrentSector();
      const t = C.NPC_TYPES[typeId];
      if (!t) return null;
      const minB = sector.hasBase ? t.minBand : Math.min(t.minBand, 260);
      const pos = this.spawnPointInBand(sector, minB, t.maxBand, awayFromPlayer);
      const dest = this.spawnPointInBand(sector, minB, t.maxBand, false);
      const npc = {
        id: ++this.npcSerial,
        type: t,
        x: pos.x,
        y: pos.y,
        tx: dest.x,
        ty: dest.y,
        angle: rand(0, Math.PI * 2),
        hull: t.hull,
        maxHull: t.hull,
        shield: t.shield,
        maxShield: t.shield,
        fireClock: rand(0.6, t.fireRate),
        lastHit: -99,
        hitFlash: 0,
        strafeDir: Math.random() < 0.5 ? -1 : 1
      };
      if (t.boss) {
        npc.isBoss = true;
        npc.phase = 1;
        npc.phaseFlash = 0;
        npc.salvoClock = rand(4.6, 6.6);
        npc.summonClock = rand(6.5, 9.5);
        npc.fireClock = rand(1.4, 2.2);
      }
      this.state.enemies.push(npc);
      if (t.boss && this.state.mode === "playing") {
        this.toast(`WARNING · ${t.name.toUpperCase()} SIGNATURE DETECTED`, "danger");
        this.haptic(55);
      }
      return npc;
    }

    spawnOre(kind, nearX, nearY) {
      const sector = this.getCurrentSector();
      const id = kind || this.chooseWeightedOre(sector);
      const type = C.ORE_TYPES[id] || C.ORE_TYPES.gold;
      let x, y;
      if (nearX !== undefined && nearY !== undefined) {
        const a = rand(0, Math.PI * 2);
        const r = rand(24, 62);
        x = clamp(nearX + Math.cos(a) * r, 90, C.WORLD.width - 90);
        y = clamp(nearY + Math.sin(a) * r, 90, C.WORLD.height - 90);
      } else {
        const p = this.spawnPointInBand(sector, sector.hasBase ? 400 : 120, 2180, false);
        x = p.x;
        y = p.y;
      }
      this.state.ores.push({ x, y, type, phase: rand(0, Math.PI * 2), magnetized: false });
    }

    spawnCargo(x, y, credits, xp, bonusAmmo) {
      if (this.state.cargoBoxes.length >= 36) {
        this.state.cargoBoxes.shift();
      }
      this.state.cargoBoxes.push({
        x: clamp(x, 90, C.WORLD.width - 90),
        y: clamp(y, 90, C.WORLD.height - 90),
        credits,
        xp,
        bonusAmmo: bonusAmmo || null,
        phase: rand(0, Math.PI * 2),
        life: 45,
        magnetized: false
      });
    }

    populateSector(sectorId) {
      this.sectorEpoch += 1;
      const sector = C.getSector(sectorId);
      this.state.enemies.length = 0;
      this.state.ores.length = 0;
      this.state.cargoBoxes.length = 0;
      this.state.beams.length = 0;
      this.state.telegraphs.length = 0;
      this.state.rockets.length = 0;
      this.state.particles.length = 0;
      this.state.shockwaves.length = 0;
      this.state.floaters.length = 0;
      this.state.target = null;
      this.state.firing = false;
      this.state.dest = null;
      this.state.activeGate = null;
      this.prevGateId = null;

      for (const [id, count] of Object.entries(sector.spawnCounts)) {
        for (let i = 0; i < count; i++) {
          this.spawnNpc(id, false);
        }
      }

      if (sector.hasBase) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.spawnOre(i % 2 === 0 ? "gold" : "cyan", C.WORLD.baseX + Math.cos(a) * 410, C.WORLD.baseY + Math.sin(a) * 410);
        }
      }
      for (let i = 0; i < sector.oreCount; i++) {
        this.spawnOre();
      }
    }

    jumpToSector(gate) {
      if (!gate || this.state.player.dead) return false;
      const nextSector = C.getSector(gate.targetSector);
      this.state.sectorId = nextSector.id;
      this.populateSector(nextSector.id);
      this.state.player.x = gate.spawnX;
      this.state.player.y = gate.spawnY;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.invulnTimer = 3.0;
      this.state.warpFlash = 1.0;
      this.state.warpColor = gate.color;
      this.lastSavedX = gate.spawnX;
      this.lastSavedY = gate.spawnY;
      this.snapCamera();
      this.emitShockwave(gate.spawnX, gate.spawnY, 16, 120, gate.color, 0.55);
      Audio.jumpWarp();
      this.haptic(45);
      const dangerSector = nextSector.threat === "HIGH" || nextSector.threat === "EXTREME";
      this.toast(`SECTOR ${nextSector.id} · ${nextSector.name.toUpperCase()}`, dangerSector ? "danger" : "cyan");
      Achievements.recordJump(this.state.career, nextSector.id);
      this.trackMissionEvent({ type: "jump", to: nextSector.id });
      this.refreshAchievements();
      this.saveNow();
      this.notifyHud();
      return true;
    }

    triggerActiveGate() {
      if (!this.state.activeGate || this.state.player.dead) return false;
      return this.jumpToSector(this.state.activeGate);
    }

    emitParticles(x, y, count, color, speedMin, speedMax, life, size) {
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(speedMin, speedMax);
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: rand(size * 0.6, size * 1.3),
          life: rand(life * 0.6, life),
          maxLife: life
        });
      }
    }

    emitShockwave(x, y, r0, r1, color, life) {
      this.state.shockwaves.push({ x, y, r0, r1, color, life, maxLife: life });
    }

    emitFloater(x, y, text, color) {
      this.state.floaters.push({
        x: x + rand(-12, 12),
        y: y + rand(-10, 4),
        vy: -36,
        text,
        color,
        life: 0.95,
        maxLife: 0.95
      });
    }

    addRewards(credits, xp) {
      this.state.credits += credits;
      this.state.xp += xp;
      Achievements.recordEarned(this.state.career, credits, xp);
      const info = C.getLevelInfo(this.state.xp);
      if (info.level > this.state.level) {
        this.state.level = info.level;
        this.state.player.hull = Math.min(this.state.stats.maxHull, this.state.player.hull + this.state.stats.maxHull * 0.35);
        this.state.player.shield = this.state.stats.maxShield;
        this.emitShockwave(this.state.player.x, this.state.player.y, 14, 96, "#ffe285", 0.6);
        Audio.levelUp();
        this.haptic(60);
        this.toast(`LEVEL ${info.level} · ${info.rank.toUpperCase()}`, "gold");
      }
      this.saveNow();
    }

    triggerMissionReadyFx() {
      Audio.missionReady();
      this.haptic(34);
    }

    trackMissionEvent(event) {
      const res = Missions.applyEvent(this.state.missions, event);
      if (!res.changed) return res;
      if (res.completed.length) {
        for (const done of res.completed) {
          this.toast(`CONTRACT READY · ${done.mission.title.toUpperCase()}`, "gold");
        }
        this.triggerMissionReadyFx();
      }
      this.saveNow();
      this.notifyHud();
      return res;
    }

    claimMission(trackId) {
      const res = Missions.claim(this.state.missions, trackId);
      if (!res.ok) {
        Audio.error();
        return res;
      }
      Achievements.recordMissionClaimed(this.state.career);
      const rw = res.rewards || {};
      let ammoText = "";
      if (rw.ammo && C.AMMO_TYPES[rw.ammo.id]) {
        const aid = rw.ammo.id;
        this.state.ammo[aid] = Math.min(999999, (this.state.ammo[aid] || 0) + rw.ammo.qty);
        ammoText = ` · +${rw.ammo.qty} ${C.AMMO_TYPES[aid].label}`;
      }
      Audio.missionClaim();
      this.haptic(40);
      this.toast(`CONTRACT CLAIMED · +${Math.floor(rw.credits || 0).toLocaleString("en-US")} CR${ammoText}`, "gold");
      this.addRewards(rw.credits || 0, rw.xp || 0);
      if (res.nextMission) {
        this.toast(`NEW CONTRACT · ${res.nextMission.title.toUpperCase()}`, "cyan");
      } else if (res.trackComplete) {
        this.toast(`${res.track.name.toUpperCase()} TRACK COMPLETE`, "gold");
      }
      this.refreshAchievements();
      this.notifyHud();
      return {
        ok: true,
        message: res.nextMission
          ? `${res.mission.title} claimed! New contract: ${res.nextMission.title}.`
          : `${res.mission.title} claimed! ${res.track.name} track complete.`,
        mission: res.mission,
        rewards: rw,
        nextMission: res.nextMission,
        trackComplete: res.trackComplete
      };
    }

    trackMission(missionId) {
      if (!Missions.trackMission(this.state.missions, missionId)) {
        Audio.error();
        return { ok: false, message: "That contract is no longer active." };
      }
      Audio.uiClick();
      this.haptic(12);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: "Contract pinned to the HUD tracker." };
    }

    getAchievementContext() {
      return {
        level: C.getLevelInfo(this.state.xp).level,
        ownedShipIds: this.state.ownedShipIds,
        upgrades: this.state.upgrades
      };
    }

    getAchievementEntries() {
      return Achievements.list(this.state.achievements, this.state.career, this.getAchievementContext());
    }

    getAchievementSummary() {
      return Achievements.getSummary(this.getAchievementEntries());
    }

    refreshAchievements() {
      const entries = this.getAchievementEntries();
      const newly = Achievements.announce(this.state.achievements, entries);
      if (newly.length) {
        for (const def of newly) {
          this.toast(`ACHIEVEMENT READY · ${def.name.toUpperCase()}`, "gold");
        }
        Audio.achievementReady();
        this.haptic(32);
        this.saveNow();
        this.notifyHud();
      }
      return newly;
    }

    claimAchievement(id) {
      const res = Achievements.claim(this.state.achievements, id, this.state.career, this.getAchievementContext());
      if (!res.ok) {
        Audio.error();
        return res;
      }
      const rw = res.rewards || {};
      let ammoText = "";
      if (rw.ammo && C.AMMO_TYPES[rw.ammo.id]) {
        const aid = rw.ammo.id;
        this.state.ammo[aid] = Math.min(999999, (this.state.ammo[aid] || 0) + rw.ammo.qty);
        ammoText = ` · +${rw.ammo.qty} ${C.AMMO_TYPES[aid].label}`;
      }
      Audio.achievementClaim();
      this.haptic(42);
      this.toast(`ACHIEVEMENT CLAIMED · ${res.achievement.name.toUpperCase()}`, "gold");
      this.addRewards(rw.credits || 0, rw.xp || 0);
      if (res.titleUnlocked) {
        this.toast(`TITLE UNLOCKED · ${res.titleUnlocked}${res.titleEquipped ? " · EQUIPPED" : ""}`, "cyan");
      }
      this.refreshAchievements();
      this.saveNow();
      this.notifyHud();
      let message = `${res.achievement.name} reward claimed!`;
      if (ammoText) message += ammoText;
      if (res.titleUnlocked) {
        message += res.titleEquipped
          ? ` Title unlocked and equipped: ${res.titleUnlocked}.`
          : ` Title unlocked: ${res.titleUnlocked}.`;
      }
      return {
        ok: true,
        id,
        achievement: res.achievement,
        rewards: rw,
        titleUnlocked: res.titleUnlocked,
        titleEquipped: res.titleEquipped,
        message
      };
    }

    selectTitle(title) {
      const res = Achievements.selectTitle(this.state.achievements, title);
      if (!res.ok) {
        Audio.error();
        return res;
      }
      if (!res.unchanged) {
        Audio.uiClick();
        this.haptic(12);
        this.saveNow();
        this.notifyHud();
      }
      return res;
    }

    lockTarget(enemy, autoFire) {
      if (this.state.player.dead || !enemy) return;
      this.state.target = enemy;
      if (autoFire) this.state.firing = true;
      Audio.lockTarget();
      this.haptic(18);
      this.notifyHud();
    }

    clearTarget() {
      this.state.target = null;
      this.state.firing = false;
      this.notifyHud();
    }

    lockNearestOrCycle() {
      if (this.state.player.dead) return;
      const px = this.state.player.x;
      const py = this.state.player.y;
      const candidates = this.state.enemies
        .filter((e) => dist(px, py, e.x, e.y) <= C.WORLD.lockRange)
        .sort((a, b) => dist(px, py, a.x, a.y) - dist(px, py, b.x, b.y));
      if (!candidates.length) {
        Audio.error();
        this.toast("NO HOSTILES IN RANGE", "danger");
        return;
      }
      if (!this.state.target || !candidates.includes(this.state.target)) {
        this.cycleIndex = 0;
        this.lockTarget(candidates[0], true);
        return;
      }
      this.cycleIndex = (candidates.indexOf(this.state.target) + 1) % candidates.length;
      this.lockTarget(candidates[this.cycleIndex], true);
    }

    toggleFire() {
      if (this.state.player.dead) return;
      if (!this.state.target) {
        this.lockNearestOrCycle();
        return;
      }
      this.state.firing = !this.state.firing;
      Audio.uiClick();
      this.haptic(15);
      this.notifyHud();
    }

    triggerBoost() {
      if (this.state.player.dead || this.state.boostCooldown > 0) return;
      this.state.boostTimer = C.WORLD.boostDuration;
      this.state.boostCooldown = this.state.stats.boostCooldown;
      this.emitShockwave(this.state.player.x, this.state.player.y, 8, 52, "#38e2ff", 0.35);
      Audio.boost();
      this.haptic(25);
      this.toast("AFTERBURNER ENGAGED", "cyan");
      this.notifyHud();
    }

    triggerRocket() {
      if (this.state.player.dead || this.state.rocketCooldown > 0) return;
      const target = this.state.target;
      if (!target) {
        this.lockNearestOrCycle();
        if (!this.state.target) return;
      }
      const locked = this.state.target;
      if (dist(this.state.player.x, this.state.player.y, locked.x, locked.y) > C.WORLD.rocketRange) {
        Audio.error();
        this.toast("TARGET OUT OF ROCKET RANGE", "danger");
        return;
      }
      this.state.rocketCooldown = C.WORLD.rocketCooldown;
      this.state.rockets.push({
        x: this.state.player.x,
        y: this.state.player.y,
        angle: this.state.player.angle,
        speed: 470,
        target: locked,
        damage: this.state.stats.rocketDamage,
        life: 3.0
      });
      this.state.lastCombatAt = this.state.time;
      Achievements.recordRocket(this.state.career);
      Audio.rocketLaunch();
      this.haptic(30);
      this.refreshAchievements();
      this.notifyHud();
    }

    returnToBase() {
      if (this.state.player.dead) return;
      const changedSector = this.state.sectorId !== C.WORLD.defaultSectorId;
      if (changedSector) {
        this.state.sectorId = C.WORLD.defaultSectorId;
        this.populateSector(this.state.sectorId);
        this.state.warpFlash = 0.85;
        this.state.warpColor = "#38e2ff";
      }
      this.state.player.x = C.WORLD.baseX;
      this.state.player.y = C.WORLD.baseY + 95;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.dest = null;
      this.clearTarget();
      this.state.invulnTimer = 2.0;
      this.snapCamera();
      this.emitShockwave(this.state.player.x, this.state.player.y, 12, 74, "#38e2ff", 0.45);
      Audio.jumpWarp();
      this.toast("WARPED TO SECTOR A-1 BASE", "cyan");
      this.saveNow();
      this.notifyHud();
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: clamp(clientX - rect.left + this.state.camX, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: clamp(clientY - rect.top + this.state.camY, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding)
      };
    }

    handleCanvasTap(clientX, clientY) {
      if (this.state.mode !== "playing" || this.state.paused || this.state.player.dead) return;
      const wp = this.screenToWorld(clientX, clientY);

      // Tapping an active jump gate jumps immediately; tapping a distant one flies to it.
      const sector = this.getCurrentSector();
      for (const gate of sector.gates) {
        if (dist(wp.x, wp.y, gate.x, gate.y) <= C.WORLD.gateRadius + 16) {
          if (this.state.activeGate === gate) {
            this.jumpToSector(gate);
            return;
          }
          this.state.dest = { x: gate.x, y: gate.y };
          Audio.uiClick();
          this.toast(`COURSE SET -> ${gate.targetSector}`, "cyan");
          return;
        }
      }

      let closest = null;
      let bestD = 44;
      for (const e of this.state.enemies) {
        const d = dist(wp.x, wp.y, e.x, e.y) - e.type.radius;
        if (d < bestD) {
          bestD = d;
          closest = e;
        }
      }
      if (closest) {
        this.lockTarget(closest, true);
        return;
      }
      this.state.dest = wp;
      Audio.uiClick();
    }

    handleMinimapTap(normX, normY) {
      if (this.state.mode !== "playing" || this.state.paused || this.state.player.dead) return;
      this.state.dest = {
        x: clamp(normX * C.WORLD.width, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: clamp(normY * C.WORLD.height, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding)
      };
      Audio.uiClick();
    }

    updateAimCandidate() {
      let best = null;
      let bestAng = Infinity;
      let bestRange = Infinity;
      for (const e of this.state.enemies) {
        const d = dist(this.state.player.x, this.state.player.y, e.x, e.y);
        if (d > C.WORLD.aimConeRange) continue;
        const a = Math.abs(angleDiff(Math.atan2(e.y - this.state.player.y, e.x - this.state.player.x), this.state.aim.angle));
        if (a <= C.WORLD.aimConeHalfAngle && (a < bestAng - 0.01 || (Math.abs(a - bestAng) <= 0.01 && d < bestRange))) {
          best = e;
          bestAng = a;
          bestRange = d;
        }
      }
      this.state.aim.candidate = best;
      return best;
    }

    getAmmoCount(ammoId) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def) return 0;
      if (def.unlimited) return Infinity;
      return Math.max(0, Math.floor(this.state.ammo[ammoId] || 0));
    }

    selectAmmo(ammoId) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def) return false;
      if (!def.unlimited && this.getAmmoCount(ammoId) <= 0) {
        Audio.error();
        this.toast(`OUT OF ${def.label} · BUY IN HANGAR`, "danger");
        return false;
      }
      if (this.state.activeAmmoId === ammoId) return true;
      this.state.activeAmmoId = ammoId;
      Audio.ammoSwitch();
      this.haptic(10);
      this.saveNow();
      this.notifyHud();
      return true;
    }

    buyAmmo(ammoId, isBulk) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def || def.unlimited) return { ok: false, message: "Standard ammo is unlimited." };
      const qty = isBulk ? def.packQty * def.bulkPacks : def.packQty;
      const cost = isBulk ? def.bulkCost : def.packCost;
      if (this.state.credits < cost) {
        Audio.error();
        return { ok: false, message: `Need ${(cost - this.state.credits).toLocaleString("en-US")} more CR.` };
      }
      this.state.credits -= cost;
      this.state.ammo[ammoId] = Math.min(999999, (this.state.ammo[ammoId] || 0) + qty);
      Audio.purchase();
      this.haptic(24);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: `Bought +${qty.toLocaleString("en-US")} ${def.label} ammo.` };
    }

    firePlayerLaser() {
      const target = this.state.target;
      if (!target || this.state.player.dead) return;
      const d = dist(this.state.player.x, this.state.player.y, target.x, target.y);
      if (d > C.WORLD.laserRange) return;

      let ammo = C.AMMO_TYPES[this.state.activeAmmoId] || C.AMMO_TYPES[C.DEFAULT_AMMO_ID];
      if (!ammo.unlimited) {
        const left = this.getAmmoCount(ammo.id);
        if (left <= 0) {
          const prevLabel = ammo.label;
          this.state.activeAmmoId = C.DEFAULT_AMMO_ID;
          ammo = C.AMMO_TYPES[C.DEFAULT_AMMO_ID];
          this.toast(`${prevLabel} DEPLETED · SWITCHED TO x1`, "danger");
        } else {
          this.state.ammo[ammo.id] = left - 1;
        }
      }

      this.state.lastCombatAt = this.state.time;
      const ship = this.state.stats.ship;
      const ang = Math.atan2(target.y - this.state.player.y, target.x - this.state.player.x);
      this.state.player.angle = ang;

      const perpX = -Math.sin(ang);
      const perpY = Math.cos(ang);
      const offsets = ship.id === "titan" ? [-12, 0, 12] : [-8, 8];
      for (const off of offsets) {
        this.state.beams.push({
          x1: this.state.player.x + perpX * off + Math.cos(ang) * 14,
          y1: this.state.player.y + perpY * off + Math.sin(ang) * 14,
          x2: target.x + rand(-4, 4),
          y2: target.y + rand(-4, 4),
          color: ammo.color,
          width: ammo.beamWidth + (ship.id === "titan" ? 0.5 : 0),
          life: 0.14,
          maxLife: 0.14
        });
      }

      const baseDmg = this.state.stats.laserDamage * rand(0.92, 1.09);
      if (ammo.shieldDrain) {
        if (target.shield > 0) {
          const power = Math.round(baseDmg * ammo.multiplier);
          const drained = Math.min(target.shield, power);
          target.shield -= drained;
          target.lastHit = this.state.time;
          target.hitFlash = 0.1;
          const gain = Math.round(drained * ammo.drainRatio);
          this.state.player.shield = Math.min(this.state.stats.maxShield, this.state.player.shield + gain);
          this.state.player.shieldFlash = 0.2;
          this.state.beams.push({
            x1: target.x,
            y1: target.y,
            x2: this.state.player.x,
            y2: this.state.player.y,
            color: ammo.color,
            width: 2.0,
            siphon: true,
            life: 0.24,
            maxLife: 0.24
          });
          this.emitParticles(target.x, target.y, 6, ammo.color, 40, 125, 0.34, 2.6);
          this.emitFloater(target.x, target.y - target.type.radius, `-${Math.round(drained)} SHD`, ammo.color);
          if (gain > 0) {
            this.emitFloater(this.state.player.x, this.state.player.y - 26, `+${gain} SHD`, "#c4a8ff");
          }
        } else {
          // Small hull bleed when enemy shield is already depleted so firing stays responsive.
          const bleed = Math.max(4, Math.round(baseDmg * 0.5));
          this.applyDamageToEnemy(target, bleed, false, ammo.color);
        }
      } else {
        const dmg = Math.round(baseDmg * ammo.multiplier);
        this.applyDamageToEnemy(target, dmg, false, ammo.color);
      }

      if (!ammo.unlimited && this.state.ammo[ammo.id] <= 0) {
        const depletedLabel = ammo.label;
        this.state.activeAmmoId = C.DEFAULT_AMMO_ID;
        this.toast(`${depletedLabel} DEPLETED · SWITCHED TO x1`, "danger");
      }

      Audio.playerLaser(ammo.id);
    }

    applyDamageToEnemy(e, rawDmg, isRocket, beamColor) {
      e.lastHit = this.state.time;
      e.hitFlash = 0.1;
      let dmg = Math.max(1, Math.round(rawDmg));
      if (e.isBoss) {
        if ((e.phase || 1) <= 1) dmg = Math.max(1, Math.round(dmg * 0.8));
        else if (e.phase === 2) dmg = Math.max(1, Math.round(dmg * 1.15));
      }
      let remain = dmg;
      const shieldAbsorb = Math.min(e.shield, remain * (isRocket ? 0.65 : 1));
      e.shield -= shieldAbsorb;
      remain -= shieldAbsorb;
      if (remain > 0) e.hull = Math.max(0, e.hull - remain);

      const fxColor = isRocket ? "#ffb84a" : beamColor || "#7ff0ff";
      this.emitParticles(e.x, e.y, isRocket ? 14 : 5, fxColor, 40, isRocket ? 180 : 120, 0.32, isRocket ? 3.5 : 2.4);
      this.emitFloater(e.x, e.y - e.type.radius, `-${dmg}`, isBoss ? (e.phase >= 2 ? "#ffd166" : "#9ffbe6") : isRocket ? "#ffd66b" : fxColor);

      if (e.isBoss && e.hull > 0) {
        this.updateBossPhase(e);
      }
      if (e.hull <= 0) {
        this.destroyEnemy(e);
      }
    }

    updateBossPhase(e) {
      const ratio = e.maxHull > 0 ? e.hull / e.maxHull : 1;
      const nextPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
      if (nextPhase <= (e.phase || 1)) return;
      e.phase = nextPhase;
      e.phaseFlash = 0.6;
      const label = nextPhase === 2 ? "CORE EXPOSED" : "SHARD STORM";
      this.emitShockwave(e.x, e.y, 24, nextPhase === 2 ? 210 : 260, nextPhase === 2 ? "#ffcf66" : "#ff7b5c", 0.9);
      this.emitParticles(e.x, e.y, nextPhase === 2 ? 36 : 52, "#9ffbe6", 60, 320, 0.95, 4.4);
      this.emitParticles(e.x, e.y, 24, nextPhase === 2 ? "#ffd166" : "#ff8a5c", 50, 260, 0.85, 3.8);
      Audio.explosion(true);
      this.haptic(75);
      this.toast(`SHARD WARDEN · PHASE ${nextPhase} · ${label}`, "danger");
      if (nextPhase === 2) {
        e.shield = 0;
        e.salvoClock = Math.min(e.salvoClock, 1.6);
      } else {
        e.shield = 0;
        e.salvoClock = Math.min(e.salvoClock, 1.1);
        e.summonClock = Math.min(e.summonClock, 1.6);
        this.spawnWardenAdds(e, 3);
      }
      this.notifyHud();
    }

    spawnWardenAdds(e, count) {
      const sector = this.getCurrentSector();
      if (!sector || sector.id !== "A-4") return;
      const room = Math.max(0, 16 - this.state.enemies.length);
      const total = Math.min(count, room);
      for (let i = 0; i < total; i++) {
        const typeId = i % 2 === 0 ? "viperion" : "sentinel";
        const t = C.NPC_TYPES[typeId];
        if (!t) continue;
        const a = rand(0, Math.PI * 2);
        const r = rand(80, 140);
        const x = clamp(e.x + Math.cos(a) * r, 90, C.WORLD.width - 90);
        const y = clamp(e.y + Math.sin(a) * r, 90, C.WORLD.height - 90);
        this.state.enemies.push({
          id: ++this.npcSerial,
          type: t,
          x,
          y,
          tx: e.x,
          ty: e.y,
          angle: a,
          hull: Math.round(t.hull * 0.7),
          maxHull: Math.round(t.hull * 0.7),
          shield: Math.round(t.shield * 0.7),
          maxShield: Math.round(t.shield * 0.7),
          fireClock: rand(0.8, 1.6),
          lastHit: -99,
          hitFlash: 0,
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          shardling: true
        });
      }
      this.emitParticles(e.x, e.y, 26, "#9ffbe6", 70, 280, 0.75, 3.6);
      this.emitShockwave(e.x, e.y, 18, 150, "#7ef7d4", 0.6);
      this.toast("SHARD WARDEN · SHARDS SPLIT", "danger");
    }

    fireWardenBossAttack(e, p) {
      const phase = e.phase || 1;
      e.fireClock = phase >= 3 ? 1.6 : phase === 2 ? 2.0 : e.type.fireRate;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const px = -dy / d;
      const py = dx / d;
      const sides = phase === 1 ? [0] : phase === 2 ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5];
      const spacing = phase >= 3 ? 34 : 28;
      for (const side of sides) {
        const tx = p.x + px * side * spacing;
        const ty = p.y + py * side * spacing;
        this.state.beams.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          color: phase >= 3 ? "#ff8a5c" : e.type.color,
          width: side === 0 ? 3.8 : 2.2,
          life: 0.16,
          maxLife: 0.16
        });
      }
      Audio.enemyLaser();
      this.damagePlayer(e.type.damage + (phase >= 2 ? 4 : 0) + (phase >= 3 ? 2 : 0));
    }

    queueWardenSalvo(e, p, phase) {
      const baseAngle = Math.atan2(p.y - e.y, p.x - e.x);
      const range = 760;
      const offsets = phase >= 3 ? [-0.22, 0, 0.22] : phase === 2 ? [-0.1, 0.1] : [0];
      for (const off of offsets) {
        const a = baseAngle + off;
        this.state.telegraphs.push({
          x1: e.x,
          y1: e.y,
          x2: e.x + Math.cos(a) * range,
          y2: e.y + Math.sin(a) * range,
          width: phase >= 3 ? 5.0 : phase === 2 ? 5.6 : 5.2,
          color: phase >= 3 ? "#ff8a5c" : phase === 2 ? "#ffd166" : "#7ef7d4",
          life: 0.95,
          maxLife: 0.95,
          damage: phase >= 3 ? 20 : phase === 2 ? 26 : 18
        });
      }
      this.emitFloater(e.x, e.y - e.type.radius - 16, "RAIL SALVO CHARGING", phase >= 2 ? "#ffd166" : "#9ffbe6");
      Audio.gateReady();
    }

    resolveWardenRail(tg) {
      const p = this.state.player;
      if (!p || p.dead) return;
      const vx = tg.x2 - tg.x1;
      const vy = tg.y2 - tg.y1;
      const len2 = vx * vx + vy * vy;
      if (len2 <= 0.0001) return;
      const t = clamp(((p.x - tg.x1) * vx + (p.y - tg.y1) * vy) / len2, 0, 1);
      const cx = tg.x1 + vx * t;
      const cy = tg.y1 + vy * t;
      const d = dist(p.x, p.y, cx, cy);
      const radius = Math.max(18, (tg.width || 5) * 3.2 + this.state.stats.ship.radius * 0.5);
      this.emitParticles(cx, cy, 8, tg.color, 30, 140, 0.35, 2.8);
      if (d <= radius) {
        this.emitShockwave(p.x, p.y, 8, 56, tg.color, 0.35);
        this.damagePlayer(tg.damage || 18);
      }
    }

    destroyEnemy(e) {
      const idx = this.state.enemies.indexOf(e);
      if (idx === -1) return;
      this.state.enemies.splice(idx, 1);
      if (this.state.target === e) {
        this.state.target = null;
        this.state.firing = false;
      }

      const sector = this.getCurrentSector();
      const mult = sector.rewardMult;
      const isBoss = !!e.isBoss;
      const large = isBoss || e.type.id === "sentinel" || e.type.id === "overlord" || e.type.id === "archon" || e.type.id === "lancer";
      if (isBoss) {
        this.emitParticles(e.x, e.y, 78, e.type.color, 50, 430, 1.3, 6.4);
        this.emitParticles(e.x, e.y, 36, "#fff0a8", 50, 320, 0.85, 4.2);
        this.emitParticles(e.x, e.y, 28, "#ff9a66", 40, 280, 0.9, 3.8);
        this.emitShockwave(e.x, e.y, 18, 330, "#9ffbe6", 0.95);
        this.emitShockwave(e.x, e.y, 8, 220, "#ffd166", 0.75);
      } else {
        this.emitParticles(e.x, e.y, large ? 36 : 20, e.type.color, 40, large ? 260 : 180, large ? 0.9 : 0.6, large ? 4.8 : 3.2);
        this.emitParticles(e.x, e.y, 12, "#fff0a8", 30, 140, 0.45, 3);
        this.emitShockwave(e.x, e.y, 10, e.type.radius * 3.2, e.type.color, 0.55);
      }

      Audio.explosion(large);
      this.haptic(isBoss ? 120 : large ? 58 : 28);

      const cr = Math.round(e.type.credits * mult);
      const xp = Math.round(e.type.xp * mult);
      this.state.kills += 1;
      Achievements.recordKill(this.state.career, e.type.id);
      this.addRewards(cr, xp);
      this.toast(isBoss ? `${e.type.name.toUpperCase()} SHATTERED · +${cr} CR · +${xp} XP` : `${e.type.name.toUpperCase()} +${cr} CR · +${xp} XP`, "gold");
      this.trackMissionEvent({ type: "kill", enemy: e.type.id, sector: this.state.sectorId });
      this.refreshAchievements();

      const dropCr = Math.round(cr * rand(0.35, 0.62));
      const dropXp = Math.round(xp * rand(0.2, 0.38));
      let bonusAmmo = null;
      if (e.type.id === "warden") {
        bonusAmmo = { id: "sab", qty: 110 };
      } else if (e.type.id === "archon") {
        bonusAmmo = { id: "x3", qty: 55 };
      } else if (e.type.id === "lancer") {
        bonusAmmo = { id: "x3", qty: 22 };
      } else if (e.type.id === "overlord") {
        bonusAmmo = { id: Math.random() < 0.55 ? "x3" : "sab", qty: 28 };
      } else if (e.type.id === "sentinel" || e.type.id === "viperion") {
        bonusAmmo = { id: Math.random() < 0.5 ? "x2" : "sab", qty: 22 };
      } else if (e.type.id === "corsair" && Math.random() < 0.55) {
        bonusAmmo = { id: "x2", qty: 18 };
      } else if (e.type.id === "skimmer" && Math.random() < 0.35) {
        bonusAmmo = { id: "x2", qty: 12 };
      }
      this.spawnCargo(e.x + rand(-24, 24), e.y + rand(-24, 24), dropCr, dropXp, bonusAmmo);
      if (isBoss) {
        this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.45), Math.round(xp * 0.3), { id: "x3", qty: 70 });
        this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.3), Math.round(xp * 0.2), { id: "sab", qty: 45 });
      }

      if (e.type.id === "warden") {
        for (let i = 0; i < 2; i++) this.spawnOre("solarite", e.x, e.y);
        for (let i = 0; i < 2; i++) this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "lancer") {
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "overlord") {
        this.spawnOre("nova", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "archon") {
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      }

      // Guard respawn timer by sectorEpoch so changing sectors never leaks cross-sector spawns.
      const epoch = this.sectorEpoch;
      const typeId = e.type.id;
      if (isBoss) {
        setTimeout(() => {
          if (this.sectorEpoch !== epoch) return;
          if (this.state.sectorId !== "A-4") return;
          if (this.state.enemies.some((n) => n.isBoss)) return;
          const boss = this.spawnNpc("warden", true);
          if (boss && this.state.mode === "playing") {
            this.toast("SHARD WARDEN REFORMED · PHASE 1", "danger");
            this.haptic(50);
          }
        }, 12000);
      } else {
        const targetCount = sector.spawnCounts[typeId] || 0;
        setTimeout(() => {
          if (this.sectorEpoch !== epoch) return;
          if (this.state.enemies.filter((n) => n.type.id === typeId).length < targetCount) {
            this.spawnNpc(typeId, true);
          }
        }, 3400);
      }
      this.notifyHud();
    }

    damagePlayer(amount) {
      if (this.state.player.dead || this.state.invulnTimer > 0 || this.state.inSafeZone) return;
      this.state.lastDamageAt = this.state.time;
      this.state.lastCombatAt = this.state.time;

      let remain = amount;
      const absorbed = Math.min(this.state.player.shield, remain);
      this.state.player.shield -= absorbed;
      remain -= absorbed;
      if (absorbed > 0) this.state.player.shieldFlash = 0.28;
      if (remain > 0) {
        this.state.player.hull = Math.max(0, this.state.player.hull - remain);
        this.state.player.hitFlash = 0.14;
        this.emitFloater(this.state.player.x, this.state.player.y - 26, `-${Math.round(remain)}`, "#ff7b94");
      }

      if (this.state.player.hull <= 0) {
        this.state.player.dead = true;
        this.state.player.vx = 0;
        this.state.player.vy = 0;
        this.state.dest = null;
        this.clearTarget();
        this.state.respawnTimer = C.WORLD.respawnSeconds;
        this.emitParticles(this.state.player.x, this.state.player.y, 40, "#38e2ff", 50, 260, 0.9, 4.2);
        this.emitParticles(this.state.player.x, this.state.player.y, 24, "#ff9e58", 40, 220, 0.75, 3.6);
        this.emitShockwave(this.state.player.x, this.state.player.y, 12, 110, "#ff5c77", 0.65);
        Audio.explosion(true);
        this.haptic(90);
        Achievements.recordDeath(this.state.career);
        this.saveNow();
        this.notifyHud();
      }
    }

    respawnPlayer() {
      this.state.player.dead = false;
      this.state.sectorId = C.WORLD.defaultSectorId;
      this.populateSector(this.state.sectorId);
      this.state.player.x = C.WORLD.baseX;
      this.state.player.y = C.WORLD.baseY + 95;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.player.hull = this.state.stats.maxHull;
      this.state.player.shield = this.state.stats.maxShield;
      this.state.invulnTimer = C.WORLD.invulnSeconds;
      this.state.warpFlash = 0.7;
      this.state.warpColor = "#38e2ff";
      this.state.lastDamageAt = this.state.time - 10;
      this.state.lastCombatAt = this.state.time - 10;
      this.snapCamera();
      this.emitShockwave(this.state.player.x, this.state.player.y, 14, 90, "#38e2ff", 0.55);
      Audio.respawn();
      this.toast("SHIP RECOVERED AT A-1 BASE", "cyan");
      this.saveNow();
      this.notifyHud();
    }

    buyShip(shipId) {
      const ship = C.SHIPS[shipId];
      if (!ship) return { ok: false, message: "Ship unavailable." };
      if (this.state.ownedShipIds.includes(shipId)) return { ok: false, message: `${ship.name} is already in your fleet.` };
      if (this.state.credits < ship.price) {
        Audio.error();
        return { ok: false, message: `Need ${(ship.price - this.state.credits).toLocaleString("en-US")} more CR for ${ship.name}.` };
      }
      this.state.credits -= ship.price;
      this.state.ownedShipIds.push(shipId);
      Achievements.recordShipBought(this.state.career);
      Audio.purchase();
      this.haptic(30);
      this.saveNow();
      this.refreshAchievements();
      this.notifyHud();
      return { ok: true, message: `${ship.name} acquired! Tap EQUIP to fly it.` };
    }

    equipShip(shipId) {
      if (!this.state.ownedShipIds.includes(shipId)) return { ok: false, message: "Purchase this ship first." };
      if (this.state.activeShipId === shipId) return { ok: true, message: `${C.SHIPS[shipId].name} is active.` };
      const hullRatio = clamp(this.state.player.hull / this.state.stats.maxHull, 0.1, 1);
      const shieldRatio = clamp(this.state.player.shield / this.state.stats.maxShield, 0, 1);
      this.state.activeShipId = shipId;
      this.state.stats = C.computeShipStats(shipId, this.state.upgrades);
      this.state.player.hull = Math.round(this.state.stats.maxHull * hullRatio);
      this.state.player.shield = Math.round(this.state.stats.maxShield * shieldRatio);
      Audio.purchase();
      this.haptic(20);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: `${this.state.stats.ship.name} equipped.` };
    }

    buyUpgrade(upgradeId) {
      const def = C.UPGRADES[upgradeId];
      if (!def) return { ok: false, message: "Upgrade unavailable." };
      const cur = this.state.upgrades[upgradeId] || 0;
      if (cur >= def.maxLevel) return { ok: false, message: `${def.name} is at max level.` };
      const cost = C.getUpgradeCost(upgradeId, cur);
      if (this.state.credits < cost) {
        Audio.error();
        return { ok: false, message: `Need ${(cost - this.state.credits).toLocaleString("en-US")} more CR.` };
      }
      this.state.credits -= cost;
      this.state.upgrades[upgradeId] = cur + 1;
      Achievements.recordUpgradeBought(this.state.career);

      const hullRatio = clamp(this.state.player.hull / this.state.stats.maxHull, 0, 1);
      const shieldRatio = clamp(this.state.player.shield / this.state.stats.maxShield, 0, 1);
      this.state.stats = C.computeShipStats(this.state.activeShipId, this.state.upgrades);
      this.state.player.hull = Math.min(this.state.stats.maxHull, Math.round(this.state.stats.maxHull * Math.max(hullRatio, upgradeId === "hull" ? 1 : hullRatio)));
      this.state.player.shield = Math.min(this.state.stats.maxShield, Math.round(this.state.stats.maxShield * Math.max(shieldRatio, upgradeId === "shield" ? 1 : shieldRatio)));

      Audio.purchase();
      this.haptic(28);
      this.saveNow();
      this.refreshAchievements();
      this.notifyHud();
      return { ok: true, message: `${def.name} upgraded to LVL ${cur + 1}!` };
    }

    toggleAudio() {
      this.state.settings.audio = !this.state.settings.audio;
      Audio.setEnabled(this.state.settings.audio);
      if (this.state.settings.audio) Audio.uiClick();
      this.saveNow();
      this.notifyHud();
      return this.state.settings.audio;
    }

    toggleHaptics() {
      this.state.settings.haptics = !this.state.settings.haptics;
      if (this.state.settings.haptics) this.haptic(18);
      this.saveNow();
      return this.state.settings.haptics;
    }

    resolveAsteroidPush(sector, ent, radius) {
      for (const a of sector.asteroids) {
        const dx = ent.x - a.x;
        const dy = ent.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + radius;
        if (d < minD && d > 0.001) {
          const push = minD - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
        }
      }
    }

    update(dt) {
      this.state.time += dt;
      const sector = this.getCurrentSector();

      if (this.state.mode === "title") {
        const orbit = this.state.time * 0.14;
        const anchorX = sector.hasBase ? C.WORLD.baseX : this.state.player.x;
        const anchorY = sector.hasBase ? C.WORLD.baseY : this.state.player.y;
        const tx = anchorX + Math.cos(orbit) * 140;
        const ty = anchorY + Math.sin(orbit) * 90;
        this.state.camX = clamp(tx - this.viewW / 2, 0, Math.max(0, C.WORLD.width - this.viewW));
        this.state.camY = clamp(ty - this.viewH / 2, 0, Math.max(0, C.WORLD.height - this.viewH));
        if (sector.hasBase) {
          this.state.player.x = C.WORLD.baseX + Math.cos(orbit * 1.6) * 135;
          this.state.player.y = C.WORLD.baseY + Math.sin(orbit * 1.6) * 135;
          this.state.player.angle = orbit * 1.6 + Math.PI / 2;
        }
        this.state.player.vx = 100;
        this.state.player.vy = 0;
        return;
      }

      if (this.state.paused) return;

      Achievements.addPlaySeconds(this.state.career, dt);

      const s = this.state;
      const p = s.player;

      s.boostTimer = Math.max(0, s.boostTimer - dt);
      s.boostCooldown = Math.max(0, s.boostCooldown - dt);
      s.rocketCooldown = Math.max(0, s.rocketCooldown - dt);
      s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      s.warpFlash = Math.max(0, s.warpFlash - dt * 1.9);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.shieldFlash = Math.max(0, p.shieldFlash - dt);

      if (p.dead) {
        s.respawnTimer = Math.max(0, s.respawnTimer - dt);
        if (s.respawnTimer <= 0) this.respawnPlayer();
      }

      s.inSafeZone = sector.hasBase && dist(p.x, p.y, C.WORLD.baseX, C.WORLD.baseY) <= C.WORLD.safeRadius;
      s.inCombat = !s.inSafeZone && s.time - s.lastCombatAt < 5.0;

      // Detect active jump gate proximity
      let nearGate = null;
      if (!p.dead) {
        for (const gate of sector.gates) {
          if (dist(p.x, p.y, gate.x, gate.y) <= C.WORLD.gateRadius) {
            nearGate = gate;
            break;
          }
        }
      }
      s.activeGate = nearGate;
      const nextGateId = nearGate ? nearGate.id : null;
      if (nextGateId && nextGateId !== this.prevGateId) {
        Audio.gateReady();
        this.haptic(15);
      }
      this.prevGateId = nextGateId;

      if (!p.dead) {
        const k = this.input.keys;
        let ix = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + this.input.joyX;
        let iy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0) + this.input.joyY;
        const mag = Math.hypot(ix, iy);
        if (mag > 0.08) {
          ix /= Math.max(1, mag);
          iy /= Math.max(1, mag);
          s.dest = null;
        } else if (s.dest) {
          const dx = s.dest.x - p.x;
          const dy = s.dest.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 16) {
            s.dest = null;
            ix = 0;
            iy = 0;
          } else {
            ix = dx / d;
            iy = dy / d;
          }
        } else if (s.target && s.firing) {
          const d = dist(p.x, p.y, s.target.x, s.target.y);
          if (d > C.WORLD.laserRange * 0.8) {
            ix = (s.target.x - p.x) / d;
            iy = (s.target.y - p.y) / d;
          } else {
            ix = 0;
            iy = 0;
          }
        } else {
          ix = 0;
          iy = 0;
        }

        const speedMult = s.boostTimer > 0 ? C.WORLD.boostSpeedMult : 1.0;
        const maxSp = s.stats.speed * speedMult;
        const blend = 1 - Math.exp(-8.5 * dt);
        p.vx += (ix * maxSp - p.vx) * blend;
        p.vy += (iy * maxSp - p.vy) * blend;

        p.x = clamp(p.x + p.vx * dt, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding);
        p.y = clamp(p.y + p.vy * dt, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding);
        this.resolveAsteroidPush(sector, p, s.stats.ship.radius);

        if (Math.hypot(p.vx, p.vy) > 16) {
          const desiredAngle = Math.atan2(p.vy, p.vx);
          p.angle += angleDiff(desiredAngle, p.angle) * Math.min(1, dt * 11);
        }

        if (s.boostTimer > 0 && Math.random() < 0.7) {
          this.state.particles.push({
            x: p.x - Math.cos(p.angle) * 20 + rand(-5, 5),
            y: p.y - Math.sin(p.angle) * 20 + rand(-5, 5),
            vx: -p.vx * 0.15 + rand(-20, 20),
            vy: -p.vy * 0.15 + rand(-20, 20),
            color: "#ffe285",
            size: rand(2.2, 4.0),
            life: 0.28,
            maxLife: 0.28
          });
        }
      }

      if (!p.dead) {
        if (s.inSafeZone) {
          p.hull = Math.min(s.stats.maxHull, p.hull + s.stats.maxHull * 0.18 * dt);
          p.shield = Math.min(s.stats.maxShield, p.shield + s.stats.maxShield * 0.28 * dt);
        } else if (!s.inCombat) {
          if (s.time - s.lastDamageAt >= 3.0) {
            p.shield = Math.min(s.stats.maxShield, p.shield + 7.5 * s.stats.shieldRegenMult * dt);
          }
          if (s.time - s.lastDamageAt >= 6.0) {
            p.hull = Math.min(s.stats.maxHull, p.hull + 3.2 * dt);
          }
        }
      }

      if (s.target) {
        const d = dist(p.x, p.y, s.target.x, s.target.y);
        if (d > C.WORLD.lockRange || !s.enemies.includes(s.target)) {
          this.clearTarget();
        } else if (s.firing && !p.dead && d <= C.WORLD.laserRange) {
          s.fireClock -= dt;
          if (s.fireClock <= 0) {
            s.fireClock = C.WORLD.fireInterval;
            this.firePlayerLaser();
          }
        }
      }

      if (s.aim.active) this.updateAimCandidate();

      for (const e of s.enemies) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.isBoss) e.phaseFlash = Math.max(0, (e.phaseFlash || 0) - dt);
        if (s.time - e.lastHit > 5.0 && e.shield < e.maxShield && !(e.isBoss && e.phase >= 2)) {
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * (e.isBoss ? 0.055 : 0.04) * dt);
        }
        e.fireClock -= dt;
        const dToP = dist(e.x, e.y, p.x, p.y);
        const aggro = !p.dead && !s.inSafeZone && s.invulnTimer <= 0 && dToP < e.type.aggression;

        let dx = 0;
        let dy = 0;
        if (aggro) {
          const toPX = p.x - e.x;
          const toPY = p.y - e.y;
          const n = Math.max(1, dToP);
          if (dToP > e.type.attackRange * 0.72) {
            dx = toPX / n;
            dy = toPY / n;
          } else {
            dx = (-toPY / n) * e.strafeDir * 0.65;
            dy = (toPX / n) * e.strafeDir * 0.65;
          }
          e.angle += angleDiff(Math.atan2(toPY, toPX), e.angle) * Math.min(1, dt * 6);

          if (dToP <= e.type.attackRange && e.fireClock <= 0) {
            if (e.isBoss) {
              this.fireWardenBossAttack(e, p);
            } else {
              e.fireClock = e.type.fireRate;
              this.state.beams.push({
                x1: e.x,
                y1: e.y,
                x2: p.x + rand(-6, 6),
                y2: p.y + rand(-6, 6),
                color: e.type.color,
                width: e.type.id === "archon" ? 3.2 : e.type.id === "lancer" ? 3.0 : e.type.id === "overlord" ? 2.6 : 1.7,
                life: 0.14,
                maxLife: 0.14
              });
              Audio.enemyLaser();
              this.damagePlayer(e.type.damage);
            }
          }
          if (e.isBoss) {
            e.salvoClock = (e.salvoClock == null ? 4.6 : e.salvoClock) - dt;
            if (e.salvoClock <= 0) {
              const phase = e.phase || 1;
              e.salvoClock = phase >= 3 ? 4.6 : phase === 2 ? 6.0 : 8.5;
              this.queueWardenSalvo(e, p, phase);
            }
            if ((e.phase || 1) >= 3) {
              e.summonClock = (e.summonClock == null ? 7 : e.summonClock) - dt;
              if (e.summonClock <= 0) {
                e.summonClock = 9.5;
                this.spawnWardenAdds(e, 2);
              }
            }
          }
        } else {
          const dDest = dist(e.x, e.y, e.tx, e.ty);
          if (dDest < 42) {
            const minB = sector.hasBase ? e.type.minBand : Math.min(e.type.minBand, 260);
            const np = this.spawnPointInBand(sector, minB, e.type.maxBand, false);
            e.tx = np.x;
            e.ty = np.y;
          }
          const pdx = e.tx - e.x;
          const pdy = e.ty - e.y;
          const pn = Math.max(1, Math.hypot(pdx, pdy));
          dx = pdx / pn;
          dy = pdy / pn;
          e.angle += angleDiff(Math.atan2(dy, dx), e.angle) * Math.min(1, dt * 4);
        }

        const moveMult = e.isBoss ? ((e.phase || 1) >= 3 ? 1.3 : e.phase === 2 ? 1.14 : 0.92) : 1;
        e.x = clamp(e.x + dx * e.type.speed * moveMult * dt, 70, C.WORLD.width - 70);
        e.y = clamp(e.y + dy * e.type.speed * moveMult * dt, 70, C.WORLD.height - 70);

        if (sector.hasBase) {
          const dBase = dist(e.x, e.y, C.WORLD.baseX, C.WORLD.baseY);
          const minBase = C.WORLD.safeRadius + e.type.radius + 14;
          if (dBase < minBase && dBase > 0.001) {
            e.x = C.WORLD.baseX + ((e.x - C.WORLD.baseX) / dBase) * minBase;
            e.y = C.WORLD.baseY + ((e.y - C.WORLD.baseY) / dBase) * minBase;
          }
        }
        // Keep NPCs clear of Jump Gate pads so players aren't spawn-camped on entry.
        for (const gate of sector.gates) {
          const dg = dist(e.x, e.y, gate.x, gate.y);
          const minG = C.WORLD.gateRadius + e.type.radius + 40;
          if (dg < minG && dg > 0.001) {
            e.x = gate.x + ((e.x - gate.x) / dg) * minG;
            e.y = gate.y + ((e.y - gate.y) / dg) * minG;
          }
        }
        this.resolveAsteroidPush(sector, e, e.type.radius);
      }

      const epoch = this.sectorEpoch;
      for (let i = s.ores.length - 1; i >= 0; i--) {
        const ore = s.ores[i];
        const d = dist(p.x, p.y, ore.x, ore.y);
        ore.magnetized = !p.dead && d < C.WORLD.pickupMagnetRadius;
        if (ore.magnetized) {
          const pull = 280 * dt;
          ore.x += ((p.x - ore.x) / Math.max(1, d)) * pull;
          ore.y += ((p.y - ore.y) / Math.max(1, d)) * pull;
        }
        if (!p.dead && d < C.WORLD.pickupCollectRadius) {
          s.ores.splice(i, 1);
          if (ore.type.shieldRestore > 0) {
            p.shield = Math.min(s.stats.maxShield, p.shield + s.stats.maxShield * ore.type.shieldRestore);
            Audio.pickupEnergy();
            this.emitFloater(ore.x, ore.y, `+SHD +${ore.type.credits} CR`, ore.type.color);
          } else {
            Audio.pickupOre();
            this.emitFloater(ore.x, ore.y, `+${ore.type.credits} CR`, ore.type.color);
          }
          this.haptic(12);
          Achievements.recordOre(this.state.career, ore.type.id);
          this.trackMissionEvent({ type: "ore", ore: ore.type.id });
          this.addRewards(ore.type.credits, ore.type.xp);
          this.refreshAchievements();
          setTimeout(() => {
            if (this.sectorEpoch !== epoch) return;
            if (this.state.ores.length < sector.oreCount) this.spawnOre();
          }, 4500);
        }
      }

      for (let i = s.cargoBoxes.length - 1; i >= 0; i--) {
        const box = s.cargoBoxes[i];
        box.life -= dt;
        if (box.life <= 0) {
          s.cargoBoxes.splice(i, 1);
          continue;
        }
        const d = dist(p.x, p.y, box.x, box.y);
        box.magnetized = !p.dead && d < C.WORLD.pickupMagnetRadius + 12;
        if (box.magnetized) {
          const pull = 300 * dt;
          box.x += ((p.x - box.x) / Math.max(1, d)) * pull;
          box.y += ((p.y - box.y) / Math.max(1, d)) * pull;
        }
        if (!p.dead && d < C.WORLD.pickupCollectRadius + 6) {
          s.cargoBoxes.splice(i, 1);
          Audio.pickupCargo();
          this.haptic(16);
          let ammoNote = "";
          if (box.bonusAmmo && C.AMMO_TYPES[box.bonusAmmo.id]) {
            const aid = box.bonusAmmo.id;
            const aqty = box.bonusAmmo.qty;
            s.ammo[aid] = Math.min(999999, (s.ammo[aid] || 0) + aqty);
            ammoNote = ` · +${aqty} ${C.AMMO_TYPES[aid].label}`;
          }
          Achievements.recordCargo(this.state.career);
          this.trackMissionEvent({ type: "cargo" });
          this.addRewards(box.credits, box.xp);
          this.emitFloater(box.x, box.y, `+${box.credits} CR${ammoNote}`, "#ffe285");
          this.toast(`CARGO +${box.credits} CR · +${box.xp} XP${ammoNote}`, "gold");
          this.refreshAchievements();
        }
      }

      for (let i = s.rockets.length - 1; i >= 0; i--) {
        const r = s.rockets[i];
        r.life -= dt;
        if (r.life <= 0 || !r.target || !s.enemies.includes(r.target)) {
          s.rockets.splice(i, 1);
          continue;
        }
        const desired = Math.atan2(r.target.y - r.y, r.target.x - r.x);
        r.angle += angleDiff(desired, r.angle) * Math.min(1, dt * 8.5);
        r.x += Math.cos(r.angle) * r.speed * dt;
        r.y += Math.sin(r.angle) * r.speed * dt;
        s.particles.push({
          x: r.x - Math.cos(r.angle) * 8,
          y: r.y - Math.sin(r.angle) * 8,
          vx: rand(-18, 18),
          vy: rand(-18, 18),
          color: "#ffd166",
          size: 2.8,
          life: 0.25,
          maxLife: 0.25
        });
        if (dist(r.x, r.y, r.target.x, r.target.y) < r.target.type.radius + 14) {
          s.rockets.splice(i, 1);
          Audio.rocketHit();
          this.emitShockwave(r.x, r.y, 6, 48, "#ffb84a", 0.35);
          this.applyDamageToEnemy(r.target, Math.round(r.damage * rand(0.95, 1.12)), true);
        }
      }

      for (let i = s.telegraphs.length - 1; i >= 0; i--) {
        const tg = s.telegraphs[i];
        tg.life -= dt;
        if (tg.life <= 0) {
          s.telegraphs.splice(i, 1);
          s.beams.push({
            x1: tg.x1,
            y1: tg.y1,
            x2: tg.x2,
            y2: tg.y2,
            color: tg.color,
            width: tg.width,
            life: 0.24,
            maxLife: 0.24
          });
          this.resolveWardenRail(tg);
        }
      }
      for (let i = s.beams.length - 1; i >= 0; i--) {
        s.beams[i].life -= dt;
        if (s.beams[i].life <= 0) s.beams.splice(i, 1);
      }
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.2, dt);
        pt.vy *= Math.pow(0.2, dt);
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        s.shockwaves[i].life -= dt;
        if (s.shockwaves[i].life <= 0) s.shockwaves.splice(i, 1);
      }
      for (let i = s.floaters.length - 1; i >= 0; i--) {
        const ft = s.floaters[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) s.floaters.splice(i, 1);
      }

      const targetCamX = clamp(p.x - this.viewW / 2, 0, Math.max(0, C.WORLD.width - this.viewW));
      const targetCamY = clamp(p.y - this.viewH / 2, 0, Math.max(0, C.WORLD.height - this.viewH));
      const camBlend = 1 - Math.exp(-9 * dt);
      s.camX += (targetCamX - s.camX) * camBlend;
      s.camY += (targetCamY - s.camY) * camBlend;

      this.uiTimer += dt;
      if (this.uiTimer >= 0.08) {
        this.uiTimer = 0;
        this.notifyHud();
      }

      this.saveTimer += dt;
      if (this.saveTimer >= 5.0 || dist(p.x, p.y, this.lastSavedX, this.lastSavedY) > 260) {
        this.saveTimer = 0;
        this.lastSavedX = p.x;
        this.lastSavedY = p.y;
        this.saveNow();
      }
    }

    render() {
      Renderer.renderWorld(this.ctx, this.viewW, this.viewH, this.state);
      if (this.miniCtx && this.state.mode === "playing") {
        this.miniTimer += 1;
        if (this.miniTimer % 2 === 0) {
          Renderer.renderMinimap(
            this.miniCtx,
            this.minimapCanvas.width,
            this.minimapCanvas.height,
            this.state,
            this.viewW,
            this.viewH
          );
        }
      }
    }

    notifyHud() {
      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.state);
    }

    saveNow() {
      Storage.save({
        sectorId: this.state.sectorId,
        credits: this.state.credits,
        xp: this.state.xp,
        kills: this.state.kills,
        activeShipId: this.state.activeShipId,
        ownedShipIds: this.state.ownedShipIds,
        activeAmmoId: this.state.activeAmmoId,
        ammo: this.state.ammo,
        upgrades: this.state.upgrades,
        missions: this.state.missions,
        stats: this.state.career,
        achievements: this.state.achievements,
        player: {
          x: this.state.player.x,
          y: this.state.player.y,
          hull: this.state.player.dead ? 0 : this.state.player.hull,
          shield: this.state.player.dead ? 0 : this.state.player.shield
        },
        settings: this.state.settings
      });
    }
  }

  NS.OrbitGame = OrbitGame;
})(window);
