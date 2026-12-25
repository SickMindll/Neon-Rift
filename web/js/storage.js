(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  const SAVE_KEY = "orbitstrike_save_v1";
  const SAVE_VERSION = 5;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeNumber(v, fallback, min, max) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : fallback;
  }

  function getLocalStorage() {
    try {
      return global.localStorage || null;
    } catch (_err) {
      return null;
    }
  }

  function defaultUpgrades() {
    return { laser: 0, shield: 0, hull: 0, engine: 0 };
  }

  function defaultAmmo() {
    return {
      x2: C.AMMO_TYPES.x2.starterQty,
      x3: C.AMMO_TYPES.x3.starterQty,
      sab: C.AMMO_TYPES.sab.starterQty
    };
  }

  function defaultSave() {
    const ship = C.SHIPS[C.DEFAULT_SHIP_ID];
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      sectorId: C.WORLD.defaultSectorId,
      credits: C.WORLD.startingCredits,
      xp: 0,
      kills: 0,
      activeShipId: C.DEFAULT_SHIP_ID,
      ownedShipIds: [C.DEFAULT_SHIP_ID],
      activeAmmoId: C.DEFAULT_AMMO_ID,
      ammo: defaultAmmo(),
      upgrades: defaultUpgrades(),
      missions: Missions.defaultState(),
      stats: Achievements.defaultStats(),
      achievements: Achievements.defaultState(),
      player: {
        x: C.WORLD.baseX,
        y: C.WORLD.baseY + 95,
        hull: ship.hull,
        shield: ship.shield
      },
      settings: {
        audio: true,
        haptics: true
      }
    };
  }

  function normalizeSave(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    // Seamlessly migrate v1–v4 saves to v5; refuse unknown/future schema versions.
    if (
      raw.version !== 1 &&
      raw.version !== 2 &&
      raw.version !== 3 &&
      raw.version !== 4 &&
      raw.version !== SAVE_VERSION
    ) {
      return { incompatibleVersion: raw.version };
    }

    const base = defaultSave();
    const owned = Array.isArray(raw.ownedShipIds)
      ? raw.ownedShipIds.filter((id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(C.SHIPS, id))
      : [];
    if (!owned.includes(C.DEFAULT_SHIP_ID)) owned.unshift(C.DEFAULT_SHIP_ID);
    const uniqueOwned = Array.from(new Set(owned));

    const activeShipId =
      typeof raw.activeShipId === "string" && uniqueOwned.includes(raw.activeShipId)
        ? raw.activeShipId
        : C.DEFAULT_SHIP_ID;

    const upgrades = defaultUpgrades();
    if (raw.upgrades && typeof raw.upgrades === "object") {
      for (const id of C.UPGRADE_ORDER) {
        upgrades[id] = Math.floor(safeNumber(raw.upgrades[id], 0, 0, C.UPGRADES[id].maxLevel));
      }
    }

    const sectorId =
      typeof raw.sectorId === "string" && Object.prototype.hasOwnProperty.call(C.SECTORS, raw.sectorId)
        ? raw.sectorId
        : C.WORLD.defaultSectorId;

    const ammo = defaultAmmo();
    if (raw.ammo && typeof raw.ammo === "object") {
      for (const id of ["x2", "x3", "sab"]) {
        ammo[id] = Math.floor(safeNumber(raw.ammo[id], ammo[id], 0, 999999));
      }
    }
    const activeAmmoId =
      typeof raw.activeAmmoId === "string" &&
      Object.prototype.hasOwnProperty.call(C.AMMO_TYPES, raw.activeAmmoId) &&
      (C.AMMO_TYPES[raw.activeAmmoId].unlimited || ammo[raw.activeAmmoId] > 0)
        ? raw.activeAmmoId
        : C.DEFAULT_AMMO_ID;

    const stats = C.computeShipStats(activeShipId, upgrades);
    const playerIn = raw.player && typeof raw.player === "object" ? raw.player : {};
    const settingsIn = raw.settings && typeof raw.settings === "object" ? raw.settings : {};

    const credits = Math.floor(safeNumber(raw.credits, base.credits, 0, 999999999));
    const xp = Math.floor(safeNumber(raw.xp, 0, 0, 999999999));
    const kills = Math.floor(safeNumber(raw.kills, 0, 0, 999999999));
    const missions = Missions.normalize(raw.missions);

    let playerStats;
    if (raw.stats && typeof raw.stats === "object" && !Array.isArray(raw.stats)) {
      playerStats = Achievements.normalizeStats(raw.stats);
    } else {
      // v1–v4 saves predate the profile: seed lifetime counters from what the save already knows.
      const seeded = Achievements.defaultStats();
      seeded.kills = kills;
      seeded.missionsClaimed = Missions.getSummary(missions).claimed;
      seeded.creditsEarned = credits;
      seeded.xpEarned = xp;
      const sectorIndex = Math.max(0, C.SECTOR_ORDER.indexOf(sectorId));
      const sectorPath = C.SECTOR_ORDER.slice(0, sectorIndex + 1);
      seeded.sectorsVisited = [];
      for (const id of sectorPath) Achievements.markSector(seeded, id);
      playerStats = Achievements.normalizeStats(seeded);
    }

    return {
      version: SAVE_VERSION,
      savedAt: safeNumber(raw.savedAt, base.savedAt, 0, Number.MAX_SAFE_INTEGER),
      sectorId,
      credits,
      xp,
      kills,
      activeShipId,
      ownedShipIds: uniqueOwned,
      activeAmmoId,
      ammo,
      upgrades,
      missions,
      stats: playerStats,
      achievements: Achievements.normalizeState(raw.achievements),
      player: {
        x: safeNumber(playerIn.x, base.player.x, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: safeNumber(playerIn.y, base.player.y, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding),
        hull: safeNumber(playerIn.hull, stats.maxHull, 0, stats.maxHull),
        shield: safeNumber(playerIn.shield, stats.maxShield, 0, stats.maxShield)
      },
      settings: {
        audio: settingsIn.audio !== false,
        haptics: settingsIn.haptics !== false
      }
    };
  }

  let canWrite = true;

  function load() {
    const store = getLocalStorage();
    if (!store) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    let text = null;
    try {
      text = store.getItem(SAVE_KEY);
    } catch (_err) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    if (!text) {
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_err) {
      try {
        store.removeItem(SAVE_KEY);
      } catch (_ignore) {}
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    const normalized = normalizeSave(parsed);
    if (!normalized) {
      try {
        store.removeItem(SAVE_KEY);
      } catch (_ignore) {}
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    if (normalized.incompatibleVersion !== undefined) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    canWrite = true;
    return { data: normalized, hasExisting: true };
  }

  function save(payload) {
    if (!canWrite) return false;
    const store = getLocalStorage();
    if (!store) return false;
    try {
      const record = {
        version: SAVE_VERSION,
        savedAt: Date.now(),
        sectorId: payload.sectorId || C.WORLD.defaultSectorId,
        credits: Math.max(0, Math.floor(payload.credits)),
        xp: Math.max(0, Math.floor(payload.xp)),
        kills: Math.max(0, Math.floor(payload.kills)),
        activeShipId: payload.activeShipId,
        ownedShipIds: payload.ownedShipIds.slice(),
        activeAmmoId: payload.activeAmmoId || C.DEFAULT_AMMO_ID,
        ammo: {
          x2: Math.max(0, Math.floor((payload.ammo && payload.ammo.x2) || 0)),
          x3: Math.max(0, Math.floor((payload.ammo && payload.ammo.x3) || 0)),
          sab: Math.max(0, Math.floor((payload.ammo && payload.ammo.sab) || 0))
        },
        upgrades: Object.assign({}, payload.upgrades),
        missions: Missions.normalize(payload.missions),
        stats: Achievements.normalizeStats(payload.stats),
        achievements: Achievements.normalizeState(payload.achievements),
        player: {
          x: Math.round(payload.player.x * 10) / 10,
          y: Math.round(payload.player.y * 10) / 10,
          hull: Math.round(payload.player.hull * 10) / 10,
          shield: Math.round(payload.player.shield * 10) / 10
        },
        settings: {
          audio: !!payload.settings.audio,
          haptics: !!payload.settings.haptics
        }
      };
      store.setItem(SAVE_KEY, JSON.stringify(record));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function clear() {
    const store = getLocalStorage();
    if (!store) return false;
    try {
      store.removeItem(SAVE_KEY);
      canWrite = true;
      return true;
    } catch (_err) {
      return false;
    }
  }

  NS.Storage = {
    SAVE_KEY,
    SAVE_VERSION,
    defaultSave,
    load,
    save,
    clear
  };
})(window);
