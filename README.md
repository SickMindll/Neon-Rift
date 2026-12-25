# OrbitStrike (Android APK)

A landscape DarkOrbit-inspired space combat game built as an offline Android WebView APK (`com.orbitstrike.game`).

## Features

- **Larger Touch Joystick (`v1.7.1`)**: The bottom-left virtual flight joystick is now ~23% larger on landscape phones (`128 px`, up from `104 px`) and scales up to `156 px` on larger displays, with a proportionally larger thumb knob for more comfortable piloting.
- **Shard Belt & Lancer (`v1.7.0`)**: New endgame sector `A-4` Shard Belt (`EXTREME` threat, x2.20 rewards, rich Nova/Solarite yield) reached through a second Jump Gate in `A-3`, with a shattered crystal planet backdrop, glowing amber core fissures, orbiting debris shards, crystal-dust motes, and its own jade/amber palette and minimap. New `Lancer` enemy class — a slow long-range railgun frigate with twin magnetic rails, charging coils, heavy 36-damage shots and a wide amber beam; it patrols `A-4` in force and appears as a rare guard in `A-3`, dropping bonus `x3` ammo and a Nova Shard. Two new achievements (`Shard Breaker`, `Lancer Hunter`) join the awards list.
- **Visual Overhaul (`v1.5.0`)**: Hand-crafted layered vector art for all three player ships (`Viper`, `Vanguard`, `Titan`) and all six enemy classes (`Skimmer`, `Corsair`, `Viperion`, `Sentinel`, `Overlord`, `Archon`) with hull gradients, panel lines, canopies, turrets, animated engine flames, nav beacons, and glowing cores. Environment and combat effects upgraded too: faceted asteroids with rim lighting, crystalline ore pickups with aura pulses, detailed cargo crates with beacons, layered laser beams with impact flares, exhaust-trailing rockets, soft glow particles, a rotating shield bubble, and a subtle screen vignette.
- **Repair Station & Sector Maps (`v1.6.0`)**: The `A-1` repair base is now a full orbital station — armored solar arrays, rotating service ring, docking arms with clamps, central reactor core, radar sweep, comm dish, orbiting maintenance pods, and an upgraded repair bay with triple tractor beams, rotating shield ring, and healing motes while restoring hull/shield. Each sector has its own deep-space backdrop (ringed ocean world in `A-1`, aurora ribbons and a teal gas giant in `A-2`, an accretion singularity in `A-3`), drifting ambient motes, dual-density navigation grid with crosshair ticks, map-edge brackets, richer jump gates with armored rotating rings and label plates, and a redesigned tactical minimap showing nebula footprints, safe zones, ore scatter, gate markers, viewport, and pulsing destination/lock indicators.
- **Fullscreen Landscape Host**: Native Android `WebView` activity (`minSdk 24`, `targetSdk 35`) with immersive system bars, display-cutout support, hardware acceleration, back-button menu integration, and haptic feedback bridge.
- **Sector Network & Jump Gates (`v1.1.0`, expanded in `v1.7.0`)**: Four connected `4800×4800` sectors (`A-1` Home Frontier, `A-2` Nebula Corridor, `A-3` Apex Rift, `A-4` Shard Belt) with distinct visual palettes, asteroid belts, threat tiers, reward multipliers (`x1.00`, `x1.35`, `x1.75`, `x2.20`), animated Jump Gates, directional edge indicators, warp transitions, and minimap gate rings. `A-1` houses the rotating safe repair base.
- **Mission Contracts & Rewards (`v1.3.0`)**: Three passive contract tracks — `COMBAT` (Strike Operations), `SALVAGE` (Ore Syndicate), and `EXPEDITION` (Frontier Charter) — with five sequential contracts each. Objectives track kills (by ship class and/or sector), ore, cargo crates, and gate jumps automatically during play. The HUD tracker pins one active contract and glows gold when a reward is ready to claim. Completed contracts pay credits, XP, and ammo packs (`x2`, `x3`, `SAB`), then unlock the next contract in the track. Claimed and tracked progress persists in the local save; the Mission Log (`MISSIONS` button or `C`) shows tips, progress, rewards, and the full chain for each track.
- **Pilot Profile & Achievements (`v1.4.0`)**: A full pilot dossier (`PILOT` HUD button, `PROFILE` in the pause menu, or `P`) with three tabs. `PILOT` shows your equipped title, rank, level/XP progress, lifetime service record (kills, ore, cargo, jumps, contracts, rockets, fleet, upgrades, earnings, hull losses, flight time) and per-enemy/per-resource breakdowns. `AWARDS` lists 30 achievements across `COMBAT`, `SALVAGE`, `EXPLORATION`, `FLEET`, and `CONTRACTS` with progress bars and claimable rewards (credits, XP, ammo packs, and 10 unlockable pilot titles plus the default `ROOKIE PILOT`). `TITLES` lets you equip any unlocked title. Ready awards pulse on the HUD and tab dots; claiming is manual and rewards are applied once. All counters, claims, and the selected title persist in the save.
- **Touch & Keyboard Controls**:
  - Bottom-left analog joystick (enlarged in `v1.7.1`) + tap space to fly + tap minimap to plot a route.
  - Tap enemies directly to lock, tap `LOCK` to cycle nearest hostile, or hold & drag `LOCK` to sweep a targeting cone from your ship.
  - `FIRE` toggles auto-lasers, `BOOST` activates the afterburner, and `RKT` launches a homing plasma torpedo.
  - Keyboard support: `WASD`/Arrows, `Space` (fire), `Tab` (lock/cycle), `1`–`4` (laser ammo), `E`/`R` (rocket), `J` (jump gate), `Shift` (boost), `H` (hangar), `C` (missions), `P` (profile), `M` (audio), `Esc` (pause/back).
