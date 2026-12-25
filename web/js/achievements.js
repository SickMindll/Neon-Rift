(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeInt(v, fallback, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.floor(n), min, max);
  }

  function formatNum(n) {
    return Math.floor(n).toLocaleString("en-US");
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
    if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
    return `${s}s`;
  }

  // ---------- Stat counter helpers ----------

  function defaultStats() {
    const killsByType = {};
    for (const id of C.NPC_ORDER) killsByType[id] = 0;
    const oreByType = {};
    for (const id of C.ORE_ORDER) oreByType[id] = 0;
    return {
      kills: 0,
      killsByType,
      ore: 0,
      oreByType,
      cargo: 0,
      jumps: 0,
      sectorsVisited: [C.WORLD.defaultSectorId],
      rocketsFired: 0,
      deaths: 0,
      shipsBought: 0,
      upgradesBought: 0,
      missionsClaimed: 0,
      creditsEarned: 0,
      xpEarned: 0,
      playSeconds: 0
    };
  }

  function normalizeStats(raw) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const out = defaultStats();
    out.kills = safeInt(src.kills, 0, 0, 999999999);
    out.ore = safeInt(src.ore, 0, 0, 999999999);
    out.cargo = safeInt(src.cargo, 0, 0, 999999999);
    out.jumps = safeInt(src.jumps, 0, 0, 999999999);
    out.rocketsFired = safeInt(src.rocketsFired, 0, 0, 999999999);
    out.deaths = safeInt(src.deaths, 0, 0, 999999999);
    out.shipsBought = safeInt(src.shipsBought, 0, 0, 999999999);
    out.upgradesBought = safeInt(src.upgradesBought, 0, 0, 999999999);
    out.missionsClaimed = safeInt(src.missionsClaimed, 0, 0, 999999999);
    out.creditsEarned = safeInt(src.creditsEarned, 0, 0, 999999999999);
    out.xpEarned = safeInt(src.xpEarned, 0, 0, 999999999999);
    const play = Number(src.playSeconds);
    out.playSeconds = Number.isFinite(play) ? clamp(play, 0, 999999999) : 0;

    const kt = src.killsByType && typeof src.killsByType === "object" ? src.killsByType : {};
    for (const id of C.NPC_ORDER) out.killsByType[id] = safeInt(kt[id], 0, 0, 999999999);

    const ot = src.oreByType && typeof src.oreByType === "object" ? src.oreByType : {};
    for (const id of C.ORE_ORDER) out.oreByType[id] = safeInt(ot[id], 0, 0, 999999999);

    const visited = Array.isArray(src.sectorsVisited) ? src.sectorsVisited : [];
    const seen = [];
    for (const id of visited) {
      if (typeof id === "string" && C.SECTORS[id] && !seen.includes(id)) seen.push(id);
    }
    out.sectorsVisited = C.SECTOR_ORDER.filter((id) => seen.includes(id));
    if (!out.sectorsVisited.length) out.sectorsVisited = [C.WORLD.defaultSectorId];
    return out;
  }

  function markSector(stats, sectorId) {
    if (!stats || !C.SECTORS[sectorId]) return false;
    if (!Array.isArray(stats.sectorsVisited)) stats.sectorsVisited = [];
    if (stats.sectorsVisited.includes(sectorId)) return false;
    stats.sectorsVisited.push(sectorId);
    stats.sectorsVisited.sort((a, b) => C.SECTOR_ORDER.indexOf(a) - C.SECTOR_ORDER.indexOf(b));
    return true;
  }

  function recordKill(stats, enemyId) {
    if (!stats) return;
    stats.kills = (stats.kills || 0) + 1;
    if (C.NPC_TYPES[enemyId]) {
      if (!stats.killsByType) stats.killsByType = {};
      stats.killsByType[enemyId] = (stats.killsByType[enemyId] || 0) + 1;
    }
  }

  function recordOre(stats, oreId) {
    if (!stats) return;
    stats.ore = (stats.ore || 0) + 1;
    if (C.ORE_TYPES[oreId]) {
      if (!stats.oreByType) stats.oreByType = {};
      stats.oreByType[oreId] = (stats.oreByType[oreId] || 0) + 1;
    }
  }

  function recordCargo(stats) {
    if (!stats) return;
    stats.cargo = (stats.cargo || 0) + 1;
  }

  function recordJump(stats, sectorId) {
    if (!stats) return;
    stats.jumps = (stats.jumps || 0) + 1;
    markSector(stats, sectorId);
  }

  function recordRocket(stats) {
    if (!stats) return;
    stats.rocketsFired = (stats.rocketsFired || 0) + 1;
  }

  function recordDeath(stats) {
    if (!stats) return;
    stats.deaths = (stats.deaths || 0) + 1;
  }

  function recordShipBought(stats) {
    if (!stats) return;
    stats.shipsBought = (stats.shipsBought || 0) + 1;
  }

  function recordUpgradeBought(stats) {
    if (!stats) return;
    stats.upgradesBought = (stats.upgradesBought || 0) + 1;
  }

  function recordMissionClaimed(stats) {
    if (!stats) return;
    stats.missionsClaimed = (stats.missionsClaimed || 0) + 1;
  }

  function recordEarned(stats, credits, xp) {
    if (!stats) return;
    const cr = Math.max(0, Math.floor(Number(credits) || 0));
    const x = Math.max(0, Math.floor(Number(xp) || 0));
    stats.creditsEarned = Math.min(999999999999, (stats.creditsEarned || 0) + cr);
    stats.xpEarned = Math.min(999999999999, (stats.xpEarned || 0) + x);
  }

  function addPlaySeconds(stats, seconds) {
    if (!stats) return;
    const add = Number(seconds);
    if (!Number.isFinite(add) || add <= 0) return;
    stats.playSeconds = Math.min(999999999, (stats.playSeconds || 0) + add);
  }

  // ---------- Achievement state ----------

  function defaultState() {
    return {
      version: 1,
      claimedIds: [],
      announcedIds: [],
      selectedTitle: C.DEFAULT_TITLE
    };
  }

  function getTitles(state) {
    const claimed = new Set((state && state.claimedIds) || []);
    const selected = state && typeof state.selectedTitle === "string" ? state.selectedTitle : C.DEFAULT_TITLE;
    const list = [
      {
        id: "default",
        title: C.DEFAULT_TITLE,
        emblem: "✦",
        unlocked: true,
        equipped: selected === C.DEFAULT_TITLE,
        achievementId: null,
        achievementName: "Enlistment",
        requirement: "Default pilot title",
        accent: "#38e2ff"
      }
    ];
    for (const id of C.ACHIEVEMENT_ORDER) {
      const def = C.ACHIEVEMENTS[id];
      if (!def.reward.title) continue;
      list.push({
        id: def.id,
        title: def.reward.title,
        emblem: def.emblem,
        unlocked: claimed.has(def.id),
        equipped: selected === def.reward.title,
        achievementId: def.id,
        achievementName: def.name,
        requirement: `Claim ${def.name}`,
        accent: def.accent
      });
    }
    return list;
  }

  function normalizeState(raw) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const out = defaultState();

    const claimed = [];
    if (Array.isArray(src.claimedIds)) {
      for (const id of src.claimedIds) {
        if (typeof id === "string" && C.ACHIEVEMENTS[id] && !claimed.includes(id)) claimed.push(id);
      }
    }
    out.claimedIds = claimed;

    const announced = [];
    if (Array.isArray(src.announcedIds)) {
      for (const id of src.announcedIds) {
        if (typeof id === "string" && C.ACHIEVEMENTS[id] && !announced.includes(id)) announced.push(id);
      }
    }
    for (const id of claimed) {
      if (!announced.includes(id)) announced.push(id);
    }
    out.announcedIds = announced;

    const titles = getTitles(out);
    const selected = typeof src.selectedTitle === "string" ? src.selectedTitle : C.DEFAULT_TITLE;
    const match = titles.find((entry) => entry.unlocked && entry.title === selected);
    out.selectedTitle = match ? match.title : C.DEFAULT_TITLE;
    return out;
  }

  // ---------- Evaluation ----------

  function buildMetrics(stats, ctx) {
    const st = stats || {};
    const c = ctx || {};
    const killsByType = st.killsByType || {};
    const oreByType = st.oreByType || {};
    const sectors = Array.isArray(st.sectorsVisited) ? st.sectorsVisited : [];
    const owned = Array.isArray(c.ownedShipIds) ? c.ownedShipIds : [];
    const upgrades = c.upgrades || {};

    let upgradesTotal = 0;
    let maxUpgradeLevel = 0;
    let allMaxed = true;
    for (const id of C.UPGRADE_ORDER) {
      const def = C.UPGRADES[id];
      const lvl = safeInt(upgrades[id], 0, 0, def.maxLevel);
      upgradesTotal += lvl;
      if (lvl > maxUpgradeLevel) maxUpgradeLevel = lvl;
      if (lvl < def.maxLevel) allMaxed = false;
    }

    return {
      kills: safeInt(st.kills, 0, 0, 999999999),
      archonKills: safeInt(killsByType.archon, 0, 0, 999999999),
      overlordKills: safeInt(killsByType.overlord, 0, 0, 999999999),
      lancerKills: safeInt(killsByType.lancer, 0, 0, 999999999),
      wardenKills: safeInt(killsByType.warden, 0, 0, 999999999),
      rocketsFired: safeInt(st.rocketsFired, 0, 0, 999999999),
      ore: safeInt(st.ore, 0, 0, 999999999),
      solarite: safeInt(oreByType.solarite, 0, 0, 999999999),
      cargo: safeInt(st.cargo, 0, 0, 999999999),
      jumps: safeInt(st.jumps, 0, 0, 999999999),
      sectorsVisited: C.SECTOR_ORDER.filter((id) => sectors.includes(id)).length,
      a3Visited: sectors.includes("A-3") ? 1 : 0,
      a4Visited: sectors.includes("A-4") ? 1 : 0,
      missionsClaimed: safeInt(st.missionsClaimed, 0, 0, 999999999),
      ownsVanguard: owned.includes("vanguard") ? 1 : 0,
      ownsTitan: owned.includes("titan") ? 1 : 0,
      ownsAllShips: C.SHIP_ORDER.every((id) => owned.includes(id)) ? 1 : 0,
      upgradesTotal,
      maxUpgradeLevel,
      allMaxed: allMaxed ? 1 : 0,
      level: safeInt(c.level, 1, 1, 999)
    };
  }

  function list(state, stats, ctx) {
    const metrics = buildMetrics(stats, ctx);
    const claimedSet = new Set((state && state.claimedIds) || []);
    return C.ACHIEVEMENT_ORDER.map((id) => {
      const def = C.ACHIEVEMENTS[id];
      const value = Math.max(0, Math.floor(metrics[def.metric] || 0));
      const progress = Math.min(def.goal, value);
      const completed = value >= def.goal;
      const claimed = claimedSet.has(id);
      return {
        id: def.id,
        category: def.category,
        categoryName: def.categoryName,
        accent: def.accent,
        name: def.name,
        emblem: def.emblem,
        description: def.description,
        metric: def.metric,
        goal: def.goal,
        reward: def.reward,
        value,
        progress,
        pct: Math.round((progress / def.goal) * 100),
        completed,
        claimed,
        ready: completed && !claimed,
        status: claimed ? "claimed" : completed ? "ready" : progress > 0 ? "active" : "locked"
      };
    });
  }

  function getSummary(entries) {
    let claimed = 0;
    let ready = 0;
    for (const entry of entries || []) {
      if (entry.claimed) claimed += 1;
      else if (entry.ready) ready += 1;
    }
    return {
      total: (entries || []).length,
      claimed,
      ready,
      completed: claimed + ready
    };
  }

  function announce(state, entries) {
    if (!state) return [];
    if (!Array.isArray(state.announcedIds)) state.announcedIds = [];
    const announced = new Set(state.announcedIds);
    const newly = [];
    for (const entry of entries || []) {
      if (entry.ready && !announced.has(entry.id)) {
        state.announcedIds.push(entry.id);
        announced.add(entry.id);
        newly.push(entry);
      }
    }
    return newly;
  }

  function syncAnnounced(state, entries) {
    if (!state) return 0;
    if (!Array.isArray(state.announcedIds)) state.announcedIds = [];
    const announced = new Set(state.announcedIds);
    let added = 0;
    for (const entry of entries || []) {
      if ((entry.completed || entry.claimed) && !announced.has(entry.id)) {
        state.announcedIds.push(entry.id);
        announced.add(entry.id);
        added += 1;
      }
    }
    return added;
  }

  function claim(state, id, stats, ctx) {
    const def = C.ACHIEVEMENTS[id];
    if (!def) return { ok: false, message: "Award unavailable." };
    if (!state) return { ok: false, message: "Award unavailable." };
    if (state.claimedIds.includes(id)) {
      return { ok: false, message: `${def.name} reward already claimed.` };
    }
    const entry = list(state, stats, ctx).find((item) => item.id === id);
    if (!entry || !entry.completed) {
      return { ok: false, message: `${def.name} is not complete yet.` };
    }
    state.claimedIds.push(id);
    if (!state.announcedIds.includes(id)) state.announcedIds.push(id);

    const reward = def.reward;
    let titleUnlocked = null;
    let titleEquipped = false;
    if (reward.title) {
      titleUnlocked = reward.title;
      if (state.selectedTitle === C.DEFAULT_TITLE) {
        state.selectedTitle = reward.title;
        titleEquipped = true;
      }
    }
    return {
      ok: true,
      achievement: def,
      entry,
      rewards: reward,
      titleUnlocked,
      titleEquipped,
      message: `${def.name} reward claimed!`
    };
  }

  function selectTitle(state, title) {
    if (!state) return { ok: false, message: "Title unavailable." };
    const offering = getTitles(state).find((item) => item.title === title);
    if (!offering || !offering.unlocked) {
      return { ok: false, message: "That title is still locked." };
    }
    if (state.selectedTitle === offering.title) {
      return { ok: true, unchanged: true, message: `${offering.title} is already equipped.` };
    }
    state.selectedTitle = offering.title;
    return { ok: true, message: `Title equipped: ${offering.title}.` };
  }

  function rewardParts(rewards) {
    const parts = [];
    if (!rewards) return parts;
    if (rewards.credits) parts.push({ kind: "credits", text: `+${formatNum(rewards.credits)} CR` });
    if (rewards.xp) parts.push({ kind: "xp", text: `+${formatNum(rewards.xp)} XP` });
    if (rewards.ammo && C.AMMO_TYPES[rewards.ammo.id]) {
      parts.push({
        kind: "ammo",
        text: `+${formatNum(rewards.ammo.qty)} ${C.AMMO_TYPES[rewards.ammo.id].label}`
      });
    }
    if (rewards.title) parts.push({ kind: "title", text: `TITLE · ${rewards.title}` });
    return parts;
  }

  NS.Achievements = {
    defaultState,
    normalizeState,
    defaultStats,
    normalizeStats,
    markSector,
    recordKill,
    recordOre,
    recordCargo,
    recordJump,
    recordRocket,
    recordDeath,
    recordShipBought,
    recordUpgradeBought,
    recordMissionClaimed,
    recordEarned,
    addPlaySeconds,
    buildMetrics,
    list,
    getSummary,
    announce,
    syncAnnounced,
    claim,
    getTitles,
    selectTitle,
    rewardParts,
    formatDuration
  };
})(window);
