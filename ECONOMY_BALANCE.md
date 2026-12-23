# Economy & Reward Balance — Devil Patrick: The Christmas Nightmare

## Dual Progression Model
1. **XP (Experience):** Drives Player Level (`floor(xp / 100) + 1`), Reef Pass rewards, Skill Points (9 skills across 3 branches), and unlocking The Dark (`40 XP`). All existing XP sources and milestones remain intact.
2. **Shell Coins (`🪙`):** Permanent earned currency used in the Item Shop for cosmetics and future unlockables. No real-money purchases, loot boxes, or pay-to-win stats.

## Difficulty Multipliers
| Difficulty | XP Multiplier | Coin Multiplier | Gameplay Summary |
|---|---:|---:|---|
| Easy | 0.80x | 0.75x | Relaxed enemy damage/aggression, forgiving heal pearls |
| Normal | 1.00x | 1.00x | Classic arcade balance |
| Hard | 1.35x | 1.50x | Tougher enemies, patrol bubbles, faster cooldowns |
| Nightmare | 1.75x | 2.00x | LOS + memory + sound investigation AI, dense fog, relentless squads |

## Coin Earning Rates (Base before Difficulty Multiplier)
| Source | Base Coins | Frequency / Safeguard |
|---|---:|---|
| Active survival minute | 5 | Requires >= 12 m movement or combat hit in that minute (anti-AFK) |
| Pearl / Festive Ornament pickup | 3 | Max 5 per run (+15 trail completion bonus) |
| Rampage Challenge complete | 10 | Once per match per challenge |
| Mission Beacon restored | 15 | Max 3 per mission run |
| Infinite Wave cleared | 15 | Once per cleared wave |
| Mission Victory (Boss defeated) | 50 | Once per match (`_matchCommitted` idempotent guard) |
| Nightmare Victory Bonus | +50 | Stacked on Nightmare Mission victory |
| Secret discovered | 35–100 | Strictly one-time per secret ID (persisted in `claimedRewards`) |
| Hidden Christmas Present | 30 | Strictly one-time per present ID (6 total = 180 base Coins) |
| Achievement unlocked | 50–200 | Strictly one-time per achievement ID (persisted in `claimedRewards`) |

## Cosmetic Pricing Tiers
| Rarity | Price Range (Coins) | Estimated Playtime to Unlock (Normal) |
|---|---:|---|
| Common | 120 – 220 | 1–2 short runs (~5–10 min) |
| Uncommon | 300 – 450 | 3–4 runs or 2–3 secrets (~15–25 min) |
| Rare | 550 – 850 | 5–8 runs + achievements (~35–50 min) |
| Epic | 1,000 – 1,500 | 10–14 runs / Hard & Nightmare clears |
| Legendary | 1,800 – 2,600 | Long-term prestige grind + Nightmare + Secrets |
| Secret / Exclusive | Not purchasable | Earned only via Nightmare, Secrets, or All Presents |

## Anti-Exploit & Integrity Guarantees
- Atomic purchase transactions reject negative balances, insufficient funds, duplicate purchases, and invalid IDs.
- UI purchase button locks during confirmation to prevent accidental double-clicks.
- All one-time rewards (secrets, presents, achievements) write a unique reward key into `profile.claimedRewards` before granting Coins/XP.
- Match completion commits exactly once per match via `Game._matchCommitted`.
- *Honest Client-Side Note:* Because Devil Patrick is a 100% local client-side browser game using `localStorage`, save integrity is protected against accidental corruption and malformed tampering via schema validation, not against a user manually editing browser storage directly.
