# Neon Rift: Sector 7

A top-down browser space MMO-style prototype. The player explores a large 2D sector with a camera that follows the ship.

## X-1 NPC population

X-1 spawns three NPC types: Scavix, Scavix Raider and Scavix Prime. The starting population is weighted 10:4:2 (16 NPCs total). Replacements use the same weight ratio. The previous Colossus definition remains in the NPC registry for a future map but is excluded from X-1's spawn configuration.

NPC classes patrol across the map, use their own combat stats, and attack when the player enters their aggression range. NPC kills and cargo pickups award credits and experience.

## Controls

- Desktop: click a point in space to fly there; use WASD or arrow keys for continuous movement. Click a hostile ship to lock it. Press Space to fire; when locked, weapons automatically engage in range.
- Touchscreen: use the bottom-left analog joystick for 360-degree flight. Press and hold the bottom-right target control, drag around it to turn the ship-origin targeting cone, and release to lock the NPC nearest the cone center. Tapping the space field also sets a flight destination.

Cargo boxes and ore can be collected by flying close. Hull and shields regenerate gradually after combat.

## Save data and ship recovery

Player progress is stored locally in the current browser or WebView using `localStorage`. The versioned save includes credits, XP, ship position, hull, shield, and ship upgrade level data. The game saves after important changes, every five seconds, and when the page is hidden or closed. NPC positions, cargo positions, targets, and temporary combat effects are not saved.

Progress is not synchronized between devices. If browser storage is blocked or unavailable, the game can still run, but it cannot persist progress. A read error or unsupported save version will not cause default values to overwrite the existing save. Malformed JSON is discarded and a fresh save can be created.

If hull reaches zero, the ship is disabled for three seconds, then respawns at the center of X-1 with 100% hull and 100% shield. It has 2.5 seconds of recovery protection. Credits, XP, and upgrade levels are preserved. **RESET PROGRESS** removes the local save after in-game confirmation.

The prototype has no hangar or ship upgrade interface yet; upgrade level fields are saved as data for later use.
