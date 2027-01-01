# How the sim calculates

This is the full rule book of [Xn's Forever Warlock Sim](https://xnwlk.github.io/WarlockSIM/): what is simulated, the exact
formula behind every number, and what each talent, spell, pet, racial, buff and consumable does in it.

- It describes what **the sim** does. Where the sim follows something that is not verified in WoW: Forever yet, the rule is
  marked *assumed*; section 16 lists all of those.
- The tables and the worked examples are written by a script from the sim's own data (`node tools/gen-mechanics.js`), so
  they always match the version of the sim they ship with.
- On the page you can check any of this yourself: click a build, and its details show the stats with where each number
  comes from, every spell's hits, crits and misses, and the complete log of one sample fight. Click a spell in that list
  and the page shows its calculation step by step with your own stats and settings.

**Contents:** 1 [The fight](#1-the-fight) · 2 [Your stats](#2-your-stats) · 3 [How a spell's damage is calculated](#3-how-a-spells-damage-is-calculated) ·
4 [Worked examples](#4-worked-examples) · 5 [Spells](#5-spells) · 6 [Talents](#6-talents) · 7 [Pets](#7-pets) ·
8 [Races and racials](#8-races-and-racials) · 9 [Mana](#9-mana) · 10 [Your health](#10-your-health) ·
11 [Resistance and Spell Pierce](#11-resistance-and-spell-pierce) · 12 [Threat](#12-threat) ·
13 [Raid buffs and boss debuffs](#13-raid-buffs-and-boss-debuffs) · 14 [Consumables and weapon stones](#14-consumables-and-weapon-stones) ·
15 [Priority lists, cooldowns and the builds](#15-priority-lists-cooldowns-and-the-builds) ·
16 [Results, and what is assumed or left out](#16-results-and-what-is-assumed-or-left-out)

---

## 1. The fight

A level-60 Warlock against a level-63 raid boss. One run simulates every build with every race many times and averages
the fights.

**Default settings**

<!-- gen:gear -->
- **Gear: Phase 1 BiS** — every build fights in its own Phase 1 best-in-slot list, raid loot included (Barrow Deeps, Onyxia's Lair, Hyjal Summit), its items and set bonuses counted as in the gear builder (character sheet, before talents, racials and weapon stone):

| Build | Spell power | Hit | Crit | Intellect | Spirit | Stamina | Spell Pierce |
|---|---|---|---|---|---|---|---|
| Shadow Demo | 429 + 90 Shadow | 14.9% | 11.62% | 155 | 12 | 145 | 7 |
| Fire Demo | 488 + 33 Fire | 13.8% | 11.47% | 146 | 12 | 173 | 12 |
| Incinerate Pandemic | 485 + 33 Fire | 10.8% | 12.7% | 160 | 12 | 182 | 12 |
| Incinerate DS | 485 + 33 Fire | 10.8% | 10.8% | 166 | 12 | 181 | 12 |
| Wrack DS | 502 + 90 Shadow | 7.2% | 14.28% | 165 | 16 | 129 | 3 |

- **Fight:** 180 s ±5 s, 1,000 fights per build and race, 1 target, execute phase below 35% boss health, healing on you 1,000 every 10 s.
- **Realistic Pre-BiS** and **Max Pre-BiS** (the other list buttons): every build in its own pre-raid list, no raid items.
- **Custom** (the last gear button): your own gear, starting naked — every gear value 0; the level-60 base Intellect, Spirit, Stamina and crit stay.
<!-- /gen:gear -->

**Length.** Each fight lasts the set duration plus or minus up to the variation, drawn evenly per fight. That keeps a
result from hinging on one exact length (for example whether one more Bane of Doom fits).

**Boss health** falls in a straight line from 100% to 0% over the fight. "Below 35% health" (the execute phase) is
therefore the last 35% of the fight's time.

**Random numbers.** The seed is fixed: the same settings always give the same result. Hit rolls, crit rolls, procs,
resist rolls and pet rolls each use their own stream, so changing one stat does not reshuffle the others.

**Casting**

- Cast time = the spell's cast time after talents ÷ (1 + haste %), ÷ 1.15 on top of that with the world buff on
  (Warchief's Blessing / Might of Stormwind, section 14; since 2026-12-15), and ÷ 1.10 on top of that while Berserking is up.
- Global cooldown = 1.5 s, shortened by haste, the world buff and Berserking in the same way, never below 1.0 s. Every spell and Life
  Tap uses it, except the things listed as "off the global cooldown".
- Channels last their full duration, and DoTs keep their duration and tick interval: haste shortens neither.
- A spell's mana is paid when the cast starts. A spell that misses still costs its mana and its time.
- Direct damage uses the spell's average value; there is no minimum-to-maximum roll.
- A cooldown starts when the cast is complete, not when it begins (this matters for Soul Fire).
- A cast that finishes exactly at the end of the fight still counts. Ticks and hits after the end do not.

**Hitting.** One hit roll per cast: the spell misses with a chance of 100% − your hit chance. If a DoT lands, all of its
ticks land; a channel rolls once when it starts. Only the two area channels (Hellfire, Rain of Fire) roll for every tick
and every target.

**What you do at each moment.** Whenever you are free and the global cooldown is ready, the sim does this, in order:

1. With 2 or 3 targets and the Bane of Havoc talent: Bane of Havoc on target 2 if it is not up (Life Tap first
   when you lack its mana).
2. Mana Tide Totem and Innervate start the first time you are below 50% mana. Mana potions and runes are used when you
   are missing at least their amount.
3. Explosives are thrown when their cooldown is ready (Engineering).
4. The build's priority list is read from the top; the first action whose condition is met is taken (section 15).
5. If that spell does damage and you can afford it, your cooldowns are used first when their setting allows it (section 15).
6. If you cannot afford the spell: Life Tap instead (section 9).
7. Otherwise the spell is cast.

A channel is cut short after a tick when something higher in the priority list has become ready and the global cooldown
allows it.
A channel that runs to its end (or to the end a hit cut it to) is followed by a short reaction delay, the channel end delay
(150 ms by default, Fight & pets): you cannot queue the next spell during a channel, so the next action starts that much
after the channel ends (or when the global cooldown ends, if later). In Warcraft Logs of Forever Warlocks the next cast
after a full Wrack started about 155 ms after it ended.
Cutting a channel short takes the same reaction ("Reaction before cutting a channel short", on by default):
the channel is cut the channel end delay (+ latency) after the tick that found the higher action ready. It keeps running
until then (a tick that lands in that time still counts); then the next action starts at once. In Warcraft Logs no
channel was cut right on a tick: the 12 Wrack cuts found came 400 to 890 ms after the last tick. Off: the channel is cut
exactly on the tick. A channel cut short because the next tick of Hellfire would kill you, or for
the next entry of a timeline, is still cut on the tick.

**Optional encounter settings** (all off by default; Fight & pets on the page)

| Setting | What it does |
|---|---|
| Latency | Adds this delay after each of your casts and global cooldowns before the next action. |
| Channel end delay | On by default: 150 ms. The reaction delay after a channel that runs to its end (see above); 0 = none. |
| Reaction before cutting a channel short | On by default. Cutting a channel short for a higher-priority spell waits the channel end delay (+ latency) after the tick (see above); off = cut exactly on the tick. |
| Travel time | Shadow Bolt, Soul Fire, Incinerate, Death Coil and the Imp's Firebolt land this much later. You are free to cast again at once. |
| Your distance to the boss (yd) | Default 0 = right at the boss: everything reaches. Every enemy (the boss, the extra targets, a dying add) stands at this distance; your demon goes to the boss, so its attacks always reach. A spell is only cast when it reaches that far: its range (30 yd for most spells, Drain Life 20 yd; Grim Reach +10 / 20% on Affliction spells, Destructive Reach on Destruction spells), Hellfire only within its 10 yd around you, Rain of Fire within its range to the centre + 8 yd radius, Health Funnel when your demon (at the boss) is within 20 yd. The priority skips what does not reach and goes on to the next action; with nothing to cast you wait. A timeline entry out of reach is skipped, so is a precast; Bane of Havoc is not cast. Explosives: the Goblin Sapper Charge within its 10 yd around you, Dense Dynamite within 30 + 5 yd, Thorium Grenade within 45 + 3 yd. The Everlook Pathcarver within 8 yd; the other on-use damage items list no range and are used at any distance. Life Tap and your racial cooldowns are not affected. Travel time is a setting of its own. |
| Movement | From the first interval on, every "Move every" seconds you move for the set time. While moving only instants can be cast, and no cast or channel is started that would run into the next movement phase. Option: Life Tap while moving when nothing else can be cast. |
| Take a hit every (s) | You take a hit at this interval (the first at a random moment of the first interval). While casting, the cast is pushed back by 1.0 s, then 0.8, 0.6, 0.4 and 0.2 s for later hits on the same cast (0.2 s for every hit after that), never to more than a full cast from that moment. While channelling, the channel loses 25% of its full duration per hit. Intensity (Destruction spells), Fel Concentration (Drain Life, Drain Soul, Wrack) and Concentration Aura (35%, all spells) add up to a chance of at most 100% to ignore a hit. |
| Imp's Fire Shield on the tank | Off by default. The tank is in your group and wears your Imp's Fire Shield; the boss lands a melee hit on the tank every "Boss hits the tank every" seconds (default 3: a 2.0 s swing with about a third of it dodged, parried or missed; the first at a random moment of the first interval), and each hit deals the shield's Fire damage to the boss (see Pets, Imp). |
| Precast | A spell with a cast bar that you start before the pull so that it finishes as the fight timer starts. It lands at second 0, its cast time is not fight time, its mana is already spent and its cooldown runs from second 0. What is left of its global cooldown is carried into the fight. No cooldowns are used for it. |
| Targets (2 or 3) | Extra targets live for the whole fight and carry none of the boss's debuffs: each needs its own Curse of the Elements and its own Improved Shadow Bolt. Your own buffs still apply there. Wrack's faster ticks and Soul Siphon's bonus only work on the boss. |
| Multi-DoT | Keeps your curse and DoTs on the extra targets too (see the "multi-DoT" priority action). |
| Add dies under Drain Soul every (s) | Only for builds with Soul Harvesting. Every this many seconds (at 1×, 2×, … of it) an add (not one of the targets above) is about to die: at your next free moment, not while moving, you put Drain Soul on it — one global cooldown and Drain Soul's mana, no damage, no hit roll, no procs; a channel is not cut for it. The add dies as that global cooldown ends and you gain Soul Harvest for 10 s (see Mana). An add that comes due while you are busy waits; one that would be missed altogether is skipped. |

---

## 2. Your stats

The numbers you type on the page are your **character sheet with gear only**. The sim adds the race, raid buffs,
consumables, the weapon stone and each build's talents.

<!-- gen:races -->
Level-60 Warlock before the race: Intellect 110, Spirit 115, Stamina 65, base mana 1,373, base health 1,414.

| Race | Intellect | Spirit | Stamina | Racials in the sim |
|---|---|---|---|---|
| Human | 0 | 0 | 0 | The Human Spirit, Ruthless |
| Gnome | +3 | 0 | −1 | Expansive Mind, Eureka! |
| Orc | −3 | +3 | +2 | Command, Blood Fury |
| Undead | −2 | +5 | +1 | Touch of the Grave |
| Troll | −4 | +1 | +1 | Berserking |
<!-- /gen:races -->

**Intellect, Spirit, Stamina**

```
stat = (base + race + gear + raid buffs + consumables + pre-pull item buffs) × percentage bonuses
```

- Percentage bonuses multiply with each other: Blessing of Kings +10% on all three; The Human Spirit +10% Spirit; Demonic
  Embrace +3 to 15% Stamina.
- **Elixirs count each stat once** (public evidence notes, Forever, 2026-11-23: in-game checks of the
  character sheet and buff tooltips): of the stat elixirs (Elixir of the Owl, Elixir of Sages) only the largest amount of
  each stat counts, and a raid buff replaces that stat of the elixirs while it is up, whichever is larger: Arcane Intellect
  their Intellect, Divine Spirit their Spirit, Power Word: Fortitude their Stamina. With Arcane Intellect up, Elixir of the
  Owl adds no Intellect (its 2% crit still counts). Mark of the Wild and Blessing of Kings stack with the elixirs, and
  Greater Mageblood Elixir with Mana Spring Totem. Spirit of Zanza and the foods and drinks still add up, and so does
  Cerebral Cortex Compound: its +25 Intellect adds on top of Elixir of the Owl, Arcane Intellect and the foods.
- **Headmaster's Charge** worn: its Use, put up before the pull, is +20 Intellect for the whole fight; it stacks with Arcane
  Intellect and the elixirs (section 15, Other gear with an effect). It does not stack with another Headmaster's Charge:
  with Buffs → Headmaster's Charge (party member) on (off by default), that buff gives the +20 Intellect, worn staff or not,
  and your own Use adds nothing (section 13).

**Mana and health**

```
maximum mana   = (1,373 + 20 + 15 × (Intellect − 20)) × (1 + Fel Vitality %) × (1 + Expansive Mind %)
maximum health =  1,414 + 20 + 15 × (Stamina − 20)
```

(15 health per point of Stamina above 20 since the patch of 1 December 2026; 10 before.)

**Spell power**

```
spell power = gear + consumables + weapon oil + Demonic Knowledge (20 / 40 / 60, only with a demon out)
```

Shadow-only and Fire-only spell power (gear, the Spellstone or Firestone, Elixir of Shadow Power, Elixir of Fire Power)
is added for spells of that school. During the fight the Major Spellblasting Potion adds its spell power while it is up,
and Blood Fury multiplies the whole sum by 1.10.

**Hit**

```
hit chance = 83% + gear hit + Suppression + consumables, at most 100%
```

A level-63 boss is missed 17% of the time without any hit. All 17% can be removed: Forever has no permanent 1% miss.
Binary spells (Immolate, Incinerate, Shadowburn, Death Coil, Bane of Agony, Drain Soul) also gain 1/6% hit for each
point of Spell Pierce beyond the target's resistance (since 2026-12-15, section 11).

**Crit**

```
crit chance = sheet crit
            + (Intellect above your sheet's Intellect) ÷ 60
            + (your race's Intellect: Gnome +3, Human 0, Undead −2, Orc −3, Troll −4) ÷ 60
            + raid buffs (Moonkin / Feral aura 3%)
            + consumables
            + Firestone 2% + weapon oil crit
            + Ruthless 1% (Human)
```

- 60 Intellect = 1% crit. The crit on your sheet already holds a Human's 110 Intellect and your gear's, so only your race's
  difference to a Human and the Intellect that buffs, consumables and Blessing of Kings add on top are converted.
- Elixir of the Owl, Elixir of Sages and Elixir of the Mongoose share one "Crit elixir" slot: one at a time, +2% crit. Mongoose is
  the default: under Arcane Intellect and Divine Spirit the Owl's Intellect and the Sages' Spirit add nothing, so all three give
  the same stats there.
- Per spell, talents add more: Malevolence (Shadow spells), Agonizing Flames (Searing Pain), Fire and Brimstone (Conflagrate).
- Option "Sheet crit % already includes talents, racials & oil": then Malevolence, the Firestone or oil crit, Ruthless and
  your race's Intellect are not added again. Raid buffs, consumables and the two spell-specific talents still are.

**Agility** does nothing: your demon crits with your spell crit (section 7), so the sim has no Agility.

**Haste** = gear + consumables + Spellstone 2%. Berserking and the world buff (15%, since 2026-12-15) are applied on top,
each as a factor of its own (section 1); they are not part of the haste % on the sheet.

**MP5** = gear + Blessing of Wisdom 40 + Mana Spring Totem 25 (+6.25 with Restorative Totems) + consumables + weapon oil.
It is paid out evenly, 1/5 of it each second, also while casting.

---

## 3. How a spell's damage is calculated

```
a hit  = (base + coefficient × spell power) × (1 + direct talent group)   × auras × resist roll × crit
a tick = (base + coefficient × spell power) × (1 + periodic talent group) × auras × resist roll × crit
```

**Spell power** is your spell power for that spell's school at the moment the hit or tick lands. Forever's DoTs are
dynamic: nothing is stored when a DoT is cast, so a potion, Blood Fury or a new debuff changes the ticks that come after
it, and stops counting when it ends. (The one exception is Amplify Curse, which belongs to the Bane of Agony it was cast with.)

**Talent groups: these add up with each other.** Talents that say "increases the damage of your … spells" are added
together inside their group, and the group is applied once.

| Group | Talents in it |
|---|---|
| Direct (hits) | Shadow Mastery (Shadow spells) · Agonizing Flames (Destruction spells except Hellfire) · Decimation (Shadow Bolt and Searing Pain, at any boss health) |
| Periodic (DoT and channel ticks) | Shadow Mastery (Shadow spells) · Agonizing Flames (Destruction spells except Hellfire) · Improved Drains (Drain Life and Drain Soul) |

**Improved Corruption, Improved Bane of Agony, Aftermath (Immolate's hit) and the Gnome's Eureka! multiply** with their group
(measured in combat logs). Example: Corruption
with 5/5 Improved Corruption and 5/5 Shadow Mastery gets 1.10 × 1.10 = × 1.21, not × (1 + 10% + 10%) = × 1.20.

**Auras: each one multiplies.** Effects that say "increases your Shadow damage" or "damage taken":

| Aura | Size | Applies to |
|---|---|---|
| Demonic Sacrifice | +15% | Shadow (Imp sacrificed) or Fire (Succubus sacrificed) |
| Master Demonologist | +2 to 10% | Shadow with the Succubus out, Fire with the Imp out |
| Soul Link | +3% | everything, while a demon is out |
| Curse of the Elements | +10% | everything on a target that has the curse |
| Improved Shadow Bolt | +4 to 20% | your Shadow damage on a target that has the debuff |
| Shadow and Flame | +4 to 20% | Shadow for 20 s after a Conflagrate, Fire for 20 s after a Shadowburn |
| Power Infusion | +20% | everything, for 15 s |
| Soul Siphon | up to +36% | the ticks of Drain Life, Drain Soul and Wrack |
| Immolate on the target | +25% | Incinerate |

**Improved Sayaad** raises only the *base* of Lash of Pain (the number before the spell power part), not the whole hit.
**Amplify Curse** multiplies every tick of its Bane of Agony by 1.5, after everything else. If that Bane of Agony misses,
Amplify Curse stays up and goes to the next Bane of Agony that lands.

**Wrack** makes your Corruption, Bane of Agony and Siphon Life on the boss tick twice as often while you channel it,
without making them shorter: each DoT keeps its normal ticks, and every half-way point between two of them that falls
inside a Wrack channel gives an extra tick. Corruption ticks every 3 s, so a channel from 4 to 8 s after its cast adds
ticks at 4.5 and 7.5 s, while its normal ticks stay at 3, 6, 9 s and so on. A short channel still gets an extra tick
when it covers a half-way point, and stopping Wrack changes nothing else. Each tick deals the normal amount, so a DoT
that is up during Wrack deals more ticks in total; when the DoT runs out, nothing is left over. Bane of Agony's ticks
grow with the time since it was cast (the weak ticks of its first 8 s, the strong ones of its last 8 s), the extra ones
too. More Corruption ticks also mean more chances for Nightfall. Casting Wrack again while it channels works like
recasting any drain: the new Wrack replaces the old one and runs its own 6 ticks; the ticks the old one had left are
lost, and nothing stacks. If the new Wrack is resisted, the old one is lost too.

**Resist roll.** See section 11. At the default settings nothing is resisted once Curse of the Elements is on the boss.

**Crit.** Every hit and every tick rolls its own crit with that spell's crit chance, also DoT ticks, channel ticks and
the Bane of Doom explosion.

```
crit multiplier = 1 + 0.5 × (1 + Ruin % + Pandemic %)
```

That is × 1.5 without talents, × 2.0 with 5/5 Ruin on Destruction spells, and × 2.0 with 3/3 Pandemic on the spells
Pandemic names. No spell gets both: Ruin covers Destruction spells, Pandemic covers Affliction spells.

---

## 4. Worked examples

<!-- gen:examples -->
The examples use the build **Shadow Demo** as an Undead in its Phase 1 BiS gear with the default raid buffs and boss debuffs. Every number below is checked against the sim's own value when this document is generated.

#### 1. The character's stats
- Intellect: (110 base − 2 Undead + 155 gear + 31 Arcane Intellect / Brilliance + 16 Mark / Gift of the Wild) × 1.10 Blessing of Kings = **341**
- Spirit: (115 base + 5 Undead + 12 gear + 16 Mark / Gift of the Wild + 40 Divine Spirit / Prayer of Spirit) × 1.10 Blessing of Kings = **206.8**
- Stamina: (65 base + 1 Undead + 145 gear + 16 Mark / Gift of the Wild + 70 Power Word: Fortitude) × 1.10 Blessing of Kings = **326.7**
- Maximum mana: (1,373 + 20 + 15 × (341 − 20)) × 1.15 Fel Vitality = **7,139.2**
- Maximum health: 1,414 + 20 + 15 × (326.7 − 20) = **6,034.5**
- Spell power: 429 gear + 150 Flask of Supreme Power + 35 Greater Arcane Elixir + 28 Baked Salmon / Lobster Stew + 24 Wizard Oil + 60 Demonic Knowledge = **726**; Shadow spells: + 90 gear + 21 Major Spellstone + 40 Elixir of Shadow Power = **877**
- Hit: 83 base against a level-63 boss + 1 Suppression + 14.9 gear = **98.9%**
- Crit: 11.62 sheet + 1.3 from 78 Intellect above the sheet ÷ 60 + 3 Moonkin / Feral aura + 2 Elixir of the Mongoose − 0.03 from the Undead's −2 Intellect ÷ 60 = **17.89%**
- Haste: 3 gear + 2 Major Spellstone = **5%**.

#### 2. Shadow Bolt (highest rank, Rank 9)
1. Base hit: 251 + 0.857 × 877 = 1,002.6
2. Direct talent group (these add up): Agonizing Flames +10% → × 1.10
3. Auras (each multiplies): 1.15 Demonic Sacrifice (Imp) × 1.10 Master Demonologist (Succubus) × 1.03 Soul Link = × 1.3029
4. Hit before the boss's debuffs: 1,002.6 × 1.10 × 1.3029 = **1,437**
5. With Curse of the Elements (× 1.10) and Improved Shadow Bolt (× 1.20) on the boss: **1,896.8**
6. A crit (chance 17.89%) deals × 2 with Ruin: **3,793.6**
7. Cast time: 3 s − 0.5 s Bane = 2.5 s, ÷ 1.05 haste = 2.38 s. It misses 1.1% of the time.

#### 3. Corruption
1. Base tick: 57 + 0.2 × 877 = 232.4
2. Improved Corruption multiplies: × 1.02
3. Auras: × 1.3029 as above → **308.9** per tick
4. With the curse and Improved Shadow Bolt on the boss: **407.7** per tick, 6 ticks = 2,446.2 before crits
5. Every tick rolls its own crit (17.89%, × 1.5). The spell power is read at each tick, so a potion or Blood Fury that starts later still counts for the ticks after it.

#### 4. Bane of Doom
(1,742 + 4 × 877) × 1.3029 auras = **6,840.5**; with the curse and Improved Shadow Bolt on the boss **9,029.4**; a crit deals × 1.5.

#### 5. Touch of the Grave
6,034.5 health × 4% = **241.4**. Nothing multiplies it: no aura, no curse, no Improved Shadow Bolt, no Power Infusion. No spell power, no crit, no resist roll. 30% chance per landed damaging cast, then nothing for 15 s. It heals you for 241.4 × 1.25 × the leech factor 1 = **301.7**.

#### 6. The Succubus
- Attack table of one swing: her melee hit = 8/17 × your spell hit 15.9% = 7.48%; miss 8% − 7.48% = **0.52%**, dodge **6.5%**, glancing blow **40%** (at 65% damage), crit your spell crit 17.89 − 4.8 = **13.09%** (× 2), normal hit the remaining **39.9%**.
- Attack power from you: 877 spell power (generic + your better school) ÷ 6 = 146.2. Damage per second: 73.5 + 146.2 ÷ 14 = 83.94.
- Boss armor: 3,731 − armor debuffs = 976 → 976 ÷ (976 + 5,500) = 15.07% less physical damage.
- One normal swing: 83.94 × 2 s × (1 − 0.1507) × 1.10 Unholy Power × 1.03 Soul Link = **161.5**. Master Demonologist and Curse of the Elements do not apply to melee.
- Her spell power: 10% of 877 (generic + your better school) + 60 Demonic Knowledge = 147.7.
- Lash of Pain: (50 × 1.20 Improved Sayaad + 0.429 × 147.7) × 1.10 × 1.03 × 1.10 Master Demonologist × 1.10 curse = **169.1**; it crits with your spell crit (17.89%) for × 1.5.
- Demonic Brand hit: (66.5 + 0.078 × 877 Shadow spell power) × the same four multipliers = **184.9**. It cannot miss or crit.

#### 7. Life Tap
424 + 206.8 Spirit = **630.8 mana** for 424 + 206.8 Spirit = 630.8 health (Improved Life Tap raises only the mana) and one global cooldown (this build has no Improved Life Tap; with 2/2 it would be 757).

#### 8. Immolate and Incinerate
Build **Incinerate Pandemic**, Undead, default settings; Fire spell power 722 + 64 Major Firestone + Wizard Oil = 786. No auras: this build has no Demonology points.
- Immolate's hit: (146 + 0.2 × 786) × (1 + 10% Agonizing Flames) × (1 + 50% Aftermath) = 303.2 × 1.65 = **500.3**. The two talents multiply (measured in combat logs).
- Immolate's burn, per tick: (52 + 0.13 × 786) × (1 + 10% Agonizing Flames) = **169.6**; 5 ticks.
- Incinerate: (217 + 0.714 × 786) × 1.10 Agonizing Flames = 856; × 1.25 with Immolate on the boss × 1.10 curse × 1.20 Shadow and Flame (after a Shadowburn) = **1,412.4**; a crit (20.97%) deals × 2.

#### 9. Resistance before the curse, and Spell Pierce
- Level resistance is off by default: the boss resists nothing, with or without the curse. With it on (Fight & pets → Advanced), before Curse of the Elements is up the boss has 24 level resistance: on average 6% of each direct hit is resisted - 55% of them lose 0%, 30% of them lose 10%, 15% of them lose 20%. A DoT or channel tick rolls a tenth of that (0.6%); so does a Rain of Fire tick, while Hellfire's ticks roll like hits.
- Binary spells (Immolate, Incinerate, Shadowburn, Death Coil, Bane of Agony, Drain Soul) land fully or are fully resisted: 6% of their casts are resisted, and their hits and ticks roll no partial resists. Your demon is resisted the same way (Imp Firebolt binary, Lash of Pain and Demonic Brand partial) and gets none of your Spell Pierce.
- With the curse (or with level resistance off) the resistance is 0 and nothing is resisted. With 15 Spell Pierce on top it is −15: direct hits gain on average +2.92% - 78.1% of hits gain 0%, 14.6% of hits gain 10%, 7.3% of hits gain 20%. Ticks and Rain of Fire gain nothing (Spell Piercing hotfix of 2026-11-19).
- Spell Pierce gives no bonus while its share Pierce ÷ (Pierce + 8 × level + 19) is under 1%: at level 60, 5 Spell Pierce make 0.99% and add nothing, 6 make 1.19% and add +1.19% on average to direct hits.
- Binary spells also hit more (since 2026-12-15): +1/6% hit for each point of Spell Pierce beyond the resistance, the points under the 1% cut included, no cap, up to the 100% hit cap. 15 Spell Pierce with resistance 0 = +2.5% hit (5 = +0.83%); 30 Spell Pierce against the 24 level resistance before the curse = 6 beyond = +1%. Other spells and your demon: no change.
<!-- /gen:examples -->

---

## 5. Spells

Level-60 values. "SP" is your spell power for that spell's school. The damage values are the ones the spells deal in
Forever; the tooltip texts read a little higher (Shadow Bolt Rank 9 hits for 237 to 265, 251 on average, while its
tooltip says 246 to 274). A spell's "family" decides which talents count it as a Destruction or an Affliction spell.

<!-- gen:spells -->
| Spell | School | Family | Damage | Cast | Mana | Cooldown | Range |
|---|---|---|---|---|---|---|---|
| Shadow Bolt (Rank 9) | Shadow | Destruction | 251 + 0.857 × SP | 3 s | 370 | — | 30 yd |
| Immolate (Rank 7) | Fire | Destruction | 146 + 0.2 × SP, then 5 ticks of 52 + 0.13 × SP, one every 3 s | 2 s | 370 | — | 30 yd |
| Incinerate | Fire | Destruction | 217 + 0.714 × SP | 2.5 s | 325 | — | 30 yd |
| Searing Pain | Fire | Destruction | 116.4 + 0.429 × SP | 1.5 s | 168 | — | 30 yd |
| Conflagrate | Fire | Destruction | 282 + 0.429 × SP | instant | 255 | 10 s | 30 yd |
| Shadowburn | Shadow | Destruction | 273.2 + 0.429 × SP | instant | 365 | 15 s | 30 yd |
| Soul Fire | Fire | Destruction | 438.6 + 1 × SP | 6 s | 335 | 60 s | 30 yd |
| Hellfire (Rank 3) | Fire | Destruction | 15 ticks of 210.2 + 0.022 × SP, one every 1 s | channel, 15 s | 1300 | — | 10 yd around you |
| Rain of Fire (Rank 4) | Fire | Destruction | 4 ticks of 221.2 + 0.083 × SP, one every 2 s | channel, 8 s | 1185 | — | 30 yd (8 yd radius) |
| Corruption (Rank 6) | Shadow | Affliction | 6 ticks of 57 + 0.2 × SP, one every 3 s | 2 s | 290 | — | 30 yd |
| Bane of Agony | Shadow | Affliction | 12 ticks of 46 + 0.133 × SP, one every 2 s | instant | 215 | — | 30 yd |
| Bane of Doom | Shadow | Affliction | 1742 + 4 × SP, once, after 60 s | instant | 300 | 60 s | 30 yd |
| Bane of Havoc | Shadow | Affliction | — | instant | 69 | — | 30 yd |
| Siphon Life | Shadow | Affliction | 10 ticks of 41 + 0.05 × SP, one every 3 s | instant | 365 | — | 30 yd |
| Drain Life | Shadow | Affliction | 5 ticks of 51 + 0.1 × SP, one every 1 s | channel, 5 s | 300 | — | 20 yd |
| Drain Soul | Shadow | Affliction | 5 ticks of 84 + 0.1 × SP, one every 3 s | channel, 15 s | 290 | — | 30 yd |
| Wrack | Shadow | Affliction | 6 ticks of 60.2 + 0.2002 × SP, one every 1 s | channel, 6 s | 200 | — | 30 yd |
| Death Coil | Shadow | Affliction | 460 + 0.214 × SP | instant | 600 | 120 s | 30 yd |
| Curse of the Elements | Shadow | Affliction | — | instant | 200 | — | 30 yd |
| Curse of Exhaustion | Shadow | Affliction | — | instant | 110 | — | 30 yd |
| Life Tap | Shadow | Affliction | — | instant | 424 + Spirit health | — | self |
| Health Funnel (Rank 7) | Shadow | Demonology | heals your demon 191.25 every 1 s (no spell power) | channel, 10 s | 79 health + 61.2 a second | — | 20 yd |
| Shadow Bolt (highest rank) (Rank 9) | Shadow | Destruction | 251 + 0.857 × SP | 3 s | 370 | — | 30 yd |

**Destruction spells** (Ruin, Agonizing Flames, Cataclysm, Intensity): Shadow Bolt, Immolate, Incinerate, Searing Pain, Conflagrate, Shadowburn, Soul Fire, Hellfire, Rain of Fire, Shadow Bolt (highest rank).
**Affliction spells:** Corruption, Bane of Agony, Bane of Doom, Siphon Life, Drain Life, Drain Soul, Wrack, Death Coil.

**Range:** with "Your distance to the boss" set (Fight & pets), a spell is only cast when it reaches that far: its range (Grim Reach adds 10 / 20% to Affliction spells, Destructive Reach to Destruction spells; no spell gets both), Hellfire only within its radius around you, Rain of Fire within its range to the centre + its radius. The priority skips a spell that does not reach and goes on to the next action; with nothing to cast you wait. Every enemy stands at that distance; your demon goes to the boss (its attacks always reach), and Health Funnel needs your demon within its 20 yd. Default 0: everything reaches.

- **Shadow Bolt.** A crit applies Improved Shadow Bolt (with the talent). No cast time under Shadow Trance. Decimation adds to its damage at any boss health; a hit while the boss is below 35% health gives the Decimation buff (with the talent). Projectile.
- **Immolate.** A direct hit plus a 15 s burn. Aftermath only raises the hit. Conflagrate needs it on the target, and Incinerate deals 25% more while it is there.
- **Incinerate.** 25% more damage if your Immolate is on the target when it lands. Projectile.
- **Searing Pain.** Causes twice its damage as threat. Applies Demonic Brand (with the talent and a demon out). Decimation adds to its damage at any boss health; a hit while the boss is below 35% health gives the Decimation buff (with the talent).
- **Conflagrate.** Can only be cast with your Immolate on the target and consumes it - unless Shadow and Flame keeps it.
- **Shadowburn.** Uses a soul shard; shards never run out in the sim.
- **Soul Fire.** Its cooldown starts when the cast is complete. Uses a soul shard (unlimited). With the Decimation buff: faster cast, no shard. Projectile.
- **Hellfire.** Channel. Every tick hits every target of the fight (each with its own hit, crit and resist roll) and hits you for the tick's value before talents (210.2 + 0.022 × SP), without a crit, reduced by Molten Skin and Soul Link. Only started when your health covers the whole channel, counting the heals due during it (a Hellfire placed on a fight timeline too: it waits for the health, and is skipped when the next entry is due first); it stops early if the next tick would kill you. Agonizing Flames does not apply.
- **Rain of Fire.** Channel. Every tick hits every target of the fight (each with its own hit, crit and resist roll). Agonizing Flames applies.
- **Corruption.** A DoT with a cast time, unless Improved Corruption makes it instant.
- **Bane of Agony.** The ticks ramp up: its base damage counts 50% in ticks 1-4, 100% in ticks 5-8 and 150% in ticks 9-12; the part from spell power is the same in every tick. One Bane per target.
- **Bane of Doom.** One hit after 60 s. It counts as a periodic tick (periodic talent group, it can crit). Only cast when at least 60 s of the fight are left. One Bane per target.
- **Bane of Havoc.** Takes a global cooldown (patch of November 10); only cast with 2 or 3 targets, on target 2; without the mana for it you Life Tap first. While it is up, 15% of what you deal to the other targets is also dealt to target 2 (× 0.916 on level 63 enemies: a copy loses the health the enemy's level adds).
- **Siphon Life.** A DoT that heals you for the damage it deals × the leech factor.
- **Drain Life.** Channel; heals you for the damage it deals × the leech factor.
- **Drain Soul.** No priority action casts it. With Soul Harvesting and "Add dies under Drain Soul every (s)" set it is cast on the dying adds (see Soul Harvesting): those casts deal no damage here.
- **Wrack.** Channel. While it runs, your Corruption, Bane of Agony and Siphon Life on the target tick twice as often; they still last as long. It counts as a drain for Soul Siphon, Fel Concentration and Nightfall.
- **Death Coil.** Heals you for the damage it deals × the leech factor. Projectile.
- **Curse of the Elements.** Has to hit. On the target for 5 minutes: it takes 10% more damage from your spells, your demon's spells and your explosives, and its resistance drops by 75 (which removes the level resistance).
- **Curse of Exhaustion.** Talent spell. Has to hit. On the target for 12 s: 30% slower (50% with Amplify Curse, which a landed Curse of Exhaustion takes when a missed Bane of Agony left it up). One curse of yours per target: it replaces your Curse of the Elements and is replaced by it. No damage effect.
- **Life Tap.** Instant, one global cooldown: 424 + Spirit health become (424 + Spirit) mana, more with Improved Life Tap and Demonheart Raiment (5). It does not restart the 5-second rule.
- **Health Funnel.** A 10 s channel that heals your demon 191.25 a second (153 × 1.25: the December 2026 hotfixes made healthstones, Health Funnel, food, absorbs and item heals 25% stronger) for 79 health at the start and 61.2 a second (Improved Health Funnel: more heal, less cost and threat). Only from the priority (Health Funnel below a demon health %); needs a demon below its maximum health (any health with Improved Health Funnel) and your health for the whole channel. Hits push it back; it stops when the demon is full or dead. No spell power, no crit, no damage.
- **Shadow Bolt (highest rank).** The same Shadow Bolt, always at its highest rank (Rank 9; Rank 10 with the AQ20 book ranks), for a build whose Shadow Bolt is picked at a lower rank (Spell ranks). Everything that counts for Shadow Bolt counts for it.
<!-- /gen:spells -->

**Book ranks.** The table uses the highest trainer ranks. With the option "AQ20 book ranks" three spells use the ranks
taught by the books from Ruins of Ahn'Qiraj:

<!-- gen:bookranks -->
| Spell | Trainer rank (default) | Book rank (option) |
|---|---|---|
| Shadow Bolt | Rank 9: 251 + 0.857 × SP; 370 mana | Rank 10: 268 + 0.857 × SP; 380 mana |
| Immolate | Rank 7: 146 + 0.2 × SP, then 5 ticks of 52 + 0.13 × SP, one every 3 s; 370 mana | Rank 8: 158 + 0.2 × SP, then 5 ticks of 55 + 0.13 × SP, one every 3 s; 380 mana |
| Corruption | Rank 6: 6 ticks of 57 + 0.2 × SP, one every 3 s; 290 mana | Rank 7: 6 ticks of 73 + 0.2 × SP, one every 3 s; 340 mana |
<!-- /gen:bookranks -->

**DoTs in general.** A DoT is recast when it is missing or would run out before the new cast lands. A recast replaces the
running DoT: the new one starts its own ticks. Near the end of the fight a DoT is only recast if what it still adds beats
the filler in the same time (section 15).

**Not in the sim:** Seed of Corruption, Drain Mana, and the curses other than Curse of the Elements and Curse of Exhaustion.
Health Funnel is a priority action (see section 7, Demon health).

---

## 6. Talents

Every talent of the three trees. "Talent group" and "aura" are explained in section 3.

### Affliction

<!-- gen:talents-affliction -->
| Talent | Points | Value per point | What it does in the sim |
|---|---|---|---|
| Improved Life Tap | 2 | Life Tap mana +10 / 20% | Life Tap gives (424 + Spirit) × 1.10 / 1.20 mana. Its health cost stays 424 + Spirit. |
| Suppression | 5 | hit +1 / 2 / 3 / 4 / 5%; threat −4 / 8 / 12 / 16 / 20% | Adds to your hit chance. Your pet's spells use your hit chance too, and its melee misses less (see Pets). Also lowers all the threat you cause. |
| Improved Corruption | 5 | Corruption cast −0.4 / 0.8 / 1.2 / 1.6 / 2 s; Corruption damage +2 / 4 / 6 / 8 / 10% | Shortens Corruption's 2 s cast (instant at 5 points) and multiplies Corruption's damage, on top of Shadow Mastery. |
| Grim Reach | 2 | range +10 / 20% | Only matters when "Your distance to the boss" is set (Fight & pets): your Affliction spells reach 10 / 20% farther (30 yd becomes 33 / 36 yd, Drain Life 20 yd becomes 22 / 24 yd). A spell that does not reach the boss is not cast. At the default distance (0) it changes nothing. |
| Soul Harvesting | 2 | Spirit regeneration while casting 50 / 100%; Spirit regeneration +50 / 100%; Soul Harvest 10 / 10 s | Only matters when "Add dies under Drain Soul every (s)" is set (Fight & pets): every that many seconds an add is about to die, and at your next free moment (not while moving) you put Drain Soul on it - one global cooldown and the mana of Drain Soul, no damage. It dies as that global cooldown ends: Soul Harvest for 10 s (a new kill restarts it). While it is up this share of your Spirit regeneration also runs inside the 5-second rule (added to Violet Meditation, at most 100%), and all of your Spirit regeneration is this much higher. MP5, Life Tap, Innervate and potions are not raised; nothing regenerates while you channel. |
| Improved Drains | 3 | drain damage +7 / 13 / 20% | Adds to the periodic talent group of Drain Life and Drain Soul (not Wrack). |
| Improved Bane of Agony | 2 | Bane of Agony damage +5 / 10% | Multiplies Bane of Agony's damage, on top of Shadow Mastery. |
| Fel Concentration | 3 | pushback ignored 23 / 47 / 70% | Only matters when "Take a hit every (s)" is set: chance to ignore the pushback on Drain Life, Drain Soul and Wrack. |
| Amplify Curse | 1 | Bane of Agony +50% | Used with every Bane of Agony cast while its 3-minute cooldown is ready (off the global cooldown); the cooldown starts then. If that Bane of Agony misses, Amplify Curse stays up for the next one that lands. Every tick of that Bane of Agony is multiplied by 1.5 after everything else (talents, auras, curse, crit). Never used on Bane of Doom. |
| Pandemic | 3 | crit bonus +33 / 67 / 100% | Crits of Corruption, Bane of Agony, Bane of Doom, Drain Soul, Drain Life, Siphon Life and Wrack deal ×1.665 / ×1.835 / ×2.0 instead of ×1.5. |
| Malevolence | 5 | Shadow crit +1 / 2 / 3 / 4 / 5% | Adds to the crit chance of every Shadow spell of yours. Not added when "Sheet crit % already includes talents, racials & oil" is ticked. |
| Nightfall | 2 | chance per tick 2 / 4% | Every tick of Corruption, Drain Soul, Drain Life and Wrack has this chance to give Shadow Trance for 10 s: your next Shadow Bolt has no cast time (it still costs its mana and a global cooldown). |
| Curse of Exhaustion | 1 | slow 30%; for 12 s | Teaches Curse of Exhaustion, cast only by its priority action (or a line / timeline entry of your own). A curse: it replaces your Curse of the Elements on its target, and that curse replaces it. Its slow changes no number (the boss does not move). |
| Siphon Life | 1 | — | Gives the spell Siphon Life. |
| Soul Siphon | 3 | per effect +4 / 8 / 12%; maximum +12 / 24 / 36% | Multiplies the ticks of Drain Life, Drain Soul and Wrack by 1 + this much for each of these on the target: Corruption, Bane of Agony, Siphon Life - up to the maximum. A multiplier of its own. |
| Shadow Mastery | 5 | Shadow damage +2 / 4 / 6 / 8 / 10% | Adds to the direct and the periodic talent group of every Shadow spell of yours. Not applied to Touch of the Grave or to pets. |
| Wrack | 1 | — | Gives the spell Wrack. |
<!-- /gen:talents-affliction -->

### Demonology

<!-- gen:talents-demonology -->
| Talent | Points | Value per point | What it does in the sim |
|---|---|---|---|
| Improved Health Funnel | 2 | heal +20 / 40%; health cost −15 / 30%; threat −50 / 100% | Health Funnel (when it is in the priority) heals 20 / 40% more, costs 15 / 30% less health (the start and every second) and causes 50 / 100% less threat; it can then be cast on a demon at full health. |
| Improved Imp | 3 | Firebolt +10 / 20 / 30%; Fire Shield +10 / 20 / 30% | Multiplies the Imp's whole Firebolt hit by 1.10 / 1.20 / 1.30, and its Fire Shield's damage the same way. The Fire Shield part only counts with "Imp's Fire Shield on the tank" on (Fight & pets, off by default; see Pets). |
| Demonic Embrace | 5 | Stamina +3 / 6 / 9 / 12 / 15% | Multiplies your Stamina. That only matters for your health and for Touch of the Grave. |
| Unholy Power | 5 | demon damage +2 / 4 / 6 / 8 / 10% | Multiplies everything your demon deals: melee, Firebolt, Lash of Pain, the Demonic Brand hit and the Imp's Fire Shield. |
| Demonic Aegis | 2 | Demon Armor +15 / 30% | Multiplies your Demon Armor (Fight & pets, on by default) by 1.15 / 1.30: its 15 health per 5 s become 17.25 / 19.5 (section 10). Its armor and Shadow resistance are only listed (the boss does not hit you); no damage of its own. |
| Improved Voidwalker | 3 | Torment / Suffering / Sacrifice +10 / 20 / 30% | The Voidwalker's Torment and Suffering threat and its Sacrifice shield are 10 / 20 / 30% larger (with those settings on, Your demon). Consume Shadows is out of combat only and never cast. |
| Fel Vitality | 3 | maximum mana +5 / 10 / 15%; demon health +5 / 10 / 15% | Multiplies your maximum mana (times the Gnome's Expansive Mind), your demon's maximum mana and your demon's maximum health (see Pets: demon health). |
| Demonic Energies | 2 | demon healed for 8 / 15% of your damage; Life Tap mana to the demon 50 / 100% | When you Life Tap, your demon gains 50 / 100% of the mana the tap gives, also of what your full mana bar wastes. Your demon is healed for 8 / 15% of all damage you deal (not the demon's own, not Bane of Havoc's copy). |
| Improved Sayaad | 3 | Lash of Pain base +10 / 20 / 30%; Soothing Kiss +10 / 20 / 30%; Seduction / Lesser Invisibility duration +10 / 20 / 30% | Raises Lash of Pain's base value by 10 / 20 / 30%; its spell-power part is not raised. Soothing Kiss lowers 10 / 20 / 30% more threat (with its setting on, Your demon). The longer Seduction and Lesser Invisibility count for nothing: neither is cast in a boss fight. |
| Demonic Sacrifice | 1 | Shadow / Fire damage +15% | The demon is sacrificed before the pull. Imp: +15% Shadow damage. Succubus: +15% Fire damage (auras: they multiply). Voidwalker: 2% of your maximum mana every 4 s. Felhunter: 3% of your maximum health every 4 s. Without Demonic Pact it only counts with no demon out. |
| Master Summoner | 2 | — | Only used when a demon is summoned in the fight (the mid-fight pet swap, or a dead demon summoned again): summon 2 / 4 s faster and 20 / 40% cheaper. |
| Decimation | 2 | Soul Fire cooldown −45 / 90%; Shadow Bolt / Searing Pain damage +3 / 6%; Soul Fire cast −20 / 40% | Soul Fire's cooldown is 45 / 90% shorter (60 s becomes 33 s / 6 s). Shadow Bolt and Searing Pain deal 3 / 6% more at any boss health (added to the direct talent group; from public evidence notes of live-realm combat logs). One that lands while the boss is below 35% health also gives a 10 s buff: the next Soul Fire casts 20 / 40% faster and needs no soul shard. |
| Fel Domination | 1 | — | Only used when a demon is summoned in the fight (the mid-fight pet swap, or a dead demon summoned again): summon 5.5 s faster and 50% cheaper, 5 min cooldown. |
| Demonic Brand | 3 | Searing Pain threat −17 / 33 / 50%; charges 2 / 4 / 6 | With a demon out, a landed Searing Pain brands the boss for 10 s with 2 / 4 / 6 charges. Each landed attack of your demon spends a charge and adds a bonus hit (see Pets). Searing Pain causes 17 / 33 / 50% less threat. |
| Improved Felhunter | 3 | Tainted Blood / Devour Magic +10 / 20 / 30%; Spell Lock cooldown −2 / 4 / 6 s | Tainted Blood (attack power taken from a melee attacker) and the Devour Magic heal are 10 / 20 / 30% larger, Spell Lock's cooldown is 2 / 4 / 6 s shorter (with those settings on, Your demon). Paranoia is passive stealth detection: no effect on a boss. |
| Soul Link | 1 | damage +3%; damage to yourself −30% | While a demon is out: you and the demon deal 3% more (an aura: it multiplies), and the damage you do to yourself (Hellfire, Demonic Rune, Goblin Sapper) is 30% lower. Nothing of it after the demon is sacrificed. |
| Demonic Knowledge | 3 | spell power: 33 / 67 / 100% of your level | While a demon is out: +20 / 40 / 60 spell power for you, and the same amount on top of the demon's own spell power. |
| Master Demonologist | 5 | Shadow / Fire damage +2 / 4 / 6 / 8 / 10% | Succubus out: more Shadow damage for you and for her. Imp out: more Fire damage for you and for the Imp. An aura: it multiplies. Voidwalker and Felhunter: no damage effect. |
| Demonic Pact | 1 | — | Keeps the Demonic Sacrifice bonus while a different demon is out. |
<!-- /gen:talents-demonology -->

### Destruction

<!-- gen:talents-destruction -->
| Talent | Points | Value per point | What it does in the sim |
|---|---|---|---|
| Destructive Reach | 2 | range +10 / 20% | Only matters when "Your distance to the boss" is set (Fight & pets): your Destruction spells (Shadow Bolt is one) reach 10 / 20% farther (30 yd becomes 33 / 36 yd; for Rain of Fire how far you can aim it, not its radius; Hellfire keeps its 10 yd around you). A spell that does not reach the boss is not cast. At the default distance (0) it changes nothing. |
| Improved Shadow Bolt | 5 | Shadow damage taken +4 / 8 / 12 / 16 / 20% | Every Shadow Bolt crit puts the debuff on that target for 12 s: your Shadow damage on it is this much higher - hits and ticks. No charges; a new crit restarts the 12 s. Another Warlock's debuff does not count for you, and demons do not benefit. |
| Bane | 5 | cast −0.1 / 0.2 / 0.3 / 0.4 / 0.5 s; Soul Fire cast −0.4 / 0.8 / 1.2 / 1.6 / 2 s | Shorter cast of Shadow Bolt, Immolate and Incinerate (first values) and of Soul Fire (second values), before haste. |
| Molten Skin | 5 | damage to yourself −2 / 4 / 6 / 8 / 10% | Lowers the damage you do to yourself (Hellfire, Demonic Rune, Goblin Sapper). Multiplies with Soul Link. Life Tap is not reduced. |
| Cataclysm | 3 | mana cost −3 / 6 / 10% | Lowers the mana cost of every Destruction spell. |
| Aftermath | 5 | Immolate hit +10 / 20 / 30 / 40 / 50%; daze chance 20 / 40 / 60 / 80 / 100%; daze slow 50 / 50 / 50 / 50 / 50%; daze 5 / 5 / 5 / 5 / 5 s | Multiplies Immolate's initial hit (not its burn), on top of Agonizing Flames. A landed Conflagrate dazes the target with its chance (shown and counted; nothing in the sim depends on a dazed target). |
| Ruin | 5 | crit bonus +20 / 40 / 60 / 80 / 100% | Crits of Destruction spells deal ×1.6 / 1.7 / 1.8 / 1.9 / 2.0 instead of ×1.5. |
| Shadowburn | 1 | — | Gives the spell Shadowburn. |
| Intensity | 3 | pushback ignored 23 / 47 / 70% | Only matters when "Take a hit every (s)" is set: chance to ignore the pushback on Destruction spells. |
| Agonizing Flames | 3 | Searing Pain crit +3 / 7 / 10%; Destruction damage +3 / 7 / 10% | More crit chance for Searing Pain, and the damage value is added to both talent groups of every Destruction spell: direct hits and ticks (Immolate's burn, Rain of Fire) - except Hellfire. |
| Conflagrate | 1 | — | Gives the spell Conflagrate. |
| Pyroclasm | 2 | stun chance 13 / 26%; stun 3 / 3 s | A landed Soul Fire stuns with its chance; Rain of Fire and Hellfire roll on every tick for every target they damage, at the per-tick share that makes the chance over the whole channel. The boss is immune to stuns (counted); extra targets are stunned for 3 s. No damage effect. |
| Bane of Havoc | 1 | — | Only with 2 or 3 targets: Bane of Havoc sits on target 2, and 15% of everything you (not your demon) deal to the other targets is dealt to it as well (× 0.916 on level 63 enemies). |
| Fire and Brimstone | 3 | Conflagrate crit +8 / 17 / 25% | Adds to Conflagrate's crit chance. |
| Shadow and Flame | 5 | Shadow / Fire damage +4 / 8 / 12 / 16 / 20%; chance 20 / 40 / 60 / 80 / 100% | A landed Conflagrate gives this much more Shadow damage for 20 s, a landed Shadowburn this much more Fire damage for 20 s (auras: they multiply). Second values: the chance that Conflagrate does not consume Immolate, and that Shadowburn refunds its soul shard. |
| Incinerate | 1 | — | Gives the spell Incinerate. |
<!-- /gen:talents-destruction -->

---

## 7. Pets

Demons are simulated as their own actors: they cast, swing, miss, crit and run out of mana on their own, from second 0.

<!-- gen:pets -->
| Demon | Spell | Melee | Mana |
|---|---|---|---|
| Imp | Firebolt: 45.2 + 0.571 × demon SP, Fire, 2 s cast, 115 mana | — | 2,000, 30% of your Intellect as MP5 (20.6 a second at 343 Intellect: Shadow Demo in its Phase 1 BiS gear, Human, the page buffs) |
| Succubus | Lash of Pain: 50 + 0.429 × demon SP, Shadow, instant, 12 s cooldown, 160 mana | 73.5 base DPS, one swing every 2 s, crit = your spell crit, 5 yd range | 2,000, 10% of your Intellect as MP5 (6.9 a second at 343 Intellect: Shadow Demo in its Phase 1 BiS gear, Human, the page buffs) |
| Felhunter | — | 40 base DPS, one swing every 2 s, crit = your spell crit | 2,000, +8 per second |
| Voidwalker | — | 43.2 base DPS, one swing every 2 s, all of it × 50%, crit = your spell crit | 2,000, 10% of your Intellect as MP5 (6.9 a second at 343 Intellect: Shadow Demo in its Phase 1 BiS gear, Human, the page buffs) |
<!-- /gen:pets -->

**What a demon gets from you** (measured in Forever)

- Spell power: 10% of your spell power (10 of yours = 1 for the demon), plus Demonic Knowledge's 20 / 40 / 60 in full.
  "Your spell power" here is your generic spell power plus the better of your Shadow and Fire spell power (a demon has one
  spell damage value for every school).
- Attack power: that same spell power ÷ 6. 14 attack power = 1 damage per second.
- Both follow your spell power as it is at that moment, including the Spellblasting potion and Blood Fury.
- Spell hit = your hit chance. Melee hit = 8/17 of your spell hit (see the table below). Temporary hit and crit of yours
  reach the demon too while they last (Eye of the Beast, Weakness Analyzer), but not a debuff that raises the crit of your
  own spells (Blackhand's Breadth).
- Speed (since 2026-12-15, a public combat-log study): your haste (since 2026-12-26), your Berserking (÷ 1.10 while up) and the world buff (÷ 1.15)
  shorten the Imp's Firebolt cast and the time between a demon's swings, as they do your casts. The logs: Firebolt
  1.98 → 1.82 s under Berserking and 2.00 → 1.74 s with the world buff; swings the same. A cast, or the time to the next
  swing, is set by your speed at the moment it starts (a Berserking that starts or ends during it does not change it). A
  faster swing deals the same damage. Your haste: 2% on a staff made 14 Imps' casts and
  6 Succubi's swings 2% faster (2.00 → 1.96 s), and the "Haste +1%" enchants count too. The Imp's cast takes all of your haste; a swing takes
  the haste that is attack speed as well (items, enchants, Flask of Natural Swiftness), not the Spellstone's 2% spell haste.
  Until 2026-12-15 nothing changed a demon's cast or swing speed, until 2026-12-26 your haste did not.
- Crit = your spell crit, for its spells and its melee: everything on your character sheet and your buffs, consumables,
  oil and racials, but not talents that only raise the crit of some spells (such as Malevolence). A demon's spell crit deals
  × 1.5, a melee crit × 2 (less 4.8% chance against a level-63 boss, see the table below).
- Mana regeneration: a share of your Intellect as MP5 — Imp 30%, Voidwalker and Succubus 10% — all the time, nothing from
  the demon's own stats. The Felhunter's share has not been read; it keeps 8 mana a second.

**Damage multipliers of a demon:** Unholy Power × Soul Link × Command (Orc) × Master Demonologist (only the school it names: the
Succubus' Shadow, the Imp's Fire) × Curse of the Elements (spells only, not melee). Demons get nothing from Improved
Shadow Bolt, Shadow and Flame, Demonic Sacrifice or Spell Pierce. While the boss has resistance left (before Curse of the Elements) their spells are resisted: Firebolt fully or not at all, Lash of Pain and Demonic Brand partially (section 11).

**Imp.** Casts Firebolt back to back (2 s cast; your gear's haste does not shorten it, your Berserking and the world buff
do, see above; until 2026-12-15 nothing did) for as long as it has mana. Improved Imp multiplies
the whole hit.

```
Firebolt = (45.2 + 0.571 × demon spell power) × (1 + Improved Imp) × demon multipliers
```

At 115 mana per cast (57.5 a second) against about 20 mana a second of regeneration (30% of ~340 Intellect ÷ 5), the Imp's
2,000 mana (more with Fel Vitality) lasts about 50 to 60 seconds. Demonic Energies refills it from your Life Taps, and
Judgement of Wisdom gives it 59 mana on half of its hits. *The mana pool is assumed; the regeneration shares were read on
level 30 pet panes.*

**Imp's Fire Shield** (only with "Imp's Fire Shield on the tank" on, off by default). The tank wears the Imp's
Fire Shield (Rank 5: 13 Fire damage to an attacker per melee hit) while the Imp is out — not after Demonic Sacrifice or a
swap to another demon. Each boss melee hit that lands on the tank, one every "Boss hits the tank every" seconds, deals:

```
Fire Shield = 13 × (1 + Improved Imp) × demon multipliers
```

No spell power, no hit roll, no crit; partially resisted (like Demonic Brand) while the boss has Fire resistance left. It
is your demon's damage: Bane of Havoc does not copy it and it spends no Demonic Brand charge. The shield is up from the pull
(cast before it) for 3 minutes; then the Imp casts it again before its next Firebolt (165 of its mana, one 1.5 s global
cooldown), and an Imp summoned mid-fight casts it first. Off by default because the shield only goes on members of your
group, a Warlock is rarely in the tank's group, and a Druid's Thorns on the tank replaces it. With it on, Fire Demo (Imp
out, Improved Imp 3/3) gains about 7.5 DPS (+0.8%) at a hit every 3 s: the shield deals about 8 a second, and its
recasts cost the Imp a few Firebolts. *The rank 5 value is the game's; that it takes no spell power,
cannot crit and is partially resisted is assumed (as for Classic's damage shields).*

**Succubus.** Uses Lash of Pain every 12 s and swings every 2.0 s.

```
Lash of Pain = (50 × (1 + Improved Sayaad) + 0.429 × demon spell power) × demon multipliers
one swing    = (73.5 + attack power from you ÷ 14) × 2.0 s × (1 − armor reduction) × Unholy Power × Soul Link
```

Each swing is one roll on this table, in this order:

| Outcome | Chance |
|---|---|
| Miss | 8% − her melee hit, not below 0. Her melee hit = 8/17 of your spell hit above the 83% base, so 17% spell hit → 8% → she never misses. |
| Dodge | 6.5% |
| Glancing blow | 40%, deals 65% damage, cannot crit |
| Crit | your spell crit − 4.8% (with the default settings about 13% for Shadow Demo and 16% for Incinerate Pandemic); deals × 2 |
| Normal hit | the rest |

*Her base damage of 73.5 per second is a Season of Discovery value (assumed).* The table is the
Classic one for a level-63 boss attacked from behind.

**Boss armor** only matters for demon melee:

```
armor = 3,731 − Sunder Armor or Expose Armor (2,250) − Faerie Fire or Curse of Recklessness (505)
physical damage reduction = armor ÷ (armor + 5,500)
```

Sunder and Expose do not stack with each other, nor do Faerie Fire and Curse of Recklessness.

**Felhunter and Voidwalker** only swing for damage (their utility spells are under Demon health below); they crit like the Succubus. The Voidwalker's
weapon is 0.494 × the creature auto-attack damage at 60 plus its own 186 attack power (43.2 a second), and all its melee is
halved. *Read on one set of level 30 sheets; the Felhunter's melee is assumed.*

**Demonic Brand** (talent). A landed Searing Pain brands the boss for 10 s with 2 / 4 / 6 charges. Every landed attack of
your demon (a swing, a Firebolt, a Lash of Pain) spends one charge and adds:

```
Demonic Brand hit = (66.5 + 0.078 × your Shadow spell power) × demon multipliers
```

It is Fire for the Imp and Shadow for the Succubus, so Master Demonologist counts for both. It cannot miss or crit. Your Shadow
spell power is read at each hit: the Spellblasting potion and Blood Fury raise it, Blood Fury the whole of it, the Shadow-only
part included (a public combat-log study).

**Shaman totems.** Windfury Totem and Flametongue Totem only affect players, so they do nothing for your demon. Grace of
Air Totem is gone as well: Agility does nothing for a demon's crit.

**Judgement of Wisdom** on the boss gives the demon 59 mana on 50% of its landed swings and spells.

**Demonic Sacrifice.** See the talent. The sacrificed demon is gone before the pull; with Demonic Pact a different demon
can be out next to the bonus.

**Mid-fight pet swap** (a priority action, off by default). At the first decision in the execute phase: Demonic Sacrifice
on the demon that is out and Fel Domination (both off the global cooldown), then the other demon is summoned. The summon
takes 10 s − 5.5 s (Fel Domination) − 2 / 4 s (Master Summoner) and costs 80% (Imp) or 100% (the others) of base mana, reduced
by 50% (Fel Domination) plus 20 / 40% (Master Summoner): with both in full, an Imp in half a second for about 110 mana. The new demon has
full mana and acts at once; all your bonuses switch to the new setup, and running DoTs carry on with the new bonuses.

**Demon health.** A demon at level 60 has (base + 2.875 × your Stamina) × (1 + Fel Vitality) health. Bases,
with the 2026-12-08 patch (+25% base health and health from Stamina): Imp 1,300, Succubus 2,525, Felhunter 2,525,
Voidwalker 5,057. *From public evidence notes: level-60 sheets fit 2,020 + 2.302 × Stamina (Succubus) and 1,040 + 2.300 ×
Stamina (Imp) before the patch; the Voidwalker is the Succubus × its level-30 health share (1.400 ÷ 0.699); the Felhunter is
assumed equal to the Succubus; the sheets are assumed to have no Fel Vitality.*

- **Damage to the demon:** the setting "Damage taken (/s)" (Your demon, Fight & pets; default 0: it is never hurt), one
  Physical hit a second (the Voidwalker's Master Demonologist part lowers it), plus Soul Link's 30% share of the damage you
  do to yourself (Hellfire, Demonic Rune, Goblin Sapper; Magic: the Felhunter's Master Demonologist part lowers it).
- **Heals:** Demonic Energies (8 / 15% of all damage you deal), Health Funnel (a priority action; 191.25 a second = 153 ×
  1.25 since the December 2026 hotfixes) and Devour Magic.
- **Death:** at 0 health its attacks end and Soul Link, Demonic Knowledge and Master Demonologist stop (as at a pet swap).
  "Summon a dead demon again" (on by default): it is summoned at your next decision with the pet swap's summon (10 s; Fel
  Domination when ready, Master Summoner), with full health and mana, if the cast ends at least 1 s before the boss dies.
- **Utility spells** (each with its own setting, off by default), cast as soon as ready and affordable, beside the demon's
  attacks; they cost its mana and never change its damage: Voidwalker Torment (145 mana, 5 s, 600 threat) and Suffering
  (600 mana, 2 min, 600 threat), × Improved Voidwalker; Voidwalker Sacrifice below a health % (the Voidwalker dies, you get
  a 30 s shield of 2,413.25 (1,930.6 at level 60 × 1.25 since the December 2026 hotfixes: absorbs +25%) ×
  Improved Voidwalker that absorbs your damage taken and stops pushback); Felhunter Tainted Blood
  (170 mana, kept up), Spell Lock (200 mana, 30 s − 2 / 4 / 6 s Improved Felhunter) and Devour Magic (215 mana, 8 s; heals
  619 × Improved Felhunter per devoured effect, "FH Devour (effects/min)"); Succubus Soothing Kiss (100 mana, 4 s, −167
  threat × Improved Sayaad). Tainted Blood and Spell Lock are counted only: a boss's melee and casts are not simulated.
- **Never cast in a boss fight:** Consume Shadows and Lesser Invisibility (out of combat only), Seduction (humanoids only,
  damage breaks it), Paranoia (passive stealth detection).

---

## 8. Races and racials

Stat differences are in the table in section 2. The page also shows every build with "No race": Human stats and no
racials, so you can read off what each race adds.

| Racial | In the sim |
|---|---|
| The Human Spirit (Human) | Spirit × 1.10. |
| Ruthless (Human) | +1% spell crit. |
| Expansive Mind (Gnome) | Maximum mana +5%, times Fel Vitality (an official armory sheet: 4,318 × 1.15 × 1.05 = 5,214). |
| Eureka! (Gnome) | 2 min cooldown, 8 s. Every damaging spell that finishes while it is up costs 10% less mana and deals 10% more, on top of its talents (section 3): a spell with a cast time when the cast is complete, an instant when it is cast. A cast that is still going when the 8 s end gets nothing. A channel costs 10% less when it starts inside the 8 s, and each of its ticks that comes while Eureka! is up gets +10%. DoT ticks get nothing. The sim starts Eureka! right before a direct spell or channel of at least 1.4 s, under the default cooldown setting only when that cast is a filler of the priority (section 15, When cooldowns are used). |
| Command (Orc) | Your demon deals 5% more damage: its spells, its melee and the Demonic Brand bonus. |
| Blood Fury (Orc) | 2 min cooldown, 15 s: your spell power × 1.10, the Shadow-only and Fire-only part too (a public combat-log study). That also raises what your demon gets from you, the Demonic Brand hit (its Shadow spell power as a whole), and a Bane of Doom that explodes while it is up. |
| Berserking (Troll) | 3 min cooldown, 15 s: 10% haste. Shortens casts and the global cooldown, and (since 2026-12-15) your demon's Firebolt casts and swing intervals (section 7). |
| Regeneration (Troll) | 20% of its health regeneration keeps going in combat — 0.2 × 1.2 × 1.517 × the Spirit table rate every 2.02 s (section 10); it only matters when your health runs short. |
| Touch of the Grave (Undead) | Each landed cast of a damaging spell (a direct spell, a DoT when it is applied, a drain or Wrack when it starts - never a tick, a curse, Life Tap, Hellfire's or Rain of Fire's cast) has a 30% chance to deal 4% of your maximum health as Shadow damage and heal you for that amount × 1.25 × the leech factor (section 10). After it happens it cannot happen again for 15 s. |

**Touch of the Grave in full.**

```
damage = 4% of maximum health
heal   = damage × 1.25 × leech factor
```

Nothing multiplies it: no talent, no aura (Demonic Sacrifice, Master Demonologist, Soul Link), no debuff on the target
(Curse of the Elements, Improved Shadow Bolt), no Shadow and Flame, no Power Infusion. It scales with Stamina, not with
spell power. It cannot crit and is never resisted.

The patch of 8 December 2026 lowered the damage from 5% to 4% of maximum health, to undo the earlier rise in health per
Stamina, and made it heal for 25% more than its damage. The heal is therefore 5% of maximum health × the leech factor, the
same as before the patch.

The three cooldown racials are used together with your other cooldowns (section 15), and only right before a spell that
does damage - never before a curse or a Life Tap.

---

## 9. Mana

You start at full mana.

**Life Tap.** `mana gained = (424 + Spirit) × (1 + Improved Life Tap 10 / 20% + Demonheart Raiment (5) 20%)`, for 424 + Spirit health and one global cooldown.
The sim taps by itself whenever the spell it wants to cast costs more than you have. A build can also tap early (the
priority action "Life Tap when mana is below …%"), or to feed the demon (Demonic Energies).

**Spirit regeneration and the 5-second rule.** While you have spent no mana for 5 seconds you regenerate

```
above 50 Spirit:   6.25 + Spirit ÷ 8 mana a second
up to 50 Spirit:   Spirit ÷ 4 mana a second          (12.5 a second at 50 either way)
```

Public log studies (Forever) read this from the character sheets of twelve characters, among them a Warlock with 211
Spirit at 163 mana per 5 seconds (6.25 + 211 ÷ 8 = 32.6 a second). Every shipped build has well over 50 Spirit. (The
Classic Warlock formula, 8 + Spirit ÷ 4 every 2 seconds, would give 2.25 mana a second less.)

- A spell with a cast time counts as spent when its cast is complete; an instant or a channel when it starts.
- Life Tap does not count as spending mana.
- Nothing regenerates while you channel (drains, Wrack, Hellfire, Rain of Fire) or while Innervate runs.
- The mana is added smoothly, not in 2-second steps.

**Other mana sources**

| Source | Rule |
|---|---|
| MP5 | 1/5 of it every second, always. |
| Judgement of Wisdom | 50% chance for 59 mana on every landed spell you cast at the boss (also a curse, a DoT being applied, a channel starting; not ticks, not Life Tap, not Hellfire's cast, which targets you). |
| Mana Tide Totem | Once, the first time you are below 50% mana: 4 × 290 mana, 3 s apart. |
| Innervate | Once, the first time you are below 50% mana: 10 times 5 × your Spirit regeneration of 2 s (above), 2 s apart, plus 4 × your MP5 (the fifth runs anyway). The MP5 of Blessing of Wisdom, Mana Spring and Restorative Totems comes as ticks and is not multiplied. |
| Mana potion / Demonic Rune | Used when you are missing at least what they restore; 2 min cooldown each (potions share one, the rune has its own). |
| Voidwalker sacrifice | 2% of your maximum mana every 4 s. |
| Soul Harvest (Soul Harvesting, with "Add dies under Drain Soul every (s)") | For 10 s after an add dies under your Drain Soul: 50 / 100% of your Spirit regeneration also runs inside the 5-second rule (added to Violet Meditation's share, at most 100%), and all of your Spirit regeneration is 50 / 100% higher, inside and outside the rule. Only Spirit regeneration counts as the talent's "Mana regeneration": MP5, Life Tap, Innervate, potions and procs are not raised. Nothing while you channel. |

**Costs.** Cataclysm lowers the cost of Destruction spells by 3 / 6 / 10%. Eureka! lowers the spells that finish while it
is up by 10%; the two add (a Destruction spell with both costs 80%). A Soul
Fire under Decimation costs its normal mana (only the shard is free). Soul shards never run out.

---

## 10. Your health

Your health is simulated so that Life Tap and Hellfire cannot be used without limit. The boss does not hit you.

| Costs you health | Amount |
|---|---|
| Life Tap | 424 + your Spirit (the mana it gives before talents). Improved Life Tap raises only the mana; nothing reduces the health. |
| Hellfire | Each tick hits you for the tick's value before talents. |
| Demonic Rune | 800 |
| Goblin Sapper Charge | 500 on average (375 to 625) |

Molten Skin (2% per point) and Soul Link (30% while a demon is out) reduce the last three; together they multiply to
37%: the rune then costs 504, a Sapper 315.

| Gives you health | Amount |
|---|---|
| Healing you receive | 1,000 every 10 s by default (both adjustable; 0 = nobody heals you) |
| Drain Life, Siphon Life, Death Coil, Touch of the Grave | their damage × the leech factor (1 by default, adjustable; combat logs show 0.5–1.0); Touch of the Grave × 1.25 on top (section 8) |
| Felhunter sacrifice | 3% of your maximum health every 4 s |
| Health regeneration | every 2.02 s from the pull: 0.404 × the HP5 of your items and your Demon Armor, plus (Trolls only) a fifth of their out-of-combat Spirit tick |

**Leeches.** A leech heals you for the damage it dealt times a factor the target sets. Public evidence notes (Forever,
2026-10-04 to 12-02): every leech logs its heal as damage × that factor — 1.0 on one level 60 creature, about 0.73 on a
level 61, 0.92 / 0.87 / 0.82 on levels 57 / 58 / 59 of another, mostly 0.5 to 1.0. A level 63 boss is not measured and
the notes give no formula, so the sim takes 1 by default, the full heal ("Leech factor" in Fight & pets changes it). The
heal never crits on its own; a crit heals for the crit's damage.

```
leech heal = damage dealt × leech factor          (Touch of the Grave: × 1.25 as well)
```

**Health regeneration in combat.** Public evidence notes (Forever, 2026-09-27 to 11-25): health regenerates on a 2.02 s
timer that keeps running at full health; each tick credits HP5 / 5 a second over the tick, and no base (Spirit) health
regenerates in combat — except a Troll's: Regeneration keeps 20% of its own out-of-combat tick, which is 1.2 × 1.517 × the
class table rate. The sim's ticks come at 2.02, 4.04, … s from the pull:

```
health a tick = 0.404 × HP5 + (Troll) 0.2 × 1.2 × 1.517 × (5/39 × min(Spirit, 50) + 1/22 × max(Spirit − 50, 0))
```

A Troll with 240 Spirit regenerates about 5.5 health a tick (about 490 in a 3 minute fight, when there is room for it).
HP5 comes only from worn items whose tooltip says "Restores +N health per 5 sec." (18 items, 5 to 29 HP5, while the gear
builder is on) and from your Demon Armor (below); Troll's Blood potions are not in the sim.

**Demon Armor.** Your own Demon Armor is up the whole fight (cast before the pull), unless you switch it off (Fight & pets
→ Demon Armor; on by default, since Warlocks keep it up). Its level-60 rank in Forever (spell 11735, 1,580 mana, 30 min):
570 armor, 15 Shadow resistance and 15 health per 5 seconds. Demonic Aegis raises all three by 15% / 30%:

| Demonic Aegis | Health per 5 s | Health a tick (× 0.404) | Armor | Shadow resistance |
|---|---|---|---|---|
| 0/2 | 15 | 6.06 | 570 | 15 |
| 1/2 | 17.25 | 6.969 | 655.5 | 17.25 |
| 2/2 | 19.5 | 7.878 | 741 | 19.5 |

Only the health counts: it ticks in combat like an item's HP5 (public evidence notes, Forever, 2026-11-19 to 11-25:
level 60 Warlocks regenerate Demon Armor's 15 × 0.404 a tick; with Demonic Aegis 2/2 they read 18.5 to 19.5 HP5, and the
sim takes the talent's × 1.30). The armor and the Shadow resistance are listed but do nothing, because the boss does not
hit you. Demon Skin (levels 1 to 10) is replaced by Demon Armor at level 60.

Nothing may kill you: a Life Tap waits for health (one placed on a fight timeline too: the priority goes on until the next
entry is due, then it is skipped), a rune or Sapper is not used without enough health (for the Sapper:
more than its biggest hit), and Hellfire is only started when your health, plus the heals (and regeneration ticks) due
during it, covers the whole channel.

---

## 11. Resistance and Spell Pierce

```
resistance = (boss resistance for the school + 24 level resistance (when on) − 75 with Curse of the Elements
              − your Spell Penetration, not below 0)
             − your Spell Pierce
```

- **Spell Penetration** lowers the boss's resistance, but never below 0: it only helps while something is still
  resisted: at the default settings never (boss resistance 0, level resistance off), with level resistance on only before
  Curse of the Elements is up. **Spell Pierce** (Forever's "Spell
  Piercing", on items as "Your spells pierce N Magical Resistance") is a different stat: it goes below 0 (see below).
  No item of the gear builder has Spell Penetration; Eye of Moam's use effect works like it.

- A boss three levels above you has 24 resistance to everything (8 per level). Curse of the Elements removes it. The
  setting is off by default.
  The boss's own Shadow and Fire resistance are 0 by default.
- **The average share** (fitted to Forever combat logs, levels 20–50; level 60 is the fit's prediction):
  `share = resistance / (|resistance| + 8 × your level + 19)`, at level 60 `resistance / (|resistance| + 499)`.
  Above 0 it is resisted damage, below 0 (only possible with Spell Pierce) bonus damage.
- **Each direct hit** rolls whole 10% steps around the share: up to 10%, 0 / 10 / 20% at `1 − 7.5 × share`, `5 × share`,
  `2.5 × share` (so +10% comes twice as often as +20%); past 10%, every 10% step within 20 points of the share at
  `0.5 − 2.5 × its distance`. Hellfire's ticks hit every target and roll like hits.
- **No partial resist above 75%**: a resisted step past 75% (80, 90 or 100%) is a 75% partial, so the steps
  are 10 / 20 / … / 70 / 75%. Live-realm logs show no partial in between or above (about 25,000 resisted hits). It only
  matters when the share is above about 55%. A binary spell's full resist is not a partial, and Spell Pierce bonus
  steps are not capped. The same holds for your demon's partial resists.

Every spell follows one of three rules (from in-game notes and a table of Spell Piercing before and after hotfix 114309,
live 2026-11-19):

| Rule | Spells | Resistance left (above 0) | Spell Pierce past 0 |
|---|---|---|---|
| **Binary** | Immolate (hit and ticks), Incinerate, Shadowburn, Death Coil, Bane of Agony, Drain Soul | the whole cast is resisted with the chance of the share; its hit and ticks roll no partial resists | bonus damage on the direct hits (Immolate's hit, Incinerate, Shadowburn, Death Coil) since the hotfix; none on ticks. Since 2026-12-15 also +1/6% hit a point (below) |
| **Hit** | Shadow Bolt, Searing Pain, Soul Fire, Conflagrate, Hellfire | partial resists as above | bonus damage as above |
| **Tick** | Corruption, Siphon Life, Bane of Doom, Drain Life, Wrack | partial resists at a tenth of the share | none |

- Rain of Fire's ticks hit every target and roll partial resists at a tenth of the share, like DoT ticks
  (live-realm logs gave 0.12 of the share over 738 ticks, while Hellfire's ticks beside it gave 0.99 over 2,810, so
  Hellfire keeps the full share). Rain of Fire gets no Spell Pierce bonus (the table's ground effects).
- Wrack's extra ticks follow the rule of the DoT they belong to. Bane of Havoc copies damage after it was resisted; it
  has no roll of its own. Curses and Life Tap only have to hit: resistance does not change their hit chance.
- Shadowburn and Death Coil are not in the hotfix table; they are taken to be like Immolate's hit and Incinerate.
- **The 1% cut** (public evidence notes, Forever, 2026-11-23: about 150,000 hits of casters with gear
  piercing): Spell Pierce past 0 gives no bonus at all while its share is under 1%; from 1% the bonus follows the share
  as above (the share is not rounded). At level 60, 5 Spell Pierce make 0.99% (no bonus) and 6 make 1.19% (a bonus).
  In the default Phase 1 BiS gear (the 2026-12-22 lists) Shadow Demo's 7 and the 12 of Fire Demo and the Incinerate builds do
  count; Wrack DS's 3 are under the cut (they still give its binary spells +0.5% hit, below).
- **Binary spells hit more** (since 2026-12-15, a public combat-log study of Forever raids and dungeons, 2026-11-20 to
  12-14: millions of binary rolls of mages, warlocks and priests): each point of Spell Pierce beyond the target's
  resistance takes 1/6% (0.167%) off a binary spell's miss chance, at every target level. The points under the 1% cut
  count too, there is no cap (seen up to 39), and the hit still stops at the 100% hit cap. "Beyond the resistance" is
  the resistance left after Curse of the Elements and Spell Penetration (with the curse up, or level resistance off, all
  of your Spell Pierce). Spells that are not binary miss as before; your demon gets none of it. The fit was 0.167% a
  point (warlocks alone 0.164%).
- So 15 Spell Pierce adds +2.92% to every direct hit, +2.5% hit to binary spells and nothing to ticks; 24 level resistance (when on) before the curse
  is up takes 4.59% off hits, resists 4.59% of binary casts and takes 0.46% off ticks. Spell Pierce gives less per point the
  more you have (100 → +16.7%).
- An older guess (`0.25% × resistance` in 25% chunks above 0 and 10% steps below; 15 Spell Pierce =
  +3.75%) is kept in the engine but not offered on the page. The rules above apply to it too,
  except that it rolls ticks like hits and keeps its own 25% chunks (its average is capped at 75%).
- **Exactly 0:** no roll at all. That is the default (with or without the curse; with level resistance on, once the
  curse is on the boss).

**Demons** are resisted by the boss's resistance (after Curse of the Elements) but get none of your Spell Pierce or
Spell Penetration: Imp Firebolt is binary, Lash of Pain and Demonic Brand are partially resisted. Explosives and Touch of
the Grave are never resisted.

---

## 12. Threat

The sim reports your threat per second; it does not check it against a tank.

```
threat = damage × (1 − Suppression 4% per point) × spell factor
```

- Spell factor: 2 for Searing Pain, lowered by Demonic Brand's 17 / 33 / 50%; 1 for everything else.
- The copy Bane of Havoc makes of your damage counts. Your demon's damage is the demon's threat, not yours.
- Not counted: threat from healing yourself, from gaining mana and from applying curses.

---

## 13. Raid buffs and boss debuffs

<!-- gen:buffs -->
| Buff | From | Default | Effect in the sim |
|---|---|---|---|
| Arcane Intellect / Brilliance | Mage | on | +31 Intellect (replaces the Intellect of elixirs) |
| Mark / Gift of the Wild | Druid | on | +16 all attributes (stacks with elixirs) |
| Power Word: Fortitude | Priest | on | +70 Stamina (Touch of the Grave; replaces the Stamina of elixirs) |
| Divine Spirit / Prayer of Spirit | Priest | on | +40 Spirit (Life Tap; replaces the Spirit of elixirs) |
| Blessing of Kings | Paladin | on | +10% total stats |
| Concentration Aura | Paladin | on | 35% chance to ignore pushback from damage |
| Blessing of Wisdom | Paladin | on | 40 mana every 5 s |
| Mana Spring Totem | Shaman | on | 10 mana every 2 s (25 MP5) |
| Restorative Totems (on Mana Spring) | Shaman | on | Mana Spring +25% |
| Mana Tide Totem | Shaman | off | 290 mana every 3 s for 12 s, once, when you drop below 50% mana |
| Innervate | Druid | off | 5× mana regen (Spirit and MP5, not Blessing of Wisdom / Mana Spring ticks) while casting for 20 s, when you drop below 50% mana (once per Innervate) |
| Moonkin / Feral aura | Druid | on | +3% crit (raid), from either Druid; the two don't stack |
| Atiesh aura (Warlock) | Warlock | off | +33 spell damage and healing (another Warlock in your party holds Atiesh) |
| Atiesh aura (Mage) | Mage | off | +2% spell crit (a Mage in your party holds Atiesh) |
| Atiesh aura (Druid) | Druid | off | 11 mana every 5 s (a Druid in your party holds Atiesh) |
| Dark Inspiration | Priest | off | +15% Spirit (a Shadow Priest in your party; assumed up the whole fight) |
| Blood Pact (another Warlock) | Warlock | off | +42 Stamina (another Warlock's Imp in your party) |
| Headmaster's Charge (party member) | Item | off | +20 Intellect (another party member uses Headmaster's Charge before the pull; your own Headmaster's Charge Use then adds nothing: it does not stack) |
| Power Infusion | Priest | off | +20% spell damage for 15 s (3 min cooldown per Priest); cast on you when you pop your cooldowns |
<!-- /gen:buffs -->

- **Totems.** Windfury Totem and Flametongue Totem are not in the list: they only affect players, not your demon.
- **Power Infusion** is cast on you when you use your cooldowns (section 15) and again whenever it is ready.
- **Headmaster's Charge (party member)**: another party member uses Headmaster's Charge before the pull (+20 Intellect,
  15 min). Counted like Arcane Intellect (Blessing of Kings multiplies it; crit and mana follow), whether you wear the staff
  or not. Two Headmaster's Charge buffs do not stack: while it is on, your own staff's Use adds nothing, and the staff counts
  its item stats only (in the fights, the gear builder's values, Compare, Best combination and What should I get next?).
  Not part of the Max buffs or the Full buffs preset.
- Buffs that are personal in Forever are not available to you from others: Shadow Weaving, Improved Scorch, Winter's
  Chill, Stormstrike and another Warlock's Improved Shadow Bolt.
- World buffs: until 2026-12-15 the sim said "Forever has no world buffs". Since then Warchief's Blessing / Might of
  Stormwind is an option among the consumables (section 14, off by default).

<!-- gen:debuffs -->
| Debuff | From | Default | Effect in the sim |
|---|---|---|---|
| Sunder Armor ×5 | Warrior | on | −2250 armor (does not stack with Expose Armor) |
| Expose Armor (5 points) | Rogue | off | −2250 armor (does not stack with Sunder Armor) |
| Faerie Fire | Druid | on | −505 armor (does not stack with Curse of Recklessness) |
| Curse of Recklessness | Warlock | off | −505 armor, from another Warlock (does not stack with Faerie Fire) |
| Curse of the Elements (another Warlock) | Warlock | off | Up all fight; you skip casting it |
| Judgement of Wisdom | Paladin | on | 50% chance per landed spell or pet attack: +59 mana to the attacker |
<!-- /gen:debuffs -->

---

## 14. Consumables and weapon stones

Only one consumable of each kind can be active; the last column shows which ones exclude each other. *Which consumables
exclude each other in Forever is assumed.*

<!-- gen:consumables -->
| Consumable | Kind | Default | Effect in the sim | Cannot be combined with |
|---|---|---|---|---|
| Flask of Supreme Power | Flask | off | +150 spell damage | Flask of Natural Accuracy, Flask of Natural Aggression, Flask of Natural Swiftness |
| Flask of Natural Accuracy | Flask | off | +30 Sta, +2% hit (Hyjal / Barrow Deeps only) | Flask of Supreme Power, Flask of Natural Aggression, Flask of Natural Swiftness |
| Flask of Natural Aggression | Flask | off | +30 Sta, +2% crit (Hyjal / Barrow Deeps only) | Flask of Supreme Power, Flask of Natural Accuracy, Flask of Natural Swiftness |
| Flask of Natural Swiftness | Flask | off | +30 Sta, +2% haste (Hyjal / Barrow Deeps only) | Flask of Supreme Power, Flask of Natural Accuracy, Flask of Natural Aggression |
| Greater Arcane Elixir | Elixir | off | +35 spell damage | — |
| Elixir of Shadow Power | Elixir | off | +40 Shadow spell damage | — |
| Elixir of Fire Power | Elixir | off | +10 Fire spell damage | — |
| Elixir of the Owl | Elixir | off | +2% crit, +25 Intellect (none with Arcane Intellect up) | Elixir of Sages, Elixir of the Mongoose |
| Elixir of Sages | Elixir | off | +2% crit, +25 Spirit (none with Divine Spirit up) | Elixir of the Owl, Elixir of the Mongoose |
| Elixir of the Mongoose | Elixir | off | +2% crit (its +25 Agility does nothing for a Warlock) | Elixir of the Owl, Elixir of Sages |
| Greater Mageblood Elixir | Elixir | off | 20 mana every 5 s | — |
| Spirit of Zanza | Elixir | off | +50 Spirit, +50 Stamina | — |
| Cerebral Cortex Compound | Elixir | off | +25 Intellect (stacks with everything: Arcane Intellect, Elixir of the Owl, food) | Gizzard Gum, Lung Juice Cocktail |
| Gizzard Gum | Elixir | off | +25 Spirit (stacks with everything: Divine Spirit, Elixir of Sages, Spirit of Zanza) | Cerebral Cortex Compound, Lung Juice Cocktail |
| Lung Juice Cocktail | Elixir | off | +25 Stamina (stacks with everything: Power Word: Fortitude, Spirit of Zanza, flasks) | Cerebral Cortex Compound, Gizzard Gum |
| Baked Salmon / Lobster Stew | Food | off | Well fed: +28 spell damage | Soaring Pamplona / Bat Hachee / Prehistoric Pulled Raptor, Hot Smoked Bass |
| Soaring Pamplona / Bat Hachee / Prehistoric Pulled Raptor | Food | off | Well fed: +20 Intellect | Baked Salmon / Lobster Stew, Hot Smoked Bass |
| Hot Smoked Bass | Food | off | Well fed: +1% crit | Baked Salmon / Lobster Stew, Soaring Pamplona / Bat Hachee / Prehistoric Pulled Raptor |
| Kreeg's Stout Beatdown | Food | off | +25 Spirit, −5 Intellect | — |
| Rumsey Rum Black Label | Food | off | +15 Stamina | Rumsey Rum Dark, Rumsey Rum, Rumsey Rum Light |
| Rumsey Rum Dark | Food | off | +10 Stamina | Rumsey Rum Black Label, Rumsey Rum, Rumsey Rum Light |
| Rumsey Rum | Food | off | +10 Stamina | Rumsey Rum Black Label, Rumsey Rum Dark, Rumsey Rum Light |
| Rumsey Rum Light | Food | off | +5 Stamina | Rumsey Rum Black Label, Rumsey Rum Dark, Rumsey Rum |
| Spellstone / Firestone (auto: best for the build) | Weapon | on | Auto pick best: each build gets the stone listed in its details (Shadow builds: Spellstone +2% haste, +21 Shadow SP · Fire builds: Firestone +2% crit, +21 Fire SP) | Major Spellstone, Major Firestone |
| Major Spellstone | Weapon | off | +2% haste, +21 Shadow SP, for every build | Spellstone / Firestone (auto: best for the build), Major Firestone |
| Major Firestone | Weapon | off | +2% crit, +21 Fire SP, for every build | Spellstone / Firestone (auto: best for the build), Major Spellstone |
| Brilliant Wizard Oil | Weapon | off | +36 spell damage, +1% crit | Wizard Oil, Blessed Wizard Oil |
| Wizard Oil | Weapon | off | +24 spell damage | Brilliant Wizard Oil, Blessed Wizard Oil |
| Blessed Wizard Oil | Weapon | off | +60 spell damage against Undead; only with Boss type Undead | Brilliant Wizard Oil, Wizard Oil |
| Major Mana Potion | Potion | off | 1800 mana, 2 min cooldown | Restored Mana Potion, Major Spellblasting Potion, Potion of Elemental Purging |
| Restored Mana Potion | Potion | off | 20% of maximum mana, 2 min cooldown | Major Mana Potion, Major Spellblasting Potion, Potion of Elemental Purging |
| Major Spellblasting Potion | Potion | off | +47 spell damage for 30 s (2 min cooldown); popped with your other cooldowns | Major Mana Potion, Restored Mana Potion, Potion of Elemental Purging |
| Potion of Elemental Purging | Potion | off | +105 spell damage against Elementals for 5 min (2 min cooldown); only with Boss type Elemental | Major Mana Potion, Restored Mana Potion, Major Spellblasting Potion |
| Goblin Sapper Charge | Engineering | off | 450–750 Fire, 5 min cooldown; 375–625 damage to you | — |
| Dense Dynamite | Engineering | off | 340–460 Fire, 1 min cooldown | Thorium Grenade |
| Thorium Grenade | Engineering | off | 300–500 Fire, 1 min cooldown | Dense Dynamite |
| Arcanite Dragonling | Engineering | off | A dragonling for 60 s at the pull (1 h cooldown): 115 melee every 2 s (5% crits), Flame Buffet 80 Fire (each stack: +80 × coefficient to your Fire spells, up to 5) and Flame Breath 305 Fire | — |
| Demonic / Dark Rune | Rune | off | 1200 mana for 800 health, 2 min cooldown | — |
| Warchief's Blessing / Might of Stormwind | World buff | off | 15% cast speed (also your demon's casts and swings), +300 health, 10 mana every 5 s (its tooltip: no effect in a raid instance) | — |
<!-- /gen:consumables -->

- **Spellstone / Firestone.** Each build uses one: the Major Spellstone (+2% haste, +21 Shadow spell power) or the Major
  Firestone (+2% spell crit, +21 Fire spell power). It stacks with a weapon oil.
- **The page** shows one drop-down per group: pick one item of it, or None.
- **Blasted Lands.** Cerebral Cortex Compound (+25 Intellect), Gizzard Gum (+25 Spirit) and Lung Juice Cocktail (+25
  Stamina) are one group: one of them at a time. Each one adds on top of everything else: raid buffs (Arcane Intellect,
  Divine Spirit, Power Word: Fortitude), the elixirs, Spirit of Zanza, flasks and food.
- **Rumsey Rums** (+15 / +10 / +10 / +5 Stamina) are one group as well, so only one rum at a time. They add on top of the
  raid buffs. Whether a rum and Kreeg's Stout Beatdown stack in Forever is not known; the sim lets both be on.
- **Stamina** gives you more health, which leaves more room for Life Tap. For an Undead it also feeds Touch of the Grave
  (4% of your maximum health).
- **Major Spellblasting Potion** is used with your other cooldowns and then whenever it is ready.
- **Explosives** (Engineering) are thrown whenever their cooldown is ready: instant, with a 1 s global cooldown of their
  own (the Goblin Sapper Charge has none: your next spell goes out at the same moment). They hit every enemy of the fight, each with its own rolls. Their damage is a roll between the two numbers. No spell power and no talents. They can miss (your hit chance) and
  crit (your *sheet* crit, × 1.5); Curse of the Elements raises them by 10%.
- **Arcanite Dragonling** (Engineering, off by default). In game a trinket (Requires Engineering (300), 1 hour cooldown);
  here a toggle like the explosives: swapped in before the pull and used at the pull, so your worn trinkets do not change
  (the swap's 30 s equip cooldown is not counted). It is used at the first decision of the fight (once: its cooldown is
  1 hour; a placed time on the custom timeline holds it), with a 1 s global cooldown of its own. The numbers come from
  public log studies (Forever): two summons of a level-60 Warlock and the same creature in many raid reports.
  - **The dragonling** fights for 60 s. It is not your demon: no demon talents, no Command, no Demonic Brand charges; its
    damage is not copied by Bane of Havoc and is no threat of yours. It gets no spell power. It crits 5% of the time (assumed,
    2026-12-15: crits were seen in the logs, their rate against a boss is not known): a swing for 2 ×, a spell for 1.5 ×.
  - **Melee:** 115 Physical before the boss's armor, a swing every 2.0 s, the first 3 s after the use (it walks in;
    assumed). Its attack table is the one measured for Book of the Dead's skeleton, the other level-60 guardian: 8% miss,
    5.1% dodge, 36.2% glancing blows at 65%, 5% crits. A cast stops its swings; the next one comes 2.0 s after the cast ends.
  - **Flame Buffet:** a 2.2 s cast, 79–81 Fire. The first starts 6–24 s after the use, then 5.9–20 s after each cast ends
    (7–20 s until 2026-12-15: two more logs showed 5.9 s).
    Each landed one adds a stack on the boss: up to 5, all of them for 45 s from the last one, also after the dragonling
    has gone.
  - **Flame Breath:** a 1.7 s cast, 305 Fire on the boss (adds in its cone are not counted). The first starts 2–65 s after
    the use, then 40–60 s after each cast ends; most fights see one. With both spells due, Flame Buffet goes first and
    Flame Breath starts 0.2 s after it ends.
  - **Its spells** hit 83% of the time (a level-60 creature against the boss, none of your hit). They are partially
    resisted like your demon's spells, and Curse of the Elements adds 10%.
  - **Flame Buffet's stacks:** each stack makes every Fire hit and tick on the boss deal 80 × that spell's coefficient
    more. It is added after the hit's own amount, before Curse of the Elements, resists and the crit. A stack adds:
    - Searing Pain: +34.3.
    - Each Immolate tick: +10.4 (its hit: +16).
    - The Imp's Firebolt: +45.7.
    - Flame Buffet and Flame Breath themselves: +80.

    The Imp's Demonic Brand counts it as 80 spell power a stack (× 0.078, under the demon's bonuses). Hits with no
    coefficient gain nothing: explosives, trinket hits, Fire Shield. Shadow spells and extra targets gain nothing.
  - **Measured** (the page's settings with Engineering, 180 s, 4,000 paired fights): Fire Demonology +57 DPS (+6.1%),
    the Incinerate builds +30 to +31 (+3.4%), the Shadow builds +9 to +13 (+1.0 to +1.4%). The dragonling's own damage is
    about 13.7 DPS over the fight; the rest is its Flame Buffet stacks on your Fire spells, less the use's global cooldown.
- **Warchief's Blessing / Might of Stormwind** (world buff, since 2026-12-15; off by default; one option, the same for Horde
  and Alliance). Its tooltip: +300 health, "15% haste to all spells and attacks", 10 mana every 5 s. In the sim, for the
  whole fight:
  - Your cast times and global cooldown ÷ 1.15, a factor of its own: it multiplies with your haste % and with Berserking
    (Shadow Bolt 3 s → 2.61 s; with 2% haste and Berserking 3 ÷ (1.02 × 1.15 × 1.10) = 2.33 s). Channels and DoTs keep
    their times, as with any haste.
  - Your demon's Firebolt cast and swing interval ÷ 1.15 (section 7; the logs: Firebolt 2.00 s → 1.74 s).
  - +300 maximum health (more room for Life Tap; an Undead's Touch of the Grave grows with it) and 10 mana every 5 s.
  - Its tooltip also says "No effect while in a raid instance": the sim does not check where you fight; the option says
    whether it is up.
  - Measured (the page's settings, each build's own race and Phase 1 BiS gear, 20,000 fights): the Demonology and
    Incinerate builds +123 to +135 DPS (+11.7 to +12.3%), Wrack DS +43 (+3.9%: Wrack and the DoTs are not sped up).

---

## 15. Priority lists, cooldowns and the builds

A build's priority list is read from the top every time you can act; the first action whose condition is met is cast.
The last entry is a filler that is always possible.

<!-- gen:actions -->
| Priority action | It casts when |
|---|---|
| Curse of the Elements if missing (or 3 s or less left) | The option "Keep Curse of the Elements up" is on, the curse is not on the boss and more than 10 s of the fight are left. |
| Curse of Exhaustion if missing (or 3 s or less left), unless your Curse of the Elements is on the boss | You have the talent, Curse of Exhaustion is missing or has at most 3 s left on the boss, and your own Curse of the Elements is not on the boss (another Warlock's does not count). No end-of-fight cut-off. |
| Activate trinket (every on-use trinket that is ready; off the GCD) | An on-use trinket you wear (not a mana one) is off cooldown and not set to "never": it is used, off the global cooldown, and the priority goes on to the next action at once. With this action in the priority, the "Use" setting of each trinket is not read. |
| Shadow Bolt (Nightfall rank) if Shadow Trance (Nightfall) is up | Shadow Trance (Nightfall) is up: an instant Shadow Bolt. |
| Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off) | No Bane of yours is on the boss. Bane of Doom if it is off cooldown and at least 60 s are left; otherwise Bane of Agony, near the end only while it still pays off. |
| Bane of Agony if no Bane (never Bane of Doom) | No Bane of yours is on the boss; near the end only while it still pays off. Never casts Bane of Doom. |
| Corruption if missing/expiring | Corruption is missing or would run out before a new cast lands; near the end only while it still pays off. |
| Siphon Life if missing/expiring | Siphon Life is missing or about to run out; near the end only while it still pays off. |
| Immolate if missing/expiring | Immolate is missing or would run out before a new cast lands; near the end only while it still pays off. With "Conflagrate only when Immolate is about to expire" in the list, a running Immolate is not refreshed while Conflagrate is ready. |
| Conflagrate on cooldown while Immolate is up | Conflagrate is off cooldown and Immolate is on the boss. |
| Conflagrate only when Immolate is about to expire (≤ 3 s left) | Conflagrate is off cooldown and Immolate has at most 3 s left. |
| Shadowburn on cooldown (needs a Soul Shard) | Shadowburn is off cooldown. |
| Shadowburn only to keep Shadow and Flame (Fire bonus) up (≤ 3 s left) | Shadow and Flame is talented, Shadowburn is off cooldown, and its Fire buff is missing or has at most 3 s left. |
| Conflagrate only to keep Shadow and Flame (Shadow bonus) up (≤ 3 s left) | Shadow and Flame is talented, Conflagrate is off cooldown, Immolate is on the boss, and the Shadow buff is missing or has at most 3 s left. |
| Keep Curse of the Elements and DoTs on the extra targets (multi-DoT) | With 2 or 3 targets: on each extra target, first your Curse of the Elements (if the option is on), then Corruption, Siphon Life, Bane of Agony and Immolate when missing or about to run out. No Bane of Agony on the Bane of Havoc target. Added by itself when "Multi-DoT the extra targets" is ticked and the list does not place it: right above Life Tap when needed, or right above the filler if the list has no such Life Tap (never below Shadow Bolt an extra target). |
| Shadow Bolt an extra target that has your DoTs but no Improved Shadow Bolt | With 2 or 3 targets and Improved Shadow Bolt: a Shadow Bolt at an extra target that carries one of your DoTs and whose own Improved Shadow Bolt is missing or runs out before the bolt lands. |
| Shadow Bolt to keep Improved Shadow Bolt up on the boss | Improved Shadow Bolt is talented and the debuff on the boss is missing or runs out within one Shadow Bolt cast. |
| Death Coil on cooldown | Death Coil is off cooldown. |
| Death Coil as the finisher (when the filler would not land before the boss dies) | Death Coil is off cooldown, less time is left than the filler's cast (a channel: one tick) and the coil can still land. |
| At execute: sacrifice the pet, Fel Domination, summon the Imp | Once, at the first decision below 35% boss health: Demonic Sacrifice on the demon that is out, Fel Domination, then the Imp is summoned. Needs Demonic Sacrifice, Demonic Pact, Fel Domination and another demon out. |
| At execute: sacrifice the pet, Fel Domination, summon the Succubus | The same, summoning the Succubus. |
| Searing Pain in the execute phase (below the execute threshold) | The boss is below 35% health. |
| Searing Pain in the execute phase only to trigger Decimation (for Soul Fire) | Below 35% health, with Decimation and a Soul Fire action in the list: one Searing Pain when Soul Fire comes off cooldown within one Searing Pain cast, the Decimation buff would not be up by then, and the Soul Fire still fits before the end. |
| Soul Fire while Decimation buff is up | The Decimation buff is up and Soul Fire is off cooldown. |
| Life Tap to feed the pet (Demonic Energies) when it is nearly out of mana | With Demonic Energies and a demon out: the demon has less mana than two of its spells cost, and you are missing at least one full Life Tap of mana. |
| Health Funnel when your demon is below …% health | Health Funnel when your demon is below the % you set (default 50), it is not full (or Improved Health Funnel), and your health pays the whole channel. |
| Life Tap when mana is below …% and more than … s remain | Your mana is below the first number (% of maximum) and more than the second number of seconds are left. Each build sets its own two numbers. |
| Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below …% mana, more than … s left) | At the rate your mana has gone down so far in the fight (what you spent minus all you got back except Life Tap), the rest of the fight needs more mana than you have; and your mana is below the first number (% of maximum) and more than the second number of seconds are left. With plenty of mana coming in it taps less often. |
| Searing Pain to (re)apply Demonic Brand when it is down or has less than … s left | With Demonic Brand and a demon out: the brand is not on the boss, has no charges left, or has less than the build's number of seconds left (0 = only when it is down; Shadow Demo: 3 s). |
| Soul Fire on cooldown (spends a Soul Shard outside Decimation) | Soul Fire is off cooldown, with or without the Decimation buff. |
| Wrack when the shortest DoT has more than … s left | The shortest of the DoTs this list keeps up (Corruption, Immolate, Siphon Life, Bane of Agony; not Bane of Doom) has more than the build's number of seconds left. Otherwise the list goes on to the filler below. |
| Shadow Bolt (highest rank) when mana is at least …% or less than … s remain | Your mana is at least the build's share of the maximum, or the fight has at most the build's number of seconds left — and the bolt still lands before the end. Otherwise the list goes on to the filler below, a Shadow Bolt at a lower rank. |
| Wrack (filler channel), cast again on itself after its tick … (0 = never) | Always (filler). Its number: above 0, Wrack is cast again on itself after that tick, when the global cooldown is ready and nothing above it is due: the channel is cut the channel-end delay (+ latency) after the tick and the new Wrack starts at once; the ticks after it are lost. 0 = never (every build). |
| Shadow Bolt (filler) | Always (filler). |
| Incinerate (filler) | Always (filler). |
| Drain Life (filler channel) | Always (filler). |
| Hellfire (filler channel, hits every target) | Always (filler), if your health covers the whole channel. |
| Rain of Fire (filler channel, hits every target) | Always (filler). |
| Searing Pain (filler) | Always (filler). |
<!-- /gen:actions -->

**APL** (build editor; "action priority list"). The editor shows the priority twice, side by side: **Simple** (the actions
above) and **Advanced (APL)** (the same list as lines "cast a spell if conditions"). Every action above has APL lines that
check exactly what it checks (the sim compares them decision by decision in its tests); only multi-DoT, Shadow Bolt an
extra target and the pet swaps have none (they pick their own target or swap the pet). Edit a line and it stays that action
as long as it still matches it (its numbers and any extra condition are kept); otherwise it becomes an APL line of your own.
A new APL line that matches an action is added as that action. Besides the actions above, a priority list can hold

- **rules**: cast a spell when your conditions hold. A condition is a DoT's or a buff's time left, a cooldown's time
  left, the fight time left or gone, the boss's health %, your mana %, your Soul Shards or Demonic Brand's charges, compared
  with a number - or one of the actions' own checks: a DoT needs a recast (missing, or it runs out before the new cast lands,
  and the end-of-fight check still wants it), a DoT still pays off, the shortest DoT's time left, the time since you last spent mana (a spell being cast counts as spending now; with
  the 5-second rule your Spirit regenerates from 5 s on, never while you channel), you know a spell, points in
  a talent, a demon is out, "Keep Curse of the Elements up" is on, the rest of the fight needs more mana than you have, free
  mana is ready, and the whole check of Death Coil as the finisher, Searing Pain for Decimation and Life Tap for the pet.
  A number can also be a spell's cast time now or the execute threshold. Comparisons are exact. Conditions combine with
  "all of", "any of" and "not". The spell is cast only when it is talented and off
  cooldown; the rule checks nothing else (a DoT rule needs its own "time left" condition). A rule without a condition is a
  filler.
- **groups**: a named list of actions, put in the list where you place the group.
- **variables**: a number or a condition with a name, used in your rules (for example "Doom tick = 60").
- **conditions on built-in actions**: any action of the list above can get one more condition of the same kind. It then
  fires only when its own check and your condition both hold (for example "Immolate if missing/expiring — only when fight
  time left > 20 s").

Talents can also be read from a Wowhead Forever talent calculator link (build editor → Load build code), and every build
can be opened there (Wowhead talent link).

**Export / Import APL** (build editor, and Talents & rotation of every build): the rotation as the APL text of
another Forever sim ("siml 1", one row of raw JSON per line, or the same list as JSON), and its rotation text or JSON back
into the build editor. Conditions map one to one where that sim has the same value (DoT / buff time left, cooldowns, fight
time, boss health, mana %, Demonic Brand charges, talents, the pet, Curse of the Elements); the rest is approximated or left
out, and every such row is listed (the end-of-fight DoT check becomes "the cast and 2 ticks still fit", "the rest of the fight
needs more mana", free mana, the 5-second rule, Soul Shards and Life Tap for the pet have no equivalent). The export adds that
sim's "autocast other cooldowns" row (racials, potions, trinkets are settings here) and a Life Tap under the filler (this sim
taps by itself). Rows made from this sim's actions carry a marker in their notes, so an unchanged export comes back exactly.
On import, cooldowns, racials, items, pets and other targets are left out (settings here), "number of targets" is read as 1,
and the first row that is always cast ends the list.


**DoTs at the end of the fight.** A DoT that can still run its full duration is always recast. When it cannot, the sim
adds up what the recast would still bring - the ticks that land in time, Immolate's hit, and what the DoT makes possible
(Incinerate's 25%, a Conflagrate, Nightfall procs, Soul Siphon, the faster ticks under Wrack) - and compares it with what the next
damaging action below it in the list would do in the same time. It is recast only if it wins. With the option switched
off, the plain rule applies: recast while at least 2 ticks fit (Bane of Agony: while 12 s are left).

**When cooldowns are used** ("Pop cooldowns" on the page). This covers the racial cooldown (Blood Fury, Berserking,
Eureka!), the Major Spellblasting Potion and Power Infusion. After the first use each one is used again as soon as it is ready.

| Setting | First use |
|---|---|
| On the pull | Right before your first damaging spell. |
| When the first Bane of Doom explodes, earlier if waiting would cost a use (default) | Right before the cast the first Bane of Doom explosion falls into, so the explosion is covered. A cooldown for which waiting would cost more than a quarter of a use before the expected end of the fight (the fight length setting) is used earlier instead, right before the first filler cast, once your opening DoTs are up. Example: at 180 s a 2-minute cooldown used at 60 s would be ready again only when the boss dies, so it is used at about 6 s and again at about 126 s; at 120 or 240 s nothing is lost and it waits. At the pull instead if a Bane of Agony went up first or if Doom cannot explode before the fight ends. A build that never casts Bane of Doom (Wrack DS) pops them once its opening DoTs and curse are up, right before its first filler cast: every DoT tick reads your spell power when it lands, so a buff started on the opening DoT casts would run while almost nothing ticks. Blood Fury and Power Infusion also wait while an Amplify Curse Bane of Agony is coming or has more than 17 s left, so their 15 s cover its strongest ticks (the last 8 s: 1.5 × 1.5). Berserking stays on the pull (its haste helps the opening casts). Eureka! does not wait for the explosion (DoT ticks and the explosion get nothing from it): every use comes right before a filler cast of at least 1.4 s, the first one once the opening DoTs and the curse are up. |
| In the execute phase | Once the boss is below 35% health. |
| Custom timeline | You place every use yourself, also mana potions, runes, explosives, Amplify Curse and the pet swap. What you do not place is used automatically, as in the default setting (Eureka! before a filler). |

**Trinkets.** With the gear builder on, the two trinket slots count in the fight. A trinket's plain stats (spell power, hit,
crit, MP5 …) are always on, like any item. Its "Use:" effect is used, by your choice per trinket, with your other cooldowns
(the setting above, and its custom timeline has a row for each trinket), whenever it is ready, only in the execute phase,
or never. Trinkets are off the global cooldown. A mana trinket is used when its amount of mana is missing.

**Boss type and zone** (Fight & pets → Encounter, not set by default): some trinkets do more against a kind of enemy or
in a kind of area. Boss type lists the creature types (Beast, Demon, Dragonkin, Elemental, Giant, Humanoid, Mechanical,
Undead) and every kind of enemy a trinket names (a Satyr counts as a Demon too, a Murloc or an Elf as a Humanoid, a Dinosaur
as a Beast). Other gear and set bonuses with spell power against a kind of enemy use it too (below). Zone lists every kind of area a trinket names: Forest / Grassland, Marsh / Swamp, Mountainous, Snowy, Volcanic,
Desert, Wasteland, Haunted, Stronghold / City. Each list takes any number of ticks: all of them count together, and an effect that
two of them raise is raised once, by the larger. Nothing else in the sim depends on them. A few effects work only against
one kind of enemy (Scented Runewood Brooch, Dismantle): with any other boss type, or none set, they do nothing.

**Time of day** (Fight & pets → Encounter; Day by default, or Night): for item effects that count at night only. Today that is
Moonwoven Leggings; nothing else in the sim depends on it.

| Trinket | In the sim |
|---|---|
| Talisman of Ephemeral Power | +175 spell power for 15 s, 90 s cooldown. |
| The Restrained Essence of Sapphiron | +130 spell power for 20 s, 2 min cooldown. |
| Eye of Moam | +50 spell power and the boss's resistances −100 (like Spell Penetration) for 30 s, 3 min cooldown. |
| Frozen Heart of the Mountain | +29 Shadow spell power for 15 s (58 in Snowy areas), 5 min cooldown. |
| Zandalarian Hero Charm | +204 spell power for 20 s, 17 less after each of your damaging casts, 2 min cooldown. |
| Talisman of Ascendance | +40 spell power for each damaging cast since it was used (up to 5), for 6 casts or 20 s, 1 min cooldown. |
| Hazza'rah's Charm of Destruction | +10% crit for your Destruction spells for 20 s, 3 min cooldown. |
| Weakness Analyzer | +5% crit for 20 s or until your next direct crit, 6 min cooldown. |
| The Black Book | Your demon deals twice its damage for 30 s, 5 min cooldown. |
| Serenity Field | +72 Spirit for 15 s (more mana from Life Tap), 6 min cooldown. |
| Darkmoon Card: Blue Dragon | 3% chance per damaging cast: +150 Spirit for 15 s. |
| Warmth of Forgiveness / Earthen Sigil | 500 / 400 mana (the Sigil's "over 10 sec" counted at once), 3 min cooldown. |
| Shard of the Fallen Star, Smokey's Lighter, Thunderbrew's Boot Flask, Goblin Bomb Dispenser, Infernal Lasso, Goblin Mortar, EZ-Thro Bronze Mortar | Their Fire damage as one hit: no spell power, your spell hit and crit (× 1.5), Curse of the Elements. Smokey's Lighter and the Boot Flask: twice against Plants. All but the Dispenser and the Lasso hit every enemy of the fight, each with its own rolls. |
| Everlook Delivery Bot | 467 Fire damage after 7 of your damaging casts (the tooltip says 6 to 8); 3 or 4 in Snowy areas. |
| Eye of the Beast | +7% spell hit for 20 s (up to the hit cap), 5 min cooldown. |
| Heart of the Primeval | +19 spell power for 30 s, 6 min cooldown. |
| Cannonball Runner | Only with Count item summons on (off by default; below). A cannon for 10 s: 10 shots of 85–139 Holy damage, one per second (its Cannon Fire is a 1 s cast), each like a trinket hit above but without Curse of the Elements (Holy); twice against Undead. 5 min cooldown. |
| Draconic Infused Emblem | 8% chance on each landing of a harmful spell, on every enemy: a direct hit, a DoT, drain or Wrack applied (on the boss or an extra target), a curse (Bane of Havoc's cast too), Rain of Fire's cast once for each enemy in its area; never a tick or pulse, never Hellfire. +35 spell power for 10 s, no internal cooldown (a new proc renews it); 70 against Dragonkin. Two worn copies each roll their own 8%, but there is one buff: a proc of either renews it, never +70 (public log studies (Forever): one wearer's Consecration casts procced 1 − 0.92^(2 × enemies) with two copies, and a second proc logs as a refresh). A public combat-log study: 7.99% of 735,654 lone landings. |
| Bolt's Charged Eyeball | 15% chance on any damage you deal (hits and ticks), at most every 3 s: 60 Nature damage, 74% of the time to the boss (180 against Dinosaurs), 26% of the time to you: public evidence notes of live-realm combat logs (Forever 70862–71037, 2026-11-10 to 11-24) count 1,797 of 6,831 shocks of 34 wearers on the wearer, 26.3% (95%: 25.3–27.4%), one shock per proc. A combat log of 210 procs confirmed the 3 s cooldown and about 14% per tick. |
| Cursed Murloc Eye | 2 Shadow damage with each damaging cast (8 against Murlocs). |
| Mindtap Talisman | 1,250 mana (counted at once), but −60 Intellect for 2 min (less crit; the lower maximum mana is not counted), 7 min cooldown. |
| Burst of Knowledge | Your spells cost 150 less mana for 10 s, 6 min cooldown. |
| Second Wind | 630 mana (1,260 in Mountainous areas; counted at once), 15 min cooldown. |
| Golden Banana | +16 to all attributes for 15 s (32 for 30 s in Forest areas): Intellect adds crit, Spirit adds Life Tap mana. 5 min cooldown. |
| Pimgib's Collar | Your Imp regains 9 more mana per 5 s. |
| Mark of the Champion / Rune of the Dawn / Royal Seal of Eldre'Thalas | +85 spell power against Demons and Undead / +46 against Undead / +18 more against Demons. |
| Briarwood Reed / Jewel of the Guard Captain, Cleansed Vilebranch Icon | +15 spell power, 30 in Marsh areas / +8, 24 in Forest areas. |
| Rune of Perfection / Enriched Seal, Darkspear Voodoo Seal | +3 (level 45) or +2 Spell Pierce, 7 or 4 more in Forest areas / +5 or +3 MP5, 10 or 6 more in Forest areas. |
| Blackhand's Breadth | Marks the boss: +5% crit for your spells on it for 20 s (10% against Orcs and Ogres), 5 min cooldown. Not for your demon, not on extra targets. |
| Everlook Pathcarver | 607 Physical damage (split between up to 4 enemies; one boss takes it all), like a trinket hit above but less the boss's armor after Sunder Armor and the like (as for your demon's melee) and without Curse of the Elements; twice against Plants. Its range is 8 yards: the sim assumes you are that close. 5 min cooldown. |
| Zarla's Snack Pouch | Only with Count item summons on (off by default; below). A Black Dragon Whelp for 15 s: 4 Fireballs of 213–254 Fire damage (3 s casts with short gaps, from a combat log: the first cast 1 s after the summon, so they land at about 4.0, 7.3, 10.6 and 13.9 s; a 5th is cut off when the whelp leaves), each like a trinket hit above with your hit and crit. 15 min cooldown. |
| Old Gloomlurker Eye | +35 spell power against Elementals (its Use does nothing here). |
| Prism of Duality (+1.2% spell hit) | Like Scented Runewood Brooch below, each spell you cast that lands on an enemy rolls (never curses or Bane of Doom; once per enemy; never a tick): 2.6 procs a minute on cast time, at least 1.5 s (a public combat-log study: 8,850 procs of 90 casters). Each proc deals 123–185 damage, Nature or Arcane at random (half each): no spell power, your spell hit and crit (× 1.5), Curse of the Elements only on the Arcane ones. Three times as much against Elves. 100 ms cooldown. |
| Left Tusk of Umbrinoth (+1.1% spell hit) | Only against Demons (nothing otherwise): 368–416 Shadowflame damage, which is Shadow and Fire at once. No spell power, your spell hit and crit (× 1.5), Curse of the Elements counts, and so does Demonic Sacrifice's 15% (Imp or Succubus); Shadow Mastery does not. 2.6 procs a minute on cast time, at least 1.5 s, like Prism of Duality; curses roll it too, once per enemy, never a tick. From one Warlock's log of two fights against Demons: 17 procs, 8% of the landed casts (5–13%), every hit fits. Assumed: a sacrificed Succubus counts like the Imp seen there. 100 ms cooldown. |
| Scented Runewood Brooch | Only against Furbolg (nothing otherwise): 84–126 Nature damage (no spell power; your spell hit and crit ×1.5; no Curse of the Elements). 1.6 procs a minute on the cast time of the cast that launched each landing, at least 1.5 s: 1.6 × max(1.5 s, cast time) / 60 — 4% on an instant, a DoT or curse cast, a drain or Wrack, 8% on a 3 s Shadow Bolt, 6.7% on a 2.5 s one; Rain of Fire's cast 2.7% (priced on 1 s). A landing is a landed hit or a debuff applied: direct spells, DoTs and channels when they land, curses too (Curse of the Elements, Bane of Havoc's cast), once on each enemy it lands on; never a tick, Life Tap or Hellfire. Public evidence notes (Forever, 2026-11-12 to 12-02): 289 procs on 5,120 rolling hits of 45 wearers against Furbolg, 1.60 a minute (1.35–1.88), observed. |

Other trinkets (threat, defence, resistance, movement, melee-range and random effects, a summoned fighter such as Abyss
Shard's Voidwalker, and drawbacks on you such as Scalding Flamehoof's +14% Fire damage taken) only bring their stats.
Cannonball Runner's cannon and Zarla's Snack Pouch's whelp are simulated (above), and so is Book of the Dead's skeleton (an off
hand: Other gear with an effect, below). The Arcanite Dragonling is simulated too, as an Engineering consumable (section 14),
not as a gear-builder trinket; the Mechanical and Mithril dragonlings are not.

**Count item summons** (Fight & pets → Options): **off by default**, so the cannon, the whelp and the skeleton are
not used and these four items (with Ancient Cornerstone Grimoire, the same skeleton) bring only their stats (you often cannot use a summon in a raid); on, they fight as described
here. What each adds, on against off (paired, 20 × 1,000 fights of 3 min, Orc): Book of the Dead's (and the Grimoire's) skeleton +12.0 DPS
(Shadow Demo, Phase 1 BiS), +12.3 (Shadow Demo and Wrack DS, Realistic Pre-BiS), +12.4 (Shadow Demo, Max Pre-BiS); in place
of the Phase 1 BiS list's second trinket, Zarla's Snack Pouch's whelp +5.7 (Shadow Demo) / +6.2 (Fire Demo) and Cannonball
Runner's cannon +6.6 (not against Undead). The gear builder's notes on these items say so. Settings codes and share links
from before this setting existed open with it on (the summons counted then). The Arcanite Dragonling has its own setting (section 14).

**Weapon enchants with an effect** (the gear builder's weapon enchant, while the builder is on):

| Enchant | In the sim |
|---|---|
| Grand Sorcerer | 7% chance per landed damaging spell: +70 spell power and 400 mana for 20 s. |
| Grand Arcanist (two-handed) | The same with +140 spell power. |
| Insight | 35% chance per landed damaging spell, one roll per cast (on the boss or an extra target; Rain of Fire's cast once), then a 45 s cooldown from the gain: Spirit +100% for 10 s (more mana from Life Tap). A public combat-log study of Insight wearers: 33.6% to 36.2% of the landings with the cooldown ready, the smallest gap between two gains 45.0 s, one roll however many targets a cast reaches. A low rank rolls less or nothing, as for Revelation below (Rank 2 Shadow Bolt: never; 0 gains in 1,217 landings of spells 40 or more levels under the caster). |
| Revelation | +100% crit chance for 15 s (a new trigger while it is up starts the 15 s again). **Trigger:** a direct hit that lands and does not crit (on any target), and each Hellfire or Rain of Fire tick whose first hit that lands (the first target in order that the tick does not miss) does not crit: one roll per tick, however many targets it hits. A tick whose first landed hit crits rolls nothing, even if a later target's hit does not crit; a tick that misses every target rolls nothing. An item's direct hit of about your level that does not crit rolls it too (Prism of Duality, Left Tusk of Umbrinoth, Blade of Eternal Darkness, Soulrip Staff). DoT ticks, drain and Wrack ticks, your demon and every other trinket or item hit never trigger it; a partial resist still can, a miss or full resist cannot. The chance is 11% × (1 − 2 × your crit chance), so 0 from 50% crit on (9.68% at 6% crit). The game's rule is a server script; this formula fits players' in-game counts (207 triggers in 2,300 casts that did not crit, at 3.5–13.5% crit; the formula gives 217), and 11 is the enchant's value in the game files. **Low ranks:** the chance is multiplied by (spell level − 28) / 20, at least 0 and at most 1, where the spell level is the level the rank is learned at: all of it from level 48 up, nothing at 28 and below. So Rank 2 Shadow Bolt (level 6) never triggers it, while every highest rank rolls the whole chance (a public combat-log study: 0 triggers in 13,123 rolls of spells of level 1 to 26). A low rank still uses it up. Your crit here is your character sheet's spell crit (no spell-only talents or trinket crit). **Use:** a direct spell (or Immolate's direct hit) takes it when its cast completes (an instant when it is cast) and crits when it lands, even after travel time; nothing else can use it meanwhile, and it is spent even if that spell misses. Immolate's ticks, Corruption, curses and Life Tap neither use nor spend it. **Channels:** a channel tick (Drain Life, Drain Soul, Wrack, Hellfire, Rain of Fire) that comes while it is up takes it: that one tick crits, and it is spent. The rest of the channel does not crit from it unless a new trigger comes. A Hellfire or Rain of Fire tick that takes it crits on every target it hits (it is one tick event), and it never triggers a new one in the same tick. These rules follow a public log study of Warcraft Logs reports (Forever 1.60.1.70862–70959), a live hotfix of 2026-11-24 (before it, every tick of a channel crit from the first tick it was up on until the channel ended, and a Hellfire or Rain of Fire tick rolled once on each target) and public evidence notes (a log study of Revelation wearers, Forever, hotfixes 2026-11-24 20:54 and 2026-11-25 01:13 UTC) for which hit of a tick decides its roll. Not simulated: damage you take triggering it (Hellfire's damage to you included). |
| Dismantle | Only against Mechanical bosses: 10% chance per landed damaging spell (a guess: the game's chance is a server script; its aura's value is 10) for 60–90 Nature damage, like a trinket hit (no spell power; your spell hit and crit × 1.5). |

**Other gear with an effect** (worn in the gear builder, while the builder is on):

| Item | In the sim |
|---|---|
| Blade of Eternal Darkness (main hand, +62 spell power) | Each spell you cast that lands on an enemy rolls, whether it deals damage or not: direct spells, curses, DoTs and channels when they land or start, Bane of Havoc; never a DoT or channel tick, Life Tap, your demon or Hellfire's cast (it targets you, so it rolls no proc at all). The chance follows the cast time of that cast: 1.8 procs a minute, so 1.8 × max(1.5 s, cast time) / 60 — 4.5% on an instant, a drain or Wrack or a 1.5 s cast, 7.5% on a 2.5 s Shadow Bolt; Rain of Fire's cast rolls on each enemy in its area, priced on 1 s (3%; a public combat-log study). A proc deals 112 Shadow damage (no spell power; your spell hit and crit ×1.5; Curse of the Elements) and restores 104 mana, also when the hit is resisted; then 100 ms without a proc. Measured in game (2026-11-14 to 11-17): 554 procs of a mage, 49 of two warlocks and a priest. |
| Kindling Stave (two-handed, +60 spell power, +1% crit, +12 Intellect) | Ignition: like Blade of Eternal Darkness, each spell you cast that lands on an enemy rolls once per enemy (curses too: Curse of the Elements 4.65% in game), never a DoT tick, a Hellfire Effect tick, a Rain of Fire pulse, a spell fired by a proc or a killing blow; Rain of Fire's cast rolls on each enemy in its area, priced on 1 s (3.1% each; a public combat-log study). 1.85 procs a minute on cast time, so 1.85 × max(1.5 s, cast time) / 60 — 4.6% on an instant, a drain or Wrack or a 1.5 s cast, 7.7% on a 2.5 s Shadow Bolt; then 10 ms without a proc, so at most one proc per cast. A proc deals 60–81 Fire damage (no spell power; your spell hit and crit ×1.5; Curse of the Elements), three times as much against Plants; no mana. Public evidence notes of live-realm combat logs (Forever 70888–71139, 2026-11-11 to 11-26, 397 wearers): a fit of 1.837 a minute (1.810–1.865), Warlocks alone 1.800. |
| Lord Sakrasis' Scepter (off hand, +6 Intellect) | Like Kindling Stave, each spell you cast that lands on an enemy rolls (curses, DoT and channel casts too; never a tick, Life Tap or Hellfire): 2 procs a minute on cast time, at least 1.5 s — 2 × max(1.5 s, cast time) / 60: 5% on an instant, a drain or Wrack, 10% on a 3 s Shadow Bolt; Rain of Fire's cast rolls on the boss only (on 1 s). A proc deals 56 Holy damage: no spell power, your spell hit and crit (×1.5), no Curse of the Elements, and the boss's Shadow and Fire resistance does not touch it. Public evidence notes (Forever, 2026-11-12 to 12-02): 40 procs on 702 lone landings of 2 wearers, 1.94 a minute on a Mage, 2.12 on a Warlock — the game files' 2 a minute. +0.3 to +3.9 DPS by build and race (about +1.9), against the same off hand slot empty. |
| Book of the Dead (off hand, +16 Shadow spell power, +15 Intellect) | Only with Count item summons on (off by default; see under the trinkets above). Use (15 min cooldown, so once a fight; the trinket use rules: with your other cooldowns by default, the off hand's own Use setting, "Activate trinket"): a Summoned Skeleton for 60 s. It walks in from beside you (about 7 yd/s; the sim assumes 3 s, about 20 yards) and then swings every 2.0 s, 29 swings: 104–137.8 Physical damage (120.9 ± 14%), less the boss's armor after Sunder Armor and the like (as for your demon's melee), on its own attack table against a level-63 boss: 8.0% miss, 5.1% dodge, 36.2% glancing blows (at 65% damage, as for your demon), 50.7% hits, never a crit. Not your spell hit or crit, no spell power, no buffs. It is not your demon: no Demonic Brand charges, no Master Demonologist, Soul Link, Unholy Power or other demon bonus. Public evidence notes of live-realm combat logs (Forever 70938–71139, 2026-11-14 to 11-26): 240 summons of 37 owners, 4,162 swings in 65 reports, and 11 summons / 215 swings in combat logs. |
| Ancient Cornerstone Grimoire (off hand, Onyxia's Lair) | The same Use as Book of the Dead (its tooltip: "Summons a Skeleton that will protect you for 1 min. (15 Min Cooldown)"): the same Summoned Skeleton, only with Count item summons on (off by default). Its stats count always. |
| Soulrip Staff (two-handed, +94 spell power, +15 Intellect, +31 Spirit) | Like Lord Sakrasis' Scepter, each spell you cast that lands on an enemy rolls (curses, DoT and channel casts too; never a tick, Life Tap or Hellfire): 2 procs a minute on cast time, at least 1.5 s (a public combat-log study measured 1.98 on 150,682 rolls), at most one a second. Each deals 82–114 Shadow damage like a trinket hit (no spell power; your spell hit and crit × 1.5; Curse of the Elements), three times as much against Undead. The 98 mana it drains from the target is not counted. |
| Eventide Blade (main hand) / Footwraps of the Fallen Watch / Gharalis' Nightmare (neck) | +26 / +19 / +30 spell power against Undead, only with Boss type Undead (their other stats always; Wowhead Forever tooltips 2026-12-25, +12 / +19 / +23 before). Gharalis' Nightmare's attack power and Charm resistance do nothing here. |
| Every other item with "Increases damage done to … by magical spells and effects by up to N" | That much spell power, only with that Boss type (or one of its kind: a Humanoid item also counts against an Orc, an Elf …; their other stats always). Humanoids: Footpads of Final Judgment +30, Vest of Unshackled Beasts +21, Courier's Clasp +10. Undead: Threadbare Trousers +23, Gloves of Undead Cleansing +18, Stygian Bone Amulet +12, Ancient Voodoo Pouch +12, Argent Crusader +11. Demons: Band of the Bound Wyrm +28 (in either ring slot; twice if both wear it), Demon Worshipper's Necklace +11. Elementals: Astralthorn Dagger +28, Sandcaster's Mantle +14, Buzzer Blade +9, Vine Pruner's Cloak +5. Beasts: Webwoven Sash +28, Shaper's Robe +26, Harvest Cloak +4. |
| Darlissa's Embrace (chest) | +35 spell power against Demons, only with Boss type Demon (or Satyr). |
| Blackthorne Boots | +6% crit for your spells and item hits while the boss is below 25% health (its health falls evenly, so the last quarter of the fight; extra targets follow the boss). Not on your character sheet, and not for your demon. The item lists value it at about 15 spell power. |
| Legwraps of Gathering Flame | Their +15 spell power doubles while you have not moved for 5 s: always, unless you set movement in Fight & pets; then for the part of the time you have stood still that long. |
| Moonwoven Leggings | +7 spell power, and 7 more at night, only with Time of day Night in Fight & pets. |
| Fang of the Forlorn / Black Horn Necklace (neck) / Wisdom of Ursol (back) | +6 spell power in Snowy areas / +4 in Strongholds and Cities / 4 mana per 5 s in Forest and Grassland areas, only with that Zone in Fight & pets. |
| Spire of Hakkar, Farraki Kris | Low-level weapons with a leech, rolled like the staves above: 1.85 and 1.75 a minute on cast time, at least 1.5 s (a public combat-log study). Spire: 112 Shadow damage over 8 s (4 ticks of 28, assumed); Kris: 19 every 2 s for 6 s. Your spell hit, Curse of the Elements, no crits (assumed); a new one on the same enemy restarts it. The healing is not counted. |
| Searing Dagger | 7 Fire damage on every landed harmful spell, like a trinket hit. |
| Gigaflux Reactivator, Cloak of Fire | On use: 189–209 Nature damage (5 min cooldown); 25 Fire damage every 5 s for 15 s, only within 10 yd (assumed; 2 min). Both hit every enemy. |
| Energy Cloak, Robes of Insight, Eluvi'tor | On use: 320 mana when that much is missing (10 min); your spells cost 200 less for 12 s (10 min); +25 Spirit for 20 s (3 min). |
| Zum'rah's Vexing Cane | Its stats only: how often its troll comes and how hard it hits is not known. |
| Headmaster's Charge (two-handed, +90 spell power, +30 Stamina, +20 Spirit) | Use (15 min, 10 min cooldown): +20 Intellect to your party. Used before the pull and up the whole fight: +20 Intellect for you, counted once, added with your raid buffs like Arcane Intellect (Blessing of Kings multiplies it; crit, mana and your demon's mana regeneration follow). It stacks with Arcane Intellect, elixirs and everything else (as in the game today), but not with another Headmaster's Charge: with Buffs → Headmaster's Charge (party member) on, your own Use adds nothing (section 13). No global cooldown, no cast in the fight, no setting, no cooldown shared with trinkets. It is a buff, so it is not in the sheet (gear) values. Source: the in-game tooltip. |

**Set bonuses with an effect** (the gear builder's items; their plain stat bonuses count like item stats):

| Set | In the sim |
|---|---|
| Necropile Raiment (3) | 13.9% per landing (a direct hit, a DoT applied, a drain or Wrack cast, Rain of Fire's cast; on each target): 28 Shadow damage. Never a tick or Hellfire's cast. |
| Violet Sorcerer's Vestments (4) | 1.0 a minute on cast time, so max(cast time, 1.5 s) ÷ 60 per landing on each target (2.5% on an instant, 5% on a 3 s cast), 8.6% on Rain of Fire's cast, nothing on ticks or Hellfire: 15% of your Spirit regeneration also while casting, for 15 s. (5): an Arcane elemental that only melees, not simulated. |
| Magister's Regalia (5), Vestments of the Devout (5) | 5% per cast that costs mana: 200 mana. It rolls when you cast, whether the spell deals damage, lands or misses (curses, Hellfire, summons, Bane of Havoc), never on Life Tap or another cast that costs nothing. A public combat-log study. |
| Rotmender's Raiment (4) | Below 15% mana: 200 mana, once every 5 min. |
| Demonheart Raiment (4), (5) | (4) +21 spell power against Demons, only with Boss type Demon (or Satyr). (5) Life Tap gives 20% more mana for the same health, added to Improved Life Tap's 10 / 20% (so × 1.40 with both; whether the game adds or multiplies them is not known). Its (2) hit and (4) +14 spell power are plain stats; (3) Banish does nothing here. The crafted Demonheart Leggings, Gloves, Spaulders and Boots count toward the set like the raid piece of their slot (checked in game). |
| Scale of the Gods (2) | Bark of the Scale and Shard of the Scale together: +53 spell power against Dragonkin, only with Boss type Dragonkin. |
| Champion's / Lieutenant Commander's Threads (4), Warlord's / Field Marshal's Threads (3) | The PvP sets, the Premier ones included: Immolate casts 0.2 s faster, before haste and on top of Bane. With Bane 5/5 that is no real gain: Immolate's 1.5 s cast is as short as the global cooldown already. Their Stamina and +23 spell power are plain stats. |
| Deathmist Raiment | The pieces available in the game (set 1681) and its bonuses: (3) 8 MP5, (6) +23 spell power (the others: resistances, a heal, a fear). |

**Cheat mode** (Fight & pets): ticked spells always hit and / or always crit, your demon's attacks too (its melee: no miss
and no dodge; every swing that is not a glancing blow crits), to try streaks of luck. The results say "cheat mode" while it
is on; these are not real numbers.

**Build Scaling** (Charts): every build at gear levels 0 to 7 — level 0 has no spell power, hit, crit (character sheet), haste or
Spell Pierce on the sheet, level 7 has 2000 spell power, 17% hit, 30% crit, 20% haste and 100 Spell Pierce, and each level in between adds the same
amount of each (the top level can be typed in). Intellect, Spirit and Stamina grow too (600, 200 and 640 at the top level; Stamina matters for Undead's Touch of
the Grave) unless you switch that off; everything else stays as you have set it. 1,000 fights per point, each build with the race it is listed with or with
its best race at each level. Your gear's level (the dashed line) is the mean of how much of the top level's spell power, hit,
crit, haste and Spell Pierce your sheet has. The chart shows DPS or each build as a % of the best build at that level. The page opens with
this chart for the default settings (shipped with the page, the same numbers as drawing it).

**Racials by fight length** (the last box on the page): every built-in build and race at 60, 120, 180, 240 and 300 s, made with the
default settings and shipped with the page, or redone with your own settings - for 1, 2 or 3 targets (2 and 3: your DoTs on
every target, as "Keep DoTs on the extra targets"; Bane of Havoc as usual).

**The builds on the sheet**

<!-- gen:builds -->
### Shadow Demo (2/31/18)
- Succubus out, Imp sacrificed, Major Spellstone.
- Affliction: Suppression 1/5, Improved Corruption 1/5.
- Demonology: Unholy Power 5/5, Fel Vitality 3/3, Demonic Energies 2/2, Improved Sayaad 2/3, Demonic Sacrifice 1/1, Master Summoner 2/2, Decimation 2/2, Fel Domination 1/1, Demonic Brand 3/3, Soul Link 1/1, Demonic Knowledge 3/3, Master Demonologist 5/5, Demonic Pact 1/1.
- Destruction: Improved Shadow Bolt 5/5, Bane 5/5, Ruin 5/5, Agonizing Flames 3/3.
- Spell ranks: Shadow Bolt Rank 2 (every other spell at its highest rank).
- Priority: 1. Curse of the Elements if missing (or 3 s or less left) · 2. Death Coil as the finisher (when the filler would not land before the boss dies) · 3. Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off) · 4. Searing Pain to (re)apply Demonic Brand when it is down or has less than 3 s left · 5. Corruption if missing/expiring · 6. Activate trinket (every on-use trinket that is ready; off the GCD) · 7. Shadow Bolt (highest rank) when mana is at least 50% or less than 12 s remain · 8. Shadow Bolt (filler).

### Fire Demo (2/31/18)
- Imp out, Succubus sacrificed, Major Firestone.
- Affliction: Suppression 1/5, Improved Corruption 1/5.
- Demonology: Improved Imp 3/3, Unholy Power 5/5, Fel Vitality 3/3, Demonic Energies 2/2, Demonic Sacrifice 1/1, Master Summoner 2/2, Decimation 2/2, Fel Domination 1/1, Demonic Brand 2/3, Soul Link 1/1, Demonic Knowledge 3/3, Master Demonologist 5/5, Demonic Pact 1/1.
- Destruction: Bane 5/5, Cataclysm 3/3, Aftermath 2/5, Ruin 5/5, Agonizing Flames 3/3.
- Priority: 1. Curse of the Elements if missing (or 3 s or less left) · 2. Death Coil as the finisher (when the filler would not land before the boss dies) · 3. Searing Pain to (re)apply Demonic Brand when it is down or has less than 0 s left · 4. Life Tap to feed the pet (Demonic Energies) when it is nearly out of mana · 5. Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off) · 6. Immolate if missing/expiring · 7. Soul Fire while Decimation buff is up · 8. Corruption if missing/expiring · 9. Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below 80% mana, more than 45 s left) · 10. Searing Pain (filler).

### Incinerate Pandemic (18/0/33)
- Succubus out, nothing sacrificed, Major Firestone.
- Affliction: Improved Life Tap 2/2, Suppression 5/5, Improved Corruption 5/5, Amplify Curse 1/1, Pandemic 3/3, Malevolence 2/5.
- Destruction: Bane 5/5, Cataclysm 3/3, Aftermath 5/5, Ruin 5/5, Shadowburn 1/1, Agonizing Flames 3/3, Conflagrate 1/1, Bane of Havoc 1/1, Fire and Brimstone 3/3, Shadow and Flame 5/5, Incinerate 1/1.
- Priority: 1. Curse of the Elements if missing (or 3 s or less left) · 2. Death Coil as the finisher (when the filler would not land before the boss dies) · 3. Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off) · 4. Immolate if missing/expiring · 5. Corruption if missing/expiring · 6. Conflagrate on cooldown while Immolate is up · 7. Shadowburn on cooldown (needs a Soul Shard) · 8. Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below 50% mana, more than 25 s left) · 9. Incinerate (filler).

### Incinerate DS (8/11/32)
- no demon out, Succubus sacrificed, Major Firestone.
- Affliction: Improved Life Tap 2/2, Suppression 5/5, Improved Corruption 1/5.
- Demonology: Demonic Embrace 5/5, Demonic Aegis 2/2, Fel Vitality 3/3, Demonic Sacrifice 1/1.
- Destruction: Bane 5/5, Cataclysm 3/3, Aftermath 4/5, Ruin 5/5, Shadowburn 1/1, Agonizing Flames 3/3, Conflagrate 1/1, Bane of Havoc 1/1, Fire and Brimstone 3/3, Shadow and Flame 5/5, Incinerate 1/1.
- Priority: 1. Curse of the Elements if missing (or 3 s or less left) · 2. Death Coil as the finisher (when the filler would not land before the boss dies) · 3. Bane of Doom if ≥60 s left and ready, else Bane of Agony if no Bane (while it still pays off) · 4. Immolate if missing/expiring · 5. Corruption if missing/expiring · 6. Conflagrate on cooldown while Immolate is up · 7. Shadowburn on cooldown (needs a Soul Shard) · 8. Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below 50% mana, more than 25 s left) · 9. Activate trinket (every on-use trinket that is ready; off the GCD) · 10. Incinerate (filler).

### Wrack DS (35/11/5)
- no demon out, Imp sacrificed, Major Spellstone.
- Affliction: Improved Life Tap 2/2, Suppression 5/5, Improved Corruption 5/5, Improved Bane of Agony 2/2, Amplify Curse 1/1, Pandemic 3/3, Malevolence 5/5, Nightfall 2/2, Siphon Life 1/1, Soul Siphon 3/3, Shadow Mastery 5/5, Wrack 1/1.
- Demonology: Demonic Embrace 5/5, Demonic Aegis 2/2, Fel Vitality 3/3, Demonic Sacrifice 1/1.
- Destruction: Improved Shadow Bolt 5/5.
- Priority: 1. Curse of the Elements if missing (or 3 s or less left) · 2. Death Coil as the finisher (when the filler would not land before the boss dies) · 3. Corruption if missing/expiring · 4. Bane of Agony if (Bane of Agony time left <= 1 s and (time since you last spent mana < 1.9 s or time since you last spent mana >= 5.5 s) and Bane of Agony still pays off) · 5. Bane of Agony if no Bane (never Bane of Doom) · 6. Shadow Bolt (Nightfall rank) if Shadow Trance (Nightfall) is up — only when (Shadow Trance (Nightfall) time left <= 6 s or time since you last spent mana < 1.9 s or time since you last spent mana >= 5.5 s) · 7. Siphon Life if (Siphon Life time left <= 2 s and (time since you last spent mana < 1.9 s or time since you last spent mana >= 5.5 s) and Siphon Life still pays off) · 8. Siphon Life if missing/expiring · 9. Life Tap when the rest of the fight needs more mana than you have and no free mana is ready (below 40% mana, more than 25 s left) — only when time since you last spent mana >= 6 s · 10. Activate trinket (every on-use trinket that is ready; off the GCD) · 11. Wrack (filler channel), cast again on itself after its tick 0 (0 = never).
<!-- /gen:builds -->

---

## 16. Results, and what is assumed or left out

**The numbers on the page**

- **DPS** = all damage of a fight ÷ its length, averaged over all fights. The ± next to it is the 95% margin of that
  average: 1.96 × standard deviation ÷ √fights.
- **Stat weights.** The build is simulated again with +100 spell power, +2% hit, +2% crit, +2% haste, +120 Intellect and
  +20 Spell Pierce (and, when you choose them, +20 Spell Penetration, +40 Spirit, +10 MP5), on exactly the same fights and
  rolls. The weight is the DPS gained per point. Closer than 2% to the hit cap only the hit that still fits is added (under
  0.5%: 2% is taken away instead), so the hit weight holds for the hit you can still use; at the cap more hit gives nothing. Hit, crit, haste and Intellect are shown as the spell power they are worth
  (their weight ÷ the spell power weight). With a precision set, the weights are measured again on new fights (up to 10
  times) until each is known to ± that much spell power; the ± is then shown with them.
- **Before / in the execute phase** splits the damage at 35% boss health.

**Assumed, not verified in Forever yet**

- The demons' mana pool (2,000), the Felhunter's regeneration (8 per second) and the other demons' regeneration at level 60 (read at level 30).
- The Succubus' base melee damage (73.5 per second); the Felhunter's melee; the Voidwalker's (one set of level 30 sheets).
- Spell Pierce and resistance at level 60 (the combat-log fit is measured at levels 20–50).
- Which consumables exclude each other.
- Values taken from Classic because Forever's are not known: base stats of a level-60 Warlock, boss armor (3,731),
  Concentration Aura (35%), the Atiesh auras (+33 spell power, +2% spell crit, 11 MP5), Blood Pact (+42 Stamina).
- Dark Inspiration (+15% Spirit from a Shadow Priest) is taken as up the whole fight.

**Simplified**

- Direct hits deal their average damage, and the boss's health falls in a straight line.
- Touch of the Grave is never resisted. In the game it can be partly resisted in the seconds before the curse is up.
- Spirit regeneration is added smoothly instead of in 2-second steps.
- The end-of-fight DoT check compares damage, not seconds. The seconds shown when you hover over "still pays off" in the rotation priority are read from it in a few extra fights with your settings (the last 40 s of each).
- The end-of-fight DoT check does not count mana, Touch of the Grave, Judgement of Wisdom or extra Improved Shadow Bolt time.

**Not simulated**

- Set bonuses that heal or defend you. (Items, trinkets and sets: with the gear builder; or you enter your stat totals.)
- Damage the boss does to you, and dying. So your armor and resistances (Demon Armor's included) do nothing.
- Positioning: you and every enemy stay where they are ("Your distance to the boss" is one fixed distance for the whole fight, 0 by default). Moving into range and Rain of Fire placed to hit several targets at different spots are not simulated.
- Soul shard limits (they never run out) and potions used before the pull.
- Damage the boss does to your demon unless you set it (Your demon: Damage taken), and the demon's own armor and resistances.
- Seed of Corruption, Drain Mana, and curses other than Curse of the Elements.
- Talents marked "not simulated" in section 6.