- **Fleet Hangar & Upgrades**: Buy and equip `Viper`, `Vanguard`, and `Titan` (with live vector previews), upgrade `Laser Core`, `Shield Gen`, `Hull Armor`, and `Ion Drive` up to level 5, and stock up in the `AMMO` tab.
- **Enemy Classes & Salvage**: `Skimmer`, `Corsair`, `Sentinel`, `Viperion`, `Overlord`, `Lancer`, and the `Archon` boss patrol threat bands, stay clear of jump pads, drop bonus cargo crates, and respawn automatically. Glowing `Gold Ore`, `Energy Crystal`, `Nova Shard`, and `Solarite` pickups magnetize into your ship.
- **Laser Ammo Arsenal (`v1.2.0`)**: Quick-switch bottom ammo bar (and keys `1`–`4`) for `x1` (unlimited pulse), `x2` (2× damage), `x3` (3× damage), and `SAB` (2× shield drain restoring 85% to your shield). Buy single or bulk packs in the Hangar `AMMO` tab, loot bonus ammo from cargo crates, and auto-fallback to `x1` when depleted.
- **Procedural Audio**: Web Audio synthesizer for lasers, rockets, explosions, pickups, lock chirp, afterburner, level-ups, mission alerts/claims, achievement ready/claim fanfares, and UI feedback.
- **Local Save Only**: Versioned progress (`v5`) saved in `localStorage` (`orbitstrike_save_v1`). Older v1–v4 saves migrate automatically: lifetime stats are seeded from existing kills, claimed contracts, credits, XP, and visited sectors, already-completed achievements are queued as ready to claim without duplicate alerts, and existing mission progress is preserved from v4. No cloud sync.

## Project Layout

- `android/` — `AndroidManifest.xml`, `MainActivity.java`, styles, strings, adaptive + legacy launcher icons.
- `web/` — Offline HTML5 Canvas game (`index.html`, `css/style.css`, `js/{config,missions,achievements,storage,audio,renderer,game,main}.js`).
- `scripts/generate_icons.py` — Pure-Python launcher icon generator.
- `scripts/zipalign.py` — Pure-Python 4-byte APK aligner.
- `build.sh` — Builds, aligns, signs, and verifies `dist/OrbitStrike-v1.7.1.apk`.

## Building

Requires `aapt2`, `javac`, `d8`, `apksigner`, `keytool`, `zip`, `python3`, and Android platform `android.jar` (defaults to `~/.local/share/android-sdk/android-35/android.jar`, override via `ANDROID_JAR`).

```bash
chmod +x build.sh
bash build.sh
```
