(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});

  const WORLD = Object.freeze({
    width: 4800,
    height: 4800,
    baseX: 2400,
    baseY: 2400,
    safeRadius: 340,
    gateRadius: 112,
    edgePadding: 44,
    defaultSectorId: "A-1",
    laserRange: 490,
    rocketRange: 640,
    lockRange: 980,
    aimConeRange: 680,
    aimConeHalfAngle: Math.PI / 5.5,
    pickupMagnetRadius: 88,
    pickupCollectRadius: 32,
    boostDuration: 2.3,
    boostSpeedMult: 1.65,
    baseBoostCooldown: 6.0,
    rocketCooldown: 4.5,
    fireInterval: 0.42,
    respawnSeconds: 3,
    invulnSeconds: 3.0,
    startingCredits: 1500
  });

  const SHIPS = Object.freeze({
    viper: Object.freeze({
      id: "viper",
      name: "Viper",
      role: "INTERCEPTOR",
      description: "Agile scout fighter with twin wingtip lasers and high cruise speed.",
      hull: 120,
      shield: 80,
      speed: 255,
      laserDamage: 18,
      rocketDamage: 48,
      price: 0,
      laserColor: "#48f0ff",
      accent: "#fbbf24",
      hullColor: "#d9f6ff",
      wingColor: "#2f6b94",
      radius: 21
    }),
    vanguard: Object.freeze({
      id: "vanguard",
      name: "Vanguard",
      role: "STRIKE CRUISER",
      description: "Balanced combat cruiser built for mid-sector hunting and sustained fire.",
      hull: 220,
      shield: 170,
      speed: 235,
      laserDamage: 29,
      rocketDamage: 76,
      price: 8500,
      laserColor: "#63e8ff",
      accent: "#38e2b2",
      hullColor: "#d6eefc",
      wingColor: "#28587e",
      radius: 25
    }),
    titan: Object.freeze({
      id: "titan",
      name: "Titan",
      role: "DREADNOUGHT",
      description: "Heavily shielded warship capable of standing toe-to-toe with Overlords and Archons.",
      hull: 400,
      shield: 340,
      speed: 188,
      laserDamage: 42,
      rocketDamage: 112,
      price: 24000,
      laserColor: "#a4b8ff",
      accent: "#ff9b48",
      hullColor: "#e3ecf5",
      wingColor: "#354a68",
      radius: 30
    })
  });

  const SHIP_ORDER = Object.freeze(["viper", "vanguard", "titan"]);
  const DEFAULT_SHIP_ID = "viper";

  const UPGRADES = Object.freeze({
    laser: Object.freeze({
      id: "laser",
      name: "Laser Core",
      short: "+18% DMG / lvl",
      description: "Amplifies both pulse laser and plasma rocket damage.",
      maxLevel: 5,
      baseCost: 900,
      costGrowth: 1.85,
      bonusPerLevel: 0.18
    }),
    shield: Object.freeze({
      id: "shield",
      name: "Shield Gen",
      short: "+25% SHD / lvl",
      description: "Expands maximum shield capacity and recharge speed.",
      maxLevel: 5,
      baseCost: 850,
      costGrowth: 1.8,
      bonusPerLevel: 0.25
    }),
    hull: Object.freeze({
      id: "hull",
      name: "Hull Armor",
      short: "+25% HULL / lvl",
      description: "Reinforces ship plating for higher maximum hull integrity.",
      maxLevel: 5,
      baseCost: 800,
      costGrowth: 1.75,
      bonusPerLevel: 0.25
    }),
    engine: Object.freeze({
      id: "engine",
      name: "Ion Drive",
      short: "+8% SPD / lvl",
      description: "Raises cruise speed and shortens afterburner cooldown.",
      maxLevel: 5,
      baseCost: 750,
      costGrowth: 1.75,
      bonusPerLevel: 0.08
    })
  });

  const UPGRADE_ORDER = Object.freeze(["laser", "shield", "hull", "engine"]);

  const AMMO_TYPES = Object.freeze({
    x1: Object.freeze({
      id: "x1",
      label: "x1",
      name: "Pulse Cell (x1)",
      role: "STANDARD",
      description: "Reliable unlimited pulse laser ammunition.",
      multiplier: 1.0,
      color: "#48f0ff",
      beamWidth: 1.9,
      unlimited: true,
      shieldDrain: false,
      starterQty: 0,
      packQty: 0,
      packCost: 0
    }),
    x2: Object.freeze({
      id: "x2",
      label: "x2",
      name: "Ion Charge (x2)",
      role: "HIGH OUTPUT",
      description: "Doubles laser damage for fast hunting in A-1 and A-2.",
      multiplier: 2.0,
      color: "#ffcb47",
      beamWidth: 2.5,
      unlimited: false,
      shieldDrain: false,
      starterQty: 200,
      packQty: 250,
      packCost: 450,
      bulkPacks: 4,
      bulkCost: 1650
    }),
    x3: Object.freeze({
      id: "x3",
      label: "x3",
      name: "Plasma Core (x3)",
      role: "HEAVY BURST",
      description: "Triple laser output built to melt Overlords and Archons.",
      multiplier: 3.0,
      color: "#4eff8a",
      beamWidth: 3.1,
      unlimited: false,
      shieldDrain: false,
      starterQty: 75,
      packQty: 150,
      packCost: 750,
      bulkPacks: 4,
      bulkCost: 2750
    }),
    sab: Object.freeze({
      id: "sab",
      label: "SAB",
      name: "Shield Siphon",
      role: "SHIELD DRAIN",
      description: "Drains enemy shields at 2.0x power and restores 85% to yours.",
      multiplier: 2.0,
      color: "#b085ff",
      beamWidth: 2.4,
      unlimited: false,
      shieldDrain: true,
      drainRatio: 0.85,
      starterQty: 100,
      packQty: 200,
      packCost: 550,
      bulkPacks: 4,
      bulkCost: 2000
    })
  });

  const AMMO_ORDER = Object.freeze(["x1", "x2", "x3", "sab"]);
  const DEFAULT_AMMO_ID = "x1";

  const NPC_TYPES = Object.freeze({
    skimmer: Object.freeze({
      id: "skimmer",
      name: "Skimmer",
      hull: 75,
      shield: 24,
      speed: 122,
      damage: 5,
      aggression: 460,
      attackRange: 290,
      fireRate: 1.75,
      credits: 55,
      xp: 45,
      color: "#4be382",
      coreColor: "#1d5d38",
      radius: 17,
      minBand: 480,
      maxBand: 1450
    }),
    corsair: Object.freeze({
      id: "corsair",
      name: "Corsair",
      hull: 165,
      shield: 85,
      speed: 96,
      damage: 11,
      aggression: 590,
      attackRange: 350,
      fireRate: 1.95,
      credits: 145,
      xp: 120,
      color: "#ff5c77",
      coreColor: "#632033",
      radius: 21,
      minBand: 760,
      maxBand: 1950
    }),
    sentinel: Object.freeze({
      id: "sentinel",
      name: "Sentinel",
      hull: 300,
      shield: 240,
      speed: 74,
      damage: 18,
      aggression: 680,
      attackRange: 400,
      fireRate: 2.25,
      credits: 320,
      xp: 265,
      color: "#b08dff",
      coreColor: "#3a256e",
      radius: 25,
      minBand: 960,
      maxBand: 2200
    }),
    viperion: Object.freeze({
      id: "viperion",
      name: "Viperion",
      hull: 340,
      shield: 260,
      speed: 132,
      damage: 22,
      aggression: 720,
      attackRange: 410,
      fireRate: 1.65,
      credits: 440,
      xp: 360,
      color: "#2bf5d2",
      coreColor: "#124c48",
      radius: 23,
      minBand: 650,
      maxBand: 2150
    }),
    overlord: Object.freeze({
      id: "overlord",
      name: "Overlord",
      hull: 680,
      shield: 480,
      speed: 58,
      damage: 28,
      aggression: 760,
      attackRange: 440,
      fireRate: 2.45,
      credits: 760,
      xp: 620,
      color: "#ff9b45",
      coreColor: "#5e2d14",
      radius: 33,
      minBand: 1200,
      maxBand: 2280
    }),
    archon: Object.freeze({
      id: "archon",
      name: "Archon",
      hull: 1550,
      shield: 1150,
      speed: 52,
      damage: 42,
      aggression: 840,
      attackRange: 470,
      fireRate: 2.15,
      credits: 2100,
      xp: 1550,
      color: "#ff5266",
      coreColor: "#4f1022",
      radius: 40,
      minBand: 1100,
      maxBand: 2200
    }),
    lancer: Object.freeze({
      id: "lancer",
      name: "Lancer",
      hull: 420,
      shield: 320,
      speed: 62,
      damage: 36,
      aggression: 760,
      attackRange: 600,
      fireRate: 3.0,
      credits: 560,
      xp: 430,
      color: "#ffd166",
      coreColor: "#6b4a12",
      radius: 27,
      minBand: 900,
      maxBand: 2150
    }),
    warden: Object.freeze({
      id: "warden",
      name: "Shard Warden",
      hull: 5200,
      shield: 3600,
      speed: 50,
      damage: 24,
      aggression: 1450,
      attackRange: 520,
      fireRate: 2.4,
      credits: 4200,
      xp: 3200,
      color: "#7ef7d4",
      coreColor: "#0d4a44",
      radius: 46,
      minBand: 1180,
      maxBand: 2080,
      boss: true
    })
  });

  const NPC_ORDER = Object.freeze(["skimmer", "corsair", "sentinel", "viperion", "overlord", "archon", "lancer", "warden"]);

  const ORE_TYPES = Object.freeze({
    gold: Object.freeze({
      id: "gold",
      color: "#ffcb47",
      glow: "#ffb829",
      credits: 35,
      xp: 20,
      shieldRestore: 0,
      label: "GOLD ORE"
    }),
    cyan: Object.freeze({
      id: "cyan",
      color: "#4be8ff",
      glow: "#1cc8ff",
      credits: 15,
      xp: 12,
      shieldRestore: 0.18,
      label: "ENERGY CRYSTAL"
    }),
    nova: Object.freeze({
      id: "nova",
      color: "#c494ff",
      glow: "#9e5eff",
      credits: 95,
      xp: 50,
      shieldRestore: 0.08,
      label: "NOVA SHARD"
    }),
    solarite: Object.freeze({
      id: "solarite",
      color: "#ff8c42",
      glow: "#ff5b2e",
      credits: 160,
      xp: 80,
      shieldRestore: 0.12,
      label: "SOLARITE"
    })
  });

  const RANKS = Object.freeze([
    "Cadet",
    "Pilot",
    "Scout",
    "Striker",
    "Ace",
    "Vanguard",
    "Commander",
    "Warlord",
    "Star Marshal",
    "Apex Legend"
  ]);

  const MISSION_TRACKS = Object.freeze({
    combat: Object.freeze({
      id: "combat",
      name: "COMBAT",
      title: "Strike Operations",
      tagline: "Break hostile patrols across the sector network and topple the Rift's apex warships.",
      accent: "#ff8a5c",
      missions: Object.freeze([
        Object.freeze({
          id: "combat-1",
          title: "First Blood",
          brief: "Scout patrols are probing the A-1 trade lanes. Push them back and prove your Viper is combat-ready.",
          objective: Object.freeze({ type: "kill", enemy: "skimmer", count: 5 }),
          rewards: Object.freeze({ credits: 350, xp: 140, ammo: Object.freeze({ id: "x2", qty: 40 }) })
        }),
        Object.freeze({
          id: "combat-2",
          title: "Corsair Hunt",
          brief: "Corsair raiders are stripping cargo convoys in the inner sectors. Hunt down four of them.",
          objective: Object.freeze({ type: "kill", enemy: "corsair", count: 4 }),
          rewards: Object.freeze({ credits: 650, xp: 260, ammo: Object.freeze({ id: "x2", qty: 70 }) })
        }),
        Object.freeze({
          id: "combat-3",
          title: "Sentinel Break",
          brief: "Armoured Sentinels anchor the enemy battle line. Crack their shields and break three of them.",
          objective: Object.freeze({ type: "kill", enemy: "sentinel", count: 3 }),
          rewards: Object.freeze({ credits: 1000, xp: 460, ammo: Object.freeze({ id: "x3", qty: 50 }) })
        }),
        Object.freeze({
          id: "combat-4",
          title: "Warlord's Due",
          brief: "Overlord battlecruisers project hostile power across the corridor. Take out two of them.",
          objective: Object.freeze({ type: "kill", enemy: "overlord", count: 2 }),
          rewards: Object.freeze({ credits: 1700, xp: 800, ammo: Object.freeze({ id: "x3", qty: 90 }) })
        }),
        Object.freeze({
          id: "combat-5",
          title: "Apex Predator",
          brief: "An Archon has entered Sector A-3. Break the flagship and the Rift will remember your name.",
          objective: Object.freeze({ type: "kill", enemy: "archon", count: 1 }),
          rewards: Object.freeze({ credits: 3200, xp: 1500, ammo: Object.freeze({ id: "sab", qty: 120 }) })
        })
      ])
    }),
    salvage: Object.freeze({
      id: "salvage",
      name: "SALVAGE",
      title: "Ore Syndicate",
      tagline: "Harvest rare minerals, recover drifting cargo, and fuel the frontier war effort.",
      accent: "#ffcf56",
      missions: Object.freeze([
        Object.freeze({
          id: "salvage-1",
          title: "Prospector's Start",
          brief: "Gold Ore is the backbone of the frontier economy. Scoop up a starter haul from the belt.",
          objective: Object.freeze({ type: "ore", ore: "gold", count: 8 }),
          rewards: Object.freeze({ credits: 300, xp: 110, ammo: Object.freeze({ id: "x2", qty: 40 }) })
        }),
        Object.freeze({
          id: "salvage-2",
          title: "Charge the Grid",
          brief: "Energy Crystals top up your shields on pickup. Harvest a batch for the fleet reserve.",
          objective: Object.freeze({ type: "ore", ore: "cyan", count: 6 }),
          rewards: Object.freeze({ credits: 500, xp: 220, ammo: Object.freeze({ id: "x2", qty: 60 }) })
        }),
        Object.freeze({
          id: "salvage-3",
          title: "Nova Seeker",
          brief: "Nova Shards are scattered through the outer belts. Bring back four of them.",
          objective: Object.freeze({ type: "ore", ore: "nova", count: 4 }),
          rewards: Object.freeze({ credits: 850, xp: 400, ammo: Object.freeze({ id: "x3", qty: 45 }) })
        }),
        Object.freeze({
          id: "salvage-4",
          title: "Cargo Sweep",
          brief: "Hostiles jettison supply crates before their hulls vent. Recover eight crates before the timers run out.",
          objective: Object.freeze({ type: "cargo", count: 8 }),
          rewards: Object.freeze({ credits: 1200, xp: 560, ammo: Object.freeze({ id: "sab", qty: 80 }) })
        }),
        Object.freeze({
          id: "salvage-5",
          title: "Solarite Rush",
          brief: "Solarite burns hot enough to power capital ships. Claim five nodes from the outer sectors.",
          objective: Object.freeze({ type: "ore", ore: "solarite", count: 5 }),
          rewards: Object.freeze({ credits: 2800, xp: 1200, ammo: Object.freeze({ id: "x3", qty: 100 }) })
        })
      ])
    }),
    expedition: Object.freeze({
      id: "expedition",
      name: "EXPEDITION",
      title: "Frontier Charter",
      tagline: "Chart the jump-gate corridor, fight in distant sectors, and master the Apex Rift.",
      accent: "#b28cff",
      missions: Object.freeze([
        Object.freeze({
          id: "expedition-1",
          title: "Into the Corridor",
          brief: "The A-2 Jump Gate sits on the far edge of A-1. Plot a course, fly through, and open the corridor.",
          objective: Object.freeze({ type: "jump", to: "A-2", count: 1 }),
          rewards: Object.freeze({ credits: 450, xp: 190, ammo: Object.freeze({ id: "x2", qty: 60 }) })
        }),
        Object.freeze({
          id: "expedition-2",
          title: "Nebula Sweep",
          brief: "Hostile patrols have dug into the A-2 Nebula Corridor. Destroy five ships in that sector.",
          objective: Object.freeze({ type: "kill", sector: "A-2", count: 5 }),
          rewards: Object.freeze({ credits: 900, xp: 400, ammo: Object.freeze({ id: "x3", qty: 50 }) })
        }),
        Object.freeze({
          id: "expedition-3",
          title: "Rift Breaker",
          brief: "The red gate in A-2 leads to the Apex Rift. Jump through and stake your claim on A-3.",
          objective: Object.freeze({ type: "jump", to: "A-3", count: 1 }),
          rewards: Object.freeze({ credits: 1300, xp: 560, ammo: Object.freeze({ id: "sab", qty: 70 }) })
        }),
        Object.freeze({
          id: "expedition-4",
          title: "Rift Guardians",
          brief: "Viperion interceptors rule the A-3 kill zones. Shoot down three of them in the Rift.",
          objective: Object.freeze({ type: "kill", enemy: "viperion", sector: "A-3", count: 3 }),
          rewards: Object.freeze({ credits: 1900, xp: 900, ammo: Object.freeze({ id: "x3", qty: 90 }) })
        }),
        Object.freeze({
          id: "expedition-5",
          title: "Sovereign of the Rift",
          brief: "Only an Archon can hold the Apex Rift. Destroy one in A-3 to complete the charter.",
          objective: Object.freeze({ type: "kill", enemy: "archon", sector: "A-3", count: 1 }),
          rewards: Object.freeze({ credits: 4000, xp: 1800, ammo: Object.freeze({ id: "sab", qty: 130 }) })
        })
      ])
    }),
    shard: Object.freeze({
      id: "shard",
      name: "SHARD BELT",
      title: "Warden Protocol",
      tagline: "Hunt the crystal legions of A-4, shatter the Shard Warden, and break the Belt's ancient vault.",
      accent: "#7ef7d4",
      missions: Object.freeze([
        Object.freeze({
          id: "shard-1",
          title: "Edge of the Belt",
          brief: "The jade gate in A-3 opens into the Shard Belt. Cross the threshold and enter sector A-4.",
          objective: Object.freeze({ type: "jump", to: "A-4", count: 1 }),
          rewards: Object.freeze({ credits: 2200, xp: 1000, ammo: Object.freeze({ id: "sab", qty: 80 }) })
        }),
        Object.freeze({
          id: "shard-2",
          title: "Railgun Vanguard",
          brief: "Lancer frigates guard the crystal lanes of A-4. Break four of them inside the Shard Belt.",
          objective: Object.freeze({ type: "kill", enemy: "lancer", sector: "A-4", count: 4 }),
          rewards: Object.freeze({ credits: 2800, xp: 1300, ammo: Object.freeze({ id: "x3", qty: 100 }) })
        }),
        Object.freeze({
          id: "shard-3",
          title: "Crystal Shell",
          brief: "The Shard Warden anchors the Belt. Crack its crystal shell, expose the core, and bring it down in A-4.",
          objective: Object.freeze({ type: "kill", enemy: "warden", sector: "A-4", count: 1 }),
          rewards: Object.freeze({ credits: 4000, xp: 1800, ammo: Object.freeze({ id: "sab", qty: 130 }) })
        }),
        Object.freeze({
          id: "shard-4",
          title: "Solarite Tithe",
          brief: "The Belt's shattered crust bleeds Solarite. Harvest eight nodes to fuel the strike fleet.",
          objective: Object.freeze({ type: "ore", ore: "solarite", count: 8 }),
          rewards: Object.freeze({ credits: 3400, xp: 1500, ammo: Object.freeze({ id: "x3", qty: 120 }) })
        }),
        Object.freeze({
          id: "shard-5",
          title: "Warden's End",
          brief: "The Warden reforms as long as its core shard survives. Shatter it twice in A-4 to seal the Belt.",
          objective: Object.freeze({ type: "kill", enemy: "warden", sector: "A-4", count: 2 }),
          rewards: Object.freeze({ credits: 6500, xp: 3000, ammo: Object.freeze({ id: "sab", qty: 200 }) })
        })
      ])
    })
  });

  const MISSION_TRACK_ORDER = Object.freeze(["combat", "salvage", "expedition", "shard"]);

  const ORE_ORDER = Object.freeze(["gold", "cyan", "nova", "solarite"]);

  const ACHIEVEMENT_CATEGORIES = Object.freeze({
    combat: Object.freeze({ id: "combat", name: "COMBAT", accent: "#ff8a5c" }),
    salvage: Object.freeze({ id: "salvage", name: "SALVAGE", accent: "#ffcf56" }),
    exploration: Object.freeze({ id: "exploration", name: "EXPLORATION", accent: "#b28cff" }),
    fleet: Object.freeze({ id: "fleet", name: "FLEET", accent: "#38e2ff" }),
    contracts: Object.freeze({ id: "contracts", name: "CONTRACTS", accent: "#4be382" })
  });

  const ACHIEVEMENT_CATEGORY_ORDER = Object.freeze([
    "combat",
    "salvage",
    "exploration",
    "fleet",
    "contracts"
  ]);

  const ACHIEVEMENT_DEFS = [
    // Combat
    {
      id: "first_blood",
      category: "combat",
      name: "First Blood",
      emblem: "✦",
      description: "Destroy your first hostile ship.",
      metric: "kills",
      goal: 1,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "hunter",
      category: "combat",
      name: "Hunter's Mark",
      emblem: "✧",
      description: "Destroy 25 hostile ships.",
      metric: "kills",
      goal: 25,
      reward: { credits: 450, xp: 180 }
    },
    {
      id: "shipbreaker",
      category: "combat",
      name: "Shipbreaker",
      emblem: "▲",
      description: "Destroy 100 hostile ships.",
      metric: "kills",
      goal: 100,
      reward: { credits: 1400, xp: 550, ammo: { id: "x3", qty: 50 }, title: "SHIPBREAKER" }
    },
    {
      id: "rift_legend",
      category: "combat",
      name: "Rift Legend",
      emblem: "★",
      description: "Destroy 300 hostile ships.",
      metric: "kills",
      goal: 300,
      reward: { credits: 3200, xp: 1300, title: "RIFT LEGEND" }
    },
    {
      id: "overlord_hunter",
      category: "combat",
      name: "Warlord's End",
      emblem: "◆",
      description: "Destroy 3 Overlord battlecruisers.",
      metric: "overlordKills",
      goal: 3,
      reward: { credits: 650, xp: 280 }
    },
    {
      id: "archon_slayer",
      category: "combat",
      name: "Archon Slayer",
      emblem: "✹",
      description: "Destroy an Archon flagship.",
      metric: "archonKills",
      goal: 1,
      reward: { credits: 800, xp: 350, ammo: { id: "sab", qty: 60 }, title: "ARCHON SLAYER" }
    },
    {
      id: "torpedo_ace",
      category: "combat",
      name: "Torpedo Ace",
      emblem: "➤",
      description: "Fire 25 plasma rockets.",
      metric: "rocketsFired",
      goal: 25,
      reward: { credits: 400, xp: 160 }
    },
    {
      id: "lancer_hunter",
      category: "combat",
      name: "Lancer Hunter",
      emblem: "✦",
      description: "Destroy 10 Lancer railgun frigates.",
      metric: "lancerKills",
      goal: 10,
      reward: { credits: 850, xp: 350, ammo: { id: "x3", qty: 40 } }
    },
    {
      id: "warden_slayer",
      category: "combat",
      name: "Warden Slayer",
      emblem: "❖",
      description: "Shatter the Shard Warden in the A-4 Shard Belt.",
      metric: "wardenKills",
      goal: 1,
      reward: { credits: 2200, xp: 950, ammo: { id: "sab", qty: 90 }, title: "WARDEN SLAYER" }
    },

    // Salvage
    {
      id: "ore_rookie",
      category: "salvage",
      name: "Ore Rookie",
      emblem: "◈",
      description: "Collect 10 ore pickups.",
      metric: "ore",
      goal: 10,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "ore_magnate",
      category: "salvage",
      name: "Ore Magnate",
      emblem: "✦",
      description: "Collect 100 ore pickups.",
      metric: "ore",
      goal: 100,
      reward: { credits: 950, xp: 400, ammo: { id: "x2", qty: 80 } }
    },
    {
      id: "ore_tycoon",
      category: "salvage",
      name: "Asteroid Tycoon",
      emblem: "★",
      description: "Collect 400 ore pickups.",
      metric: "ore",
      goal: 400,
      reward: { credits: 2800, xp: 1200, title: "ASTEROID TYCOON" }
    },
    {
      id: "solarite_baron",
      category: "salvage",
      name: "Solarite Baron",
      emblem: "✹",
      description: "Collect 25 Solarite.",
      metric: "solarite",
      goal: 25,
      reward: { credits: 900, xp: 400, ammo: { id: "x3", qty: 60 } }
    },
    {
      id: "crate_runner",
      category: "salvage",
      name: "Crate Runner",
      emblem: "⬢",
      description: "Recover 10 cargo crates.",
      metric: "cargo",
      goal: 10,
      reward: { credits: 350, xp: 150 }
    },
    {
      id: "salvage_king",
      category: "salvage",
      name: "Salvage King",
      emblem: "◆",
      description: "Recover 40 cargo crates.",
      metric: "cargo",
      goal: 40,
      reward: { credits: 1400, xp: 600, ammo: { id: "sab", qty: 70 }, title: "SALVAGE KING" }
    },

    // Exploration
    {
      id: "gate_runner",
      category: "exploration",
      name: "Gate Runner",
      emblem: "➤",
      description: "Jump through a sector gate for the first time.",
      metric: "jumps",
      goal: 1,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "rift_walker",
      category: "exploration",
      name: "Rift Walker",
      emblem: "✦",
      description: "Enter the Apex Rift in sector A-3.",
      metric: "a3Visited",
      goal: 1,
      reward: { credits: 450, xp: 200 }
    },
    {
      id: "pathfinder",
      category: "exploration",
      name: "Pathfinder",
      emblem: "◎",
      description: "Visit three sectors of the network.",
      metric: "sectorsVisited",
      goal: 3,
      reward: { credits: 550, xp: 250 }
    },
    {
      id: "shard_breaker",
      category: "exploration",
      name: "Shard Breaker",
      emblem: "★",
      description: "Enter the Shard Belt in sector A-4.",
      metric: "a4Visited",
      goal: 1,
      reward: { credits: 900, xp: 400 }
    },
    {
      id: "void_voyager",
      category: "exploration",
      name: "Void Voyager",
      emblem: "★",
      description: "Make 25 gate jumps.",
      metric: "jumps",
      goal: 25,
      reward: { credits: 1100, xp: 480, title: "VOID VOYAGER" }
    },

    // Fleet
    {
      id: "cruiser_command",
      category: "fleet",
      name: "Cruiser Command",
      emblem: "◆",
      description: "Add a Vanguard cruiser to your fleet.",
      metric: "ownsVanguard",
      goal: 1,
      reward: { credits: 300, xp: 120 }
    },
    {
      id: "titan_fleet",
      category: "fleet",
      name: "Titan Commander",
      emblem: "▲",
      description: "Add a Titan dreadnought to your fleet.",
      metric: "ownsTitan",
      goal: 1,
      reward: { credits: 800, xp: 350, title: "TITAN COMMANDER" }
    },
    {
      id: "full_arsenal",
      category: "fleet",
      name: "Full Arsenal",
      emblem: "★",
      description: "Own all three ships in the fleet lineup.",
      metric: "ownsAllShips",
      goal: 1,
      reward: { credits: 1500, xp: 650, ammo: { id: "sab", qty: 80 } }
    },
    {
      id: "field_refit",
      category: "fleet",
      name: "Field Refit",
      emblem: "⬢",
      description: "Install 4 total ship system upgrades.",
      metric: "upgradesTotal",
      goal: 4,
      reward: { credits: 400, xp: 160 }
    },
    {
      id: "peak_performance",
      category: "fleet",
      name: "Peak Performance",
      emblem: "✦",
      description: "Max any single ship system to LVL 5.",
      metric: "maxUpgradeLevel",
      goal: 5,
      reward: { credits: 1000, xp: 450, ammo: { id: "x3", qty: 60 } }
    },
    {
      id: "ultimate_refit",
      category: "fleet",
      name: "Fleet Architect",
      emblem: "★",
      description: "Max all four ship systems to LVL 5.",
      metric: "allMaxed",
      goal: 1,
      reward: { credits: 5000, xp: 2000, title: "FLEET ARCHITECT" }
    },
    {
      id: "rising_star",
      category: "fleet",
      name: "Rising Star",
      emblem: "✧",
      description: "Reach pilot level 10.",
      metric: "level",
      goal: 10,
      reward: { credits: 900, xp: 300 }
    },
    {
      id: "sector_legend",
      category: "fleet",
      name: "Sector Legend",
      emblem: "★",
      description: "Reach pilot level 20.",
      metric: "level",
      goal: 20,
      reward: { credits: 2400, xp: 800, title: "SECTOR LEGEND" }
    },

    // Contracts
    {
      id: "contractor",
      category: "contracts",
      name: "Contractor",
      emblem: "◈",
      description: "Claim your first contract reward.",
      metric: "missionsClaimed",
      goal: 1,
      reward: { credits: 200, xp: 80 }
    },
    {
      id: "reliable_operative",
      category: "contracts",
      name: "Reliable Operative",
      emblem: "✧",
      description: "Claim 5 contract rewards.",
      metric: "missionsClaimed",
      goal: 5,
      reward: { credits: 650, xp: 280 }
    },
    {
      id: "contract_master",
      category: "contracts",
      name: "Contract Master",
      emblem: "★",
      description: "Claim all 20 contract rewards.",
      metric: "missionsClaimed",
      goal: 20,
      reward: { credits: 3500, xp: 1500, title: "CONTRACT MASTER" }
    }
  ];

  const ACHIEVEMENTS = {};
  for (const def of ACHIEVEMENT_DEFS) {
    const cat = ACHIEVEMENT_CATEGORIES[def.category];
    const reward = Object.assign({}, def.reward);
    if (reward.ammo) reward.ammo = Object.freeze(reward.ammo);
    ACHIEVEMENTS[def.id] = Object.freeze({
      id: def.id,
      category: def.category,
      categoryName: cat.name,
      accent: cat.accent,
      name: def.name,
      emblem: def.emblem,
      description: def.description,
      metric: def.metric,
      goal: def.goal,
      reward: Object.freeze(reward)
    });
  }

  const ACHIEVEMENT_ORDER = Object.freeze(ACHIEVEMENT_DEFS.map((def) => def.id));
  const DEFAULT_TITLE = "ROOKIE PILOT";

  // Deterministic PRNG so each sector keeps its own memorable asteroid belt.
  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildSectorAsteroids(seed, count, hasBase, gates, sizeMin, sizeMax) {
    const rng = createSeededRandom(seed);
    const list = [];
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      let radius = sizeMin + rng() * (sizeMax - sizeMin);
      let valid = false;
      for (let attempt = 0; attempt < 28; attempt++) {
        x = 200 + rng() * (WORLD.width - 400);
        y = 200 + rng() * (WORLD.height - 400);
        if (hasBase && Math.hypot(x - WORLD.baseX, y - WORLD.baseY) < WORLD.safeRadius + radius + 125) {
          continue;
        }
        let nearGate = false;
        for (let g = 0; g < gates.length; g++) {
          if (Math.hypot(x - gates[g].x, y - gates[g].y) < WORLD.gateRadius + radius + 150) {
            nearGate = true;
            break;
          }
        }
        if (nearGate) continue;

        let overlaps = false;
        for (let j = 0; j < list.length; j++) {
          if (Math.hypot(x - list[j].x, y - list[j].y) < radius + list[j].radius + 110) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) {
          valid = true;
          break;
        }
      }
      if (!valid) continue;

      const verts = [];
      const sides = 7 + Math.floor(rng() * 4);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const jitter = 0.78 + rng() * 0.34;
        verts.push({ x: Math.cos(a) * radius * jitter, y: Math.sin(a) * radius * jitter });
      }
      const craters = [];
      const cCount = 2 + Math.floor(rng() * 3);
      for (let c = 0; c < cCount; c++) {
        const ca = rng() * Math.PI * 2;
        const cd = rng() * radius * 0.45;
        craters.push({
          x: Math.cos(ca) * cd,
          y: Math.sin(ca) * cd,
          r: radius * (0.12 + rng() * 0.14)
        });
      }
      list.push({
        x,
        y,
        radius,
        angle: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 0.08,
        verts,
        craters,
        tint: rng()
      });
    }
    return list;
  }

  const SECTOR_DEFS = {
    "A-1": {
      id: "A-1",
      name: "Home Frontier",
      threat: "LOW",
      threatColor: "#4be382",
      hasBase: true,
      rewardMult: 1.0,
      oreCount: 44,
      oreWeights: { gold: 56, cyan: 30, nova: 14 },
      spawnCounts: { skimmer: 9, corsair: 6, sentinel: 3, overlord: 1 },
      palette: {
        bgCenter: "#0b1a2e",
        bgMid: "#06101e",
        bgEdge: "#03070f",
        grid: "rgba(42, 96, 132, 0.16)",
        border: "rgba(56, 226, 255, 0.48)",
        nebulae: [
          { x: 1100, y: 1200, rx: 720, ry: 520, color: "rgba(22, 118, 178, 0.14)" },
          { x: 3550, y: 1350, rx: 680, ry: 540, color: "rgba(104, 58, 186, 0.11)" },
          { x: 1350, y: 3650, rx: 760, ry: 560, color: "rgba(26, 134, 128, 0.10)" },
          { x: 3680, y: 3500, rx: 700, ry: 600, color: "rgba(168, 48, 88, 0.09)" },
          { x: 2400, y: 2400, rx: 640, ry: 640, color: "rgba(38, 168, 224, 0.12)" }
        ],
        rockLight: "#5c6f84",
        rockLightAlt: "#676e80",
        rockMid: "#2b3749",
        rockDark: "#121a28",
        rockStroke: "#4d647c"
      },
      gates: [
        {
          id: "a1-to-a2",
          x: 4160,
          y: 1320,
          targetSector: "A-2",
          spawnX: 780,
          spawnY: 3440,
          color: "#2bf5d2",
          label: "GATE -> A-2"
        }
      ],
      seed: 733199,
      asteroidCount: 40,
      asteroidMin: 26,
      asteroidMax: 64
    },
    "A-2": {
      id: "A-2",
      name: "Nebula Corridor",
      threat: "MEDIUM",
      threatColor: "#ffcb47",
      hasBase: false,
      rewardMult: 1.35,
      oreCount: 48,
      oreWeights: { gold: 32, cyan: 30, nova: 24, solarite: 14 },
      spawnCounts: { corsair: 7, sentinel: 6, viperion: 5, overlord: 2 },
      palette: {
        bgCenter: "#0b222a",
        bgMid: "#06141d",
        bgEdge: "#03080e",
        grid: "rgba(44, 138, 132, 0.17)",
        border: "rgba(43, 245, 210, 0.45)",
        nebulae: [
          { x: 1200, y: 1400, rx: 780, ry: 540, color: "rgba(18, 168, 146, 0.16)" },
          { x: 3500, y: 1650, rx: 740, ry: 580, color: "rgba(128, 72, 206, 0.13)" },
          { x: 2400, y: 2400, rx: 860, ry: 620, color: "rgba(28, 136, 168, 0.11)" },
          { x: 1500, y: 3600, rx: 700, ry: 520, color: "rgba(218, 148, 38, 0.10)" },
          { x: 3800, y: 3600, rx: 720, ry: 560, color: "rgba(22, 168, 128, 0.12)" }
        ],
        rockLight: "#4c747a",
        rockLightAlt: "#646982",
        rockMid: "#223b44",
        rockDark: "#0e1d24",
        rockStroke: "#3f7a80"
      },
      gates: [
        {
          id: "a2-to-a1",
          x: 640,
          y: 3520,
          targetSector: "A-1",
          spawnX: 3990,
          spawnY: 1420,
          color: "#38e2ff",
          label: "GATE -> A-1"
        },
        {
          id: "a2-to-a3",
          x: 4160,
          y: 2400,
          targetSector: "A-3",
          spawnX: 820,
          spawnY: 2400,
          color: "#ff6b52",
          label: "GATE -> A-3"
        }
      ],
      seed: 441807,
      asteroidCount: 46,
      asteroidMin: 28,
      asteroidMax: 68
    },
    "A-3": {
      id: "A-3",
      name: "Apex Rift",
      threat: "HIGH",
      threatColor: "#ff5c77",
      hasBase: false,
      rewardMult: 1.75,
      oreCount: 52,
      oreWeights: { gold: 18, cyan: 22, nova: 34, solarite: 26 },
      spawnCounts: { sentinel: 6, viperion: 6, overlord: 4, archon: 2, lancer: 2 },
      palette: {
        bgCenter: "#24101b",
        bgMid: "#140811",
        bgEdge: "#070308",
        grid: "rgba(176, 62, 82, 0.16)",
        border: "rgba(255, 82, 102, 0.56)",
        nebulae: [
          { x: 1400, y: 1200, rx: 820, ry: 560, color: "rgba(196, 48, 72, 0.16)" },
          { x: 3400, y: 1600, rx: 780, ry: 600, color: "rgba(224, 112, 34, 0.13)" },
          { x: 2600, y: 2700, rx: 900, ry: 650, color: "rgba(136, 32, 92, 0.14)" },
          { x: 1400, y: 3750, rx: 760, ry: 520, color: "rgba(176, 44, 64, 0.12)" },
          { x: 3800, y: 3500, rx: 740, ry: 560, color: "rgba(240, 128, 38, 0.12)" }
        ],
        rockLight: "#7c585c",
        rockLightAlt: "#82644e",
        rockMid: "#3e262e",
        rockDark: "#1c0e14",
        rockStroke: "#8a4b56"
      },
      gates: [
        {
          id: "a3-to-a2",
          x: 640,
          y: 2400,
          targetSector: "A-2",
          spawnX: 3980,
          spawnY: 2400,
          color: "#2bf5d2",
          label: "GATE -> A-2"
        },
        {
          id: "a3-to-a4",
          x: 4160,
          y: 2400,
          targetSector: "A-4",
          spawnX: 820,
          spawnY: 2400,
          color: "#b8ff6e",
          label: "GATE -> A-4"
        }
      ],
      seed: 912341,
      asteroidCount: 50,
      asteroidMin: 30,
      asteroidMax: 76
    },
    "A-4": {
      id: "A-4",
      name: "Shard Belt",
      threat: "EXTREME",
      threatColor: "#ffb347",
      hasBase: false,
      rewardMult: 2.2,
      oreCount: 58,
      oreWeights: { gold: 14, cyan: 18, nova: 32, solarite: 36 },
      spawnCounts: { sentinel: 4, viperion: 5, overlord: 4, lancer: 6, archon: 1, warden: 1 },
      palette: {
        bgCenter: "#0c2421",
        bgMid: "#071714",
        bgEdge: "#030b0a",
        grid: "rgba(72, 190, 142, 0.16)",
        border: "rgba(126, 255, 184, 0.5)",
        nebulae: [
          { x: 1200, y: 1300, rx: 800, ry: 560, color: "rgba(28, 188, 136, 0.16)" },
          { x: 3500, y: 1500, rx: 760, ry: 600, color: "rgba(236, 168, 48, 0.12)" },
          { x: 2400, y: 2400, rx: 880, ry: 650, color: "rgba(40, 164, 124, 0.12)" },
          { x: 1400, y: 3600, rx: 740, ry: 540, color: "rgba(90, 210, 180, 0.14)" },
          { x: 3700, y: 3600, rx: 760, ry: 580, color: "rgba(214, 142, 42, 0.11)" }
        ],
        rockLight: "#5f7f78",
        rockLightAlt: "#75856a",
        rockMid: "#2a413d",
        rockDark: "#0f1d1a",
        rockStroke: "#5a9a88"
      },
      gates: [
        {
          id: "a4-to-a3",
          x: 640,
          y: 2400,
          targetSector: "A-3",
          spawnX: 3980,
          spawnY: 2400,
          color: "#ff6b52",
          label: "GATE -> A-3"
        }
      ],
      seed: 558127,
      asteroidCount: 54,
      asteroidMin: 30,
      asteroidMax: 82
    }
  };

  const SECTORS = {};
  const SECTOR_ORDER = Object.freeze(["A-1", "A-2", "A-3", "A-4"]);
  for (const id of SECTOR_ORDER) {
    const d = SECTOR_DEFS[id];
    SECTORS[id] = Object.freeze({
      id: d.id,
      name: d.name,
      threat: d.threat,
      threatColor: d.threatColor,
      hasBase: d.hasBase,
      rewardMult: d.rewardMult,
      oreCount: d.oreCount,
      oreWeights: Object.freeze(d.oreWeights),
      spawnCounts: Object.freeze(d.spawnCounts),
      palette: Object.freeze(d.palette),
      gates: Object.freeze(d.gates.map((g) => Object.freeze(g))),
      asteroids: buildSectorAsteroids(d.seed, d.asteroidCount, d.hasBase, d.gates, d.asteroidMin, d.asteroidMax)
    });
  }

  function getSector(id) {
    return SECTORS[id] || SECTORS[WORLD.defaultSectorId];
  }

  function getUpgradeCost(upgradeId, currentLevel) {
    const def = UPGRADES[upgradeId];
    if (!def || currentLevel >= def.maxLevel) return null;
    return Math.round((def.baseCost * Math.pow(def.costGrowth, currentLevel)) / 25) * 25;
  }

  function getLevelInfo(xp) {
    let level = 1;
    let needed = 200;
    let remaining = Math.max(0, Math.floor(xp));
    while (remaining >= needed && level < 50) {
      remaining -= needed;
      level += 1;
      needed = Math.round(200 * Math.pow(1.36, level - 1));
    }
    const rankIndex = Math.min(RANKS.length - 1, Math.floor((level - 1) / 2));
    return {
      level,
      rank: RANKS[rankIndex],
      currentXp: remaining,
      nextXp: needed,
      ratio: needed > 0 ? Math.min(1, remaining / needed) : 1
    };
  }

  function computeShipStats(shipId, upgrades) {
    const ship = SHIPS[shipId] || SHIPS[DEFAULT_SHIP_ID];
    const u = upgrades || {};
    const hullLvl = u.hull || 0;
    const shieldLvl = u.shield || 0;
    const laserLvl = u.laser || 0;
    const engineLvl = u.engine || 0;

    return {
      ship,
      maxHull: Math.round(ship.hull * (1 + hullLvl * UPGRADES.hull.bonusPerLevel)),
      maxShield: Math.round(ship.shield * (1 + shieldLvl * UPGRADES.shield.bonusPerLevel)),
      speed: Math.round(ship.speed * (1 + engineLvl * UPGRADES.engine.bonusPerLevel)),
      boostCooldown: Math.max(3.4, WORLD.baseBoostCooldown - engineLvl * 0.45),
      shieldRegenMult: 1 + shieldLvl * 0.16,
      laserDamage: Math.round(ship.laserDamage * (1 + laserLvl * UPGRADES.laser.bonusPerLevel)),
      rocketDamage: Math.round(ship.rocketDamage * (1 + laserLvl * UPGRADES.laser.bonusPerLevel))
    };
  }

  NS.Config = {
    WORLD,
    SHIPS,
    SHIP_ORDER,
    DEFAULT_SHIP_ID,
    UPGRADES,
    UPGRADE_ORDER,
    AMMO_TYPES,
    AMMO_ORDER,
    DEFAULT_AMMO_ID,
    NPC_TYPES,
    NPC_ORDER,
    ORE_TYPES,
    ORE_ORDER,
    MISSION_TRACKS,
    MISSION_TRACK_ORDER,
    ACHIEVEMENT_CATEGORIES,
    ACHIEVEMENT_CATEGORY_ORDER,
    ACHIEVEMENTS,
    ACHIEVEMENT_ORDER,
    DEFAULT_TITLE,
    SECTORS,
    SECTOR_ORDER,
    getSector,
    getUpgradeCost,
    getLevelInfo,
    computeShipStats
  };
})(window);
