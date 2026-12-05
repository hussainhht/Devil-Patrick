# Game Design Document — Devil Patrick

v1.0 · 2026-12-05T13:33Z · Lead (claude-opus-5-5). Later revisions are appended as dated changelog entries at the bottom.

## 1. Pitch
A bright, cheerful, toon-shaded underwater cul-de-sac. Patrick Star wakes up on the wrong side of the rock,
and the fish of the neighbourhood are about to find out. It's a small third-person **rampage sandbox**: wander
Conch Street, punch, spin and belly-slam the fish citizens, build a combo, fill the **Devil Meter** and turn into
**Devil Patrick** (horns, red glow, double damage). The more chaos you cause, the higher the **Heat** (1–5 pitchforks),
and the Bikini Bottom police fish come after you. Survive, score, and clear the rampage challenges.

Tone: Saturday-morning cartoon visuals with dark slapstick: big comic "POW!" bursts, over-the-top
cartoon blood squirts and X-eyed knocked-out fish. The violence is comedic and non-realistic.

## 2. Player — Patrick
| Item | Value |
|---|---|
| Height | ≈2.1 world units (1 unit ≈ 1 m) |
| Walk / run speed | 4.2 / 8.0 u/s (Shift = run) |
| Jump | initial velocity 7.5 u/s, gravity 18 u/s² (slightly floaty: underwater) |
| HP | 100, regenerates 4 HP/s after 6 s without taking damage |
| Rotation | turns to face movement direction (slerp, ≈12 rad/s) |

### Attacks
| Input | Attack | Damage | Range / shape | Notes |
|---|---|---|---|---|
| LMB (tap) | Punch combo: jab → jab → haymaker | 12 / 12 / 28 | 1.9 u, 110° arc | combo window 0.55 s; the 3rd hit knocks the target back hard |
| RMB | Star Spin | 18 | 2.6 u, 360° | cooldown 1.4 s; Patrick spins with arms out |
| LMB or F while airborne | Belly Slam | 30 (+ up to +20 with fall height) | 4.0 u radius shockwave | launches fish upward; camera shake |
| Q (meter full) | Devil Mode | ×2 damage, ×1.25 speed | 12 s | horns, tail, red glow, fire particles |

Every hit gives hit-stop (~60 ms), camera shake, a white flash on the victim, a comic text sprite, a blood burst, and Devil Meter gain.

## 3. NPCs
| Type | Count | HP | Behaviour |
|---|---|---|---|
| Citizen fish (5 body archetypes × random colours / outfits / hats) | 14 at start, respawn up to the cap | 30–55 | wander between waypoints, idle (look around, chat), notice Patrick (look at him, "?!" bubble), flee screaming when they witness violence within 14 u, calm down after 8–12 s out of danger |
| Tough fish ("Bouncer": big, tank top) | 2 | 90 | ignores Patrick until provoked or a friend is hit nearby, then attacks (punch 10 dmg) |
| Police fish (cap and badge) | spawned by Heat (Heat × 1, max 5 alive) | 60 | chase Patrick, baton attack 8 dmg; Heat decays 1 level every 15 s without violence |

Defeated: knockback launch → tumble in water drag → land on their back, X eyes, blood pool spreads.
Bodies stay. The oldest sink into the sand when more than 24 bodies exist. A defeated NPC can never be counted
or damaged again. Citizens respawn at the map edge (walk in) to keep the street populated.

## 4. Progression & scoring
* Score per defeat: citizen 100, tough 250, police 300 × combo multiplier (×1 … ×5, +1 every 3 hits in a 3 s chain).
* Counter of defeated characters, by type.
* **Rampage challenges** (HUD checklist, toast when complete):
  1. Defeat 5 fish · 2. Land a 3-hit combo finisher · 3. Belly-slam 3 fish at once · 4. Reach Heat 3 ·
  5. Defeat a police fish · 6. Become Devil Patrick · 7. Defeat 30 fish.
* Game over when Patrick's HP reaches 0 → results screen (score, defeats, time, best score in localStorage) → Restart.

## 5. World — Conch Street
* Playable disc ≈ 75 u radius, bordered by rock ridges and kelp walls (invisible collision ring at 72 u).
* Main road (paved light-grey with a dashed line) runs E–W. On its north side, in a row facing the road:
  **SpongeBob's pineapple** (west), **Squidward's stone-head house** (centre), **Patrick's rock** (east), about 18 u apart.
* South side: a small park (coral trees, benches), a shop row of generic Bikini Bottom-style buildings
  (metal tube and boat-hull shapes with portholes), a bus-stop sign, mailbox, fences, lamp posts.
* Sky: gradient dome with the "sky flower" pattern; fog; animated caustics on the sand; god-rays; rising bubbles; swaying kelp and sea-grass.

## 6. Camera & controls
Third-person orbit, pointer lock. Mouse = look; wheel = zoom (3.5–9 u). The camera pulls in to avoid clipping into houses and props.
WASD move · Shift run · Space jump · LMB punch / air-slam · RMB spin · F slam · Q Devil Mode · Esc/P pause · M mute · H toggle HUD help.

## 7. UI
Main menu (title over an orbiting live 3D scene): Play, Controls, Settings (volume, quality, mouse sensitivity, invert-Y), Credits.
HUD: HP bar, Devil Meter, Heat pitchforks, score, combo multiplier, defeat counter, challenge list, NPC health bars above damaged NPCs.
Pause: Resume, Restart, Controls, Settings, Main Menu. Game-over screen: stats + Restart + Menu.

## 8. Audio (procedural Web Audio, original)
Ambience pad + bubbles; procedural ukulele + steel-guitar music loop; footsteps (sand / road), jump/land, whooshes, punches,
heavy impacts, splats, fish screams/yelps (formant synthesis), police whistle, Devil Mode roar, UI clicks.

## 9. Out of scope (deliberate)
Interiors, missions with dialogue, vehicles, multiplayer, save games (only best score is stored).

## Changelog
* **v1.1 · 2026-12-05T13:40Z** — House order corrected per research R-01: viewed from the road (looking north), west→east =
  **Patrick's rock, Squidward's stone-head house, SpongeBob's pineapple**. The pineapple gets a curved metal smokestack.
  Patrick's rock has no windows, and a weathervane on top.

- **v1.2 · 2026-12-05T14:14Z · Lead** — ORIGINAL-DESIGN PIVOT (see DEVELOPMENT_LOG LOG-014, REQUIREMENT_CHANGES.csv). Sections 2 and 5 are superseded as follows:
  **Player:** masked sea-star wrestler (tangerine speckled sea star, V-shaped torso, crimson luchador-style mask with white trim and centre stripe,
  purple trunks with orange flames and a gold waistband, red boxing gloves, red boots; devil mode adds horns and tail and darkens the mask). Boxer idle stance.
  **World:** the town is "Coral Row". Hero houses, from west to east along the north side of the road: spiny purple **urchin dome** (player's home, igloo porch),
  red/white **buoy lighthouse** (rotating lamp beam), spiral **conch-shell house** (knobbed spiral ridge, flared door lip). The sky shows the water surface's
  caustic light network (no flower clouds). Street sign "CORAL ROW". Diner "Barnacle Burgers", towers, barrel houses and tiki huts unchanged (generic).
