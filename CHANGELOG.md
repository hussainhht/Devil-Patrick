# Changelog — Devil Patrick: The Christmas Nightmare

## [Unreleased]

### Smoother movement
- The camera keeps a constant distance under uneven frame times, hit-stop and slow motion, and looking around takes effect in the same frame.
- Dash and dodge flow back into the run instead of stopping dead. Dash, jump and enemy lunge distances no longer depend on the frame rate.
- Patrick eases onto curbs and props, a finished spin no longer unwinds backwards, and he does not run on the spot against a wall.
- Auto quality aims for a steady 60 fps by lowering anti-aliasing and shadow detail in small steps. It gives the detail back if that does not help.
- Raiders, effects and the street are prepared while loading, so they no longer stall the first fight.

### Fixed
- Inventory and shop portraits showed a piece of the fallen character when opened after a knockout. Portraits now always use a standing pose and fit every hat and claw.
- Enemies shook in place behind wide buildings instead of walking round them.
- One very strong hit could skip the boss shield phase.
- Space jumped while turning dialogue pages, and Escape paused instead of closing the dialogue.
- HUD elements covered each other on small windows and phones, and showed above the pause menu.
- Touch dash and dodge buttons could stick. Reduced flash left a permanent red vignette.
- Fog from a random event could leak into the next run, a captain's second mutation could be lost, and a damaged best score showed as NaN.
- Shadow edges crawled while walking and crossing roads flickered.

## [0.3.0] — Evolution

### Patrick evolves during a run
- **Mutations.** Every wave (and every beacon in Mission Mode) raises three shells. Walk into one, press `1` `2` `3`, or tap its card. Nine mutations, three levels each: Storm Knuckles, Vent Slam, Urchin Guard, Leech Kiss, Pop Goes the Fish, Cold Current, Whirlpool, Ink Decoy and Titan Mitt. An ignored offer picks for you when the fight starts.
- **Fusions.** Own both halves of a pair to unlock Maelstrom, Thermal Shock, Blood Moon, Kraken Ink or Thunderfist. Cards that complete a fusion are gold and slightly more likely to appear.
- **Apex Form.** Patrick grows with every level, wears one orbiting pearl per level, and at six levels becomes bigger, faster and 20% stronger.
- Builds last for one run. Nothing is bought and saved progress is unchanged.

### Jib, your baby jellyfish
- Hatches after wave 2 (or the first beacon), floats at Patrick's shoulder and zaps the nearest raider. Every captain or beacon grows it: level 2 also heals you, level 3 also blocks one hit every 14 s.

### Wave twists (Infinite Play)
- Two waves in every five bend a rule: **Low Gravity**, **Gold Rush** (Shell Coins on every KO), **Blackout** and **Feeding Frenzy** (faster fish, triple Devil Meter). Captain waves never carry one.

### New combat depth
- **Perfect dodge.** Dodge (`R`) in the last 0.3 s of an enemy windup to slow time; the next hit counters for 2.5x.
- **Domino KOs.** A flying body damages and bowls over whoever it hits.
- **Damage numbers** and a slow-motion final blow on the last raider of a wave.

### The reef adapts (Infinite Play)
- From wave 3 some raiders are **Giant**, **Swift** or **Volatile** (explodes 0.75 s after its KO). Raider health keeps climbing past wave 4 and their damage past wave 5. From wave 6 a second squad arrives when the first is nearly gone.
- Every fifth wave is led by **Captain Barnacle** (**Captain Krampus** on The Frozen Night), who calls down telegraphed anchors that also hurt his own crew. Sinking him heals you fully and pays two mutations.

### Presentation
- New HDR bloom, vignette, impact and bullet-time pass. Off on Low quality, dropped automatically before resolution when the frame rate is low, and calmed by the Reduced flash and Reduced motion settings.
- Six new synthesised sound cues.

## [0.2.0] — The Christmas Nightmare (Major Content Update)

### New Playable Map: **The Frozen Night**
- Explore a brand-new permanent snowy underwater horror-festive town featuring falling 3D snow, twinkling lights, aurora skies, and distinct landmarks: Central Frost Plaza & Giant Haunted Christmas Tree, Abandoned Gift Workshop, Frozen Lake & Winter Pier, Suspicious Kringle Cabin, Abandoned Festive Market, Frozen Residential Street, and hidden winter alcoves.
- Fully playable across Mission Mode (with new winter beacons and boss encounter), Infinite Play, and all difficulty levels.

