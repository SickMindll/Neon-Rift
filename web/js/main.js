(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Storage = NS.Storage;
  const Audio = NS.Audio;
  const Renderer = NS.Renderer;
  const OrbitGame = NS.OrbitGame;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  const $ = (id) => document.getElementById(id);

  const canvas = $("gameCanvas");
  const minimapCanvas = $("minimapCanvas");
  const titleOverlay = $("titleOverlay");
  const titleSaveChip = $("titleSaveChip");
  const launchBtn = $("launchBtn");
  const titleAudioBtn = $("titleAudioBtn");
  const hud = $("hud");

  const sectorBadge = $("sectorBadge");
  const shipNameBadge = $("shipNameBadge");
  const jumpGateBtn = $("jumpGateBtn");
  const hullText = $("hullText");
  const hullBar = $("hullBar");
  const shieldText = $("shieldText");
  const shieldBar = $("shieldBar");
  const creditsText = $("creditsText");
  const levelText = $("levelText");
  const rankText = $("rankText");
  const coordsText = $("coordsText");
  const xpBar = $("xpBar");
  const statusPill = $("statusPill");

  const missionTracker = $("missionTracker");
  const missionTrackLabel = $("missionTrackLabel");
  const missionTrackCount = $("missionTrackCount");
  const missionTrackTitle = $("missionTrackTitle");
  const missionTrackBar = $("missionTrackBar");
  const missionTrackObjective = $("missionTrackObjective");
  const missionTrackPct = $("missionTrackPct");

  const targetCard = $("targetCard");
  const targetDot = $("targetDot");
  const targetName = $("targetName");
  const targetDist = $("targetDist");
  const targetShieldBar = $("targetShieldBar");
  const targetHullBar = $("targetHullBar");
  const clearTargetBtn = $("clearTargetBtn");

  const hangarBtn = $("hangarBtn");
  const profileBtn = $("profileBtn");
  const profileReadyDot = $("profileReadyDot");
  const audioBtn = $("audioBtn");
  const menuBtn = $("menuBtn");
  const toastStack = $("toastStack");

  const joystick = $("joystick");
  const joystickKnob = $("joystickKnob");
  const lockBtn = $("lockBtn");
  const fireBtn = $("fireBtn");
  const boostBtn = $("boostBtn");
  const rocketBtn = $("rocketBtn");
  const boostCdArc = $("boostCdArc");
  const rocketCdArc = $("rocketCdArc");

  const recoveryOverlay = $("recoveryOverlay");
  const recoveryCount = $("recoveryCount");

  const hangarModal = $("hangarModal");
  const hangarBody = $("hangarBody");
  const closeHangarBtn = $("closeHangarBtn");
  const tabShips = $("tabShips");
  const tabUpgrades = $("tabUpgrades");
  const tabAmmo = $("tabAmmo");
  const hangarCredits = $("hangarCredits");
  const hangarMessage = $("hangarMessage");
  const hangarShipsView = $("hangarShipsView");
  const hangarUpgradesView = $("hangarUpgradesView");
  const hangarAmmoView = $("hangarAmmoView");
  const ammoStrip = $("ammoStrip");

  const missionsModal = $("missionsModal");
  const missionsBody = $("missionsBody");
  const missionsContent = $("missionsContent");
  const missionsMessage = $("missionsMessage");
  const missionsTabs = $("missionsTabs");
  const missionsTotal = $("missionsTotal");
  const closeMissionsBtn = $("closeMissionsBtn");

  const profileModal = $("profileModal");
  const profileBody = $("profileBody");
  const profileContent = $("profileContent");
  const profileMessage = $("profileMessage");
  const profileTabs = $("profileTabs");
  const profileAwardsDot = $("profileAwardsDot");
  const profileTotal = $("profileTotal");
  const closeProfileBtn = $("closeProfileBtn");

  const pauseModal = $("pauseModal");
  const pauseBody = $("pauseBody");
  const pauseCloseBtn = $("pauseCloseBtn");
  const pauseSectorMap = $("pauseSectorMap");
  const pauseStats = $("pauseStats");
  const resumeBtn = $("resumeBtn");
  const pauseHangarBtn = $("pauseHangarBtn");
  const pauseMissionsBtn = $("pauseMissionsBtn");
  const pauseProfileBtn = $("pauseProfileBtn");
  const returnBaseBtn = $("returnBaseBtn");
  const pauseAudioBtn = $("pauseAudioBtn");
  const pauseHapticsBtn = $("pauseHapticsBtn");
  const openResetBtn = $("openResetBtn");

  const resetModal = $("resetModal");
  const cancelResetBtn = $("cancelResetBtn");
  const confirmResetBtn = $("confirmResetBtn");

  const ARC_CIRCUMFERENCE = 2 * Math.PI * 29;
  boostCdArc.style.strokeDasharray = ARC_CIRCUMFERENCE;
  rocketCdArc.style.strokeDasharray = ARC_CIRCUMFERENCE;

  let hangarTab = "ships";
  let missionsTab = "combat";
  let profileTab = "pilot";
  let achievementFilter = "all";
  let lastTrackerSig = "";
  let lastProfileSig = "";

  missionsTabs.innerHTML = C.MISSION_TRACK_ORDER.map((id) => {
    const track = C.MISSION_TRACKS[id];
    return `<button class="tab-btn mission-tab" type="button" role="tab" data-mission-track="${id}"><span>${track.name}</span><i class="tab-ready-dot"></i></button>`;
  }).join("");

  function showToast(text, tone) {
    const el = document.createElement("div");
    el.className = "toast " + (tone || "cyan");
    el.textContent = text;
    toastStack.appendChild(el);
    while (toastStack.children.length > 3) {
      toastStack.removeChild(toastStack.firstChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  }

  function formatNum(n) {
    return Math.floor(n).toLocaleString("en-US");
  }

  function setCdRing(arc, remaining, total) {
    const ratio = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
    arc.style.strokeDashoffset = String(ARC_CIRCUMFERENCE * ratio);
  }

  function updateAudioLabels(enabled) {
    titleAudioBtn.textContent = enabled ? "AUDIO: ON" : "AUDIO: OFF";
    pauseAudioBtn.textContent = enabled ? "AUDIO: ON" : "AUDIO: OFF";
    audioBtn.textContent = enabled ? "SFX" : "OFF";
    audioBtn.classList.toggle("muted", !enabled);
  }

  function updateHapticsLabel(enabled) {
    pauseHapticsBtn.textContent = enabled ? "HAPTICS: ON" : "HAPTICS: OFF";
  }

  const game = new OrbitGame(canvas, minimapCanvas, {
    onToast: showToast,
    onHudUpdate: updateHud
  });

  function updateMissionTracker(s) {
    const info = Missions.getTrackedInfo(s.missions);
    if (!info) {
      const summary = Missions.getSummary(s.missions);
      const sig = `done|${summary.claimed}|${summary.total}`;
      if (sig === lastTrackerSig) return;
      lastTrackerSig = sig;
      missionTracker.style.setProperty("--mission-accent", "#ffcf56");
      missionTracker.classList.remove("ready");
      missionTracker.classList.add("complete");
      missionTrackLabel.textContent = "CONTRACT NETWORK";
      missionTrackCount.textContent = `${summary.claimed}/${summary.total}`;
      missionTrackTitle.textContent = "ALL CONTRACTS COMPLETE";
      missionTrackBar.style.width = "100%";
      missionTrackObjective.textContent = "Open mission log";
      missionTrackPct.textContent = "DONE";
      return;
    }
    const sig = [
      info.trackId,
      info.mission.id,
      s.missions.trackedMissionId,
      info.progress,
      info.count,
      info.ready ? 1 : 0
    ].join("|");
    if (sig === lastTrackerSig) return;
    lastTrackerSig = sig;
    missionTracker.style.setProperty("--mission-accent", info.ready ? "#ffcf56" : info.track.accent);
    missionTracker.classList.toggle("ready", info.ready);
    missionTracker.classList.remove("complete");
    missionTrackLabel.textContent = info.ready ? `${info.track.name} READY` : `${info.track.name} CONTRACT`;
    missionTrackCount.textContent = `${info.index + 1}/${info.total}`;
    missionTrackTitle.textContent = info.mission.title;
    missionTrackObjective.textContent = info.ready ? "READY TO CLAIM" : Missions.objectiveText(info.mission.objective);
    missionTrackPct.textContent = `${info.progress}/${info.count}`;
    missionTrackBar.style.width = `${Math.round((info.progress / info.count) * 100)}%`;
  }

  function updateProfileIndicators(s) {
    const summary = game.getAchievementSummary();
    const sig = `${summary.claimed}|${summary.ready}|${summary.total}`;
    if (sig === lastProfileSig) return;
    lastProfileSig = sig;
    const hasReady = summary.ready > 0;
    profileReadyDot.classList.toggle("hidden", !hasReady);
    profileBtn.classList.toggle("has-ready", hasReady);
    profileAwardsDot.classList.toggle("hidden", !hasReady);
    profileBtn.setAttribute(
      "aria-label",
      hasReady
        ? `Open pilot profile — ${summary.ready} award${summary.ready === 1 ? "" : "s"} ready to claim`
        : "Open pilot profile"
    );
    profileTotal.textContent = `${summary.claimed}/${summary.total}`;
  }

  function updateHud(s) {
    const lvl = C.getLevelInfo(s.xp);
    const sector = C.getSector(s.sectorId);
    const maxH = s.stats.maxHull;
    const maxS = s.stats.maxShield;
    sectorBadge.textContent = sector.id;
    sectorBadge.style.borderColor = sector.threatColor;
    sectorBadge.style.color = sector.threatColor;
    shipNameBadge.textContent = s.stats.ship.name.toUpperCase();
    hullText.textContent = `${Math.ceil(s.player.hull)}/${maxH}`;
    hullBar.style.width = `${Math.max(0, Math.min(100, (s.player.hull / maxH) * 100))}%`;
    shieldText.textContent = `${Math.ceil(s.player.shield)}/${maxS}`;
    shieldBar.style.width = `${Math.max(0, Math.min(100, (s.player.shield / maxS) * 100))}%`;
    creditsText.textContent = formatNum(s.credits);
    levelText.textContent = `LVL ${lvl.level}`;
    rankText.textContent = lvl.rank;
    xpBar.style.width = `${Math.round(lvl.ratio * 100)}%`;
    coordsText.textContent = `${Math.round(s.player.x)}:${Math.round(s.player.y)}`;

    if (s.inSafeZone) {
      const repairing = s.player.hull < maxH - 0.5 || s.player.shield < maxS - 0.5;
      statusPill.textContent = repairing ? "SAFE ZONE · REPAIRING" : "SAFE ZONE";
      statusPill.className = "status-pill";
    } else if (s.boostTimer > 0) {
      statusPill.textContent = "AFTERBURNER";
      statusPill.className = "status-pill boost";
    } else if (s.inCombat) {
      statusPill.textContent = "IN COMBAT";
      statusPill.className = "status-pill combat";
    } else {
      statusPill.className = "status-pill hidden";
    }

    if (s.target) {
      targetCard.classList.remove("hidden");
      targetDot.style.background = s.target.type.color;
      targetName.textContent = s.target.type.name.toUpperCase();
      targetDist.textContent = `${Math.round(Math.hypot(s.target.x - s.player.x, s.target.y - s.player.y))}m`;
      targetShieldBar.style.width = `${Math.max(0, (s.target.shield / s.target.maxShield) * 100)}%`;
      targetHullBar.style.width = `${Math.max(0, (s.target.hull / s.target.maxHull) * 100)}%`;
    } else {
      targetCard.classList.add("hidden");
    }

    fireBtn.classList.toggle("active", s.firing && !!s.target);
    boostBtn.classList.toggle("cooldown", s.boostCooldown > 0);
    boostBtn.classList.toggle("active-boost", s.boostTimer > 0);
    rocketBtn.classList.toggle("cooldown", s.rocketCooldown > 0);
    setCdRing(boostCdArc, s.boostCooldown, s.stats.boostCooldown);
    setCdRing(rocketCdArc, s.rocketCooldown, C.WORLD.rocketCooldown);

    if (s.activeGate && !s.player.dead) {
      jumpGateBtn.textContent = `JUMP -> ${s.activeGate.targetSector}`;
      jumpGateBtn.style.borderColor = s.activeGate.color;
      jumpGateBtn.classList.remove("hidden");
    } else {
      jumpGateBtn.classList.add("hidden");
    }

    if (s.player.dead) {
      recoveryOverlay.classList.remove("hidden");
      recoveryCount.textContent = String(Math.max(1, Math.ceil(s.respawnTimer)));
    } else {
      recoveryOverlay.classList.add("hidden");
    }

    updateAudioLabels(s.settings.audio);
    updateHapticsLabel(s.settings.haptics);

    ammoStrip.querySelectorAll(".ammo-pill").forEach((pill) => {
      const aid = pill.getAttribute("data-ammo-id");
      const def = C.AMMO_TYPES[aid];
      const qty = def.unlimited ? null : Math.max(0, Math.floor(s.ammo[aid] || 0));
      const active = s.activeAmmoId === aid;
      pill.classList.toggle("active", active);
      pill.classList.toggle("empty", !def.unlimited && qty <= 0);
      pill.style.setProperty("--ammo-color", def.color);
      const qEl = pill.querySelector(".ammo-qty");
      if (qEl) qEl.textContent = def.unlimited ? "∞" : qty > 9999 ? `${Math.floor(qty / 1000)}k` : String(qty);
    });

    updateMissionTracker(s);
    updateProfileIndicators(s);
  }

  // Title save summary
  if (game.hasExistingSave) {
    const info = C.getLevelInfo(game.state.xp);
    titleSaveChip.textContent = `${game.state.sectorId} · LVL ${info.level} · ${game.state.stats.ship.name.toUpperCase()} · ${formatNum(game.state.credits)} CR`;
    titleSaveChip.classList.remove("hidden");
    launchBtn.textContent = "CONTINUE";
  }
  updateAudioLabels(game.state.settings.audio);
  updateHapticsLabel(game.state.settings.haptics);

  launchBtn.addEventListener("click", () => {
    titleOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    hud.setAttribute("aria-hidden", "false");
    game.launch();
  });

  titleAudioBtn.addEventListener("click", () => {
    Audio.unlock();
    updateAudioLabels(game.toggleAudio());
  });

  // Hangar rendering
  function renderHangar() {
    const s = game.state;
    hangarCredits.textContent = formatNum(s.credits);

    tabShips.classList.toggle("active", hangarTab === "ships");
    tabShips.setAttribute("aria-selected", String(hangarTab === "ships"));
    tabUpgrades.classList.toggle("active", hangarTab === "upgrades");
    tabUpgrades.setAttribute("aria-selected", String(hangarTab === "upgrades"));
    tabAmmo.classList.toggle("active", hangarTab === "ammo");
    tabAmmo.setAttribute("aria-selected", String(hangarTab === "ammo"));

    hangarShipsView.classList.toggle("hidden", hangarTab !== "ships");
    hangarUpgradesView.classList.toggle("hidden", hangarTab !== "upgrades");
    hangarAmmoView.classList.toggle("hidden", hangarTab !== "ammo");

    if (hangarTab === "ships") {
      hangarShipsView.innerHTML = C.SHIP_ORDER.map((id) => {
        const ship = C.SHIPS[id];
        const owned = s.ownedShipIds.includes(id);
        const active = s.activeShipId === id;
        const previewStats = C.computeShipStats(id, s.upgrades);
        const badgeCls = active ? "badge active" : owned ? "badge owned" : "badge";
        const badgeLabel = active ? "ACTIVE" : owned ? "OWNED" : ship.role;
        const btnLabel = active ? "ACTIVE" : owned ? "EQUIP" : "BUY SHIP";
        const disabled = active || (!owned && s.credits < ship.price);
        return `
          <article class="ship-card${active ? " active" : ""}">
            <div class="ship-card-head">
              <h3>${ship.name.toUpperCase()}</h3>
              <span class="${badgeCls}">${badgeLabel}</span>
            </div>
            <div class="ship-card-layout">
              <div class="ship-preview-wrap">
                <canvas width="110" height="70" data-preview-ship="${id}"></canvas>
              </div>
              <div class="ship-card-details">
                <p class="ship-desc">${ship.description}</p>
                <div class="ship-stats">
                  <div class="mini-stat"><span>HULL</span><strong>${previewStats.maxHull}</strong></div>
                  <div class="mini-stat"><span>SHIELD</span><strong>${previewStats.maxShield}</strong></div>
                  <div class="mini-stat"><span>SPEED</span><strong>${previewStats.speed}</strong></div>
                  <div class="mini-stat"><span>LASER/RKT</span><strong>${previewStats.laserDamage}/${previewStats.rocketDamage}</strong></div>
                </div>
                <div class="ship-card-footer">
                  <div class="ship-price">${owned ? "IN FLEET" : `<strong>${formatNum(ship.price)} CR</strong>`}</div>
                  <button class="${active ? "btn-ghost" : "btn-primary"} ship-action-btn" type="button" data-ship-action="${owned ? "equip" : "buy"}" data-ship-id="${id}"${disabled ? " disabled" : ""}>${btnLabel}</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");

      hangarShipsView.querySelectorAll("canvas[data-preview-ship]").forEach((cv) => {
        const ctx = cv.getContext("2d");
        const id = cv.getAttribute("data-preview-ship");
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(cv.width / 2, cv.height / 2 + 2);
        const previewScale = id === "titan" ? 0.84 : id === "vanguard" ? 0.92 : 0.96;
        Renderer.drawShipSprite(ctx, id, { scale: previewScale, thrust: 0.55, boost: false, time: 0.4, flash: 0 });
        ctx.restore();
      });
    } else if (hangarTab === "upgrades") {
      hangarUpgradesView.innerHTML = C.UPGRADE_ORDER.map((id) => {
        const u = C.UPGRADES[id];
        const lvl = s.upgrades[id] || 0;
        const cost = C.getUpgradeCost(id, lvl);
        const maxed = cost === null;
        const bonusPct = Math.round(lvl * u.bonusPerLevel * 100);
        let pips = "";
        for (let i = 0; i < u.maxLevel; i++) {
          pips += `<span class="pip${i < lvl ? " filled" : ""}"></span>`;
        }
        return `
          <article class="upgrade-card">
            <div class="upgrade-head">
              <h3>${u.name.toUpperCase()}</h3>
              <span class="badge${maxed ? " active" : ""}">LVL ${lvl}/${u.maxLevel}</span>
            </div>
            <div class="upgrade-effect">${u.description}<br>Current bonus: <strong>+${bonusPct}%</strong> (${u.short})</div>
            <div class="pips">${pips}</div>
            <div class="upgrade-foot">
              <div class="ship-price">${maxed ? "MAXED OUT" : `COST <strong>${formatNum(cost)} CR</strong>`}</div>
              <button class="btn-primary" type="button" data-upgrade-id="${id}"${maxed || s.credits < cost ? " disabled" : ""}>${maxed ? "MAX" : "UPGRADE"}</button>
            </div>
          </article>
        `;
      }).join("");
    } else {
      hangarAmmoView.innerHTML = C.AMMO_ORDER.map((id) => {
        const a = C.AMMO_TYPES[id];
        const qty = a.unlimited ? "∞" : formatNum(s.ammo[id] || 0);
        const active = s.activeAmmoId === id;
        const canEquip = a.unlimited || (s.ammo[id] || 0) > 0;
        const bulkQty = a.unlimited ? 0 : a.packQty * a.bulkPacks;
        return `
          <article class="upgrade-card ammo-card${active ? " active-card" : ""}" style="--ammo-color:${a.color}">
            <div class="upgrade-head">
              <h3>${a.name.toUpperCase()}</h3>
              <span class="badge${active ? " active" : ""}">${active ? "EQUIPPED" : a.role}</span>
            </div>
            <div class="ammo-beam-preview"><i></i></div>
            <div class="upgrade-effect">${a.description}<br>Stock: <strong>${qty}</strong></div>
            <div class="ammo-card-actions">
              <button class="${active ? "btn-ghost" : "btn-primary"} ammo-equip-btn" type="button" data-ammo-equip="${id}"${active || !canEquip ? " disabled" : ""}>${active ? "ACTIVE" : "EQUIP"}</button>
              ${a.unlimited ? "" : `
                <button class="btn-ghost ammo-buy-btn" type="button" data-ammo-buy="${id}" data-bulk="0"${s.credits < a.packCost ? " disabled" : ""}>+${a.packQty} · ${formatNum(a.packCost)} CR</button>
                <button class="btn-ghost ammo-buy-btn" type="button" data-ammo-buy="${id}" data-bulk="1"${s.credits < a.bulkCost ? " disabled" : ""}>+${formatNum(bulkQty)} · ${formatNum(a.bulkCost)} CR</button>
              `}
            </div>
          </article>
        `;
      }).join("");
    }
  }

  function openHangar(tab) {
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    profileModal.classList.add("hidden");
    missionsModal.classList.add("hidden");
    hangarTab = tab || "ships";
    hangarMessage.textContent = "Upgrades apply across your entire fleet.";
    renderHangar();
    if (hangarBody) hangarBody.scrollTop = 0;
    hangarModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeHangar() {
    Audio.uiClick();
    hangarModal.classList.add("hidden");
    game.setPaused(false);
  }

  // Mission log rendering & controls
  function renderMissions() {
    const s = game.state;
    const summary = Missions.getSummary(s.missions);
    missionsTotal.textContent = `${summary.claimed}/${summary.total}`;

    missionsTabs.querySelectorAll(".mission-tab").forEach((btn) => {
      const id = btn.getAttribute("data-mission-track");
      const trackInfo = Missions.getTrackInfo(s.missions, id);
      const active = id === missionsTab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("has-ready", !!trackInfo && trackInfo.ready);
    });

    const info =
      Missions.getTrackInfo(s.missions, missionsTab) ||
      Missions.getTrackInfo(s.missions, C.MISSION_TRACK_ORDER[0]);
    const track = info.track;

    let hero = "";
    if (info.done) {
      hero = `
        <section class="mission-hero mission-done" style="--mission-accent:${track.accent}">
          <div class="mission-hero-top">
            <span class="mission-track-tag">${track.name} · TRACK COMPLETE</span>
            <span class="badge owned">ALL CLAIMED</span>
          </div>
          <h3 class="mission-hero-title">${track.title} complete</h3>
          <p class="mission-brief">${track.tagline} Every contract in this track has been claimed.</p>
        </section>
      `;
    } else {
      const m = info.mission;
      const ready = info.ready;
      const tracked = s.missions.trackedMissionId === m.id;
      const pct = Math.round((info.progress / info.count) * 100);
      const rewards = Missions.rewardParts(m.rewards)
        .map((part) => `<span class="reward-chip ${part.kind}">${part.text}</span>`)
        .join("");
      hero = `
        <section class="mission-hero${ready ? " ready" : ""}" style="--mission-accent:${track.accent}">
          <div class="mission-hero-top">
            <span class="mission-track-tag">${track.name} · CONTRACT ${info.index + 1} OF ${info.total}</span>
            <span class="badge ${ready ? "ready" : "active"}">${ready ? "READY TO CLAIM" : "IN PROGRESS"}</span>
          </div>
          <h3 class="mission-hero-title">${m.title}</h3>
          <p class="mission-brief">${m.brief}</p>
          <div class="mission-objective-row"><span>OBJECTIVE</span><strong>${Missions.objectiveText(m.objective)}</strong></div>
          <div class="mission-progress-track"><i style="width:${pct}%"></i></div>
          <div class="mission-progress-meta"><span>${info.progress} / ${info.count}</span><span>${ready ? "COMPLETE" : pct + "%"}</span></div>
          <div class="mission-rewards-row"><span class="mission-reward-label">REWARD</span><div class="mission-rewards">${rewards}</div></div>
          <div class="mission-hero-actions">
            ${
              ready
                ? `<button class="btn-primary mission-claim-btn" type="button" data-mission-claim="${track.id}">CLAIM REWARD</button>`
                : `<button class="btn-ghost mission-track-btn" type="button" data-mission-pin="${m.id}"${tracked ? " disabled" : ""}>${tracked ? "TRACKED ON HUD" : "TRACK ON HUD"}</button>`
            }
          </div>
        </section>
      `;
    }

    const chain = track.missions
      .map((m, idx) => {
        let status = "locked";
        if (idx < info.index) status = "claimed";
        else if (idx === info.index && !info.done) status = info.ready ? "ready" : "active";
        const statusLabel =
          status === "claimed" ? "CLAIMED" : status === "ready" ? "READY" : status === "active" ? "ACTIVE" : "LOCKED";
        const stepClass = status === "ready" ? "current ready" : status === "active" ? "current" : status;
        const indexLabel = status === "claimed" ? "✓" : String(idx + 1).padStart(2, "0");
        return `
          <li class="mission-step ${stepClass}">
            <span class="mission-step-index">${indexLabel}</span>
            <div class="mission-step-body">
              <div class="mission-step-head">
                <strong>${m.title}</strong>
                <span class="step-state">${statusLabel}</span>
              </div>
              <span class="mission-step-objective">${Missions.objectiveText(m.objective)}</span>
            </div>
          </li>
        `;
      })
      .join("");

    missionsContent.innerHTML = `
      <div class="missions-track-head">
        <div>
          <h3>${track.title}</h3>
          <p>${track.tagline}</p>
        </div>
        <span class="missions-track-count">${info.index}/${info.total} CLAIMED</span>
      </div>
      ${hero}
      <div class="mission-chain-head"><span>MISSION CHAIN</span><span>${track.name} · ${info.total} CONTRACTS</span></div>
      <ol class="mission-chain">${chain}</ol>
    `;
  }

  function openMissions(trackId) {
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    hangarModal.classList.add("hidden");
    profileModal.classList.add("hidden");
    const tracked = Missions.getTrackedInfo(game.state.missions);
    missionsTab = trackId || (tracked ? tracked.trackId : C.MISSION_TRACK_ORDER[0]);
    missionsMessage.textContent = "Contracts advance automatically as you fight, mine, salvage and explore.";
    renderMissions();
    if (missionsBody) missionsBody.scrollTop = 0;
    missionsModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeMissions() {
    Audio.uiClick();
    missionsModal.classList.add("hidden");
    game.setPaused(false);
  }

  missionTracker.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openMissions();
  });
  closeMissionsBtn.addEventListener("click", closeMissions);
  missionsTabs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-mission-track]");
    if (!btn) return;
    missionsTab = btn.getAttribute("data-mission-track");
    Audio.uiClick();
    missionsMessage.textContent = "Contracts advance automatically as you fight, mine, salvage and explore.";
    renderMissions();
    if (missionsBody) missionsBody.scrollTop = 0;
  });
  missionsContent.addEventListener("click", (ev) => {
    const claimBtn = ev.target.closest("button[data-mission-claim]");
    if (claimBtn && !claimBtn.disabled) {
      const res = game.claimMission(claimBtn.getAttribute("data-mission-claim"));
      if (res.ok) {
        missionsMessage.textContent = res.message;
        renderMissions();
        if (missionsBody) missionsBody.scrollTop = 0;
      }
      return;
    }
    const pinBtn = ev.target.closest("button[data-mission-pin]");
    if (pinBtn && !pinBtn.disabled) {
      const res = game.trackMission(pinBtn.getAttribute("data-mission-pin"));
      missionsMessage.textContent = res.message;
      renderMissions();
    }
  });
  pauseMissionsBtn.addEventListener("click", () => {
    Audio.uiClick();
    openMissions();
  });

  // Pilot Profile & Achievements rendering
  function profileDefaultMessage(tab) {
    if (tab === "awards") return "Complete awards in combat, salvage, exploration, fleet and contracts, then claim credits, XP, ammo and titles.";
    if (tab === "titles") return "Equip any pilot title unlocked by a claimed award.";
    return "Your lifetime service record updates automatically as you play.";
  }

  function achievementRewardChips(reward) {
    return Achievements.rewardParts(reward)
      .map((part) => `<span class="reward-chip ${part.kind}">${part.text}</span>`)
      .join("");
  }

  function renderProfilePilot(s, summary, info, activeTitle, metrics) {
    const stats = s.career;
    const contractTotal = C.MISSION_TRACK_ORDER.reduce((n, id) => n + C.MISSION_TRACKS[id].missions.length, 0);
    const upgradeTotal = C.UPGRADE_ORDER.reduce((n, id) => n + C.UPGRADES[id].maxLevel, 0);
    const statCards = [
      ["KILLS", formatNum(stats.kills)],
      ["ORE COLLECTED", formatNum(stats.ore)],
      ["CARGO RECOVERED", formatNum(stats.cargo)],
      ["GATE JUMPS", formatNum(stats.jumps)],
      ["CONTRACTS", `${formatNum(stats.missionsClaimed)}/${contractTotal}`],
      ["ROCKETS FIRED", formatNum(stats.rocketsFired)],
      ["SHIPS OWNED", `${s.ownedShipIds.length}/${C.SHIP_ORDER.length}`],
      ["SYSTEM UPGRADES", `${metrics.upgradesTotal}/${upgradeTotal}`],
      ["CREDITS EARNED", formatNum(stats.creditsEarned)],
      ["XP EARNED", formatNum(stats.xpEarned)],
      ["HULL LOSSES", formatNum(stats.deaths)],
      ["FLIGHT TIME", Achievements.formatDuration(stats.playSeconds)]
    ]
      .map(([label, value]) => `<div class="profile-stat"><span>${label}</span><strong>${value}</strong></div>`)
      .join("");

    const targetRows = C.NPC_ORDER.map((id) => {
      const t = C.NPC_TYPES[id];
      return `<div class="profile-breakdown-row"><span class="breakdown-dot" style="background:${t.color}"></span><span class="breakdown-name">${t.name.toUpperCase()}</span><strong>${formatNum(stats.killsByType[id] || 0)}</strong></div>`;
    }).join("");

    const oreRows = C.ORE_ORDER.map((id) => {
      const o = C.ORE_TYPES[id];
      return `<div class="profile-breakdown-row"><span class="breakdown-dot" style="background:${o.color}"></span><span class="breakdown-name">${o.label}</span><strong>${formatNum(stats.oreByType[id] || 0)}</strong></div>`;
    }).join("");

    return `
      <section class="profile-hero" style="--profile-accent:${activeTitle.accent}">
        <div class="profile-hero-top">
          <span class="profile-emblem">${activeTitle.emblem}</span>
          <div class="profile-identity">
            <span class="profile-kicker">PILOT TITLE</span>
            <h3 class="profile-title">${activeTitle.title}</h3>
            <span class="profile-identity-sub">${info.rank.toUpperCase()} · LEVEL ${info.level} · ${s.stats.ship.name.toUpperCase()}</span>
          </div>
        </div>
        <div class="profile-progress">
          <div class="profile-label-row"><span>LEVEL PROGRESS</span><strong>${formatNum(info.currentXp)} / ${formatNum(info.nextXp)} XP</strong></div>
          <div class="mission-progress-track"><i style="width:${Math.round(info.ratio * 100)}%"></i></div>
          <div class="profile-pills">
            <span class="profile-pill credits"><strong>${formatNum(s.credits)}</strong> CR</span>
            <span class="profile-pill awards"><strong>${summary.claimed}/${summary.total}</strong> AWARDS</span>
            <span class="profile-pill${summary.ready ? " ready" : ""}"><strong>${summary.ready}</strong> READY</span>
          </div>
        </div>
      </section>
      <div class="profile-section-head"><span>SERVICE RECORD</span><span>LIFETIME STATS</span></div>
      <div class="profile-stats-grid">${statCards}</div>
      <div class="profile-split">
        <section class="profile-breakdown-panel">
          <h4>TARGETS DESTROYED</h4>
          ${targetRows}
        </section>
        <section class="profile-breakdown-panel">
          <h4>RESOURCES HARVESTED</h4>
          ${oreRows}
        </section>
      </div>
    `;
  }

  function renderProfileAwards(entries) {
    const filters = ["all"].concat(C.ACHIEVEMENT_CATEGORY_ORDER);
    const filterButtons = filters
      .map((id) => {
        const isAll = id === "all";
        const list = isAll ? entries : entries.filter((e) => e.category === id);
        const s = Achievements.getSummary(list);
        const cat = isAll ? { name: "ALL", accent: "#38e2ff" } : C.ACHIEVEMENT_CATEGORIES[id];
        const active = achievementFilter === id;
        const hasReady = list.some((e) => e.ready);
        return `<button class="achievement-filter${active ? " active" : ""}${hasReady ? " has-ready" : ""}" type="button" data-achievement-filter="${id}" style="--filter-accent:${cat.accent}" aria-pressed="${active}">${cat.name}<span class="filter-count">${s.claimed}/${s.total}</span>${hasReady ? '<i class="filter-ready-dot"></i>' : ""}</button>`;
      })
      .join("");

    const visible = achievementFilter === "all" ? entries : entries.filter((e) => e.category === achievementFilter);
    const cards = visible
      .map((entry) => {
        const statusLabel = entry.claimed ? "CLAIMED" : entry.ready ? "READY" : entry.status === "active" ? "IN PROGRESS" : "LOCKED";
        const badgeCls = entry.claimed ? "owned" : entry.ready ? "ready" : entry.status === "active" ? "active" : "";
        let action;
        if (entry.ready) {
          action = `<button class="btn-primary achievement-claim-btn" type="button" data-achievement-claim="${entry.id}">CLAIM REWARD</button>`;
        } else if (entry.claimed) {
          action = `<span class="achievement-claimed">✓ CLAIMED</span>`;
        } else {
          action = `<span class="achievement-locked">${entry.status === "active" ? "IN PROGRESS" : "LOCKED"}</span>`;
        }
        const progressRight = entry.claimed || entry.completed ? "COMPLETE" : `${entry.pct}%`;
        return `
          <article class="achievement-card ${entry.status}" style="--accent:${entry.accent}">
            <div class="achievement-head">
              <span class="achievement-emblem">${entry.emblem}</span>
              <div class="achievement-heading">
                <span class="achievement-category">${entry.categoryName}</span>
                <h3>${entry.name}</h3>
              </div>
              <span class="badge ${badgeCls}">${statusLabel}</span>
            </div>
            <p class="achievement-desc">${entry.description}</p>
            <div class="achievement-progress">
              <div class="mission-progress-track"><i style="width:${entry.pct}%"></i></div>
              <div class="mission-progress-meta"><span>${formatNum(entry.progress)} / ${formatNum(entry.goal)}</span><span>${progressRight}</span></div>
            </div>
            <div class="achievement-foot">
              <div class="achievement-rewards">${achievementRewardChips(entry.reward)}</div>
              ${action}
            </div>
          </article>
        `;
      })
      .join("");

    return `
      <div class="achievement-filters" role="group" aria-label="Achievement categories">${filterButtons}</div>
      <div class="achievement-grid">${cards}</div>
    `;
  }

  function renderProfileTitles(titles) {
    const unlockedCount = titles.filter((t) => t.unlocked).length;
    const rows = titles
      .map((t) => {
        let action;
        if (t.equipped) {
          action = `<span class="pilot-title-state equipped">✓ EQUIPPED</span>`;
        } else if (t.unlocked) {
          action = `<button class="btn-ghost pilot-title-equip-btn" type="button" data-title-select="${t.title}">EQUIP</button>`;
        } else {
          action = `<span class="pilot-title-state locked">LOCKED</span>`;
        }
        const source = t.achievementId ? `${t.unlocked ? "Unlocked by" : "Unlock"}: ${t.achievementName}` : t.requirement;
        return `
          <article class="pilot-title-card${t.unlocked ? " unlocked" : " locked"}${t.equipped ? " equipped" : ""}" style="--accent:${t.accent}">
            <span class="pilot-title-emblem">${t.emblem}</span>
            <div class="pilot-title-body">
              <span class="pilot-title-name">${t.title}</span>
              <span class="pilot-title-source">${source}</span>
            </div>
            <div class="pilot-title-action">${action}</div>
          </article>
        `;
      })
      .join("");
    return `
      <div class="profile-section-head"><span>PILOT TITLES</span><span>${unlockedCount}/${titles.length} UNLOCKED</span></div>
      <div class="pilot-title-list">${rows}</div>
    `;
  }

  function renderProfile() {
    const s = game.state;
    const entries = game.getAchievementEntries();
    const summary = Achievements.getSummary(entries);
    const info = C.getLevelInfo(s.xp);
    const titles = Achievements.getTitles(s.achievements);
    const activeTitle = titles.find((t) => t.equipped) || titles[0];
    const metrics = Achievements.buildMetrics(s.career, game.getAchievementContext());

    profileTotal.textContent = `${summary.claimed}/${summary.total}`;
    profileAwardsDot.classList.toggle("hidden", summary.ready <= 0);

    profileTabs.querySelectorAll(".profile-tab").forEach((btn) => {
      const id = btn.getAttribute("data-profile-tab");
      const active = id === profileTab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
      if (id === "awards") btn.classList.toggle("has-ready", summary.ready > 0);
    });

    let html;
    if (profileTab === "awards") html = renderProfileAwards(entries);
    else if (profileTab === "titles") html = renderProfileTitles(titles);
    else html = renderProfilePilot(s, summary, info, activeTitle, metrics);
    profileContent.innerHTML = html;
  }

  function openProfile(tab) {
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    hangarModal.classList.add("hidden");
    missionsModal.classList.add("hidden");
    profileTab = tab || "pilot";
    profileMessage.textContent = profileDefaultMessage(profileTab);
    renderProfile();
    if (profileBody) profileBody.scrollTop = 0;
    profileModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeProfile() {
    Audio.uiClick();
    profileModal.classList.add("hidden");
    game.setPaused(false);
  }

  profileTabs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-profile-tab]");
    if (!btn) return;
    const next = btn.getAttribute("data-profile-tab");
    Audio.uiClick();
    profileTab = next;
    profileMessage.textContent = profileDefaultMessage(profileTab);
    renderProfile();
    if (profileBody) profileBody.scrollTop = 0;
  });

  profileContent.addEventListener("click", (ev) => {
    const filterBtn = ev.target.closest("button[data-achievement-filter]");
    if (filterBtn) {
      achievementFilter = filterBtn.getAttribute("data-achievement-filter");
      Audio.uiClick();
      renderProfile();
      if (profileBody) profileBody.scrollTop = 0;
      return;
    }
    const claimBtn = ev.target.closest("button[data-achievement-claim]");
    if (claimBtn && !claimBtn.disabled) {
      const res = game.claimAchievement(claimBtn.getAttribute("data-achievement-claim"));
      if (res.ok) {
        profileMessage.textContent = res.message;
        const top = profileBody ? profileBody.scrollTop : 0;
        renderProfile();
        if (profileBody) profileBody.scrollTop = top;
      }
      return;
    }
    const titleBtn = ev.target.closest("button[data-title-select]");
    if (titleBtn && !titleBtn.disabled) {
      const res = game.selectTitle(titleBtn.getAttribute("data-title-select"));
      if (res.ok) {
        profileMessage.textContent = res.message;
        const top = profileBody ? profileBody.scrollTop : 0;
        renderProfile();
        if (profileBody) profileBody.scrollTop = top;
      }
    }
  });

  profileBtn.addEventListener("click", () => openProfile("pilot"));
  pauseProfileBtn.addEventListener("click", () => {
    Audio.uiClick();
    openProfile("pilot");
  });
  closeProfileBtn.addEventListener("click", closeProfile);

  hangarBtn.addEventListener("click", () => openHangar("ships"));
  closeHangarBtn.addEventListener("click", closeHangar);
  tabShips.addEventListener("click", () => {
    hangarTab = "ships";
    Audio.uiClick();
    renderHangar();
  });
  tabUpgrades.addEventListener("click", () => {
    hangarTab = "upgrades";
    Audio.uiClick();
    renderHangar();
  });
  tabAmmo.addEventListener("click", () => {
    hangarTab = "ammo";
    Audio.uiClick();
    renderHangar();
  });

  hangarAmmoView.addEventListener("click", (ev) => {
    const equipBtn = ev.target.closest("button[data-ammo-equip]");
    if (equipBtn && !equipBtn.disabled) {
      const id = equipBtn.getAttribute("data-ammo-equip");
      if (game.selectAmmo(id)) {
        hangarMessage.textContent = `${C.AMMO_TYPES[id].name} equipped.`;
      }
      renderHangar();
      return;
    }
    const buyBtn = ev.target.closest("button[data-ammo-buy]");
    if (buyBtn && !buyBtn.disabled) {
      const id = buyBtn.getAttribute("data-ammo-buy");
      const isBulk = buyBtn.getAttribute("data-bulk") === "1";
      const res = game.buyAmmo(id, isBulk);
      hangarMessage.textContent = res.message;
      renderHangar();
    }
  });

  ammoStrip.addEventListener("pointerdown", (ev) => {
    const pill = ev.target.closest(".ammo-pill");
    if (!pill) return;
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.selectAmmo(pill.getAttribute("data-ammo-id"));
  }, { passive: false });

  hangarShipsView.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-ship-action]");
    if (!btn || btn.disabled) return;
    const id = btn.getAttribute("data-ship-id");
    const action = btn.getAttribute("data-ship-action");
    const res = action === "buy" ? game.buyShip(id) : game.equipShip(id);
    hangarMessage.textContent = res.message;
    renderHangar();
  });

  hangarUpgradesView.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-upgrade-id]");
    if (!btn || btn.disabled) return;
    const res = game.buyUpgrade(btn.getAttribute("data-upgrade-id"));
    hangarMessage.textContent = res.message;
    renderHangar();
  });

  // Pause & Reset modals
  function openPause() {
    Audio.unlock();
    Audio.uiClick();
    const info = C.getLevelInfo(game.state.xp);
    pauseSectorMap.innerHTML = C.SECTOR_ORDER.map((id, idx) => {
      const sec = C.getSector(id);
      const current = game.state.sectorId === id;
      const node = `<div class="sector-node${current ? " current" : ""}"><strong>${sec.id}${current ? " · HERE" : ""}</strong><span style="color:${sec.threatColor}">${sec.threat} · x${sec.rewardMult.toFixed(2)}</span></div>`;
      return idx < C.SECTOR_ORDER.length - 1 ? node + `<span class="sector-arrow">⇄</span>` : node;
    }).join("");
    pauseStats.innerHTML = `
      <div class="pause-stat"><span>LEVEL</span><strong>${info.level} · ${info.rank}</strong></div>
      <div class="pause-stat"><span>KILLS</span><strong>${formatNum(game.state.kills)}</strong></div>
      <div class="pause-stat"><span>CREDITS</span><strong>${formatNum(game.state.credits)}</strong></div>
    `;
    pauseModal.classList.remove("hidden");
    if (pauseBody) pauseBody.scrollTop = 0;
    game.setPaused(true);
  }

  function closePause() {
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    game.setPaused(false);
  }

  menuBtn.addEventListener("click", openPause);
  pauseCloseBtn.addEventListener("click", closePause);
  resumeBtn.addEventListener("click", closePause);
  pauseHangarBtn.addEventListener("click", () => openHangar("ships"));
  returnBaseBtn.addEventListener("click", () => {
    pauseModal.classList.add("hidden");
    game.setPaused(false);
    game.returnToBase();
  });
  audioBtn.addEventListener("click", () => {
    Audio.unlock();
    updateAudioLabels(game.toggleAudio());
  });
  pauseAudioBtn.addEventListener("click", () => {
    Audio.unlock();
    updateAudioLabels(game.toggleAudio());
  });
  pauseHapticsBtn.addEventListener("click", () => {
    updateHapticsLabel(game.toggleHaptics());
  });
  openResetBtn.addEventListener("click", () => {
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    resetModal.classList.remove("hidden");
  });
  cancelResetBtn.addEventListener("click", () => {
    Audio.uiClick();
    resetModal.classList.add("hidden");
    openPause();
  });
  confirmResetBtn.addEventListener("click", () => {
    Storage.clear();
    global.location.reload();
  });

  clearTargetBtn.addEventListener("click", () => {
    Audio.uiClick();
    game.clearTarget();
  });

  // Canvas tap-to-fly & tap-to-lock
  let canvasDown = null;
  canvas.addEventListener("pointerdown", (ev) => {
    Audio.unlock();
    canvasDown = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  });
  canvas.addEventListener("pointerup", (ev) => {
    if (!canvasDown || canvasDown.id !== ev.pointerId) return;
    game.handleCanvasTap(ev.clientX, ev.clientY);
    canvasDown = null;
  });
  canvas.addEventListener("pointercancel", () => {
    canvasDown = null;
  });

  // Interactive Minimap tap-to-fly
  minimapCanvas.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    const r = minimapCanvas.getBoundingClientRect();
    game.handleMinimapTap((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
  });

  // Virtual Analog Joystick
  let joyId = null;
  function updateJoy(ev) {
    const r = joystick.getBoundingClientRect();
    const maxR = Math.max(24, (r.width - joystickKnob.offsetWidth) / 2);
    let dx = ev.clientX - (r.left + r.width / 2);
    let dy = ev.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const dead = Math.hypot(nx, ny) < 0.1;
    game.input.joyX = dead ? 0 : nx;
    game.input.joyY = dead ? 0 : ny;
    joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
  function resetJoy() {
    joyId = null;
    game.input.joyX = 0;
    game.input.joyY = 0;
    joystick.classList.remove("active");
    joystickKnob.style.transform = "translate(-50%, -50%)";
  }
  joystick.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    joyId = ev.pointerId;
    joystick.classList.add("active");
    joystick.setPointerCapture(ev.pointerId);
    updateJoy(ev);
  }, { passive: false });
  joystick.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== joyId) return;
    ev.preventDefault();
    updateJoy(ev);
  }, { passive: false });
  joystick.addEventListener("pointerup", (ev) => {
    if (ev.pointerId === joyId) resetJoy();
  });
  joystick.addEventListener("pointercancel", resetJoy);

  // LOCK button: quick tap cycles nearest hostile; hold & drag aims targeting cone
  let aimId = null;
  let aimMoved = false;
  let aimStartX = 0;
  let aimStartY = 0;
  lockBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    aimId = ev.pointerId;
    aimMoved = false;
    aimStartX = ev.clientX;
    aimStartY = ev.clientY;
    game.state.aim.active = true;
    game.state.aim.angle = game.state.target
      ? Math.atan2(game.state.target.y - game.state.player.y, game.state.target.x - game.state.player.x)
      : game.state.player.angle;
    game.state.aim.candidate = null;
    lockBtn.classList.add("aiming");
    lockBtn.setPointerCapture(ev.pointerId);
  }, { passive: false });
  lockBtn.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== aimId) return;
    ev.preventDefault();
    const r = lockBtn.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    const dy = ev.clientY - (r.top + r.height / 2);
    if (Math.hypot(ev.clientX - aimStartX, ev.clientY - aimStartY) > 14) {
      aimMoved = true;
    }
    if (Math.hypot(dx, dy) > 10) {
      game.state.aim.angle = Math.atan2(dy, dx);
    }
  }, { passive: false });
  function endAim(ev, commit) {
    if (ev && ev.pointerId !== aimId) return;
    if (commit) {
      if (aimMoved && game.state.aim.candidate) {
        game.lockTarget(game.state.aim.candidate, true);
      } else if (!aimMoved) {
        game.lockNearestOrCycle();
      }
    }
    aimId = null;
    game.state.aim.active = false;
    game.state.aim.candidate = null;
    lockBtn.classList.remove("aiming");
  }
  lockBtn.addEventListener("pointerup", (ev) => endAim(ev, true));
  lockBtn.addEventListener("pointercancel", (ev) => endAim(ev, false));

  fireBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.toggleFire();
  }, { passive: false });

  boostBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.triggerBoost();
  }, { passive: false });

  rocketBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.triggerRocket();
  }, { passive: false });

  jumpGateBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    Audio.unlock();
    game.triggerActiveGate();
  });

  // Keyboard controls (for tablets/desktop testing)
  global.addEventListener("keydown", (ev) => {
    const key = ev.key.toLowerCase();
    if (key === "escape") {
      if (!resetModal.classList.contains("hidden")) {
        resetModal.classList.add("hidden");
        openPause();
      } else if (!profileModal.classList.contains("hidden")) {
        closeProfile();
      } else if (!missionsModal.classList.contains("hidden")) {
        closeMissions();
      } else if (!hangarModal.classList.contains("hidden")) {
        closeHangar();
      } else if (!pauseModal.classList.contains("hidden")) {
        closePause();
      } else if (game.state.mode === "playing") {
        openPause();
      }
      return;
    }
    if (game.state.mode !== "playing" || game.state.paused) return;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(key)) {
      ev.preventDefault();
    }
    game.input.keys[key] = true;
    if (key === " ") game.toggleFire();
    else if (key === "tab") game.lockNearestOrCycle();
    else if (key === "shift") game.triggerBoost();
    else if (key === "e" || key === "r") game.triggerRocket();
    else if (key === "j") game.triggerActiveGate();
    else if (key === "1") game.selectAmmo("x1");
    else if (key === "2") game.selectAmmo("x2");
    else if (key === "3") game.selectAmmo("x3");
    else if (key === "4") game.selectAmmo("sab");
    else if (key === "h") openHangar("ships");
    else if (key === "c") openMissions();
    else if (key === "p") openProfile("pilot");
    else if (key === "m") updateAudioLabels(game.toggleAudio());
  });
  global.addEventListener("keyup", (ev) => {
    game.input.keys[ev.key.toLowerCase()] = false;
  });

  // Resize & lifecycle hooks
  global.addEventListener("resize", () => game.resize());
  global.addEventListener("pagehide", () => game.saveNow());
  global.addEventListener("beforeunload", () => game.saveNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      game.saveNow();
      Audio.pause();
    } else {
      Audio.resume();
    }
  });

  // Android native bridge hooks
  NS.handleBack = function () {
    if (!resetModal.classList.contains("hidden")) {
      resetModal.classList.add("hidden");
      openPause();
      return true;
    }
    if (!profileModal.classList.contains("hidden")) {
      closeProfile();
      return true;
    }
    if (!missionsModal.classList.contains("hidden")) {
      closeMissions();
      return true;
    }
    if (!hangarModal.classList.contains("hidden")) {
      closeHangar();
      return true;
    }
    if (!pauseModal.classList.contains("hidden")) {
      closePause();
      return true;
    }
    if (game.state.mode === "playing") {
      openPause();
      return true;
    }
    return false;
  };
  NS.onAppPause = function () {
    game.saveNow();
    Audio.pause();
  };
  NS.onAppResume = function () {
    Audio.resume();
  };
  NS.saveNow = function () {
    game.saveNow();
  };

  game.startLoop();
})(window);
