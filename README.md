# Xn's Forever Warlock Sim.

A DPS simulator for the Warlock in WoW Forever at level 60 against a level-63 raid boss. It simulates every build
× race thousands of times (pets as their own actors, DoTs, procs, mana, Life Tap, execute phase, consumables, raid
buffs) and ranks the builds, with stat weights, per-spell damage, a DoT chart and the full combat log of a sample fight.

Live version: **[xnwlk.github.io/WarlockSIM](https://xnwlk.github.io/WarlockSIM/)** (also as a [Claude artifact](https://claude.ai/artifact/WzHGwM25MtG9kXFG8rcW9W))

Want to press the buttons yourself? **[Forever Warlocking](https://xnwlk.github.io/ForeverWarlocking/)** is the 3D practice sim built on
the same data and mechanics ([its repository](https://github.com/XNWLK/ForeverWarlocking)).

Want it in the game? **[Xn's Warlock Sim](https://www.curseforge.com/wow/addons/xns-warlock-sim)** is the addon ([its repository](https://github.com/XNWLK/WarlockSIMAddon)): it reads
your own character (talents, race, demon and stats) and sims it right there, with the same data and rules. Settings codes
and build codes work both ways, so you can take your character from the game to this page and back.

**How is it calculated?** [MECHANICS.md](MECHANICS.md) is the full rule book: every formula, and what each talent, spell,
pet, racial, raid buff and consumable does in the sim, with worked examples.

## Features

### Build ranking
- Every build × race simulated 1,000 times (adjustable), each fight ±5 s in length (or ± a percentage, your choice), with a fixed random seed so results
  are reproducible.
- One row per build with its best race; expand it to see the other races and a "no race" baseline (what the race adds).
- **Spells & damage** column: your damaging spells, largest first, each with its share of the build's damage, then
  the pet, Demonic Brand, Touch of the Grave and explosives.
- DPS with error margin, gap to the best build, and **stat weights** for spell power, hit, crit, haste and Intellect
  (shown as the spell power they are worth; Spell Pierce in the details).
- Shows every build by default; an optional cut-off hides builds behind the best, and a **pin** keeps any build shown.
- Races: Human, Gnome, Orc, Undead, Troll with their racials (Ruthless, Eureka!, Savage, Blood Fury, Touch of the Grave,
  Berserking…).

### Build details
Click a build for:
- Summary with DPS before and after the execute phase, stat weights and a race comparison.
- **DoT chart** of a sample fight: uptime, gaps, refreshes and crits of every DoT.
- Timeline, stats used in the fight (with where each number comes from), per-spell numbers (casts, hits, crits, misses,
  damage), talents, the full priority list, mana, DPS distribution, buff and debuff uptimes.
- **Show the maths:** click a spell in the details to see its damage calculated step by step with your own stats.
- The complete rotation log of a sample fight.

### Your setup
- **Stats:** spell power (also Shadow / Fire only), hit, crit, haste, Intellect, Spirit, Stamina, MP5, Spell Pierce;
  a **quick setup** bar above the build list switches between Phase 1 BiS gear (every build in its own Phase 1 best-in-slot list,
  raid loot included; the default), Realistic Pre-BiS and Max Pre-BiS (every build in its own pre-raid list, no raid items) and
  Custom (your own gear, kept in your browser), and between the default and the
  maximum set of buffs and consumables; **presets** (one "Presets ▾" list: load, save, delete) and **Restore all defaults** sit next to
  "Your character and the fight". Buffs are a compact grid; consumables one slot per group.
- **Raid buffs:** Arcane Intellect, Mark of the Wild, Fortitude, Divine Spirit, Kings, Wisdom, Mana Spring (+ Restorative
  Totems), Mana Tide, Innervate, Moonkin / Feral aura, Power Infusion.
- **Boss debuffs:** Sunder / Expose Armor, Faerie Fire, Curse of Recklessness, another Warlock's Curse of the Elements,
  Judgement of Wisdom; boss armor and resistances.
- **Consumables:** flasks, elixirs, food, drinks, weapon oils, Spellstone / Firestone, mana and Spellblasting potions,
  runes, and Engineering explosives.

### Fights
- Fight length, execute threshold, number of fights.
- **Multi-target:** 2–3 targets with Bane of Havoc copying damage to target 2, optional **multi-DoTting** of the extra
  targets, and **Hellfire / Rain of Fire** hitting every target.
- **Movement** (only instants while moving), **latency** and projectile **travel time**.
- **Precast**: pick a spell that finishes as the fight timer starts (Soul Fire, Shadow Bolt, Immolate, …).
- Encounter presets: standard, short, long, movement, heavy movement, two / three targets, high latency.
- Options: keep Curse of the Elements up, pets on or off, AQ20 book ranks (Shadow Bolt R10, Immolate R8, Corruption R7),
  Eureka! timing, pet scaling.

### Your page
- **Sim bar**: Sim! / Stop, the run's progress and the last run stay at the top while you scroll.
- **Layout editor**: drag the boxes of the page where you want them (two columns on wide screens, one list on narrower
  windows); kept in your browser.
- **Welcome tour** on the first visit ("Tour" at the top starts it again).

### Make your own builds
- **Build editor:** click talents in the three trees, pick the pet out, the sacrificed pet and the weapon (Spellstone /
  Firestone / oil), and arrange the spell priority with drag and drop — as a simple list or, right next to it, as APL lines
  ("cast a spell if conditions"); both show the same priority and stay in step.
- Live checks that the build is valid (talent points, requirements, pet rules).
- Mid-fight pet swap at execute (Demonic Sacrifice + Fel Domination + summon).
- **Quick sim** a build on its own — DPS per race and the damage breakdown right next to the talent trees — or add it to
  the ranking; edit a copy of any build straight from the results.
- Share builds as a code.

### Compare
- **Compare two builds** side by side, each with the race you pick: a verdict (how big the gap is and whether it is
  clear), numbers, stats, damage per source, time spent per spell, uptimes, races, talents, priority and DPS spread.
- **Charts:** DPS by a stat (where does more hit, crit or haste stop helping?) and DPS by fight length (which build
  wins short and long fights), for one build or all of them, and **Build Scaling** (every build's DPS from no gear to 2000
  spell power, capped hit, 30% crit and 20% haste).
- **Rank arrows** show which builds moved up or down after you change your settings.
- **Health and threat:** Life Tap and Hellfire cost health, you set how much healing you get, and every build shows its
  threat per second (with Salvation as a raid buff).
- **Rank for your race**: list the builds for the race you play instead of each build's best race.
- **Batch compare:** save several setups (e.g. pre-raid vs raid-buffed) and run them all, or add the current run to
  compare later runs against it.
- Save settings as **presets**, or share them as a code.
- **Share link:** one short link that opens the sim with your settings, and a build if you like, already loaded.
- **Copy results** as a text table for a chat (Discord), with a share link underneath.

### Also
- Hover tooltips with the in-game text for talents and spells.
- A banner tells you when the results are out of date after changing settings.
- Opens instantly with the default results; runs use all your CPU cores (Web Workers).
- Light and dark theme; works on phones.

## Notice

### License
Copyright © 2026 XNWLK. This project is free software under the GNU General Public License, version 3 (GPL-3.0): you may
use, change and share it, and a version you share must come under the same license, with its source code. The full text
is in [LICENSE](LICENSE). It comes without any warranty.

The license covers Xn's own work only: the code and the documentation. Blizzard's icons, names, tooltip text and game
data, and the data gathered from Wowhead (in `art/items/`, `data/`, `research/` and `tools/item-patch-*.json`), are not
covered by it. Parts that come from another project are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

### Fan project
This is an unofficial fan-made tool. It is not affiliated with, endorsed by or sponsored by Blizzard Entertainment or
Wowhead.

World of Warcraft, Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard
Entertainment, Inc. in the U.S. and/or other countries. Game content shown or used by this tool — spell, talent and
item names, tooltip text, numbers and icons — belongs to its respective owners and is used for reference only.

Game data was gathered from Wowhead and from measurements in the game. The item, spell and
tooltip data in `data/` and the notes in `research/` come from there.

### No warranty
The simulator is provided "as is", without warranty of any kind. Its results are estimates built on documented
assumptions, some of which are guesses, and they can differ from what happens in the game.
