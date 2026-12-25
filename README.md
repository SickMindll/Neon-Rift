# Neon Rift: Sector 7

A top-down browser space MMO-style prototype. The player explores a large 2D sector with a camera that follows the ship.

## X-1 NPC population

X-1 spawns three NPC types: Scavix, Scavix Raider and Scavix Prime. The starting population is weighted 10:4:2 (16 NPCs total). Replacements use the same weight ratio. The previous Colossus definition remains in the NPC registry for a future map but is excluded from X-1's spawn configuration.

NPC classes patrol across the map, use their own combat stats, and attack when the player enters their aggression range. NPC kills and cargo pickups award credits and experience.

## Controls
- Desktop: click a point in space to fly there; use WASD or arrow keys for continuous movement. Click a hostile ship to lock it. Press Space to fire; when locked, weapons automatically engage in range.
- Touchscreen: use the bottom-left analog joystick for 360-degree flight. Press and hold the bottom-right target control, drag around it to turn the ship-origin targeting cone, and release to lock the NPC nearest the cone center. Tapping the space field also sets a flight destination.

Cargo boxes and ore can be collected by flying close. Hull and shields regenerate gradually after combat. The prototype is local to the browser and does not save progress or connect to a server yet.
