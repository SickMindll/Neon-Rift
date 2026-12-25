(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;

  const ENEMY_PLURALS = Object.freeze({
    skimmer: Object.freeze(["Skimmer", "Skimmers"]),
    corsair: Object.freeze(["Corsair", "Corsairs"]),
    sentinel: Object.freeze(["Sentinel", "Sentinels"]),
    viperion: Object.freeze(["Viperion", "Viperions"]),
    overlord: Object.freeze(["Overlord", "Overlords"]),
    archon: Object.freeze(["Archon", "Archons"]),
    lancer: Object.freeze(["Lancer", "Lancers"]),
    warden: Object.freeze(["Shard Warden", "Shard Wardens"])
  });

  const ORE_LABELS = Object.freeze({
    gold: Object.freeze(["Gold Ore", "Gold Ore"]),
    cyan: Object.freeze(["Energy Crystal", "Energy Crystals"]),
    nova: Object.freeze(["Nova Shard", "Nova Shards"]),
    solarite: Object.freeze(["Solarite", "Solarite"])
  });

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeNumber(v, fallback, min, max) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : fallback;
  }

  function formatNum(n) {
    return Math.floor(n).toLocaleString("en-US");
  }

  function missionCount(mission) {
    return Math.max(1, (mission && mission.objective && mission.objective.count) || 1);
  }

  function findFirstActive(state, preferredTrackId) {
    if (!state || !state.tracks) return null;
    const order = [];
    if (preferredTrackId && C.MISSION_TRACKS[preferredTrackId]) order.push(preferredTrackId);
    for (const id of C.MISSION_TRACK_ORDER) {
      if (id !== preferredTrackId) order.push(id);
    }
    for (const id of order) {
      const ts = state.tracks[id];
      const track = C.MISSION_TRACKS[id];
      if (ts && track && ts.missionIndex < track.missions.length) {
        return track.missions[ts.missionIndex].id;
      }
    }
    return null;
  }

  function defaultState() {
    const tracks = {};
    for (const trackId of C.MISSION_TRACK_ORDER) {
      tracks[trackId] = { missionIndex: 0, progress: 0 };
    }
    return {
      version: 1,
      tracks,
      trackedMissionId: findFirstActive({ tracks }, null)
    };
  }

  function normalize(raw) {
    const out = { version: 1, tracks: {}, trackedMissionId: null };
    const rawTracks =
      raw && typeof raw === "object" && raw.tracks && typeof raw.tracks === "object" ? raw.tracks : {};

    for (const trackId of C.MISSION_TRACK_ORDER) {
      const missions = C.MISSION_TRACKS[trackId].missions;
      const src = rawTracks[trackId] && typeof rawTracks[trackId] === "object" ? rawTracks[trackId] : {};
      const index = Math.floor(safeNumber(src.missionIndex, 0, 0, missions.length));
      let progress = 0;
      if (index < missions.length) {
        progress = Math.floor(safeNumber(src.progress, 0, 0, missionCount(missions[index])));
      }
      out.tracks[trackId] = { missionIndex: index, progress };
    }

    let tracked = raw && typeof raw === "object" && typeof raw.trackedMissionId === "string" ? raw.trackedMissionId : null;
    if (tracked) {
      const info = findMission(out, tracked);
      if (!info || !info.isCurrent) tracked = null;
    }
    out.trackedMissionId = tracked || findFirstActive(out, null);
    return out;
  }

  function findMission(state, missionId) {
    if (!state || typeof missionId !== "string") return null;
    for (const trackId of C.MISSION_TRACK_ORDER) {
      const track = C.MISSION_TRACKS[trackId];
      const index = track.missions.findIndex((m) => m.id === missionId);
      if (index === -1) continue;
      const ts = (state.tracks && state.tracks[trackId]) || { missionIndex: 0, progress: 0 };
      const total = track.missions.length;
      const count = missionCount(track.missions[index]);
      const claimed = index < ts.missionIndex;
      const isCurrent = index === ts.missionIndex && ts.missionIndex < total;
      const locked = index > ts.missionIndex;
      let progress = 0;
      if (claimed) progress = count;
      else if (isCurrent) progress = Math.min(count, Math.max(0, ts.progress || 0));
      return {
        trackId,
        track,
        mission: track.missions[index],
        index,
        total,
        trackState: ts,
        claimed,
        isCurrent,
        locked,
        progress,
        count,
        ready: isCurrent && progress >= count,
        done: ts.missionIndex >= total
      };
    }
    return null;
  }

  function getTrackInfo(state, trackId) {
    const track = C.MISSION_TRACKS[trackId];
    if (!track) return null;
    const total = track.missions.length;
    const ts = (state && state.tracks && state.tracks[trackId]) || { missionIndex: 0, progress: 0 };
    const index = clamp(Math.floor(ts.missionIndex || 0), 0, total);
    const done = index >= total;
    const mission = done ? null : track.missions[index];
    const count = mission ? missionCount(mission) : 0;
    const progress = mission ? clamp(Math.floor(ts.progress || 0), 0, count) : 0;
    return {
      trackId,
      track,
      index,
      total,
      done,
      mission,
      count,
      progress,
      ready: !!mission && progress >= count,
      claimedCount: index
    };
  }

  function getTrackedInfo(state) {
    if (!state) return null;
    let info = state.trackedMissionId ? findMission(state, state.trackedMissionId) : null;
    if (!info || !info.isCurrent) {
      const fallback = findFirstActive(state, null);
      if (!fallback) return null;
      info = findMission(state, fallback);
    }
    return info;
  }

  function getSummary(state) {
    let total = 0;
    let claimed = 0;
    let ready = 0;
    for (const trackId of C.MISSION_TRACK_ORDER) {
      const info = getTrackInfo(state, trackId);
      total += info.total;
      claimed += info.claimedCount;
      if (info.ready) ready += 1;
    }
    return { total, claimed, ready };
  }

  function matches(objective, event) {
    if (!objective || !event) return false;
    if (objective.type === "kill") {
      if (event.type !== "kill") return false;
      if (objective.enemy && objective.enemy !== event.enemy) return false;
      if (objective.sector && objective.sector !== event.sector) return false;
      return true;
    }
    if (objective.type === "ore") {
      if (event.type !== "ore") return false;
      if (objective.ore && objective.ore !== event.ore) return false;
      return true;
    }
    if (objective.type === "cargo") return event.type === "cargo";
    if (objective.type === "jump") {
      if (event.type !== "jump") return false;
      if (objective.to && objective.to !== event.to) return false;
      return true;
    }
    return false;
  }

  function applyEvent(state, event) {
    const completed = [];
    let changed = false;
    if (!state || !state.tracks) return { changed, completed };
    for (const trackId of C.MISSION_TRACK_ORDER) {
      const track = C.MISSION_TRACKS[trackId];
      const ts = state.tracks[trackId];
      if (!ts || ts.missionIndex >= track.missions.length) continue;
      const mission = track.missions[ts.missionIndex];
      const count = missionCount(mission);
      if (ts.progress >= count) continue;
      if (!matches(mission.objective, event)) continue;
      ts.progress = Math.min(count, ts.progress + 1);
      changed = true;
      if (ts.progress >= count) {
        completed.push({ trackId, track, mission, missionIndex: ts.missionIndex });
      }
    }
    return { changed, completed };
  }

  function claim(state, trackId) {
    const track = C.MISSION_TRACKS[trackId];
    if (!track || !state || !state.tracks || !state.tracks[trackId]) {
      return { ok: false, message: "Contract unavailable." };
    }
    const ts = state.tracks[trackId];
    const total = track.missions.length;
    if (ts.missionIndex >= total) {
      return { ok: false, message: "All contracts in this track are complete." };
    }
    const mission = track.missions[ts.missionIndex];
    if (ts.progress < missionCount(mission)) {
      return { ok: false, message: `${mission.title} is not complete yet.` };
    }
    ts.missionIndex += 1;
    ts.progress = 0;
    const nextMission = ts.missionIndex < total ? track.missions[ts.missionIndex] : null;
    const trackComplete = ts.missionIndex >= total;
    if (state.trackedMissionId === mission.id) {
      state.trackedMissionId = findFirstActive(state, trackId);
    }
    return {
      ok: true,
      track,
      mission,
      rewards: mission.rewards,
      nextMission,
      trackComplete,
      message: `${mission.title} claimed!`
    };
  }

  function trackMission(state, missionId) {
    const info = findMission(state, missionId);
    if (!info || !info.isCurrent) return false;
    state.trackedMissionId = missionId;
    return true;
  }

  function objectiveText(objective) {
    if (!objective) return "";
    const count = Math.max(1, objective.count || 1);
    if (objective.type === "kill") {
      const where = objective.sector ? ` in ${objective.sector}` : "";
      if (objective.enemy) {
        const names = ENEMY_PLURALS[objective.enemy] || [objective.enemy, objective.enemy + "s"];
        return `Destroy ${count} ${count === 1 ? names[0] : names[1]}${where}`;
      }
      return `Destroy ${count} hostile ${count === 1 ? "ship" : "ships"}${where}`;
    }
    if (objective.type === "ore") {
      const labels = ORE_LABELS[objective.ore] || [objective.ore, objective.ore];
      return `Collect ${count} ${count === 1 ? labels[0] : labels[1]}`;
    }
    if (objective.type === "cargo") {
      return `Recover ${count} cargo ${count === 1 ? "crate" : "crates"}`;
    }
    if (objective.type === "jump") {
      const base = `Jump to sector ${objective.to}`;
      return count > 1 ? `${base} ${count} times` : base;
    }
    return "Complete objective";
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
    return parts;
  }

  NS.Missions = {
    defaultState,
    normalize,
    findMission,
    getTrackInfo,
    getTrackedInfo,
    getSummary,
    matches,
    applyEvent,
    claim,
    trackMission,
    objectiveText,
    rewardParts
  };
})(window);