### New Christmas Monsters & Boss
- **Frost Brute:** Glacier-armored hulk draped in tangled holiday lights with heavy ground-frost ring slams.
- **Jingle Stalker:** Fast Krampus imp with jingle-bell dash warnings and razor lunges.
- **Haunted Snowman:** Stands motionless in plain sight until approached, waking with glowing eyes and heavy sweeps.
- **Gift Mimic:** Disguised as an oversized wrapped present that snaps open into a lunging ambush.
- **The Frost Regent:** New Mission Mode boss for The Frozen Night with crystalline shockwave rings and festive guard waves.
- Festive holiday accessories added to patrol units inside The Frozen Night.

### New Friendly NPC: **The Lost Visitor**
- Meet a confused, nervous visitor standing on Coral Row who doesn't belong to this twisted reef.
- Press `E` or `T` (or tap the on-screen prompt on touch devices) to talk, with animated subtitles, dialogue progression, and dynamic reactions based on your exploration, secrets found, and difficulty.

### Nightmare Difficulty & Upgraded Enemy AI
- Centralized 4-tier difficulty selector: **Easy**, **Normal**, **Hard**, and **Nightmare**.
- **Nightmare Mode** introduces dense fog, reduced healing, smarter flanking, line-of-sight checks, last-known-position tracking, acoustic sound investigation, active search behavior, and improved anti-stuck path recovery.
- Earns **2.0x Coins**, **1.75x XP**, exclusive achievements, and an exclusive earnable cosmetic.

### Shell Coins, Item Shop, Inventory & 18 New Skins (26 Total)
- Earn permanent **Shell Coins** through active survival, pearls, challenges, beacons, waves, victories, secrets, hidden presents, and achievements (100% earned in-game — zero microtransactions or loot boxes).
- Browse the new **Item Shop** and **Inventory & Loadout** screens with category/rarity/collection filters, purchase confirmations, and an interactive **real-time 3D rotatable & zoomable character preview** (including Devil Mode preview!).
- **18 brand-new visually distinct 3D skins** across Common, Uncommon, Rare, Epic, Legendary, and Secret/Exclusive tiers, each with custom 3D accessories and procedural outfits:
  - *Common:* Reef Punk, Baywatch Star, Deckhand Swab
  - *Uncommon:* Gingerbread Brawler, Workshop Elf, Abyssal Welder
  - *Rare:* Krampus Claus, Frostbite Snowman, Spectral Wraith, Neon Striker
  - *Epic:* Iron Nutcracker, Molten Core, Glacier Monarch
  - *Legendary:* Abyssal Sovereign, Astral Nova
  - *Exclusive Earnables:* Nightmare Sovereign, Echo of Coral, Winter Legend

### Secrets, Hidden Presents, Achievements, Statistics & Random Events
- Discover hidden mysteries, puzzles, lore notes, and secret caches across Coral Row, The Dark, and The Frozen Night — plus 6 hidden Christmas Presents tucked around The Frozen Night.
- Unlock **20 Achievements** (including hidden mysteries) and track detailed career and per-map stats on the new **Statistics** screen.
- Atmospheric random events (distant bells, winter squalls, flickering lights, phantom footsteps, rift whispers) enhance replayability without disrupting combat fairness.
- Uncover an optional **Secret Ending** in The Frozen Night by piecing together clues across worlds.

### Audio, Accessibility, Save Migration & Bug Fixes
- 12 new synthesized holiday, horror, shop, and interaction SFX cues + map-aware ambience and snow footsteps.
- New Accessibility settings: **Subtitles**, **Reduced Flashing**, **Reduced Camera Shake**, and **Reduced Motion**.
- Revamped **Match Results** screen with full XP, Coin, secret, achievement, and cosmetic unlock breakdowns.
- Seamless v1 -> v2 local save migration preserving all prior XP, levels, Reef Pass tiers, skill trees, skins, and wave records.
- Bug fixes: closed boss ring bench-standing exploit, fixed high-speed lunge tunneling with swept checks, aligned enemy ground telegraphs to locked attack yaw, fixed tail animation overwrite, refreshed hard-police LOD cache on mid-run sync, guarded touch joystick zero-width math, and sanitized settings storage loading.
