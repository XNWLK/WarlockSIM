# Patch notes — Xn's Forever Warlock Sim

What each version added or changed, newest first. Version = the version of the
[live page](https://claude.ai/artifact/WzHGwM25MtG9kXFG8rcW9W).

## v307

**Your Imp casts slower than the sim thought: Fire Demo drops by about 39 DPS. Plus smaller corrections, all from measured combat logs.**

- **Demons pick their next spell only every 0.81 seconds.** So the Imp's Firebolt goes out every 2.43 seconds, not every 2. From about 23.5% haste on (your haste, Berserking and the world buff together) it fits into 1.62 seconds, which is worth about 70 DPS to Fire Demo. Lash of Pain comes every 12.15 seconds.
- **Life Tap:** Improved Life Tap and Demonheart Raiment (5) multiply, so both together give 44% more mana instead of 40%. With Demonic Energies your demon gets its share of the whole tap, even when your own mana is full.
- **Bane of Havoc** copies about 8% less onto level 63 enemies. Incinerate builds lose about 12 DPS with 2 targets.
- **Left Tusk of Umbrinoth** procs 2.15 times a minute (was 2.6). **Prism of Duality** 2.65 (was 2.6), **Spire of Hakkar** 2 (was 1.85, and never on a curse), **Farraki Kris** 1.8 (was 1.75).
- **Resistance:** an enemy with resistance left resists more: 75 resistance take 18.75% of your damage on average (was 13.1%). Nothing changes by default, because bosses have no resistance unless you set it.

## v306

**Tooltips that still showed old game texts. No DPS number changes: the sim already used the right rules.**

- **Improved Drains** no longer names Wrack (reported on GitHub, thank you). It raises Drain Life, Drain Soul and Drain Mana.
- **Fel Domination** says 5.5 seconds, not 6.
- **Demonic Brand and Life Tap** show plain numbers instead of a raw formula, and so does the Immolate book rank.
- **Soul Harvesting, Fel Concentration, Intensity and Curse of the Elements** have the game's current wording.

## v305

**A fix for the seconds behind "still pays off". No DPS number changes.**

- With gear that makes your main spell much stronger than a DoT, for example a lot of Fire spell power with Incinerate DS, the hover text could show too many seconds for that DoT. The sim always recasts a DoT while it can still run its full time, and the text now counts that too.

## v304

**The rotation now tells you how long "still pays off" is. No DPS number changes.**

- **Hover over "still pays off"** in a build's priority list: near the end of the fight a DoT is recast only if the ticks that still land do at least as much damage as your next spell would in the same time. The hover text says so, and lists the seconds for each of the build's DoTs.
- **The seconds are worked out for your own gear and settings.** With the default settings, Wrack DS recasts Corruption and Bane of Agony with about 4 s left, Siphon Life with about 8 s, and waits for about 12 s while a Nightfall Shadow Bolt is ready.

## v303

**Left Tusk of Umbrinoth does more against Demons. No other number changes.**

- **How often it procs:** 2.6 times a minute on your cast time instead of 2. That is the rate measured for Prism of Duality, which works the same way, and it fits a Warlock's log of two fights against Demons (17 procs).
- **Its damage:** Shadowflame is Shadow and Fire at once, not one of them at random. So Demonic Sacrifice's 15% counts, with an Imp or a Succubus sacrificed, and so does Curse of the Elements. Every hit in the log fits.
- Against anything that is not a Demon it still only brings its spell hit.

## v302

**Your haste speeds up your demon now, and Shadow Demo wears more of it. Fire Demo, Wrack DS and Incinerate DS keep their numbers.**

- **Demons take your haste:** a public study of Warcraft Logs reports shows that Imps cast and Succubi swing faster by the haste on your items, and by the "Haste +1%" enchants. The sim gave your demon only Berserking and the world buff until now. The Spellstone's 2% is spell haste, so it speeds up the Imp's Firebolt but not a demon's swings.
- **What it is worth:** with the gear of v301, about 1 DPS for Shadow Demo and Incinerate Pandemic in a 3-minute fight. Builds that sacrifice their demon don't change, and neither does Fire Demo, whose gear has no haste.
- **Shadow Demo's enchants:** Haste +1% (Arcanum of Rapidity) on head and legs instead of Spell Power +8, in the Phase 1 and the Realistic Pre-BiS gear: about 2 DPS more on average over 2 to 5 minute fights.
- **Incinerate Pandemic, Realistic Pre-BiS:** Haste +1% on the head too, about 1.5 DPS more. Its Phase 1 gear already had it.
- **Default results:** Shadow Demo 1,187.1 (was 1,185.0), Incinerate Pandemic 1,066.5 (was 1,065.1). The order of the builds and their best races stay the same.
- **Show the maths** for Firebolt and for a demon's melee lists your haste.

## v301

**The boots of the Phase 1 and pre-raid gear wear the Speed enchant (+8% movement speed). Phase 1 numbers are 5 to 6 DPS lower for it.**

- **Phase 1 BiS (the default gear):** Speed on the boots instead of the Mystic Rugged Armor Kit (+6 spell power). The kit is worth 5 to 6 DPS on a boss that stands still, so every build's number drops by that much. The order of the builds and their best races stay the same. If you never have to move, put the kit back in the gear builder.
- **Realistic Pre-BiS:** Speed instead of Minor Speed (+4%). Neither has a stat, so no DPS number changes.
- **Max Pre-BiS** keeps the armor kit: it is the list for the most DPS possible.

## v300

**"Best combination" finds item sets now, and six Barrow Deeps items name the boss they drop from. No DPS number changed.**

- **Best combination (gear builder) tries whole item sets:** with more than 240 combinations it only swapped one slot at a time, so it missed sets: the first piece alone is a loss, the bonus only comes with the second or fourth. Now it also puts on enough pieces at once for each bonus of every set among your favourites and bag items, and tries taking off a set you wear. Up to 240 combinations it already tried them all.
- **Where they drop:** Gloves of Distant Self, Parallax, Inverted Stopwatch and Circlet of Preserved Moments come from Del'lynar Songwood, Locket of Forbidden Love from Darlissa, and Footpads of Final Judgment from Sonya Darkhallow. Five of them only said "one of the last three bosses" before.
- **The BiS page's "Against one kind of enemy" box is easier to read:** it starts with the best combination, to wear all together. The single swaps follow below, as a choice for when you don't have all of it.

## v299

**Fire Demo's Phase 1 gear wears four Demonheart pieces now. Every other build's DPS stays exactly as it was.**

- **Fire Demo, Phase 1 BiS:** Demonheart Robes and Demonheart Leggings replace Robe of Withered Boughs and Wildweave Pants, next to the Skullcap and Boots it already wore. On most bosses that is as good as before (within about 1 DPS). Against a Demon the four-piece bonus (+21 spell power) makes it about 18 DPS better. The rest of the list was searched again around the four pieces and stays the same.
- **The BiS page shows what to swap against one kind of enemy:** under every list there is a new box with the swaps that are worth it against Demons, Undead, Beasts and so on, and what they cost on every other boss.

## v298

**Six raid items do more against their kind of enemy, as in the game now, and enchanted gear shows what the item and the enchant are worth. Without a Boss type set in Fight & pets, every DPS number stays exactly as it was.**

- **Five Hyjal Summit items were raised by the game:** Eventide Blade +26 spell power against Undead (12 before), Band of the Bound Wyrm +28 against Demons (12), Astralthorn Dagger +28 against Elementals (14), Gharalis' Nightmare +30 against Undead (23), Vest of Unshackled Beasts +21 against Humanoids (11). Their tooltips show the new numbers too.
- **Webwoven Sash (Barrow Deeps) has +28 spell power against Beasts.** The sim did not count it before.
- **Enchanted gear shows both values in the gear builder,** for example ≈ 130+65 SP: the item in green, its enchant in blue. The enchant list shows its values in blue too. A value that does not fit beside the slot name moves to its own line instead of being cut off.

## v297

**The boss behind six raid items. The builds' DPS stays exactly as it was.**

- **Six raid items name their boss instead of a chest:** Band of the Bound Wyrm, Dreamless Sky Epaulets, Lucid Slumber Leggings, Secare'alas and Bark of the Scale drop from Nythus the Dreambound (Hyjal Summit), Hunter's Trophy from Sonya Darkhallow (Barrow Deeps). The BiS page shows them too; no list changed.

## v296

**Several boss types and zones at once, a wider right column on big screens, and where the rest of the raid loot drops. The builds' DPS stays exactly as it was.**

- **Boss type and Zone (Fight & pets) are lists with tick boxes now.** Tick as many as fit the fight, for example Demon and Undead: every item that works against one of them counts. An effect that two of them raise is raised once. Settings codes and links carry all of them; older ones still work.
- **Every raid item has its raid and its boss (or trash).** Demonheart Gloves (Ravus and Darlissa) and Leggings (Sonya Darkhallow) come from the Barrow Deeps, not Hyjal Summit, and so does Drape of the Black March (Umbrinoth). Legion Commander Mantle, Grips of Tortured Worlds and Felbrand: Umbrinoth. Despair's End and Gorget of Remorse: Nythus the Dreambound. Moonscribe Trousers: Time-Lost Battalion.
- **About 40 dungeon, quest and vendor items name their source** instead of just "Drop" or "Vendor".
- **The right column is wider on big screens.** It grows with the window now (620 px at 1920, 742 at 2560, up to 900) instead of staying at 580, and you can drag its edge up to 45% of the window instead of 600 px. A double-click on the edge still brings the default back.
- **The right column uses the width you give it.** Fight & pets goes from one column to two or three, Buffs and Consumables show up to four a row, the Gear tab puts the gear sums next to the slots, and the build editor shows its steps side by side with larger talent icons. While you edit a build, the column only gets as much wider as the ranking can spare.
- The Fight & pets card no longer scrolls sideways by a few pixels.

## v295

**Four damage corrections, measured in raid combat logs. Wrack DS gains about 2 DPS in a 3 minute fight (up to 10 in short ones), both Incinerate builds about 1.5; the order of the builds stays.**

- **Improved Corruption and Improved Bane of Agony multiply with Shadow Mastery** (they were added up): with all of them maxed, Corruption and Bane of Agony ticks deal 0.8% more.
- **Bane of Agony: only the base damage grows from tick to tick.** The part from spell power is the same in every tick. A full Bane deals the same damage as before; one that ends early deals more.
- **Aftermath multiplies with Agonizing Flames** on Immolate's first hit (they were added up): × 1.65 instead of × 1.60 with both maxed.
- **Gnome: Eureka!'s 10% multiplies with your talents** instead of adding to them: up to +1 DPS.
- "Show the maths" and MECHANICS follow the new rules.
- **Random “of …” items in the gear builder** (Celestial Cape of Shadow Wrath, Solstice Staff of Magic …): pick one of 232 items and its random part next to "Type in your own item", and its stats are filled in.

## v294

**A full check of the whole sim: fights, item data, gear tools, charts and codes. Everything it found is fixed. The builds' DPS and order stay as they were (less than 1 DPS either way).**

Gear tools (numbers shown on the page; the fights were right):
- **Shadow and Fire spell power were undervalued for the demon builds** in the item list, "Weights say", "What should I get next?" and the Pawn scale. For Shadow Demo, 1 Shadow spell power counts as 0.92 spell power now, 0.75 before; its estimates miss the real fights by 0.7 DPS on average instead of 3.2.
- **"Weights say" knows the hit cap, Spell Pierce's 1% cut, and the Life Tap bonus of 5 Demonheart pieces.** Procs and on-use effects it leaves out are marked in Compare too.
- **Weapon enchants are valued per build:** Revelation is worth almost nothing to Wrack DS, but was listed with 24 spell power.
- **Area bonuses count in the item list:** Rune of Perfection's extra Spell Pierce, the seals' and Wisdom of Ursol's mana.
- **95 unique items were missing their "Unique" mark**, so the tools could put on two. The Alliance / Horde filter now knows the Premier pieces.

Page:
- **Loading a preset, code or undo over your own gear now really brings the gear list back.** Before, "Default" could keep the old items.
- **"DPS by Intellect" now includes the crit Intellect gives**; its line was far too flat. "At your value" uses each build's own list.
- **Your own copy of a build** opens the gear tools in the right list, and a built-in build's code keeps its list.
- **Gear codes keep random suffixes:** "of Fiery Wrath" no longer turns into "of Shadow Wrath".
- **Casts per minute** no longer count weapon procs, and count your casts on extra targets.
- **Buff tiles:** Stamina counts for Undead.
- **Mana tab:** the labels under "Mana and health" are readable again; one long value had squeezed them to a word per line.

Fights:
- **Gnome:** Eureka! and Decimation add up instead of multiplying (−0.3 DPS for Shadow Demo, −0.2 for Fire Demo).
- **Your demon gets your temporary hit and crit** (Eye of the Beast, Weakness Analyzer).
- **Gnome: Eureka!'s and Cataclysm's mana savings add up** (20% together, 19% before).
- **Several enemies:** bombs and area trinkets hit all of them, and Rain of Fire's cast can trigger Prism of Duality on each.
- **Eight more items do what their tooltip says:** Spire of Hakkar, Farraki Kris, Searing Dagger, Gigaflux Reactivator, Cloak of Fire, Energy Cloak, Robes of Insight and Eluvi'tor.
- **Small ones:** item procs use your temporary crit, Demonic Brand gets Shadow-only trinket spell power, a demon out of mana wakes up as soon as Life Tap refills it, and custom timelines no longer cut a channel inside its global cooldown.

## v293

- **Gear builder, Compare: "Weights say" no longer counts Intellect's crit twice.** The change on your sheet already has the crit that Intellect gives, and so does the Intellect weight, so items with Intellect looked too good: +30 Intellect was valued at 13.4 DPS for Shadow Demo instead of 7.4 (the fights: 8.5). The fights beside it, the stat weights, the item list and all DPS results were right all along.
- **"Weights say" now uses each build's own gear list.** With "each build in its own list" it valued the change of the list on screen for every build, although every build fought in its own.

## v292
- **New enchant: Arcanum of Rapidity (Haste +1%, head and legs).** The hotfix of 22 December made it speed up casting too; before it was attack speed only. Both Incinerate builds now wear it on the head in their Phase 1 lists instead of Spell Power +8: about +3.5 DPS for Incinerate DS and +1.9 for Incinerate Pandemic (Orc, 2 to 5 minute fights). A Gnome playing Incinerate DS should keep Spell Power +8 on the head. The other builds do more damage with Spell Power +8 on both slots.
- **Incinerate DS: Undead is now its best race** (1,055 DPS, Phase 1 BiS); it was Gnome.
- **Prism of Duality procs 2.6 times a minute** instead of 2, as measured in combat logs (8,850 procs). Phase 1 BiS: Shadow Demo 1,187 → 1,191, Fire Demo 1,095 → 1,096.
- **The original PvP rank gear is marked "Not in the game"** (Grand Marshal's, High Warlord's and the other ranks): nobody wore a piece of it in 100,686 combat log reports. It still shows under "All items". The Premier pieces stay in Phase 1.
- **Shadow Demo, pre-raid: Spell Power +30 on Sageblade instead of Revelation, 998 → 982 DPS.** Combat logs show that low-rank spells do not trigger Revelation (0 in 13,123 rolls), and this build's filler is Rank 2 Shadow Bolt. The sim gave it the full chance, so the old number was too high; with Revelation the list would do about 973. Rank 2 still uses up a Revelation that is there. Phase 1 lists wear no Revelation.
- **Insight** follows the same rule: a low rank gives less of it or none.
- **Revelation from item hits:** Prism of Duality, Left Tusk of Umbrinoth, Blade of Eternal Darkness and Soulrip Staff hits that do not crit can now trigger it, as the logs show for items of your level.
- **Gear builder:** Revelation ranks below Spell Power +30 in the enchant list, as it does in the fights of all five builds.

## v291
- **Gear builder: "+ proc" and "+ use".** The ≈ SP number of an item leaves out some procs and on-use effects (Prism of Duality's damage, Weakness Analyzer's crit). Those items now say so, with the reason on hover: the fights do count the effect, so such an item can beat one with a higher number.

## v290
- **Spell tooltips show the rank the build casts.** Shadow Demo's two Shadow Bolt icons both said Rank 9; the filler now shows Rank 2 with its own mana, cast time and damage.

## v289
- **Shadow Demo does about 6% more damage: 1,120 → 1,187 DPS** (Orc, Phase 1 BiS, 3 minutes). Rank 2 Shadow Bolt gets the full spell power for 40 mana, so it is the filler now. The highest rank is cast while you have 50% mana or more and in the last 12 seconds. Life Tap is no longer needed. The gain grows with the fight: level at 1 minute, about +57 at 2 and +80 at 5. Spell power and haste are worth more to it now, hit, crit and Intellect less.
- **New in the build editor: "Shadow Bolt (highest rank)"**, with your own mana % and seconds left, for builds that use two ranks. Build codes and rotation import and export know it. The breakdown, the timeline and the priority list name the rank.
- **Charts say when they are out of date:** drawn with earlier settings, they are dimmed and offer "Draw chart again". Greyed-out parts of the page are readable.
- **Gear search:** the item you wear is marked "on", and the list keeps its place when you pick something.
- **The page shows up faster**, most of all on slow computers.
- **Your own rules:** a rule waiting for a cooldown to be 0 no longer misses the moment the spell is ready.
- **Fight timeline:** a Life Tap or Hellfire you do not have the health for waits, or is skipped when the next entry is due. Bane of Havoc needs its mana.
- **Old links and codes** open the same on every page: settings they do not know get their defaults.
- **Items:** eleven items got their missing negative stats, and Wisdom of Ursol's mana counts only in forest zones.

## v288
- **Hit is valued right near the cap.** With less than 2% hit missing, the stat weight of hit came out too low; it is now measured over the hit that still fits. 1% hit for Shadow Demo: about 11.4 DPS instead of 6.3, the Incinerate builds 2.9 instead of 1.7. The Pawn scale, the gear builder's values and "What should I get next?" use the new values.
- **Your own gear comes back.** The Custom button puts on the gear you built last instead of deleting it. Changing a BiS list still makes it your own gear, but the own gear you had before is now kept as a gear set ("My own gear").
- **Horde and Alliance items.** Items only one side can get are no longer offered to the other (Songstone of Ironforge is Alliance, Eye of Orgrimmar Horde). The Max Pre-BiS list of Incinerate DS, a Gnome, wears the Alliance versions with the same stats: Sentinel's Silk Leggings and Premier Grand Marshal's Stave.
- **Phones:** the page fits the screen, and the DPS column is visible without swiping.
- **Links:** several Power Infusions or Innervates arrive as set (three opened as one). A damaged build no longer blocks the build editor.
- **Build editor:** actions inside a group keep their numbers in codes. Two unusual conditions of your own no longer stop the fight: a filler that asks for the Death Coil finisher, and the cast time of a spell your build does not have.
- "5 Gear" scrolls to the Gear tab, and clicking a gear slot puts the cursor into the item search.

## v287
- **Links and codes are checked more strictly.** Share links, settings, build and gear codes now open only with values of the right kind: a number has to be a number, everything else stays plain text. Your old links and codes open as before; a damaged one falls back to the default for what it got wrong and no longer stops the page at "0 / 30".

## v286
- **The last four Premier PvP pieces are Phase 1 too:** both Premier Sergeant's Cloaks and both Premier Insignias. They have no spell power, so no BiS list changes.

## v285
- **Premier PvP gear is Phase 1.** The 30 epic Premier pieces of both sides and the eight blue Premier Felweave pieces are in the game, so they show in the gear builder with the Phase 1 filter and in What should I get next?, which now offers each side only its own (Felweave for the Horde, Dreadweave for the Alliance).
- **Phase 1 BiS stays the same:** none of the epic pieces beats a Phase 1 list. The closest single swap loses about 8 DPS, all six set pieces more than 100, mostly because the set has no hit.
- **Max Pre-BiS:** Premier High Warlord's War Staff with +65 Spell Power replaces Ironbark Staff for Incinerate DS (+18 DPS), Incinerate Pandemic (+12) and Fire Demo (+6). Shadow Demo and Wrack DS keep Ironbark Staff.
- **The PvP sets' "Immolate casts 0.2 sec faster" counts now.** With Bane 5/5 it is no real gain: Immolate's 1.5 s cast is as short as the global cooldown already. It helps builds with less Bane.

## v284
- **New item: Band of Fallen Ambition** (ring, 1.6% hit; Valdrus Blackthorne, Hyjal Summit), in the gear builder and in What should I get next?. Its Strength and Agility do nothing for you. It is 9 to 21 DPS behind the rings of the Phase 1 lists, so no list changes.

## v283
- **Time of day** (new, in Fight & pets → Encounter, under Zone): Day (default) or Night, for item effects that count at night only. Today that is Moonwoven Leggings (+7 more spell power at night). "Against one kind of enemy" checks the night too.
- **Item effects the sim did not count before:** Blackthorne Boots (+6% crit while the boss is below 25% health), Legwraps of Gathering Flame (+15 spell power while you stand still) and Darlissa's Embrace (+35 spell power against Demons, only with Boss type Demon or Satyr).
- **Two items counted too much:** Fang of the Forlorn's +6 spell power now counts only in Snowy areas, and Black Horn Necklace's +4 only in cities.
- **Moonkin / Feral aura:** the Moonkin buff's new name. Either Druid gives the raid 3% crit, and the two don't stack. The number is the same as before.
- 21 items that had no tooltip have one now. No build's default DPS and no BiS list changes.

## v282
- **A clearer Sim bar.** Sim! shows its key (S, or Esc while it is Stop), the status has a light (green when up to date, orange when the settings changed), and the stats of the selected row sit in one strip, each with a short line in its stat's colour.
- **A nicer gear builder.** Every item's icon is framed in its quality colour and its slot faintly tinted with it, each slot shows the item level, the "≈ SP" value is a small pill, empty slots are dashed, and the slots have a bit more room.

## v281
- **Stamina has a stat weight.** For Undead, Touch of the Grave hits for 4% of your maximum health, so Stamina adds damage (about 25 Stamina ≈ 1 spell power). The fights always counted it; now the stat weights measure it too, so item values, the gear builder, "Against one kind of enemy", What should I get next? and Best combination count an item's Stamina, and the Pawn scale has it. It is measured for Undead always; for other races it is 0 in normal fights (tick Stamina under Stat weights for to measure it anyway).
- **Stat weights follow "Rank for".** With a race picked under Rank for, Sim! measures the stat weights on that race (they were always the build's best race). Pick Undead, press Sim!, and the values are Undead's. Without a pick, nothing changes.

## v280
- **Against one kind of enemy** (new, in the gear builder under Best combination): for every enemy type and kind of area that some item is better against, the swaps that beat what you wear only there, one per slot, valued by your build's stat weights at once. No need to switch Boss type and check each slot. Bark of the Scale and Shard of the Scale are tried together. "Put it on" and "Put them all on" wear them. A trinket swap that takes off a trinket with a damage effect (Prism of Duality) shows "up to": the stat weights cannot count that effect, so check it with Compare. Items that only add damage (Left Tusk of Umbrinoth, Smokey's Lighter …) are listed apart.
- **14 more items count their extra damage against one kind of enemy** (only with that Boss type in Fight & pets): Vest of Unshackled Beasts, Courier's Clasp (Humanoids); Threadbare Trousers, Gloves of Undead Cleansing, Stygian Bone Amulet, Ancient Voodoo Pouch, Argent Crusader (Undead); Band of the Bound Wyrm, Demon Worshipper's Necklace (Demons); Astralthorn Dagger, Sandcaster's Mantle, Buzzer Blade, Vine Pruner's Cloak (Elementals); Shaper's Robe, Harvest Cloak (Beasts). Band of the Bound Wyrm counts in either ring slot. No default numbers change.
- **Footpads of Final Judgment's tooltip** now shows its +30 against Humanoids (items without a Wowhead tooltip yet show their effect against a kind of enemy).

## v279
- **The page fits the window** (screens wider than 1100 px). The page itself no longer scrolls: the Sim bar, the ranking, the analytics and the column always fill the window, and each box scrolls on its own, so the mouse wheel only moves the box it is over. The analytics show from the start, under the ranking.
- **Drag the line between the ranking and the analytics** (the bar on top of the analytics) to give either more room; it is kept in this browser. Double-click it, press Home on it, or use the ⋯ menu to go back to the default split.
- **Charts are a tab of the analytics** now (between Upgrades and Compare). Key C and the Charts link at the top open it.
- "Builds ↑" only shows where the page still scrolls (narrow windows). Narrow windows and phones keep their one scrolling column.

## v278
- **Remove your own builds from the ranking.** Each of your builds in the ranking has a small ✕ after "Edit this build". It asks "Remove? Yes / No" first; No, Escape or a click elsewhere keeps the build. No need to open the build editor for it any more.
- **Sim your build (step 8 of the build editor): one button adds and sims.** "Add to the ranking" saves your build and sims it at once, so it shows up in the ranking right away (before, "Add to the sheet" saved it and it waited for Sim!). While you edit one of your builds the button reads "Update in the ranking", next to "Add as a new build"; both sim at once too. "Quick sim this build" is now "Quick estimate (not added)": a preview that adds nothing.

## v277
- **What should I get next?** The Items choice is now **Pre-BiS** or **Phase 1**. Phase 1 is everything in the game in this phase: pre-raid gear and the raid loot of Onyxia's Lair, Hyjal Summit and the Barrow Deeps, including raid items whose boss is not known yet (Demonheart Leggings and Gloves, for example). Pre-BiS leaves raid drops out, as "Phase 1 (now)" did before. When Phase 2 comes, the choice becomes Phase 2: all the older items plus the new ones. The item list on the Gear tab keeps its own Phase 1 (now) / All items filter.
- **Where five raid items drop** (from Wowhead, all in the Barrow Deeps): Sayaadstep Sandals (Darlissa), Legwraps of Gathering Flame and Defiance Waistcord (Umbrinoth), Circlet of Preserved Moments (Del'lynar's Effects) and Hunter's Trophy (Cache of the Warden). The BiS page shows them too; no list changed.

## v276
- **The new layout is the page now**, at the plain address [xnwlk.github.io/WarlockSIM](https://xnwlk.github.io/WarlockSIM/) (no file name). Old links to new.html still work and keep their settings. The classic layout and the buttons that switched between the two are gone. The Layout button still lets you arrange the page the way you like.
- **Racials by fight length fixed:** the table had not been measured again after v274's new Demonology builds, so it showed both Demo builds 17–30 DPS too low (Shadow Demo, Human, 180 s: 1111.5, not 1088.9; the 2- and 3-target rows too). The main results did not change.

## v275
- **Faster simulations:** about 11% faster per fight in the tools that build the BiS page, with exactly the same results (checked bit for bit on 695 different setups). The page's numbers and the BiS lists are unchanged.

## v274
- **New Demonology talent builds.** Fire Demo: Demonic Embrace 0, Master Summoner 2/2, Demonic Brand 2/3, Fel Domination 1/1. Shadow Demo: Demonic Embrace 0, Master Summoner 2/2, Demonic Energies 2/2, Improved Sayaad 2/3, Fel Domination 1/1. Both are 2/31/18. The summon talents only help when a demon is summoned during a fight, so both builds lose a little DPS against a single boss.
- **Item levels raised in the game** (the game data, build 1.60.1.71542, and Wowhead agree): Demonheart Robes (72), Demonheart Skullcap (70), Bracers of the Unmade King (72), the Warden's signets (70), and every Premier PvP piece (68 or 70; the Premier tomes now give 15 spell damage instead of 18).
- **Spell values checked against the game data:** Health Funnel heals 191 health a second (the +25% had been counted twice). Life Tap costs 424 + Spirit health, and Improved Life Tap raises only the mana. Fel Domination cuts a summon by 5.5 s. Summoning the Felhunter or Voidwalker costs the full base mana. Drain Life ranks 2–5, Consume Shadows (1943), Sacrifice (2413), Soothing Kiss (167 mana) and Firebolt (45.2 base) use the exact values. None of these changes DPS at the default settings.
- **Default DPS (Phase 1 BiS gear, best race):** Shadow Demo 1120.1, Fire Demo 1094.7, Incinerate Pandemic 1066.4, Incinerate DS 1052.2 (Gnome), Wrack DS 1102.0.
- **BiS page:** both lists measured again with the new builds and items. Phase 1 Fire Demo wears Decayer's Drape instead of Astral Veil (+0.3 DPS). The Shriekstep Slippers + Crown of the Hollow Queen upgrade is gone: with the new build it is 0.5 DPS behind the Demonheart pair. No other list changed.

## v273
- **Four new Phase 1 raid items** in the gear builder (bosses not known yet): Legion Commander Mantle (shoulder: 16 spell damage, 19 Intellect), Grips of Tortured Worlds (hands: 11 spell damage, 1.5% crit, 23 Intellect, −15 Spirit), Defiance Waistcord (waist: 11 spell damage, 1% crit, 12 Intellect, 19 Spirit) and Drape of the Black March (back: 9 spell damage, 1.5% crit, 6 Intellect; Hyjal Summit by its look). All lean toward healing: none makes a BiS list (each is 3–28 DPS below the item it would replace).
- BiS page: they appear among the Phase 1 alternatives. Default DPS unchanged.

## v272
- **Wild God's Blessing** (Hyjal Summit, Valdrus Blackthorne) is in the gear builder: +53 spell damage against Beasts (set the boss type to Beast).
- **Bark of the Scale and Shard of the Scale** follow their new Wowhead tooltips: each gives +33 spell damage against Dragonkin, and worn together their Scale of the Gods bonus adds 53 more (119 in all). Bark of the Scale no longer restores health.
- **Left Tusk of Umbrinoth** (Barrow Deeps, Umbrinoth by its name) is new: 1.1% hit and a 368–416 Shadowflame hit against Demons. Its proc rate is not known; 2 a minute is assumed (the rate combat logs show for Prism of Duality). It makes no BiS list: against a boss that is not a Demon it is 5–15 DPS behind the listed trinkets.
- **Draconic Infused Emblem** is Unique-Equipped now: only one can be worn.
- **BiS page, Trinkets tab:** the new trinkets are measured, and Bark of the Scale + Shard of the Scale have a row of their own (both trinket slots, so the set bonus counts): about 90–107 DPS against Dragonkin.
- Default DPS unchanged.

## v271
- **Three more new items** that Wowhead's item lists don't show yet (found by item number): Felbrand (main-hand sword: 61 spell damage, 1% crit, 1.8% casting speed, −10 Spirit), Circlet of Preserved Moments and Legwraps of Gathering Flame are in the gear builder. None beats the BiS gear: Felbrand with the best off hand is 44–70 DPS behind the staves.
- **Drop sources:** King's Covenant, Cloak of Wild Majesty and Bracers of the Unmade King drop from Valdrus Blackthorne, Footwraps of Serenity from Lady Starsong, Darlissa's Embrace from Darlissa, Deepburn Mantle and Umbrinoth's Heart from Umbrinoth, Signet of Darkhallow from Sonya Darkhallow; the Dreambound Cache's items name the cache.
- **Phase 1 BiS gear (the page default):** a full-power BiS search, and every strong alternative tried with the rest of the gear fitted around it, found no better combination. Shadow Demo and Fire Demo wear Prism of Duality again. Fire Demo wears Demonheart Skullcap + Demonheart Boots (the 2-piece bonus): the build is also played in dungeons, where it deals little Shadow damage; Crown of the Hollow Queen + Shriekstep Slippers are +0.6 DPS on raid bosses.
- **Default DPS (Phase 1 BiS gear, best race):** Shadow Demo 1118.4, Fire Demo 1093.3, Incinerate Pandemic 1063.3, Incinerate DS 1048.7 (Gnome), Wrack DS 1101.1.
- **BiS page:** a new "Set bonuses" box under each list shows, for each item set and number of pieces, what the pieces cost or gain on their own, what the bonus adds and the total; Fire Demo's feet show Shriekstep Slippers + Crown of the Hollow Queen as the upgrade for raid bosses.

## v270
- **Prism of Duality no longer procs from curses or Bane of Doom:** a large count of Forever raid logs shows none of those ever rolls it; Corruption, Bane of Agony and other damage-over-time spells still do. It is worth a little less, so Shadow Demo's Phase 1 BiS gear takes Royal Seal of Eldre'Thalas instead (Shadow Demo 1113.4 DPS by default, 3 less than v269).
- **BiS page:** every slot now shows up to five alternatives however much DPS they lose (the 15 DPS limit is gone), so you can see what else fits; each slot's bar is scaled to the biggest loss in that slot. Both Trinkets tabs are measured again with the new Prism of Duality.

## v269
- **New Barrow Deeps items** that Wowhead's item lists don't show yet (found by item number): Signet of Darkhallow, Deepburn Mantle, Darlissa's Embrace, Footpads of Final Judgment, Hunter's Trophy, Umbrinoth's Heart and Sayaadstep Sandals are in the gear builder. Footpads of Final Judgment's extra spell power against Humanoids counts only with Boss type Humanoid.
- **Phase 1 BiS gear (the page default) follows a new BiS run** that tries every Demonheart Raiment combination, and pairs of rings and trinkets, in real fights: Signet of Darkhallow in every build; Deepburn Mantle for Shadow Demo, Fire Demo and Wrack DS; Incinerate Pandemic wears five Demonheart pieces for the Life Tap bonus; Fire Demo and Wrack DS wear none.
- **Default DPS (Phase 1 BiS gear, best race):** Shadow Demo 1116.5, Fire Demo 1094.0, Incinerate Pandemic 1063.3, Incinerate DS about 1048.5 (Gnome and Undead tie), Wrack DS 1101.1, 9–19 DPS more than v268.
- **BiS page:** the Phase 1 lists, their alternatives, the Phase 1 Trinkets tab and the pet notes are measured again; the pre-raid lists don't change.

## v268
- **Spell Pierce now also helps you hit:** each point beyond the boss's resistance takes about 0.17% off the miss chance of spells that land fully or not at all (Immolate, Incinerate, Shadowburn, Death Coil, Bane of Agony, Drain Soul), from a large count of Forever raid and dungeon logs. Other spells don't change. On the built-in gear: Fire Demo +1.7 DPS, Shadow Demo +0.2; the others were already at the hit cap or have no Spell Pierce.
- **Your demon follows your speed:** Berserking and the world buff now also speed up the Imp's Firebolt casts and every demon's melee swings (combat logs: Firebolt 1.98 s → 1.82 s under Berserking). Your gear's haste is not passed on (not seen in the logs).
- **New option: world buff (Warchief's Blessing / Might of Stormwind)**, off by default: 15% cast speed for you and your demon, +300 health, 10 MP5. Its tooltip says it does nothing inside a raid instance, so turn it on for dungeons and the open world only.
- **New Barrow Deeps items** (from its last three bosses): Parallax, Gloves of Distant Self, Locket of Forbidden Love and Inverted Stopwatch are in the gear builder. Items whose source Wowhead stopped showing keep their old one, so no later-raid loot counts as available now. Bark of the Scale and Dreamless Sky Epaulets come from Hyjal Summit (a chest there).
- **Phase 1 BiS gear (the page default) follows the new BiS run:** Gloves of Distant Self for Shadow Demo, Fire Demo, Incinerate Pandemic and Wrack DS; Royal Seal of Eldre'Thalas replaces Prism of Duality for Shadow Demo and both Incinerate builds; both Incinerate builds wield Key to the Kingdom. Built-in DPS: Shadow Demo 1,098.0 → 1,097.5, Fire Demo 1,074.9 → 1,079.2, Incinerate Pandemic 1,041.8 → 1,048.2, Incinerate DS 1,024.5 → 1,039.0, Wrack DS 1,083.8 → 1,089.8.
- **BiS page:** both lists measured again with all of the above. The pre-raid lists don't change; the Phase 1 lists change as above, and Inverted Stopwatch is on both Trinkets tabs.

## v267
- **Arcanite Dragonling (Engineering consumables) matches two more combat logs:** Flame Buffet now comes 5.9–20 s after its previous cast ends (was 7–20 s), so its stacks build a little faster. Its swings and spells can now crit: 5% (assumed; crits showed up in the logs, but how often against a boss isn't measured), a swing for twice its damage, a spell for 1.5 ×. With the dragonling on: Fire Demo about +2 DPS, Incinerate about +1, Wrack DS about +0.1 from the shorter wait.
- **Off-hand enchant +9 Intellect is Phase 1 now** (a Phase 1 quest teaches it; it was set to Phase 2).
- **BiS page: the Arcanite Dragonling is now on both Trinkets tabs.** Like the other trinkets with a pet, it counts without its own hits. In a 3-minute boss fight it ranks first for Fire Demo (about +45 to +48 DPS) and both Incinerate builds (about +17 to +21), and adds nothing for Shadow Demo and Wrack DS.
- The dragonling is off by default, so the built-in DPS numbers don't change.

## v266
- **Phase 1 BiS gear: Warden's Signet of Brilliance** (The Watchers, Exalted) replaces Songstone of Ironforge for Incinerate Pandemic and Incinerate DS, and Ring of Violet Diamonds for Wrack DS.
- Built-in DPS for those builds: Incinerate Pandemic Orc 1,038.5 → 1,041.8, Incinerate DS Undead 1,023.3 → 1,024.5, Wrack DS Orc 1,079.8 → 1,083.8 (other races alike). Shadow Demo and Fire Demo don't change.

## v265
- **Hyjal flasks fixed:** Flask of Natural Accuracy, Natural Aggression and Natural Swiftness now give **+30 Stamina and +2%** hit, crit or haste, as their tooltips say. They gave 60 Stamina and 5% / 4% / 5%. They are off by default, so the built-in DPS numbers don't change.

## v264
- **Over 350 raid items from Onyxia's Lair, Barrow Deeps and Hyjal Summit have their new, higher stats** (the December buff). The 78 a Warlock can use were each checked against the patch list; their tooltips show the new numbers too. Regent's Veil and Yjn'raathma, Sword of the Still Wind are now in the gear builder (they gained hit), and so are the Bracers of the Unmade King.
- **New Phase 1 BiS gear** (the default gear), searched again with the new stats. **Soulrip Staff** is the main hand for every build.
  - Shadow Demo: Robe of Withered Boughs, Mirewoven Mitts (Haste +1%), Leggings of Overwhelming Power and Moonwake Bands; only two Demonheart pieces now, and +65 Spell Power on the staff.
  - Fire Demo: Demonheart Skullcap, Robe of Withered Boughs, Decayer's Drape.
  - Incinerate: Decayer's Drape; Incinerate Pandemic also Dreadspun Legwraps.
  - Wrack DS: Tempestwing Circlet, Ring of Violet Diamonds.
- **Built-in DPS goes up 29–46 for every build and race** (buffed items and the new gear): Shadow Demo Orc 1,056 → 1,098, Fire Demo Orc 1,039 → 1,074, Incinerate Pandemic Orc 1,009 → 1,039, Incinerate DS Undead 994 → 1,023, Wrack DS Orc 1,041 → 1,080.
- The pre-raid lists don't change.

## v263
- **Gear builder: comparing an item now counts its effects.** "Compare with what I wear" (⇄) and Best combination used to add only the new item's stats: its equip bonus, proc or Use never counted, and the replaced item's still did. For example, Jewel of the Guard Captain's +16 spell power in Forest / Grassland areas was missed, so it lost to Royal Seal of Eldre'Thalas; it now wins by about 7.5 DPS (Wrack DS, Phase 1 BiS). The value estimates on the slots and in the item list count effects too.
- **New buff: Headmaster's Charge (party member)**, off by default: another party member uses Headmaster's Charge before the pull, +20 Intellect. It doesn't stack with your own staff's Use, so with it on your own Headmaster's Charge counts only its stats.
- No changes to the built-in DPS numbers.

## v262
- **Health Funnel and Sacrifice follow the December hotfixes** (heals and absorbs +25%): Health Funnel heals your demon **239** a second (was 191), and the Voidwalker's Sacrifice shield absorbs **2,429** (was 1,943). Health only: no DPS changes.

## v261
- **Max consumables** (the quick setup's "Max" and the "Full buffs" preset) use only what's in the game now: **Wizard Oil** instead of Brilliant Wizard Oil, and no Spirit of Zanza. Both stay in their drop-downs to pick by hand. No DPS changes to the built-in results.

## v260
- **Consumables: one "Crit elixir" slot** in place of "Intellect elixir" and "Spirit elixir". It holds Elixir of the Owl, Elixir of Sages and the new **Elixir of the Mongoose**, one at a time. **Mongoose is the default** (and in the Max preset): under Arcane Intellect and Divine Spirit the Owl's Intellect and the Sages' Spirit add nothing, so all three give the same +2% crit there. No DPS changes.
  - An older link or preset with both Owl and Sages on now counts only the Owl.

## v259
- **Fel Cape** (crafted cloak) is in the game now: the gear builder lists it under Phase 1. It doesn't beat any build's cloak. In Wrack DS it ties Arcanoweave Cloak in Pre-BiS, and it's an alternative on the Pre-Raid BiS page. No DPS changes.

## v258
- **Fire Demo uses its on-use trinkets in short fights now.** It used to wait until 60 s had gone, so in a 60 s fight it never used them. Now it follows the trinket's own "Use" setting, like Incinerate Pandemic: it holds a trinket for the Bane of Doom explosion only when waiting doesn't cost a use. Measured over every on-use trinket (10 × 1,000 paired fights): +12.2 DPS on average in 60 s fights, about +1 at 120–300 s, never worse beyond noise (for example The Black Book +100 and Essence of Sapphiron +32 at 60 s). Using them whenever ready instead would lose up to 9.5 DPS at 120 s, because the cooldown then misses the explosion. Fire Demo's built-in number is unchanged (1,039.2).
- The DPS distribution's "mean" label is no longer cut off at the top.
- **New layout, ranking:** the tags read "Best Demonology / Affliction / Destruction" in full again.

## v257
- **Item pets are left out of the DPS by default.** Book of the Dead, Ancient Cornerstone Grimoire, Zarla's Snack Pouch and Cannonball Runner no longer count their summoned creature unless you turn on **"Count item summons"** (Fight & pets → Options). What each creature adds, measured with 20 × 1,000 paired fights:
  - **Summoned Skeleton** (Book of the Dead, Ancient Cornerstone Grimoire; it's the same Skeleton): about +12 DPS.
  - **Scarlet Cannon** (Cannonball Runner): about +6 to +7.
  - **Black Dragon Whelp** (Zarla's Snack Pouch): about +6.
  - Your saved presets and older shared links keep counting them, as they were made.
- **Gear lists without the pets:**
  - **Phase 1 BiS** and **Realistic Pre-BiS**, Shadow Demo: **Therazane's Touch** replaces Book of the Dead.
  - **Realistic Pre-BiS**, Wrack DS: **Tome of Shadow Force** replaces Book of the Dead.
  - **Max Pre-BiS:** Shadow Demo moves to **Ironbark Staff**. Shadow Demo, Fire Demo and Incinerate DS wear **Royal Seal of Eldre'Thalas** in place of Zarla's Snack Pouch / Eye of the Beast.
  - Built-in results: Shadow Demo **1,055.6** (was 1,060.9; still the best build). Wrack DS 1,040.9, Fire Demo 1,039.3, Incinerate Pandemic 1,009.2 and Incinerate DS 993.5 are unchanged.
- **Drain Life** (patch): ranks 1–4 deal 20% more and rank 5 9% more. Rank 6 is unchanged, so no build's numbers move.
- **"Rank for" always starts on each build's best race.** Picking a race lasts for that visit only.
- **New layout, ranking:** "Edit a copy" sits at the end of the build's name line and no longer covers anything. The "Best Demo / Affli / Destro" tags are never cut off.

## v256
- **Shriekstep Slippers** now show their source: they drop from Kathris in Hyjal Summit (checked in game). No DPS changes.

## v255
- **More item sources:** nine raid items now show their boss: Leggings of Overwhelming Power, Manaflow Bracers and Sorrow's Reflection (Well of Sorrow, Barrow Deeps); Spritewing Mantle (Vaelorian), Skywarden Pendant (Sylvestris Dusksong), Gloves of Flourishing Grace (Mave Whisperwind), Loop of Lingering Echoes (Gharalis the Abyssal), Blackthorne Boots (Elder Minderel) and Shackles of Lost Sisters (Kathris) in Hyjal Summit.
- **Demonheart Raiment:** the Skullcap's token drops from Onyxia, so the Skullcap now counts as Onyxia's Lair loot. The Robes' token drops from The Wild King (Hyjal Summit).
- 29 items with a vague source ("Drop", "Vendor", "Quest") now name the boss, vendor or quest, for example Rod of the Ogre Magi (Gordok Tribute, Dire Maul) and the Alterac Valley and Warsong Gulch supply officers.
- No DPS changes.

## v254
- **Crafted Demonheart pieces now count toward Demonheart Raiment** (checked in game): the crafted Leggings, Gloves, Spaulders and Boots count as set pieces, like the raid pieces. For example, four raid pieces and a crafted one give the 5-piece bonus. "What should I get next?" now suggests them too (one at a time: you can wear only one). The built-in results don't change: no default list wears a crafted piece.

## v253
- **Phase 1 BiS gear, searched again** (every Demonheart piece combination, one-hander + off hand against staves, the new dagger included). Small gains for four builds:
  - **Shadow Demo:** Songstone of Ironforge replaces Channeler's Ring (+1.2). It takes the list to 6 Spell Pierce, where Pierce starts to count.
  - **Fire Demo:** the five Demonheart pieces now include the legs instead of the helm, with Spellweaver's Turban on the head, and Channeler's Ring in place of Songstone of Ironforge (+1.5).
  - **Incinerate Pandemic and Incinerate DS:** Demonheart boots instead of the legs, with Wildweave Pants on the legs (+0.8 and +1.1). **Incinerate DS** also moves to **Key to the Kingdom** (Onyxia's Lair) from Ironbark Staff (+1.5).
  - **Wrack DS:** no change.
  - Five Demonheart pieces stay best for every build except Wrack DS (two). Staves stay ahead of every one-hander + off hand except for Shadow Demo, which keeps Sageblade and Book of the Dead. The Astralthorn Dagger loses 6 to 15 DPS in every build.
  - The built-in results match the BiS page again: Shadow Demo **1,060.9** (best), Wrack DS 1,040.9, Fire Demo 1,039.3, Incinerate Pandemic 1,009.2, Incinerate DS 993.5 (Undead).
- **"Level resistance" is off by default now** (Fight & pets). Your saved presets keep what they had, and shared links from before v253 open with it on, as they were made.
- **Set bonuses in "Next gear upgrades":** an item that completes Demonheart Raiment (5), Life Tap's extra mana, is now always fought instead of guessed from stat weights. Spell power a set gives against one kind of enemy (Demonheart Raiment (4) against Demons) now counts when that Boss type is set.
- The stat weights card now explains Spell Pierce correctly: it does nothing below 6 points, and from there each point is worth a little less.
- **New items:** Astralthorn Dagger (Hyjal Summit: 94 Spell Power, 5 Spell Pierce) and Cloak of Wild Majesty (source not known yet). Known sources now: Astral Veil (Vaelorian), Nighthunt Signet (Sylvestris Dusksong) and Footwraps of the Fallen Watch (Time-Lost Battalion) in Hyjal Summit, Purified Loop (Well of Sorrow) in Barrow Deeps.
- The rule book's Life Tap example now includes Demonheart Raiment (5).

## v252
- **Phase 1 BiS gear, now the default:** a new gear preset where every build wears its Phase 1 best-in-slot list from the BiS page, raid loot included (Barrow Deeps, Onyxia's Lair, Hyjal Summit), with its enchants. It's first in Quick setup and in the gear builder's list menu ("Phase 1 BiS · build"), in both layouts. Realistic Pre-BiS and Max Pre-BiS are still there.
- The built-in results are measured on the new default gear and match the BiS page: Shadow Demo 1,058.1 (Orc, now the best build), Wrack DS 1,040.9, Fire Demo 1,038.4, Incinerate Pandemic 1,008.4, Incinerate DS 990.3 (best race now Undead, 1.1 over Gnome).
- Your saved settings and shared links keep their gear preset. Older links with no preset in them open on Realistic Pre-BiS, as before.

## v251
- **+30 Spell Power on a one-handed weapon is Phase 1 now** (its formula drops in Barrow Deeps), and it changes the pre-raid gear:
  - **Realistic Pre-BiS:** every build now wields **Sageblade** with +30 Spell Power, plus an off hand with +6 Intellect and +5 Spirit: **Book of the Dead** for Shadow Demo and Wrack DS, **Therazane's Touch** for Fire Demo and both Incinerate builds. It beats Headmaster's Charge by +24.7 DPS for Shadow Demo, +3.7 to +7.7 for the others.
  - **Max Pre-BiS:** Shadow Demo moves to Sageblade with Book of the Dead (+3.9 over Ironbark Staff); the other builds keep Ironbark Staff.
  - The built-in results are measured again on the new gear: best is now **963.7** (Wrack DS, Orc; it was 956.0).
  - Loading a "Pre-raid BiS" list in the gear builder now also sets the off hand and its enchant; your other enchants stay.
- **The raids' loot is in the gear builder:** Barrow Deeps, Onyxia's Lair and Hyjal Summit, about 65 raid items (Demonheart Raiment among them). The raid filter has the new raids, and **Pending** for raid loot whose raid isn't known yet (Wowhead doesn't say where it drops). All of it counts as Phase 1. 23 new item icons.
- **What the raid items do in the fight** (with the gear builder on):
  - **Spell power against one kind of enemy**, now from any gear and from set bonuses, not just trinkets. It counts only with that **Boss type** set in Fight & pets: Gharalis' Nightmare +23, Footwraps of the Fallen Watch +19 and Eventide Blade +12 against Undead; Old Gloomlurker Eye +35 against Elementals; **Demonheart Raiment (4)** +21 against Demons; **Scale of the Gods** (Bark of the Scale and Shard of the Scale together) +53 against Dragonkin.
  - **Demonheart Raiment (5):** Life Tap gives 20% more mana for the same health, added to Improved Life Tap (× 1.40 with both).
  - **Soulrip Staff:** 82–114 Shadow damage on your landed spells (three times as much against Undead). **Prism of Duality:** 123–185 Nature or Arcane damage, at random (three times as much against Elves, a new Boss type). The tooltips give no rate, so both use 2 procs a minute on cast time, like similar items.
- **Phases from new public log studies:** Cenarion Reservist's Pants, Corrupted Blackwood Staff and Black Crystal Dagger are worn in Forever now, so they're Phase 1 (they were Phase 5). The enchants +12 Spell Power (bracer) and +9 Intellect (off hand) are Phase 2: nobody wears them yet. The off-hand enchant people do wear, +6 Intellect and +5 Spirit, stays Phase 1.
- Grasp of the Old God and Old Gloomlurker Eye were missing from the gear builder; they're in now.
- The rule book now gives Life Tap's health cost and base mana as 424, the numbers the sim already used.

## v250
- **Spirit mana regeneration** now follows a public log study measured on a Warlock: 6.25 + Spirit / 8 mana per second above 50 Spirit (it was 4 + Spirit / 8), Spirit / 4 per second up to 50. Outside the 5-second rule and during Innervate. Built-in DPS moves by less than 0.2 for every build.
- **Draconic Infused Emblem worn twice:** each copy rolls its own 8%, but they share one +35 spell power buff that refreshes instead of stacking to +70.
- **Arcanite Dragonling** (Engineering), new in Consumables, off by default: used at the pull, it swings for 115 every 2 s, casts Flame Buffet (each stack, up to 5, makes your Fire spells deal more: Searing Pain +34, Firebolt +46, Immolate ticks +10 per stack; Demonic Brand gains too) and Flame Breath (305 Fire). About +57 DPS for Fire Demo, +30 for the Incinerate builds, +9 to +13 for the Shadow builds.
- Switching between the classic and the new layout now always says your settings came along.

## v249
- **Your distance to the boss (yd)**, new in Fight & pets (default 0: you stand at the boss and everything reaches, so the built-in results are the same as in v248). A spell that doesn't reach can't be cast, and your priority moves on to the next one; if nothing reaches, you wait. Channels need the boss in range to start.
  - **Grim Reach** (+10 / 20% range for Affliction spells) and **Destructive Reach** (+10 / 20% for Destruction spells, Shadow Bolt included) now matter: at 33 yd, for example, your 30 yd spells only reach with them.
  - Hellfire and the Goblin Sapper Charge only hit within 10 yd around you. Rain of Fire, Dense Dynamite and the Thorium Grenade reach their range plus their radius.
  - Your demon fights at the boss and is never range-checked; Health Funnel (20 yd) uses your distance.
  - Most on-use items have no range data and work at any distance; the Everlook Pathcarver works within 8 yd.
- Health Funnel and Curse of Exhaustion now show their icon (the picture of their talent).

## v248
- **Every talent is now in the sim.** The ones that were missing only matter outside a plain boss fight, so they come with new settings that are off by default (except Demon Armor). The built-in results are the same as in v247.
- **Fight & pets, new settings:**
  - **Demon Armor (yours)**, on: its 15 health every 5 s in combat; **Demonic Aegis** raises it by 15 / 30%. It matters when health limits your Life Taps.
  - **Imp's Fire Shield on the tank** and **Boss hits the tank every (s)**: each boss hit on the tank deals 13 Fire to the boss as your Imp's damage, +10 / 20 / 30% with **Improved Imp** (Fire Demo: about +7.5 DPS with a hit every 3 s).
  - **Add dies under Drain Soul every (s)**: you put Drain Soul on a dying add (a global cooldown and its mana); **Soul Harvesting** then gives Soul Harvest for 10 s (more mana regeneration, also while casting).
  - **Your demon**: it now has health (Fel Vitality raises it). **Your demon takes damage per second** can kill it; it is summoned again unless you turn that off. **Demonic Energies** heals it for 8 / 15% of your damage.
  - Demon abilities, each with its own switch: the Voidwalker's Torment, Suffering and Sacrifice (**Improved Voidwalker**), the Felhunter's Tainted Blood, Spell Lock and Devour Magic (**Improved Felhunter**), the Succubus' Soothing Kiss (**Improved Sayaad**).
- **New in the priority:** **Health Funnel** when your demon is below a health % (**Improved Health Funnel**: more healing, less health cost), and **Curse of Exhaustion** (one curse of yours per target: it replaces your Curse of the Elements).
- **Pyroclasm** and **Aftermath** now roll their stuns and dazes: the boss is immune, extra targets get stunned; shown in the uptime and the log.
- **Goblin Sapper Charge** no longer takes a global cooldown: your next spell goes out at the same moment.

## v247
- **Patch of 8 December 2026: Touch of the Grave** (Undead) now hits for 4% of your maximum health (was 5%), and heals you for 25% more than it hits (5% of your maximum health, as before). Every Undead build loses about 2.3 to 2.9 DPS; Wrack DS 953.6 → 951.3. Undead is no longer the best race for the two Incinerate builds: Incinerate Pandemic is now best as Orc, Incinerate DS as Gnome. The other races are unchanged. (The patch's 20% cut to pet melee fixes a bug the sim never had, so nothing changes there; pet health, Health Funnel, Healthstones and the healing items are not part of the sim.)
- **Build Scaling: a from and a to for every stat.** Each stat now has two boxes, its value at level 0 and at the top level, and the levels between go up in even steps. Put the same number in both to keep a stat fixed: haste 2 to 2 keeps 2% haste at every level while the other stats grow. The chart's labels say so ("haste fixed at 2%"). **Default levels** sets everything back. The built-in chart is now shown only with the default levels; with your own, Draw chart simulates them.

## v246
- **Your hit and crit talents, shown:** the sim always counted them for each build (Suppression: hit on every spell; Malevolence: crit on Shadow spells; Agonizing Flames and Fire and Brimstone: crit on Searing Pain and Conflagrate), but the page did not show it. Now the character panel's Hit % and Crit % rows name them with the points of the build under "Value for" (for example "Suppression 5/5 +5"), and the note below gives that build's hit and Shadow crit with talents.
- The build's **Stats used** show the Shadow crit next to the crit (for example "Crit 13.2% · Shadow 18.2%"), and the hit's tip shows how it adds up (base + Suppression + gear). **Stats used in the fight** has a row for the crit of Shadow spells with Malevolence.
- **"Sheet crit % already includes talents, racials & oil"** now looks locked (dimmed) while the gear builder fills your sheet, and says why: the gear builder's sheet is before talents, so your talents are added for you.
- The results are the same as in v245.

## v245
- **The new layout is easier to read** (the classic layout is unchanged): text is a little bigger everywhere, and nothing is smaller than 11 px. Long build names, tags, spell names and the "where it comes from" cells wrap instead of being cut off; where text is still shortened, hover to read all of it. The Demonology purple is lighter in dark mode.
- **Less crowded:** in the character panel the boxes and dropdowns sit right next to their labels. Long notes show their first sentence and **ⓘ more** to open the rest.
- **One scroll area less:** the page scrolls as a whole, and the panel at the bottom grows to fit the open tab. Short tabs have no empty space, and long tabs stop at the height of the window. Drag the handle to set your own height (it is remembered); double-click it, or use ⋯ → **Fit to the open tab again**, to go back.
- The results are the same as in v244.

## v244
- **What each talent is worth:** the build editor's table (button **Value of each talent**) now shows what each whole talent adds: your build against the same build without any point in that talent. Before, it showed only the last point. Wrack DS, for example: Soul Siphon +88.8, Shadow Mastery +83.3, Pandemic +71.1, Improved Corruption +31.9.
- A new **Per point** column shares the talent's worth out over its points. **Needed for** now counts the whole talent: without Shadow Mastery, for example, the build could not reach Wrack.
- The default results are the same as in v243.

## v243
- **"What each talent point is worth" fixed:** the table measured every talent in the wrong gear, so each row was too high by the same amount (in a copy of Wrack DS about 36 DPS). Talents that do nothing for your damage showed a value, and the real ones were all too high. Now Demonic Aegis in Wrack DS shows 0, Fel Vitality about +1 (it adds mana), and Wrack about 261 instead of 278.
- **Clearer table:** the talents that add damage come first; below them, under their own heading, the ones with no damage of their own. A new **Needed for** column shows which deeper talents a point is there for: Demonic Embrace, Fel Vitality and Demonic Aegis → Demonic Sacrifice, Siphon Life → Wrack. Their worth is in those talents' own rows.
- The default results are the same as in v242.

## v242
- **A little popup for the new layout:** the classic page now points out **Try the new layout** with a small popup under the button. **Try the new layout** opens it with your settings, **No thanks** closes it for good. It shows once per browser, waits for the welcome tour to finish, and never shows if you already picked a layout.
- Nothing else changed; the results are the same as in v241.

## v241
- **A new layout to try:** the page has a redesigned layout. Press **Try the new layout** at the top to open it, and **Classic layout** to come back. Your settings come along both ways, and your browser remembers which one you picked. The classic layout stays the default for now.
- **What the new layout adds:**
  - The ranking shows each build's talent split, race icons and its top spells. Click a row to see its analytics right below; pin up to 4 builds to compare them side by side.
  - The analytics of the selected build are in one place with tabs: Overview, Damage (with the maths of every spell), Talents & rotation, Timeline & log, Mana & health, Stat weights (as a chart), Upgrades and Compare.
  - Your character and the fight are in one column, with steps 1–7 at the top. Buff and consumable tiles show what each one is worth in DPS, and every tab shows what you changed since your last Sim!, with Undo.
  - Under every DPS number: the change since the run before (▲ / ▼). The switch to hide it is in the "changes" popup next to Sim!.
  - The charts have their own section at the bottom. Keys: press **?** to see them.
- **Same sim, same numbers:** both layouts use the same engine and give identical results; settings codes and share links work on both.
- **Both layouts:** the "DoTs on the target" chart now shows your filler (Shadow Bolt, Incinerate, Searing Pain, Wrack) as its own row: every cast at its time and length, the share of the fight spent casting it and the number of casts.
- The Discord button is now called **Xn's Discord**.
- The default results are the same as in v240.

## v240
- **Sandworm Skin Gloves** are in the game: the gear builder's Phase 1 list now offers them.
- **Realistic Pre-BiS:** Shadow Demo, Fire Demo, Incinerate Pandemic and Incinerate DS now wear Sandworm Skin Gloves instead of Hands of Power (about +1 DPS). Wrack DS keeps Felcloth Gloves. The Max Pre-BiS lists are unchanged.
- **New default results:** Shadow Demo 931.9 (Orc, was 930.9), Fire Demo 942.2 (Orc, was 940.4), Incinerate Pandemic 904.1 (now **Undead**, a 0.1 DPS tie with Orc at 904.0; was Orc 903.9), Incinerate DS 883.9 (Undead), Wrack DS 955.8 (Orc), unchanged.
- The BiS page is measured again: the gloves, and Zarla's Snack Pouch is now an upgrade over Royal Seal of Eldre'Thalas for Fire Demo and Incinerate Pandemic (about +0.6 DPS).

## v239
- **Classic Warlock Discord:** a second Discord button at the top of the page, next to the sim's own Discord, opens the Classic Warlock community server.
- Nothing else changed; the results are the same as in v238.

## v238
- **Spell ranks per build:** a build's "Talents & rotation" tab and the build editor have a "Spell ranks" box: pick the rank of every spell the build casts (default **Highest**, as before). The values of every rank come from the Forever client data (build 1.60.1.71139), e.g. Shadow Bolt Ranks 1–10, Incinerate 3 ranks, Conflagrate 6. Lower ranks cost less mana and deal less damage; Forever has no low-rank penalty on spell power, only Shadow Bolt Ranks 1–3 scale a bit less because their casts are shorter.
- **Nightfall rank:** a build with Nightfall picks separately which Shadow Bolt rank it casts on a Shadow Trance proc (default Highest).
- Changing a rank on a built-in build opens a copy in the build editor. Build codes, share links and the APL export / import carry the ranks; the rotation log, timeline and tooltips show "(Rank N)".
- **Shadow Bolt Rank 2** is a normal rank again (it was said to be gutted in round 81; it is not any more).
- With every rank at Highest the spell ranks change nothing.
- **Cerebral Cortex Compound stacks now:** its +25 Intellect adds on top of every other Intellect consumable and buff (Elixir of the Owl, Arcane Intellect, food). Before, it counted as an elixir: with Elixir of the Owl you got +25 Intellect in total, and none with Arcane Intellect up. The default buffs do not include it, so the default results do not change. With **Max buffs & consumables** (which includes it): Shadow Demo +8.2 to +13.0 DPS, Fire Demo +5.1 to +6.6, Incinerate Pandemic +6.1 to +8.8, Incinerate DS +7.2 to +10.6, Wrack DS +4.0 to +4.4 (by race).
- **Four rules checked against public evidence notes:**
  - **Scented Runewood Brooch** (only against Furbolg bosses): 1.6 procs a minute, priced on the cast time of the cast (at least 1.5 s), so 8% on a 3 s Shadow Bolt and 4% on an instant. Curses roll it too, once per enemy; ticks never. It was a 20% placeholder per landed damaging cast: now 2.7 to 9.5 DPS less against a Furbolg.
  - **Lord Sakrasis' Scepter** (off hand) now has its proc: 2 a minute on cast time (at least 1.5 s), 56 Holy damage with your spell hit and crit. Worth about +0.3 to +3.9 DPS (about +1.9 on average).
  - **Leech heals:** a new setting under Fight & pets, "Leech heals (× damage)". Drain Life, Siphon Life, Death Coil and Touch of the Grave heal you for their damage times this factor. Default 1 = as before (the full damage). Combat logs show leeches healing 0.5 to 1.0 of their damage, depending on the target (a raid boss is not measured), so you can try lower values.
  - **Health regeneration in combat:** every 2.02 s you regain 0.404 × the "health per 5 sec." of your worn items, and a Troll keeps a fifth of its Regeneration.
  - At the default of 1 the leech setting changes nothing. Health regeneration only matters when your health runs short, so with the default healing nothing changes either; with healing off, Trolls gain 5 to 23 DPS (Wrack DS: no change).
- **Blasted Lands consumables in one dropdown:** Cerebral Cortex Compound (+25 Intellect), Gizzard Gum (+25 Spirit) and Lung Juice Cocktail (+25 Stamina) share one slot, so you pick one of the three. Each of them stacks with every other buff and consumable. The Cortex stays the best of the three for every build and race: with Max buffs & consumables it is worth +10.5 DPS for Shadow Demo (Orc) and +7.1 for Incinerate DS (Undead). Gizzard Gum instead of it is 9.3 / 5.4 DPS less (about +1 to +2 over nothing), Lung Juice Cocktail 10.5 / 5.9 less.
- **Rumsey Rum dropdown:** Rumsey Rum Black Label (+15 Stamina), Rumsey Rum Dark (+10), Rumsey Rum (+10) and Rumsey Rum Light (+5), all 15 minutes, one at a time. It can be on together with Kreeg's Stout Beatdown (whether the two stack in the game is not known yet). Stamina only adds DPS for Undead (Touch of the Grave deals a share of your maximum health): a rum about +0.2 to +0.7, Lung Juice Cocktail about +1.0; for every other race 0.
- **Consumable slots look like dropdowns:** every consumable slot has a ▾ arrow (a click opens the list of its choices, one of them at a time, as before), and the open list marks the one you have picked.
- **Max buffs & consumables** now also turns on **Rumsey Rum Black Label** (with Cerebral Cortex Compound, as before): about +0.7 DPS for Undead, nothing for the other races. The Default preset has none of the new consumables, and settings codes made before still work.
- The default results are the same as in v237.

## v237
- **Patch of 1 December 2026:** Stamina gives **15 health per point** above 20 (was 10). Life Tap still costs the same health. For DPS this only matters to **Undead**: Touch of the Grave deals 5% of your maximum health, so Undead gains about **+3 DPS** in every build (Shadow Demo 919.9 → 923.1, Fire Demo 928.6 → 932.1, Incinerate Pandemic 891.4 → 894.4, Incinerate DS 883.6 → 887.2, Wrack DS 951.4 → 954.2).
- **Demons crit with your spell crit** (patch of 1 December 2026: the Succubus and Incubus get the correct spell crit now). Before, a demon had its own crit plus only your gear's crit. Shadow Demo Orc 928.5 → **936.0**, Fire Demo Orc 937.2 → **944.6**, Incinerate Pandemic Orc 895.3 → **903.2**. Wrack DS and Incinerate DS sacrifice their demon, so they stay the same. The old behaviour is still a setting in the code (petCrit.fromOwner).
- **Incinerate DS:** Undead is its best race now (887.2, Gnome 884.0). Its default result and its stat weights are for Undead.
- **Six rules checked against public combat-log studies:**
  - **Insight** (weapon enchant): 35% per landing, then 45 s cooldown, one roll per cast (was 5.4% per landing, no cooldown).
  - **Draconic Infused Emblem** also rolls on hits against the 2nd and 3rd enemy.
  - **Rain of Fire's cast** is priced at 1 s for items that proc on cast time (Kindling Stave, Blade of Eternal Darkness), on every enemy in the area.
  - **Blood Fury** (Orc) now also raises Demonic Brand's Shadow-only spell power: Shadow Demo +0.1, Fire Demo +0.04 DPS.
  - **Magister's / Devout 5-piece:** the 5% bonus rolls on every cast that costs mana, curses and misses included (Life Tap never).
  - **Searing Dagger** has its 18 spell power.
- **Don Julio's Band and Don Rodrigo's Band** share one unique-equipped category: the gear builder and "What should I get next?" never put both on. Don Rodrigo's Band is no longer class restricted (its tooltip).
- **Curse of the Elements comes first** in every build's rotation priority, because the other casters in the raid need the debuff right away. The Rotation priority card says so.
- **Fight length variation in seconds:** Fight & pets → Run has a "Length variation" choice: ± seconds or ± % of the duration. Only the chosen one can be edited. **The default is now ± 5 s** (was ± 10%, so a 180 s fight lasted 162–198 s; now 175–185 s). The encounter presets use ± 5 s too. Share codes made before keep their ± %.
- **Default DPS** with both changes (180 s ± 5 s, best race): Shadow Demo Orc 936.0 → **930.9**, Fire Demo Orc 944.6 → **940.4**, Incinerate Pandemic Orc 903.2 → **903.9**, Incinerate DS Undead 887.2 → **883.9**, Wrack DS Orc 956.5 → **955.8**.
- **Curse of the Elements is recast with 3 s or less left** (before: once it had fallen off), so in fights over 5 minutes it no longer drops for a cast.
- **Blood Fury, the Spellblasting potion and Power Infusion at the Doom explosion:** at fight lengths where they wait for it (e.g. 120 s), they now also go right before a Life Tap or a curse when the explosion lands during it (before, they could come just after it). At the default 180 s nothing changes.
- **Amplify Curse is visible:** the Rotation priority card and the build editor list it ("Amplify Curse right before Bane of Agony, whenever it is ready"), the rotation log shows it in "Casts only" and marks the amplified Bane of Agony (× 1.5), and the timeline has a marker and an "Amplified Bane of Agony" row. How it is used did not change.

## v236
- **Rune Band of Wizardry** is now in the Realistic Pre-BiS lists of Shadow Demo, Fire Demo, Incinerate Pandemic and Incinerate DS, next to Channeler's Ring. It replaces Don Mauricio's Band of Domination (Shadow Demo), Maiden's Circle (Fire Demo, Incinerate Pandemic) and Songstone of Ironforge (Incinerate DS). About **+3.2 to +4.2 DPS**. Your own builds without a Pre-BiS list of their own wear it too. Wrack DS and the Max Pre-BiS lists are unchanged.
- **Default DPS** (180 s, best race): Shadow Demo Orc 925.3 → **928.5**, Fire Demo Orc 933.1 → **937.2**, Incinerate Pandemic Orc 892.6 → **895.3**, Incinerate DS Gnome 879.2 → **884.0**. Wrack DS Orc stays at 956.5.

## v235
- **Wrack DS talents** are back to 35/11/5 (was 34/11/6: the point moves from Cataclysm back to Improved Corruption, so Corruption is instant again). About −3.7 DPS; at the defaults (180 s, Orc) Wrack DS goes from 959.0 to **956.5**. Its rotation and gear stay, and the other builds are unchanged.
- **Faster engine:** fights run about **4× faster** in the browser. Every number is unchanged.
- **New item:** Master's Gloves of Shadow Wrath (+30 Shadow damage, world drop) are in the gear builder and in What should I get next. They are 2.4 DPS behind Felcloth Gloves for Wrack DS and 0.7 behind Hands of Power for Shadow Demo.
- **Maiden's Circle** is listed as a world drop (was a drop from Crimson Battle Mage).

## v234
- **Default DPS** (180 s, best race, all changes below together): Wrack DS Orc 944.9 → **959.0**, Fire Demo Orc 922.2 → **933.1**, Shadow Demo Orc 912.9 → **925.3**, Incinerate Pandemic Orc 882.0 → **892.6**, Incinerate DS 869.1 (Undead) → **879.2** (Gnome; Gnome, Orc and Undead are within 0.7 of each other).
- **Cooldown timing:** potion, racial, Power Infusion and on-use trinkets still wait for the first Bane of Doom explosion by default, unless waiting would cost a cooldown more than a quarter of a use before the expected end of the fight (your fight length setting). Then it is used right before the first filler, once the opening DoTs are up. At 180 s that means about 6 s and again about 126 s, instead of once at 60 s. In the builds with Bane of Doom, an Orc gains about **+6.3 to +8.3 DPS** at 180 s and other races about +4 to +5.9. Nothing changes at 120, 210 or 240 s (Troll and Power Infusion gain a bit at 240 s), and Wrack DS is the same. One case got a little worse: Orc Incinerate Pandemic at 200 s, about −0.4. Saved builds, codes and links with the default timing use the new rule.
- **What should I get next?** New section in the gear builder: it finds the single items that would raise your DPS the most. It ranks every item for your side in the chosen phase, then fights the best ones against what you wear on the same fights, and lists the best upgrades with the DPS gain (±), where each comes from and a "Put it on" button. Raid drops are optional, and you can stop it any time.
- **Import from the official armory:** new "Import from the armory" button at the top, in the gear builder and by the code box. Open your character's armory page from your link, paste its page source (Ctrl+U, then copy), or use the bookmark the window gives you. It takes your gear, enchants, talents, race and weapon stone, finds the matching build (or opens a copy in the build creator), and shows the armory's numbers next to the sim's. Your character stays in your browser.
- **Wrack DS rotation:** a Nightfall proc is now used right away after a DoT cast or a full Wrack, and Wrack is cut for it only when it has 6 s or less left. When you are free, Bane of Agony is recast with 1 s or less left and Siphon Life with 2 s or less left. About **+6.5 DPS**. Multi-DoT on 3 targets is about 0.3% lower.
- **Wrack DS talents** are now 34/11/6 (was 35/11/5: one point from Improved Corruption to Cataclysm). About **+3.9 DPS**.
- **Headmaster's Charge:** its Use (+20 Intellect for 15 minutes) now counts. You put it up before the pull; it lasts the whole fight, stacks with your buffs and elixirs, and Blessing of Kings raises it. About +4.4 to +5.8 DPS for builds that wear it. It counts in item values, Compare, Best combination and What should I get next, but only once.
- **Incinerate DS** wears Headmaster's Charge in its Realistic Pre-BiS list (was Elemental Mage Staff). About +4.1 DPS.
- **Max Pre-BiS lists** now match the BiS list's best items: Shadow Demo wears Gloves of Spell Mastery (about +3.5 DPS), Incinerate Pandemic wears Outrider's Silk Leggings (about +1.4 DPS), and Wrack DS wears Gloves of Spell Mastery, Master's Leggings of Shadow Wrath and Royal Seal of Eldre'Thalas (all about the same as before).
- **Eureka! (Gnome)** is now used right before a filler cast instead of on the first Bane of Doom explosion. About +3.6 DPS for Shadow Demo, +2.1 for Fire Demo, +3.2 for Incinerate Pandemic and +5.0 for Incinerate DS (Wrack DS unchanged). Other races are unaffected.
- **Dreadmist Raiment (3 pieces)** gives 18 spell power (was 12). **Fel Vitality** and the Gnome's **Expansive Mind** now multiply. Both checked against an official armory sheet.
- **Race Intellect and crit:** your race's Intellect difference to a Human now counts for crit (Gnome about +0.05%, Undead −0.03%, Orc −0.05%, Troll −0.07%). Gnome gains about 0.4 to 0.8 DPS; Undead, Orc and Troll lose about 0.2 to 0.6; Human is unchanged.
- **Phones and tablets:** buttons, lists and fields are bigger and easier to tap, text fields no longer make iPhones zoom in, and the gear summary table fits narrow screens. The desktop layout is the same.
- **Trinkets:** Serenity Field has a 6 minute cooldown (was 90 s) and Darkmoon Card: Blue Dragon a 3% chance (was 2%), as their tooltips say. Scented Runewood Brooch uses a 20% proc chance as a placeholder (its data says 100%, not confirmed).
- **Charts** box starts closed.
- **Fixes:** pressing Stop and starting again quickly could count a leftover result from the stopped run. Sim! pressed while a gear check runs now tells you. A rule line of your own that needs a missing talent no longer makes a build illegal when it isn't in the priority. The APL export keeps "free" conditions and your own lines.

## v233
- **Channel end delay:** a channel that runs to its end (Wrack, Drain Life, Drain Soul, Hellfire, Rain of Fire) is now followed by a 150 ms reaction before your next cast, since you can't queue a spell during a channel. Combat logs (two Forever Warlocks) showed a median of about 155 ms after a full Wrack; casts that aren't channels lose nothing. New setting "Channel end delay (ms)" next to Latency (0 = off). Custom builds and share codes without it use the new default.
- **Reaction before cutting a channel short:** cutting Wrack (or another channel) for a higher-priority spell now takes the same reaction after the tick it is cut on. New checkbox "Reaction before cutting a channel short" (on); off = cut exactly on the tick, as before.
- **Wrack DS** goes from 961.1 to **944.9** DPS from these two. The other builds don't channel and are unchanged. New option in the build creator: Wrack can cast itself again after a chosen tick (off by default; it gained nothing that isn't an artifact of exact timing).

## v232
- **Shadow Demo rotation:** Searing Pain now renews Demonic Brand when it has less than 3 s left (not only once it is gone), so the Succubus spends far less time hitting an unbranded boss (brand uptime about 76% → 91%), and "Life Tap when needed" waits out the last 15 s of Bane of Doom, so Doom's explosion lands while Improved Shadow Bolt and your other bonuses are up. About **+7 DPS** (Shadow Demo 908.6 → 912.9 at the defaults). Found by comparing with another Forever sim's Shadow preset. "Searing Pain for Demonic Brand" has a new setting for it in the build creator ("seconds left on the brand", 0 = when it is down).
- **Copies keep their gear list:** a build you copy or import into the build creator now keeps its base build's Pre-BiS gear list (before, a copy of Shadow Demo fought in the generic list, about 5 DPS lower), also in saved builds and build codes.
- **APL export, closer to the other sim's own presets:** channels (Wrack, Drain Life, Hellfire, Rain of Fire) are exported as channels that stop when something above them is ready, as here; Amplify Curse gets its own row (this sim uses it by itself); "Life Tap when the fight needs the mana" and "Life Tap for the demon" now have close equivalents; on-use trinkets get their own rows, so racials and potions are no longer held back; and the export always starts with a precast (the one set in Fight & pets, or else the one this build gains most from, picked by simulating) and sends the demon in just before the pull. In that sim our Wrack DS export now does 937 DPS where it did 899 (its own preset 942), and Fire Demo 952 where it did 922 (its preset 954).

## v231
- **Export APL / Import APL** in the build creator and in every build's Talents & rotation tab. Export gives the rotation as APL text that other Forever sims' rotation import reads (or as JSON for their settings import); Import reads such a rotation (text or JSON) and turns it into our actions where they match, rules where they don't. Anything without an exact equivalent is listed with what was done instead (for example "Life Tap when needed" becomes "mana below 80% and more than 45 s left"). Racials, potions and items are settings here, not rotation lines, so an import lists them as left out. An unchanged export imports back exactly. Tip: their rotation import keeps the talents already loaded there, so load matching talents first.
- **Shadow / Fire spell power** in the Stats panel, a build's stats and the compare view now show the total (spell power + that school's own spell power).

## v230
- **Decimation** now adds its +6% to Shadow Bolt and Searing Pain at any boss health, not only below 35% (public evidence notes of live-realm combat logs: the same bonus above 40% as below 35%). Its Soul Fire buff still comes only below 35%. Shadow Demo goes from 893.1 to **908.6** DPS and Fire Demo from 910.1 to **922.2**; the other builds don't take Decimation. A re-check of the talents found nothing better: both Demo builds keep 2/2 Decimation.
- **Green Lens of Shadow Wrath** and **Green Lens of Fiery Wrath** (+36 Shadow / Fire, +10 Stamina, Engineering 245) are in the gear builder's head slot. They are 4–17 DPS behind Spellweaver's Turban.
- **Draconic Infused Emblem:** Rain of Fire's cast now rolls it once for each enemy in its area (more procs in multi-target fights).
- **Blade of Eternal Darkness:** its Engulfing Shadows is now fully resisted (never partly) at the boss's resist chance while the boss still has Shadow resistance, and it takes no Spell Pierce bonus. With Curse of the Elements up nothing changes.

## v229
- **Draconic Infused Emblem** now also procs on your curse casts (Curse of the Elements, Bane of Havoc's cast), as its "on harmful spellcast" says. A Warcraft Logs report (40 procs) showed it: about 7% of harmful casts, no internal cooldown, 10 s, a new proc while it's up resets the 10 s, never on DoT ticks — the same as the sim. Worth about +0.1 DPS.
- Default DPS doesn't change.

## v228
- **Hot Smoked Bass** is a new buff food in Consumables: well fed, +1% crit for 15 min (its Forever tooltip). One food buff counts at a time.
- **Spellstone / Firestone picker:** the stone slot in Consumables now has three choices. **Auto** (the default, half-and-half icon) gives each build its best stone, as before. **Major Spellstone** and **Major Firestone** under it put that stone on any build. Checked with 20 × 1,000 paired fights per build: each build's auto stone is its best (Shadow Demo Spellstone +10.9 DPS, Fire Demo Firestone +11.7, Incinerate Pandemic Firestone +10.3, Incinerate DS Firestone +8.2, Wrack DS Spellstone +1.5).
- The stone's tooltip now shows both stones (it showed the wrong item before).
- Default DPS doesn't change.

## v227
- **"BiS list"** is the new name of the link to the BiS page at the top of the sim (was "Pre-raid BiS list").

## v226
- **"Latest update"** is the new name of the link to these patch notes at the top of the sim (was "What changed").

## v225
- **Book of the Dead behind a two-hander:** the sim no longer counts its skeleton when a two-handed weapon is in your main hand. Before, it slipped through when the gear came from a gear code, a saved set or custom gear (about +12 DPS too much). Default DPS doesn't change.

## v224
- **"What changed" link** at the top of the sim: it opens these patch notes.
- **Bolt's Charged Eyeball:** a shock now hits you 26% of the time (was 32%), from public evidence notes of live-realm combat logs (6,831 shocks).
- **Kindling Stave:** its Ignition proc is in: 60–81 Fire damage (×3 against Plants), about 1.85 times a minute of casting, from spells that land (not from DoT ticks, Hellfire or Rain of Fire's pulses). It adds about 1–2 DPS; the staff itself stays well behind the listed staffs.
- **Book of the Dead:** its use is in: a Summoned Skeleton for 60 s (once per fight) that swings for about 121 Physical every 2 s, with its own attack table from combat logs (8% miss, 5% dodge, 36% glancing, no crits). It's not your demon, so no Demonic Brand or demon talents. Worth about +12 DPS in a 3-minute fight. It follows your trinket settings ("on-use off hand").
- **Demonic Brand** stays without crits.
- **Pre-raid BiS page:** Orb of the Darkmoon is no longer shown as Fire Demo's neck upgrade.

## v223
- **New talents:** Incinerate Pandemic is now 18/0/33, with Improved Corruption 5/5 and 2 Malevolence instead of 4 Unholy Power (about +4.5 DPS). Incinerate DS is now 8/11/32, with 2 Improved Life Tap from Aftermath and Improved Corruption (about +9.5 DPS: with no demon out it runs short on mana). Fire Demo takes 3 Cataclysm, a 3rd point of Demonic Brand and a 2nd of Demonic Energies, from Aftermath and Demonic Embrace (about +2 DPS). Found by a talent search on each build's Pre-BiS gear. Shadow Demo and Wrack DS had nothing better.
- **Master's Leggings of Shadow Wrath** (+40 Shadow, world drop) are in the gear builder. They tie Leggings of Torment: the legs upgrade for Wrack DS, the legs alternative for Shadow Demo, marked expensive.
- **Incinerate DS** wears Skyshroud Leggings again: with the new talents they tie Deathmist Leggings and are far easier to get.
- **Pre-raid BiS page:** a "What changed" box at the top lists what each update changed. Orb of the Darkmoon is back as Fire Demo's neck upgrade, shown with its small DPS loss. Inferno Gloves were checked and lose to Hands of Power. A few alternatives changed with the new talents (Ritssyn's Wand of Bad Mojo, Dragonrider Boots, Cultist's Cuffs).

## v222
- **Zarla's Snack Pouch:** now matches players' combat logs. Its Black Dragon Whelp casts 4 Fireballs of 213–254 Fire damage per use, one every 3.3 s, the first starting 1 s after the summon. Before, it was 5 Fireballs of 439. It still uses your hit and crit and takes Curse of the Elements. That's about 930 damage per use before modifiers instead of about 2,200.
- **Max Pre-BiS trinkets:** Shadow Demo and Incinerate now use Eye of the Beast + Weakness Analyzer instead of the pouch. Fire Demo, Incinerate DS and Wrack DS keep the pouch. Max Pre-BiS DPS drops about 6–8 per build.
- **Pre-BiS rings and legs:** Songstone of Ironforge leaves four lists. Shadow Demo wears Don Mauricio's Band of Domination, Fire Demo and Incinerate wear Maiden's Circle, and Wrack DS wears Channeler's Ring. Incinerate DS keeps Songstone and now wears Deathmist Leggings instead of Skyshroud Leggings. Default DPS goes up 0.2–1.0.
- **Pre-raid BiS page:** each ▲ and ▼ number is now measured over 20 × 1,000 fights against the main item with the same seeds, so noise no longer flips its sign. An upgrade has to gain more than 0.5 DPS. A result within the noise shows "≈ About the same DPS". Rune Band of Wizardry is only shown as an upgrade. The page now says the numbers are from a 3-minute fight against a single boss. Zarla's Snack Pouch is no longer Royal Seal's upgrade, Orb of the Darkmoon no longer Fire Demo's neck upgrade, and Gloves of Spell Mastery no longer Wrack DS's gloves upgrade: they gain too little now.

## v221
- **Pre-raid BiS page:** Magician's Cord is now the ▼ waist alternative for Wrack DS too (−1.9 DPS; it was Black Waistcord, −6.1), so all five builds share it.

## v220
- **Item sources:** items bought from a vendor now say "Vendor: <name>" instead of "Drop: <name>", e.g. Magician's Cord is "Vendor: Pix Xizzix". This covers 259 items, including the PvP rank vendors. It shows in the gear builder and on the Pre-raid BiS page.

## v219
- **Pre-raid BiS page:** Magician's Cord is now an allowed ▼ alternative even though it's an epic, because it's bought from a vendor. The alternatives don't change: it stays the ▼ belt for Shadow Demo, Fire Demo, Incinerate and Incinerate DS, and Wrack DS keeps Black Waistcord. The page notes say so.

## v218
- **Magician's Cord for Warlocks:** Magician's Cord (epic cloth waist, +19 spell power, +24 Intellect, +12 Stamina, sold by Pix Xizzix) is now in the gear builder. It's usable by Warlocks now, though Wowhead still lists it as Mage only. It sims a little below the current belts in every build, so the Pre-BiS lists and default DPS don't change.
- **Pre-raid BiS page:** Magician's Cord is the new ▼ waist alternative for Shadow Demo, Fire Demo, Incinerate and Incinerate DS. Wrack DS keeps Black Waistcord.

## v217
- **Revelation on Hellfire and Rain of Fire:** a tick now gets its one Revelation roll only if the first enemy it hits takes no crit. A missed enemy doesn't count. Before, any enemy taking a non-crit hit gave the roll. This follows the latest public log study of the 2026-11-24 and 2026-11-25 hotfixes. Single-target DPS doesn't change; with Revelation on 3 targets, Hellfire and Rain of Fire lose about 0.1–0.2%.

## v216
- **Gear builder, two-handers:** +65 Spell Power is now the default enchant for every two-hander. Loading a Pre-raid BiS or Max Pre-BiS list puts it on the staff (your other enchants stay). Loading a saved set, or picking a staff by hand, swaps Revelation, a one-hand enchant or an empty slot for +65 Spell Power. A two-hand enchant you picked yourself stays. Putting a two-hander on also removes your off hand. Switching back to a one-hander drops the two-hand-only enchant. "Best combination" and Compare count the +65 too.
- **Pre-raid BiS page:** two-handers no longer show "expensive enchant (+65 Spell Power)" as a downside.

## v215
- **Staffs only:** every Pre-BiS and Max Pre-BiS list now uses a staff with the +65 Spell Power enchant; the one-handers and off hands are gone. Realistic Pre-BiS equips Headmaster's Charge, or Elemental Mage Staff for Incinerate DS, the best staff after Ironbark for each build. Max Pre-BiS uses Ironbark Staff everywhere, including Shadow Demo. Realistic Pre-BiS gains about +1 to +26 DPS (Wrack DS about 961).
- **Pre-raid BiS lists:** the main weapon is Headmaster's Charge (Elemental Mage Staff for Incinerate DS). The ▲ upgrade is Ironbark Staff for every build, and the ▼ alternative is Rod of the Ogre Magi (Staff of Sorrow for Incinerate DS). The new baseline also moved a few other ▲ / ▼ picks, for example Rune Band of Wizardry is now a ring ▲.

## v214
- **Revelation hotfix:** a Revelation charge now makes only one tick of a channel crit and is used up there: Hellfire, Rain of Fire, Drain Life and Wrack. Before, a channel started with the charge up crit on every tick. A Hellfire or Rain of Fire tick that uses it crits on every target it hits.
- **One Revelation roll per AoE tick:** Hellfire and Rain of Fire ticks now get one chance to trigger Revelation per tick instead of one per target hit.
- The single-target defaults don't change. Hellfire and Rain of Fire on 2–3 targets lose about 1–6% with Revelation.

## v213
- **Elixirs and raid buffs:** elixirs no longer add the same stat twice. Of two elixirs with the same stat, only the larger one counts (Elixir of the Owl + Cerebral Cortex Compound = +25 Intellect). Arcane Intellect, Divine Spirit and Power Word: Fortitude replace that stat from your elixirs, as they do in game (Arcane Intellect + Owl = 31 Intellect, not 56). Elixir crit, Mark of the Wild, Kings, food and flasks still stack. Every build drops about 7–9 DPS.
- **Spell Penetration:** a little Spell Penetration beyond the boss's resistance now gives no bonus. It starts once it's about 1% of the resistance curve, which is 6 points at level 60; 5 points give nothing. This only affects Wrack DS (2 points), by less than 0.1%.
- Based on public in-game and log checks from 2026-11-23.

## v212
- **Max Pre-BiS:** a third gear choice in the quick setup, between Realistic Pre-BiS and Custom. Every build wears the strongest Phase 1 gear and enchants there are right now, whatever the reputation, gold or profession cost (Demonheart pieces still left out). It's about 58–75 DPS above Realistic Pre-BiS (Wrack DS about 1018). The gear builder shows each build's Max list, and the saved gear sets have them too.
- **Wrack DS cooldowns:** Blood Fury, the potion and Power Infusion no longer go off on the pull, while your DoTs are still being cast. The potion now goes on the first Wrack. Blood Fury and Power Infusion wait until the Amplify Curse Agony has 17 s or less left, so they cover its biggest ticks. About +5 DPS at 3 minutes and +12 at 1 minute (Power Infusion on: +11 / +39). The other builds don't change.
- **Pre-raid BiS lists:** Zarla's Snack Pouch is the trinket upgrade over Royal Seal of Eldre'Thalas for every build (+7–9 DPS; drops from Blazeroar, and its pet is fragile).

## v211
- **Wrack DS:** its weapon now has the +22 Intellect enchant instead of Revelation (Revelation rarely triggers for Wrack DS), in its Pre-BiS gear and on its pre-raid BiS list. About +3 DPS; the other builds keep Revelation.

## v210
- **Weakness Analyzer:** its cooldown is now 6 minutes, as on its tooltip (was 90 s), so it's used once in a 3-minute fight. Every build loses a little (Wrack DS about 4 DPS, the others 1–2).
- **Deathmist Raiment:** the gear builder now has the set as it is in the game (the eight pieces of set 1681), with its bonuses: 2 pieces +8 all resistances, 3 pieces 8 MP5, 6 pieces +23 spell damage. The old classic pieces are gone.
- **+30 Spell Power weapon enchant:** not offered in Phase 1 any more (not available yet).
- **Pre-raid BiS lists rerun:**
  - Deathmist Wraps stay the glove upgrade.
  - Deathmist Leggings and Bracers show up as alternatives.
  - Shadow Demo's feet upgrade dropped out.

## v209
- **Revelation, as measured in game and in a large public log study:**
  - **Trigger chance:** 11% × (1 − 2 × your crit), so about 9.7% at 6% crit, 6.6% at 20% and nothing from 50% up. It rolls on every direct hit that doesn't crit, on every target, and now also on each Hellfire and Rain of Fire tick per target hit.
  - **Spent at the cast:** a Shadow Bolt or Incinerate cast with it still crits when it lands, and a miss still uses it up.
  - **Channels:** while it's up, every tick of Drain Life, Drain Soul, Wrack, Hellfire and Rain of Fire crits, and it's used up when the channel ends.
  - **Effect:** most builds lose about 0.3–0.5%; Wrack DS gains a little, because its Wrack ticks crit.
  - **Weapon enchant check:** with these rules, +30 Spell Power beats Revelation for every build except Shadow Demo. The pre-raid lists still show Revelation.
- **Demons, from the same log studies:**
  - **Mana regen:** demons now regen from your Intellect (Imp 30% of it as MP5, Succubus and Voidwalker 10%), so the Imp casts more and Fire Demo gains about 1%.
  - **Crit:** demons use their own crit as on live servers (about 0.7% for melee, plus your gear's crit), not your spell crit. This costs the demon builds about 1%. The announced change to your spell crit is one setting away.
  - **Spell power:** demons take their tenth from your Shadow or Fire spell power as well as general spell power.
  - **Voidwalker:** its melee is halved.
- **Procs:**
  - **Hellfire's cast:** it no longer triggers Blade of Eternal Darkness, Touch of the Grave, Judgement of Wisdom or set procs, and Rain of Fire's cast no longer triggers Touch of the Grave.
  - **Necropile Raiment's 3-piece:** 13.9% per spell instead of every spell.
  - **Violet Sorcerer's 4-piece:** about once a minute.
  - **Insight:** 5.4% per spell.
  - **Deathmist:** the set now has its in-game bonuses (6-piece +23 spell damage, no 5-piece spell power).
- **Innervate** multiplies your gear's MP5 too.
- **Hellfire on 3 targets (measured):** with these rules, Hellfire as the filler while also DoTing the extra targets gains a little for Fire Demo and the Incinerate builds. Without DoTs on the adds it gains 5–12%, but DoTing them is still better overall.
- **Pre-raid BiS lists rerun:**
  - Shadow Demo: Deathmist Wraps and Master's Boots of Shadow Wrath are now its hand and feet upgrades.
  - Incinerate Pandemic: Deathmist Wraps is now its hand upgrade.
  - Fire Demo: its shoulder and feet upgrades dropped out.

## v208
- **Multi-target: DoTs on the extra targets come before Life Tap.** With 2 or 3 targets and "Keep DoTs on the extra targets" on (Fight & pets), every build now keeps those DoTs up before it Life Taps for mana. Before, they came only right above the filler. Every build gains about 0.1–1.3% on 2–3 targets; single-target DPS is unchanged. Custom builds get the same, unless they place it themselves.
- **Hellfire on 2–3 targets (measured, no change):** no build gains from Hellfire once the extra targets are DoTed.

## v207
- **Four trinkets and an enchant now work in the gear builder:**
  - **Blackhand's Breadth:** +5% crit for your spells on your target for 20 s, doubled against Orcs and Ogres.
  - **Everlook Pathcarver:** a 607 Physical hit, less the boss's armor, doubled against Plants. It assumes you stand within 8 yards.
  - **Zarla's Snack Pouch:** its Black Dragon Whelp casts 5 Fireballs of 439 Fire over 15 s.
  - **Scented Runewood Brooch:** 84–126 Nature damage on your damaging casts, only against a Furbolg boss.
  - **Dismantle (weapon enchant):** 60–90 Nature damage now and then, only against a Mechanical boss. The 10% chance is a guess.
  - Set the Boss type in Fight & pets for the effects that depend on it. Scalding Flamehoof has no damage effect: its Use is a drawback on you.
- **Resists:**
  - Rain of Fire's ticks are now only a tenth as resisted, like DoT ticks; Hellfire stays fully.
  - No partial resist goes above 75%.
  - Both only matter while the boss has resistance left (before Curse of the Elements), so default DPS is unchanged.
- **New items from Wowhead:**
  - The three trinkets above.
  - Four crafted Demonheart pieces (Leggings, Gloves, Spaulders, Boots). Only one "Artisan's Tier" piece can be worn at a time, and they don't count toward their set.
  - About a dozen items now show where they drop.
- **Unique-Equipped categories:** the gear builder warns when you wear two items of a category that allows one (Artisan's Tier, the Bronze Dragonflight signet rings, Watcher's Rings, the Undermine trinkets and others), and the gear optimizer won't suggest it.

## v206
- **Shadow Demo pre-raid BiS:** Leggings of Torment are now its legs (about +1 DPS), with Skyshroud Leggings as the alternative. The Pre-BiS gear set in the gear builder and Shadow Demo's default result use them too.

## v205
- **Resists follow each spell's own rule:** Immolate, Incinerate, Shadowburn, Death Coil, Bane of Agony and Drain Soul are binary: while the boss has resistance left (before Curse of the Elements) the whole cast is resisted now and then (4.6% against the 24 level resistance), never partly. Direct hits (Shadow Bolt, Searing Pain, Soul Fire, Conflagrate, Hellfire, Rain of Fire) are partly resisted as before; DoT and channel ticks a tenth as much. The combat log shows a fully resisted cast.
- **Spell Pierce:** its bonus damage now comes only on direct hits, now including Immolate's hit and Incinerate (the hotfix of 2026-11-19); never on DoT or channel ticks or Rain of Fire. It is worth a little less for every build and about half as much for Wrack DS.
- **Your demon** is resisted like you before the curse is up (the Imp's Firebolt fully or not at all, Lash of Pain and Demonic Brand partly) and gets none of your Spell Pierce. Default DPS moves by under 1.
- **Pre-raid BiS lists:** rerun with the new rules. New upgrades for Shadow Demo (Outrider's Silk Leggings, Master's Boots of Shadow Wrath), Fire Demo (Argent Shoulders, Deathmist Wraps) and Incinerate Pandemic (Gloves of Spell Mastery). Leggings of Torment say you need a T0.5 summoner and that it is difficult; Ironbark Staff says any good two-hander with the enchant beats a one-hander. Alternatives now show their notes too.

## v204
- **Emperor's Seal of Magic:** now in the gear builder, as its +20 spell power roll. It is not on the pre-raid BiS lists: every ring there is better for every build.
- **Pre-raid BiS lists:** Rune Band of Wizardry, the ring upgrade, now says you need a T0.5 summoner and that it is difficult, and it shows once per build (it is Unique-Equipped).

## v203
- **Baked Salmon:** the well-fed food with 28 spell damage (or Lobster Stew, the same) replaces Nightfin Soup (22) and is the page's default food, so every build gains about 4.5 DPS. The new +20 Intellect foods (Soaring Pamplona, Bat Hachee, Prehistoric Pulled Raptor) replace Runn Tum Tuber Surprise (15). Old settings codes switch to the new foods by themselves.
- **Potion of Elemental Purging and Blessed Wizard Oil:** +105 spell damage against Elementals for 5 min, and +60 against Undead. They count only when the fight's Boss type (Fight & pets) is Elemental or Undead.
- **Rugged Mantle of the Timbermaw:** shown as not in the game (under All items only), and no longer the shoulder upgrade on the pre-raid BiS lists.

## v202
- **Blade of Eternal Darkness:** its proc now works in the gear builder, as measured in game: 1.8 procs a minute, priced on the cast time of each spell you land on an enemy (at least 1.5 s, so 4.5% on instants and channels, more on long casts), on curses, DoT and channel casts too but never on ticks; each proc deals 112 Shadow damage and gives 104 mana. It is worth about 3 to 8 DPS, which still leaves it below Witchblade and Blade of the New Moon.

## v201
- **Spells gain their level bonus:** spells you learn below level 60 grow a little with each level, as the game's own data shows. At 60: Searing Pain 116 (was 114), Soul Fire 439 (431), Death Coil 460 (454), Shadowburn 273 (266), Hellfire 210 per tick (206, also on you), Rain of Fire 221 per tick (220), Wrack 60.2 per tick (60), the Imp's Firebolt 45 (44). Life Tap gives and costs 424 (was 430; its tooltip text says 430). Fire Demo gains about 2–3 DPS; the other builds barely move.
- **New items:** the Upper Blackrock Spire summon bosses' drops (Blade of Necromancy, Lord Valthalak's Staff of Command, Rune Band of Wizardry, Band of Mending, Pendant of Celerity, Amulet of the Redeemed, Amalgam's Band, Scepter of Interminable Focus, Tome of Divine Right), Testament of Hope and Diabolic Mantle (Phase 2) are in the gear builder.
- **Item updates from Wowhead:** Crackling Staff 74 spell power + 25 Stamina, Whiteout Staff 25 Intellect, lower Mp5 on Darkspear Signet and Militant's Band, Blessed Band of Light without hit, Everstaring Abomination Eye 6 Spirit; about 30 items now show where they drop.
- **Pre-raid BiS lists:** Rune Band of Wizardry is the ring upgrade for Shadow Demo, Fire Demo and both Incinerate builds; Orb of the Darkmoon is Fire Demo's neck upgrade.

## v200
- **Warsong / Silverwing Exalted pants:** the gear builder now has only the version sold in the game, Outrider's / Sentinel's Silk Leggings with 28 spell power, 19 Intellect, 10 Spirit and 23 Stamina. The ilvl 78 version (32 spell power, 2% crit) has no source and is gone. The pre-raid BiS lists show the real pants as the legs upgrade (+0.9 to +2.0 DPS for Shadow Demo and both Incinerate builds, none for Fire Demo or Wrack).

## v199
- **Bolt's Charged Eyeball:** about a third of its procs now hit you (was half), as a combat log of 210 procs showed (68 on the warlock, 142 on the target). The log also confirmed its 3 s cooldown and its chance on DoT ticks. It is still no upgrade for any build's pre-raid list.

## v198
- **Premier Dreadweave in Phase 1:** the eight blue Premier Dreadweave pieces (Cowl, Mantle, Robe, Gloves, Belt, Bracers, Legguards, Boots) are in the game now and show in the gear builder with the Phase 1 filter on. Six of them form Lieutenant Commander's Threads: 2 pieces +23 spell power, 6 pieces +20 Stamina. The pre-raid BiS lists don't change: no 2-piece pair beats them.

## v197
- **Enchants in Phase 1:** the gear builder now offers +65 Spell Power for two-handed weapons, the +8 Lesser Arcanums, chest All Stats +4, bracer Intellect +9 and the +12 Spirit / +6 Intellect +5 Spirit off-hand enchants with the Phase 1 filter on. Wowhead's enchanting list was checked: no enchant is missing.

## v196
- **Build Scaling chart:** the top level now has 100 Spell Pierce (was none), and each level in between adds the same share of it.

## v195
- **Build Scaling chart:** under each gear level the x axis now shows spell power, hit, crit, haste and Spell Pierce, not just spell power.

## v194
- **Pre-raid BiS list** link at the top of the page, next to the other links.

## v193
- **Gear tab:** a build's details now have a Gear tab (between Overview and Damage) with the items, enchants and stats that build fought in — with Realistic Pre-BiS each build's own list. Hover an item for its tooltip; "Show it in the gear builder" loads that list there.

## v192
- **Tearfall Bracers of Shadow Wrath** (+22 Shadow, The Unforgiven in Stratholme) are in the gear builder and the main wrist of Shadow Demo and Wrack DS, with Sublime Wristguards as the alternative. New default DPS: Shadow Demo 907.4, Wrack DS 933.4.
- **Pre-raid page:** a slot never shows two Shadow Wrath items (main, upgrade and alternative).

## v191
- **Activate trinket:** a new priority action that uses your on-use trinkets (off the global cooldown). Their effect now shows in the timeline. Shadow Demo, Incinerate DS and Wrack DS press it right before a filler cast, Fire Demo after the first minute; Incinerate Pandemic keeps the old timing. New default DPS: Wrack DS 932.6.
- **Tooltips:** Shadow and Flame shows 4–20% (it already did 20% in the fight), Touch of the Grave a 15 s cooldown and Berserking 15 s.

## v190
- **Shadow Demo** no longer casts Immolate (it was worth nothing at Pre-BiS gear). New default DPS: 905.5.
- **Wrack DS:** Master's Boots and Master's Belt of Shadow Wrath (+30 Shadow each, world drops) in its Realistic Pre-BiS list; Omnicast Boots and Black Waistcord as the alternatives. New default DPS: 931.1 (best race Human).

## v189
- **Rugged Mantle of the Timbermaw** (Requires Tailoring, sold by Meilosh for Timbermaw reputation) is now in the Phase 1 gear builder; on the pre-raid page it is every build's shoulder upgrade (+7 to +9 DPS). Default DPS unchanged.

## v188
- **Wrack DS legs and wrist:** Leggings of Torment (Lord Valthalak) and Flameweave Cuffs of Shadow Wrath (+21 Shadow, Lord Incendius) in Wrack DS's Realistic Pre-BiS list; both items now in the gear builder. New default DPS: Wrack DS 919.8 (other builds unchanged).

## v187
- **Off-hand enchant:** every Pre-BiS off hand gets +9 Intellect (Superior Intellect). New default DPS: Wrack DS 911.4, Shadow Demo 904.5, Fire Demo 884.3, Incinerate 873.2, Incinerate DS 849.7.

## v186
- **Draconic Infused Emblem:** an 8% chance on each damaging cast, with no internal cooldown.
- **Pre-raid page:** builds sorted by DPS, All builds last.

## v185
- **Realistic Pre-BiS is all blue:** Nacreous Shell Necklace, Channeler's Ring, Robes of Dark Summons (Wrack DS: Robe of
  Winter Night) and Hands of Power replace the epics and Blessed Band of Light. New default DPS: Wrack DS 908.7, Shadow Demo 901.9, Fire Demo 883.1, Incinerate 870.3, Incinerate DS 847.5.

## v184
- **Realistic Pre-BiS:** the quick setup's default gear is now called Realistic Pre-BiS. The pre-raid page
  (https://xnwlk.github.io/BIS/) also shows Real Pre-BiS: the best Phase 1 pieces and enchants whatever they cost.

## v183
- **Pre-BiS enchants:** chest Mystic Rugged Armor Kit (+6 Spell Power), bracers +16 Spell Power. Gloves: the armor kit
  for Fire Demo and Wrack DS, +1% haste for the others (whichever is better for that build). New default DPS: Wrack DS 914.4, Shadow Demo 902.4, Fire Demo 887.6, Incinerate 876.9, Incinerate DS 852.5.

## v182
- **Phase 1 enchants on the Pre-BiS lists:** head and legs +8 spell damage, neck +6, chest +3 stats, wrist +6 spell
  damage, gloves +1% casting speed, weapon Revelation, boots Minor Speed. The gear builder shows them, and every build's
  DPS counts them (Wrack DS 900.0, Shadow Demo 891.3, Fire Demo 870.6, Incinerate 865.9, Incinerate DS 842.1).
- **Phase filter for enchants:** with Phase 1 chosen, the gear builder lists only the enchants in Phase 1 (a first guess
  for each enchant, to be checked).
- **Pre-raid lists online:** https://xnwlk.github.io/BIS/

## v181
- **Pre-BiS gear by default:** the quick setup's gear choice is now **Pre-BiS** or **Custom**. Pre-BiS (the default)
  puts every build in its own pre-raid best-in-slot list; the gear builder shows the list of the build picked under
  "Value for". Change anything there and it becomes your own gear. **Custom** starts naked: every gear stat 0, only the
  level-60 base Intellect, Spirit, Stamina and crit.
- **Ideal Phase 1 buffs & consumables by default:** every raid buff a full raid brings (now with Concentration Aura and
  Mana Spring Totem), and the Phase 1 consumables: Flask of Supreme Power, Greater Arcane Elixir, Elixir of Shadow Power,
  Elixir of Fire Power, Elixir of the Owl, Elixir of Sages, Greater Mageblood, Nightfin Soup, the Spellstone /
  Firestone, Wizard Oil, Major Spellblasting Potion and Demonic Rune. The default results: Wrack DS 872.2, Fire Demo 835.9, Shadow Demo 834.3, Incinerate 820.5, Incinerate DS 790.1.
- **Wizard Oil is back** (+24 spell damage): Brilliant Wizard Oil comes in Phase 4.
- **Draconic Infused Emblem:** 75 seconds between procs (was 60).
- **Wrack DS pre-raid list:** Spellweaver's Turban instead of Bad Hat, which no longer has Shadow damage in the game.

## v180
- **Spell Pierce in the build table:** the stat-weight columns at the top now include Spell Pierce (spell power per
  1 Spell Pierce), next to Int. Compare two builds lists it too.
- **Dreadmist / Deathmist set bonuses as in the game:** Dreadmist Raiment's 3-piece bonus is 12 spell power (was 18).
  Deathmist Raiment (the quest pieces) now has Dreadmist's bonuses in reverse: (2) 8 MP5, (3) heal on spellcast, (4) fear when
  struck, (5) 12 spell power, (6) +8 All Resistances — and its tooltip counts the pieces you wear. The vendor copies of the Deathmist pieces are gone from the item list.
- **Pre-raid BiS lists (Phase 1):** a realistic pre-raid list for every build, picked by hand from the gear search (no
  raid items, no hard reputation grinds). In the gear builder, pick "Pre-raid BiS · <build>" in the gear sets menu and
  press Load set. Orb of the Darkmoon now counts as Phase 1.

## v179
- **Item search:** 11 new items (among them Felheart Bracers, Gloves, Belt, Shoulder Pads, Horns and Pants, Conqueror's
  Medallion, Shroud of Arcane Mastery, Band of the Damned, Fireproof Cloak); enchants refreshed. 2,409 items.
- **Phases in the gear builder:** a "Phase 1 (now) / All items" choice in the item list's filters. Phase 1 shows only
  what is in the game now. Every item has a phase from where it comes from (Dire Maul, PvP ranks 2; Blackwing Lair,
  battlegrounds 3; Zul'Gurub 4; Ahn'Qiraj 5; Naxxramas 6), then checked item by item: 64 items are not in the game.
- **Item tooltips:** hovering an item in the list or a filled slot shows its tooltip as the game draws it (quality
  colour, binding, slot and type, armor, stats, Equip / Use lines, set pieces with the ones you wear counted), with
  where it comes from and what it is worth for your build under it.
- **Game-style tooltips everywhere:** spells (name and rank, mana and range, cast time and cooldown, the gold text),
  talents, buffs, debuffs, racials, enchants and consumables (their own item tooltips) now look like the game's, with
  what the sim does under them.
- **Fixed: Spell Pierce on items.** 53 items (Malice Stone Pendant, Spellbound Tome, Rune of Perfection …) say "Your
  spells pierce N Magical Resistance" and now count as Spell Pierce; they were counted as Spell Penetration, which
  stops at 0 resistance.
- **Spell Pierce math from combat logs:** the average bonus is R / (|R| + 8 × your level + 19), rolled in 10% steps
  (+10% twice as often as +20%), and a DoT tick gets a tenth of it. 15 Spell Pierce: +2.9% on hits (was 3.75% on hits
  and ticks). Spell Pierce is worth about half as much as before for direct damage, far less for DoTs. The old model
  stays in the engine (not on the page). Default results unchanged (Curse of the Elements already takes resistance to 0).
- **Set bonuses:** wearing pieces of a set in the gear builder now gives its bonuses — spell power, hit, crit, MP5,
  Intellect, Spirit, Stamina, Spell Penetration in a new Sets column, and in the fight Magister's Regalia / Vestments of
  the Devout (5: mana), Necropile Raiment (3: Necropile Drain), Violet Sorcerer's Vestments (4: mana regeneration while
  casting) and Rotmender's Raiment (4: mana when low). The sets you wear are listed with each bonus; item tooltips show the
  pieces you wear and the bonuses that count in green.

## v178
- **Boss type and Zone** (Fight & pets → Encounter): what the boss is (creature types, and every kind of enemy a trinket
  names, such as Murloc or Dinosaur) and where the fight is (Forest, Marsh, Mountainous, Snowy …). Only trinket effects
  depend on them; not set by default.
- **20 more trinket effects** in the gear builder and the fight: Eye of the Beast, Heart of the Primeval, Cannonball
  Runner, Goblin Mortar, EZ-Thro Bronze Mortar, Draconic Infused Emblem, Bolt's Charged Eyeball, Cursed Murloc Eye,
  Mindtap Talisman, Burst of Knowledge, Second Wind, Golden Banana, Pimgib's Collar (your Imp's mana), Mark of the Champion,
  Rune of the Dawn, Royal Seal of Eldre'Thalas, Briarwood Reed, Jewel of the Guard Captain / Cleansed Vilebranch Icon,
  Rune of Perfection, Enriched Seal / Darkspear Voodoo Seal. Frozen Heart of the Mountain, Everlook Delivery Bot,
  Smokey's Lighter and Thunderbrew's Boot Flask now get their zone or enemy bonus too.
- **Fixed:** trinkets whose bonus only counts in one kind of area (Briarwood Reed, Jewel of the Guard Captain, Rune of
  Perfection, the Seals) counted it everywhere. The gear builder's list shows each trinket's effect and what it is worth
  against the boss you set. Draconic Infused Emblem: +35 spell power for 10 s, then not again for 60 s.

## v177
- **Gear builder items** updated from Wowhead Forever: 8 new items (Dark Advisor's Pendant, Painweaver Band,
  Skullsmoke Pants, Tempestria's Frozen Necklace, Coldstone Slippers, Naturopathy Footpads, Runed Ring, Frigid Ring),
  22 items now show where they come from. Earthen Silk Slippers keep their tooltip's +24 spell damage.

## v176
- **Wrack cast over a running Wrack** now replaces it, like recasting any drain: the new Wrack runs its normal 6 ticks
  and the ticks the old one had left are lost (before, they were added to the new one). If the new Wrack is resisted,
  the old one is lost too. None of the built-in builds does this, so their results are unchanged; it matters for your own
  builds that cast Wrack again while it channels.

## v175
- **Wrack:** when pushback cut Wrack short exactly at a half-way point and you started it again at that moment, that
  point gave its extra tick twice. It now gives it once. Only fights where you take hits change (Wrack DS with a hit
  every 2 s: −0.15%); the default results are unchanged.

## v174
- **Wrack** works differently: your DoTs keep their normal ticks, and while Wrack channels each half-way point between
  two of them gives an extra tick (Corruption: Wrack from 4 to 8 s adds ticks at 4.5 and 7.5 s; its normal ticks stay at
  3, 6, 9 s). Stopping Wrack early changes nothing else, and there is no smaller last tick when a DoT runs out.
  Wrack DS stays about the same (689.3 as Undead, within 0.1%); other builds unchanged.
- **Gear builder items** updated from Wowhead Forever: 104 new items (many level 58–60 dungeon drops, such as
  Spellweaver's Turban and Gift of the Elven Magi), level requirements and sources brought up to date, 1 item gone
  (Obsidian Bauble). All 172 Enchanting recipes re-read.

## v173
- **Amplify Curse** stays up when its Bane of Agony misses (checked in game): the next Bane of Agony that lands gets
  the ×1.5. Wrack DS and Incinerate Pandemic gain a little.
- **Wrack DS** holds a Nightfall proc for 2 seconds (uses it once Shadow Trance has 8 s or less left), so a proc during
  Wrack no longer cuts the channel at once, and casts Corruption before Bane of Agony. With the Amplify Curse change:
  +0.4 to +0.5% (689.2 as Undead).

## v172
- **Official notes of the November 10 patch:** Wrack deals 60 damage per tick (the official tooltip; was 60.2), so
  Wrack DS loses 0.3 DPS. The Wrack and Soul Siphon tooltips now show the official text.
- **Bane of Havoc** takes a global cooldown (the patch fixed it being free). With 2 or 3 targets the Incinerate builds
  lose about 0.9% in a 3-minute fight (more in short fights). One target: unchanged.

## v171
- **Fire Demo** moves 1 point from Demonic Brand and 1 from Demonic Energies to Demonic Embrace (4/5). Within ±0.1% on
  every race; it stays the top build (716.3 as Orc).
- **Shadow Demo** moves 1 point from Demonic Energies to Demonic Embrace (3/5); no DPS change (Undead +0.2). It keeps 3/3
  Demonic Brand: with 2 points the brand runs out of charges sooner and the build loses 1.4%.

## v170
- **Shadow Demo** and **Fire Demo** take 2 points of Demonic Embrace instead of Master Summoner (which does nothing in a
  fight). The extra Stamina only matters for Undead: Touch of the Grave hits for 5% of your health, so both builds gain
  about 0.5 DPS as Undead (+0.07%). Every other race is unchanged.
- "How it's calculated": what happens to a DoT's next tick when Wrack stops (confirmed by the developers).

## v169
- **Forever patch of November 10:** Wrack deals 30% less damage (60.2 + 0.2002 × spell power per tick). It no
  longer makes your DoTs deal 10% more: while you channel it, Corruption, Bane of Agony and Siphon Life tick **twice as
  often** instead, and still last as long; when one runs out between two ticks it deals a smaller last tick for the part
  built up. More Corruption ticks also mean more Nightfall procs. Casting Wrack again while it channels keeps the ticks it
  had left.
- **Forever patch of November 10:** Soul Siphon counts only Corruption, Bane of Agony and Siphon Life (no longer Bane of
  Doom or Curse of the Elements).
- **Wrack DS** keeps Bane of Agony instead of Bane of Doom and casts Siphon Life again.

## v168
- The build list no longer draws a bar under each DPS number: the builds are so close that the bars hardly differ. The
  "vs best" column shows the difference.

## v167
- **Gear builder**: the item list is updated from Wowhead Forever (November 9): 235 new items, 96 changed, 11 that are no
  longer in the game removed; 2,278 items a Warlock can wear.

## v166
- Three builds have shorter names: **Shadow Demo** (was Demo Pact Shadow Bolt Succubus), **Fire Demo** (was Demo Pact Fire
  Imp) and **Incinerate Pandemic** (was Destro Incinerate Succubus).
- **Build Scaling**: Stamina now grows with the gear levels too (640 at the top level), next to Intellect and Spirit. It
  matters for Undead: Touch of the Grave hits for a share of your maximum health.

## v165
- **Spells & damage** lists the spells by their share of the damage, largest first (was: the priority order).

## v164
- The page now opens with the **Build Scaling** chart in view (% of the best build at each gear level, with your gear
  marked) — shown at once, made with the default settings; Draw chart redoes it with yours.

## v163
- **Build Scaling** chart, more options:
  - **DPS or % of the best build** at each level — the % view shows clearly which build leads where.
  - A dashed line shows **where your gear is** (about level 1.5 with the default gear).
  - The **top level can be typed in** (spell power, hit, crit, haste, Spell Pierce, Intellect, Spirit); kept in your browser.
  - **Intellect and Spirit grow too** (600 and 200 at the top level), or stay as on your sheet.
  - Each build with the race it is listed with, or with **its best race at each level** (the chart says where that changes).

## v162
- New chart: **Build Scaling** — every build's DPS from gear level 0 (no spell power, hit, crit or haste) to level 7
  (2000 spell power, 17% hit, 30% crit, 20% haste) in even steps, all builds in one chart. It also says where one build's
  line passes another's.
- Wrack DS no longer casts Siphon Life (the talent stays: Wrack needs it).

## v161
- **Builds:** SM Ruin is gone. Wrack Succubus is replaced by **Wrack DS** (35/11/5: deep Affliction with Wrack, the Imp
  sacrificed, no demon out), and **Incinerate DS** is new (7/11/33: Incinerate with the Succubus sacrificed). Five builds.
- **Wrack DS rotation, tested decision by decision:** at every spell of sample fights the sim tried every other spell you
  could cast (and Life Tap, and keeping Wrack going) and played the rest of the fight out over a thousand times. What it
  found, turned into the priority: Siphon Life is kept up, and Life Tap comes right after a full Wrack — Wrack spends its
  mana when it starts, so when it ends the 5 seconds are over and your Spirit regenerates during the Life Taps — and only
  when the rest of the fight needs the mana (below 40%). About +1.2% on every race.
- The other four builds were tested the same way; their priorities were already the best a priority list can do.
- New condition for your own rules: **time since you last spent mana**.
- **Full buffs** preset: every raid buff and the best consumable of each kind, next to Default and Self-buffed.
- **Spells & damage** leaves out spells under 1% of the damage.
- Build editor: **Add to the sheet** next to Update, to keep the original and add the changed build as a second one.
- Adding Wrack (or any action) in the Simple list now adds just that action, without conditions left over from before.
- Talent trees show **arrows** from a talent to the one it unlocks.

## v160
- **Wrack Succubus: Wrack is the main filler now.** It channels Wrack whenever Corruption, Bane of Agony and Siphon Life all
  have at least 4 s left, and Shadow Bolt only fills the gaps (it no longer keeps Improved Shadow Bolt up on its own).
  With the stronger Wrack of the 3 November patch: about +5.9% (598.6 → 634.1, Undead), Wrack cast about 18 times a fight
  instead of 3.

## v159
- **Forever patch notes of 3 November** (the last before launch):
  - **Wrack** deals far more: 86 + 28.6% of your spell power every second (was 36 + 14.3%).
  - **Improved Drains** no longer raises Wrack (Drain Life and Drain Soul still).
  - **Shadow and Flame** gives +4 / 8 / 12 / 16 / 20% (was 2 to 10%).
  - **Salvation** is gone from the raid buffs (the Paladin spell was removed). Old settings codes with it still load.
- Destruction – Incinerate, Succubus gains about 7.4%, Wrack Succubus about 2.8%; the other builds do not change.

## v158
- A build's fourth headline number is now the **damage split** — how much of the damage is yours and how much your pet's
  (e.g. "You 77% · Pet 23%", with the pet's DPS under it). It replaces the time spent Life Tapping.

## v157
- **Racials by fight length** has a **Targets** choice: 1 (as before), 2 or 3. With 2 or 3 targets every build keeps its DoTs
  on every target and Bane of Havoc works as usual. Shipped for the default settings; "Redo with my settings" runs the chosen
  number of targets. At 3 targets Destro Incinerate Succubus catches up with Demo Pact Shadow Bolt.

## v156
- **Sim bar at the top**: Sim! stays in view while you scroll. While a run is on it shows the progress, about how long is
  left and the best DPS so far, and Sim! becomes **Stop** (the results go back to the run before). Afterwards: the last run's
  best build and whether it is still up to date with your settings.
- **Presets in one list**: the "Presets ▾" button opens every preset — click one to load it, ✕ deletes one of yours, and the
  bottom of the list saves your current settings under a name (Enter works too).
- **Restore all defaults** (next to "Your character and the fight"): every setting back to the default in two clicks.
- **Buffs and debuffs** are a compact grid of icon and name (lit when on); hover one for what it does. **Consumables** are one
  slot per group: click it and pick one.
- **A build's details** start with its headline numbers — DPS, threat per second, casts per minute and the time spent Life
  Tapping — and the rest sits in tabs: Overview, Damage, DoTs & timeline, Mana & health, Stats, Talents & rotation, Log.
- **Damage bars by school** (Shadow purple, Fire red), and a damage bar per spell in the details.
- **Talent trees** in their own colour.
- **Build editor**: Advanced (APL) has tabs — Priority list, Action groups, Variables.
- **Welcome tour**: a short look around the page on your first visit; "Tour" at the top starts it again.
- Steadier page: switching a build's tabs no longer shifts the build list's columns; "Settings changed" no longer makes the
  Sim bar or the results table bigger; switching the gear builder on no longer adds a line to the Stats box (a badge says it);
  saving, loading or deleting a preset no longer pushes the page — its message has a place of its own (hover it for the whole
  text).

## v155
- **Layout editor** (the Layout button at the top): drag the boxes of the page where you want them — Builds, Compare, Charts,
  Racials by fight length, Your character and the fight, the gear builder, the build editor, Import / output. One arrangement
  for wide screens (two columns) and one for narrower windows (one list); the page changes as you drag. Works with a mouse
  and on touch screens, has arrow buttons too, is kept in your browser, and "Back to the default layout" undoes it.
- **Wide screens**: the page grows up to 1880 px wide (was 1320). From about 2350 px (a 1440p screen) it splits by what
  things are for: on the left what the sim shows (the builds, Compare, Charts, Racials by fight length), on the right what
  you put in (your character and the fight, the gear builder, the build editor, Import / output) — the page fits on one
  screen. Narrower windows stack everything as before.
- **Your character and the fight** is one box with its title inside, like the builds. Side by side, its tabs box grows with
  what is in it (cheat mode) instead of scrolling inside, and opening a card no longer shifts the page sideways.
- **Build editor**: the talent trees, the quick sim, Simple and Advanced (APL) line up in one grid.
- **Build editor: Simple and Advanced (APL) side by side.** The priority shows twice, next to each other: as the simple list
  of actions and as APL lines ("cast Shadow Bolt if Shadow Trance time left > 0 s"). Every simple action has APL lines that
  check exactly what it does. Add a simple action and its APL lines appear; write an APL line that matches a simple action and
  it is added as that action. Edit any line: while it still matches its action it stays that action (with your numbers and
  extra conditions), otherwise it becomes an APL line of your own. New APL conditions: a DoT needs a recast, a DoT still
  pays off, the shortest DoT's time left, a spell's cast time, the execute %, talent points, a demon is out, the rest of the
  fight needs more mana, free mana is ready, and more.
- **Quick sim races**: a plain list with the DPS and the difference to the best race, no bars.
- Fixed: a build loaded into the editor (or saved from it) lost its extra conditions — Wrack Succubus's "only while the DoTs
  have 4 s left" among them.
- Fixed: the saved-presets row was wider than a phone screen.

## v154
- "By fight length" is now called **Racials by fight length**.

## v153
- **A tidier page**: the build list is now the first thing on the page, with Sim! and the stats used in its top row and quick
  setup and the table tools in one row above the table. Your stats, buffs and fight settings follow under "Your character and the
  fight", with your saved presets next to that heading; the gear builder, the build editor, import / export and By fight length
  come after them.
  The numbered steps strip at the top is gone. On a phone the build list fits the screen and its table scrolls sideways.
- **Trinkets** work in the fight: put them in the gear builder's trinket slots. Talisman of Ephemeral Power, Zandalarian Hero
  Charm, Talisman of Ascendance, The Black Book, Eye of Moam, Hazza'rah's Charm, Weakness Analyzer, the mana and damage trinkets
  and more (the full list is in "How it's calculated"). For each worn trinket you choose when it is used: with your other
  cooldowns, whenever it is ready, in the execute phase, or never; the custom cooldown timeline has a row for each.
- **Weapon enchants with an effect**: Revelation, Grand Sorcerer, Grand Arcanist and Insight work in the fight (gear builder
  → main hand → enchant). Revelation's trigger chance is a guess for now.
- **Cheat mode** (Fight & pets): make any spell always hit or always crit, your demon's attacks too, to try streaks of luck.
- **By fight length** (the last box on the page): every build and race at 60, 120, 180, 240 and 300 s, each with its % difference
  to the best race, to no race or to the same race at 180 s; the reference itself shows --.
- **APL** (the build editor's rules, groups and variables) is open by default, and any built-in action of a priority list
  can get a condition of its own ("only when …").
- **Wowhead talent links**: load a build's talents from a Wowhead Forever talent calculator link, or open a build there.
- **Gear builder**: finished — it sits under your stats and settings, folded until you switch it on. Its enchant list only has what a Warlock can use and the sim counts
  (other classes' Zul'Gurub enchants, resistances, movement and melee enchants are gone); trinkets that only have a use
  effect are in the list now. The item list was checked against the Wowhead Forever database again.
- **Dark Inspiration** (Shadow Priest, +15% Spirit) is in the raid buffs.
- **A smarter Life Tap** in every build: it taps only when the rest of the fight needs more mana than you have, and not
  while free mana is ready (Innervate, Mana Tide, a rune or mana potion, a mana trinket). The same as before with the
  default settings; with lots of mana coming in up to 5.9% more DPS (Demo Pact Shadow Bolt with max buffs).
- **Wrack Succubus** only channels Wrack while Corruption, Bane of Agony and Siphon Life all have at least 4 s left, and casts
  Shadow Bolt otherwise: +2.0%.
- **DPS bars** (the build list, the races in a build) now start at 0: a build 2% behind has a 2% shorter bar.
- A Soul Fire cast before the pull is worth about +0.6 to +0.9% for every build; choose it under Fight & pets → Pre-pull cast
  (it stays off by default).
- **Destro Incinerate Imp** was taken off the build list (the Succubus version does more). Five builds remain.
- A **Discord** button at the top.

## v152
- **Berserking (Troll)** lasts 15 s (was 10 s). Trolls gain about 0.2–0.3% DPS; the best race of each build does not change.

## v151
- **Racials (Forever patch notes):** Blood Fury (Orc) has a 2 minute cooldown again (was 3); Touch of the Grave (Undead) can happen
  again after 15 s (was 25 s). Orcs gain about 0.2–0.3% DPS, Undead about 0.5–0.6%. Undead is now the best race for four of the six
  builds, Orc for the two Demonology Pact builds.

## v150
- A **Twitch** button at the top of the page links to Xn's live stream (twitch.tv/ascalontv): come by with questions, or just to say hi.

## v149
- The default fight is **3 minutes** again (180 s ± 10%; was 2 minutes): fights will be longer than 2 minutes. Every build does
  about 1% less DPS in a longer fight, because the opening cooldowns and the first Bane of Doom count for less.

## v148
- **Racials (Forever patch notes):**
  - Human: Ruthless gives +1% crit (was 2%); The Human Spirit gives +10% Spirit (was 5%).
  - Orc: Savage (+1% crit) is gone; **Command** is back: your demon deals 5% more damage (spells, melee and the Demonic Brand bonus).
  - Humans lose about 0.6–1.1% DPS. Orcs gain a little with the Demonology Pact builds and lose a little with the others.

## v147
- **Aff Pact Shadow Bolt Succubus** was taken off the build list: Demo Pact Shadow Bolt Succubus does the same job. Six builds remain.
- **SM Ruin (classic)** is now called **SM Ruin**. Its build codes still work.

## v146
- **Demon melee can reach full hit:** the first 1% of your demon's melee hit no longer goes to waste, so with 17% spell hit
  (8% melee hit for her) the Succubus never misses. Succubus builds gain back about 0.1–0.4% DPS.

## v145
- **Demon hit (Forever):** your demon's spells still hit as often as yours, but its melee now gets 8/17 of your spell hit
  (17% spell hit → 8% melee hit). So the Succubus' melee misses a little more than before: with 17% hit she still misses 1%
  (the first 1% does not count against a level-63 boss). Succubus builds lose about 0.5–0.9% DPS; Imp builds are unchanged.

## v144
- Gear builder: clicking the Main Hand slot while another slot was open did nothing (the other slot stayed open). Fixed.
- **Your own rules in the priority list** (build editor → "Your own rules, groups and variables"): a rule casts a spell when
  your conditions hold — DoT or buff time left, cooldowns, fight time left or gone, boss health, mana, Soul Shards, Demonic
  Brand charges — combined with "all of", "any of" and "not". Groups put a list of actions in the priority as one;
  variables give a number or a condition a name. Build codes carry them.
- **Gear builder:**
  - the item list has filters (item level range, side, source: crafted, quest, vendor, drop, PvP, or a raid), favourites (★)
    and a compare button (⇄) on every row, and warnings (a unique item already worn, the other side's item, a two-hander that
    would switch off your off-hand item);
  - **gear sets** with names: save what you wear, load it again;
  - **best combination**: tries your favourites and the bag items of a gear code (the addon's "Bags too") in every slot and
    shows the best five, simulated for the build under "Value for" (all combinations when there are few, else one slot at a
    time); lock the slots you want to keep.
- **Results:** "Set as reference" keeps a run: every row then shows its change against it. The spell table has the average
  hit. The fight timeline can show your mana, one row per spell and the global cooldown after each cast.
- **Stat weights:** choose which ones are computed (Spell Penetration, Spirit and MP5 can be added), and a precision (more runs
  on new fights until every weight is known to ± that much spell power). "Copy as Pawn scale" in a build's details.
- **Raid buffs:** the Atiesh auras of a Warlock, a Mage or a Druid in your party, and Blood Pact from another Warlock's Imp.
  Innervate and Power Infusion take a count (several Druids / Priests).

## v143
- **Gear builder: the item list is here.** Every item a Warlock can wear that has at least one stat the sim uses (spell
  power, Shadow or Fire power, hit, crit, haste, Spell Pierce, Spell Penetration, Intellect, Spirit, MP5): 2,042 items from the
  Wowhead Forever database, with their icons. Pieces of other classes' item sets are left out. Click a slot and the items for it are listed best first for the build chosen under
  "Value for", with item level, required level, stats and their worth in spell power; type a name to narrow the list.
  Hit, crit and haste ratings are turned into % the way the sim counts them (10 hit = 1%, 14 crit = 1%, 10 haste = 1%).
- **Every enchant** (197: Enchanting, plus arcanums, armor kits, shoulder enchants and other item enhancements), listed under the
  items of each slot that takes one, best first; enchants for two-handed weapons only show while a two-handed weapon is in the main hand. The
  neck, the belt and the held off-hand item take enchants now too (Forever has enchants for them). Items and enchants that are not on Wowhead yet: type them in, or load a gear
  code from the in-game addon, as before. The gear builder is still under construction.
- **Spell Penetration** is a stat of its own (Stats panel and gear builder): it lowers the boss's resistance, but never
  below 0, so it only helps while something is still resisted (at the default settings: before Curse of the Elements is
  up). Spell Pierce is a different stat that goes below 0.

## v142
- **Amplify Curse** now raises the whole Bane of Agony: every tick of the Bane of Agony it is used with is multiplied by
  1.5 after everything else (talents, auras, curse, crit). Before, only the base value was raised, not the spell power
  part. The four builds with Amplify Curse gain: Destruction – Incinerate, Succubus +0.4% (658.0), Destruction – Incinerate,
  Imp +0.4% (630.8), SM Ruin (classic) +0.6% (630.5), Wrack Succubus +1.0% (578.2). The others do not use it.

## v141
- **Demons crit with your spell crit.** Every demon attack, the Succubus' melee too, now crits with your spell crit (minus
  the usual 4.8% for melee against a level-63 boss). Her own 7.52% melee crit is gone. So Agility does nothing any more:
  **Grace of Air Totem and Scroll of Agility IV are gone** from the raid buffs, and so are the Agility box on the gear sheet
  and the Agility and melee crit lines in the stats. Ruthless and Savage raise your demon's crit through your spell crit.
  Succubus builds gain a little (Destruction – Incinerate, Succubus +0.25%, 655.4; the others below 0.05%); Imp builds do
  not change. Old settings codes and saved gear sets with Agility still load (the Agility is ignored).
- **Demonic Brand 2/3 or 3/3?** Checked for every build with 3/3 (default settings with every race, hit-capped gear, 60 s and
  300 s fights): 2/3 is never better. The freed point has to stay in the lower rows of Demonology (the tree's point
  rules), and nothing there adds damage. The third point is worth 1.4 to 1.7% for Demonology – Pact, Succubus, Shadow Bolt,
  1.8 to 2.0% for Affliction/Demonology – Pact, Succubus, Shadow Bolt, and at most 0.1% for the Fire Imp build (nothing
  with hit-capped gear). All builds keep 3/3.

## v140
- The in-game addon link at the top of the page now goes to its download page; its GitHub page is linked next to it.

## v139
- **Range talents.** Destructive Reach now lengthens only your Destruction spells, Grim Reach only your Affliction spells
  (the Forever patch of 16 October), so no spell gets both. Range changes no damage here: the boss is always in range.

## v138
- **Forever patch of 16 October.** The sim follows the new game patch:
  - **Shadow Mastery** now gives 2 / 4 / 6 / 8 / 10% Shadow damage (was 1 to 5%).
  - **Malediction is gone.** Grim Reach takes its place in the tree; it only adds range, so it changes no damage.
  - **Human: Ruthless**, +2% crit with any weapon (was Sword Specialization, only with a sword). The "Sword equipped" box
    is gone. **Orc: Savage**, +1% crit. Both also raise the melee crit your Succubus gets from you.
    **Blood Fury** has a 3 minute cooldown (was 2).
  - **Gnome: Eureka!** is now an 8 second buff: every damaging spell that finishes while it is up deals 10% more and costs
    10% less. A cast still going when the 8 seconds end gets nothing; a drain's ticks count only while it lasts. DoTs get
    nothing, as before.
  - **Undead: Touch of the Grave** has a 30% chance (was 10%), then 25 seconds before it can happen again. Nothing raises
    its damage any more: no curse, no Improved Shadow Bolt, no aura, no Power Infusion.
  - **Windfury Totem and Flametongue Totem** only work for players now, so they no longer help your demon: both are gone
    from the raid buffs, and so is **Tranquil Air Totem** (every Paladin has Salvation now). **Blessing of Salvation** is now
    **Salvation**. Moonkin Form's aura is spell crit only, raid-wide (no change for a Warlock).
- **Builds that had Malediction points** (searched point by point, where each gains the most; then every build was
  searched again under the new rules):
  - Affliction/Demonology – Pact, Succubus, Shadow Bolt: the Affliction side shrinks to Suppression, Improved Corruption and
    Improved Life Tap; the points go to Improved Shadow Bolt 5/5 and Ruin (now 8/31/12).
  - Destruction – Incinerate, Succubus: +1 Amplify Curse, +4 Unholy Power (now 14/4/33).
  - SM Ruin (classic): +2 Improved Corruption, +1 Amplify Curse, +2 Improved Bane of Agony.
  - Wrack Succubus: +2 Improved Life Tap, Amplify Curse, Ruin 5/5 and Agonizing Flames 3/3 (which also raises its Shadow
    Bolts) instead of Improved Drains (now 33/0/18).
- **What it does to the numbers.** The order of the builds is the same. SM Ruin gains 2.8% and Wrack Succubus 8.5% (Shadow
  Mastery and the new talents); Aff Pact Shadow Bolt is level with before; the others move by less than 1%. Orc rows gain from Savage; Undead rows lose a little.
- **Racial cooldowns:** measured again for Eureka!, Blood Fury and Berserking at every moment of the fight. Using them
  when the first Bane of Doom explodes (the default) is still as good as any other time, so nothing changed there.
- **Your old builds still load.** A build code or saved build with Malediction points moves them to Grim Reach as far as
  they fit (it has 2 ranks). A saved build that then needs points spent, or breaks a row rule, is kept in the build
  editor's list as "needs fixing": open it there, spend the points and save it. Old settings codes with the removed totems
  or the old Sword box load as before.

## v137
- **Gear builder: an item's worth.** Every item and enchant shows what it is worth in spell power for a build you pick
  ("Value for"), worked out from that build's stat weights. So does the item you are typing in, while you type.
- **Gear builder: compare with what I wear.** Type an item into a slot and press the button: the best builds on the sheet
  are simulated with what you wear now and with the new item, on the same fights, and you see the DPS change for each.
- **Gear builder: enchants.** Head, shoulder, back, chest, wrist, hands, legs, feet and main hand take an enchant. It counts
  while the slot holds an item.
- **Gear codes.** A gear code (it starts with WFG1:) holds everything you wear. The in-game addon can make one from your
  character; paste it into the gear builder (or the Input / output box) and every slot is filled. "Make gear code" makes
  one of what you have in the builder.
- **Talent marks.** In every talent tree, a small mark shows talents that are not simulated (✕), only partly (½), or only
  with a setting (if). Hover for why.
- **What each talent point is worth.** "Value of each point" in the build editor simulates the build once more for every
  talent, with one point fewer there, and lists what each last point adds.
- **What each raid buff is worth.** A new chart in the Charts card: for one build, what you lose without each raid buff
  and boss debuff you have on, and what you would gain with each one you have off.

## v136
- **Gear builder (under construction).** At the very bottom of the page there is now a character window with every
  gear slot. Click a slot to put an item in. Switch on "Use this gear for my stats" and the Stats panel starts from a
  naked character and adds up your items; whatever you type in the Stats panel is added on top. Switched off, the Stats
  panel keeps its numbers and works as before.
- The item list is still empty: it will be filled from the Wowhead Forever database once there is enough data there.
  Until then you type in each item's stats yourself. Only the stats count for now; "Use:" and "Chance on hit:" effects
  are not simulated yet. Your items are kept in your browser, and settings codes and share links carry them while the
  builder is switched on.

## v135
- The sim has a logo: the results table, with a Shadow Bolt as the number-one row. It is next to the title at the top of
  the page and the icon in the browser tab.

## v134
- The links at the top of the page now include the in-game addon, Xn's Warlock Sim: the sim inside the game, with your
  own character.

## v133
- Fixed: a damaged or cut-off share link showed its message on the page but also left an error in the browser's
  console. The message stays; the console stays clean.

## v132
- **Share link.** A button above the results copies one link that opens the sim with your settings loaded. "Share this
  build" in a build's details makes a link that also opens that build: a build on the sheet opens its row, your own
  build opens in the build editor with a quick sim (it is not added to the other person's sheet).
- Links are short: they carry only what differs from the default settings.
- **Copy results.** Copies the results table as text that reads well in a chat such as Discord — a title line with your
  gear and fight, the builds in a fixed-width table, and a share link underneath.
- If the page is not allowed to copy by itself, the text is shown selected so you can press Ctrl+C.

## v131
- New card **Charts**, below Compare two builds, with two charts. Each point is a real simulation with your current
  settings, and the same fights are used at every point, so the lines are smooth.
- **DPS by a stat:** how a build's damage grows as one stat on your gear goes up — spell power, hit, crit, haste,
  Intellect, Spirit or Spell Pierce. You can see where a stat stops helping (hit at each build's cap) and read the DPS
  per point at your own value.
- **DPS by fight length:** every build from 30 seconds to 5 minutes, showing which one is ahead in short and in long
  fights.
- Draw every build on the sheet or just one. Hover the chart for the exact values; a table of all values is below it.

## v130
- **Show the maths.** In a build's details, click any row of the Spells table to see how that damage is calculated,
  step by step, with your own stats and settings: spell power, base value, the talents that add up, the auras that
  multiply, what the boss's debuffs add, the crit, and the cast time, mana and miss chance.
- It works for every source: your spells and DoTs, the Imp's Firebolt, the Succubus' Lash of Pain and her melee swing
  with its full attack table, Demonic Brand, the totem hits, Touch of the Grave, explosives and Life Tap.
- No result changes: it only shows the numbers the sim already uses.

## v129
- The page header has a new link, **How it's calculated**, next to the GitHub link. It opens the rule book with every
  formula and what each talent, spell, pet, racial, buff and consumable does in the sim.

## v128
- The Succubus' melee range is now in the sim's data: 5 yards, the same as Lash of Pain. It is listed for reference
  (the sim never checks range), so no result changes.

## v127
- New: **[How the sim calculates](MECHANICS.md)**, the full rule book. It has the exact formula behind every number, what
  each talent, spell, pet, racial, raid buff, boss debuff, consumable and priority action does in the sim, worked
  examples you can follow step by step, and a list of what is assumed or left out. It is linked from the README.
- Its tables and worked examples are written from the sim's own data, so they always match the version they ship with.
- Nothing in the sim itself changed: every result is the same.

## v126
- Input / output: the **Make build code** button now sits right next to **Make settings code**; the list of builds to
  pick from comes after the two buttons. Nothing else changed.

## v125
- **Molten Skin** and **Soul Link** also reduce what the **Demonic Rune** and the **Goblin Sapper Charge** cost you in
  health, by the same amount as for Hellfire: 2% per Molten Skin point, 30% with Soul Link while a demon is out, 37%
  with both. A rune then costs 504 health instead of 800, a Sapper 315 instead of 500 on average.
- Life Tap is not reduced: it still costs 430 health.
- No DPS number changes: with a Demonic Rune ticked, the three builds with Soul Link just lose less health.

## v124
- **Molten Skin** and **Soul Link** now reduce the damage Hellfire does to you: Molten Skin by 2% per point, Soul Link by
  30% while a demon is out (not after Demonic Sacrifice). Together they multiply: 37% less with both.
- With less damage to yourself, a build that uses Hellfire can keep channelling longer on the same healing.
- No build on the sheet uses Hellfire, so the default results are unchanged.

## v123
- **Windfury Totem and Flametongue Totem no longer stack**, and neither stacks with Grace of Air Totem: only one of the
  three can be on. Ticking one unticks the other two.
- Tranquil Air Totem is as before: not together with Windfury or Grace of Air. It can still be on with Flametongue.
- The **Max** buffs & consumables setup now takes Windfury Totem alone. For a Succubus it is worth as much as Flametongue
  Totem or more, depending on the build.
- A saved setup or settings code with more than one of these totems on loads with the first of them: Windfury, then
  Flametongue, then Grace of Air.
- Default results are unchanged (all three totems are off by default).

## v122
- **Destro Incinerate Imp** casts Curse of the Elements earlier: right after Immolate instead of after Conflagrate. A boss
  resists part of your damage until the curse is on it, so fewer of your hits are affected. Worth about 0.2% for that build;
  the other builds are unchanged.

## v121
- Flametongue Totem has its icon.

## v120
- New raid buff: **Flametongue Totem** (off by default). Pets with a melee attack — Succubus, Felhunter, Voidwalker — deal 27
  extra Fire damage on every hit (the totem's damage depends on attack speed; theirs is 2.0 s). The extra hit can miss and
  crit like the pet's spells and does not use up a Demonic Brand charge.
- It **stacks with Windfury Totem**, and Windfury's extra attacks trigger it too. Flametongue alone is worth about 2.1–2.7%
  for Succubus builds, both totems together about 4.6–5.9%.
- The **Max** buffs & consumables setup now includes it.
- Shorter descriptions for the two totems, so the Buffs & debuffs tab still fits without a scroll bar.

## v119
- New option: **Precast** (Fight & pets → Fight). Pick the spell you start with — Shadow Bolt, Immolate, Incinerate, Searing
  Pain, Soul Fire or Corruption. A precast is started before the pull so that it finishes as the fight timer starts: it lands
  at second 0, its cast time costs no fight time, its mana is already spent and its cooldown starts at second 0.
- Off by default, so the default results are unchanged. A Soul Fire precast is worth about 1.0–1.3%, the other spells
  0.3–1.0% depending on the build.
- A build that cannot precast the chosen spell (Incinerate without the talent, Corruption made instant by talents) starts
  the fight as usual; its details say so.
- Your cooldowns are not used for the precast: they follow "Pop cooldowns" from the first cast of the fight on.

## v118
- The Buffs & debuffs tab fits its card again without a scroll bar. The two notes at its bottom moved into the hover text of
  the "Boss debuffs" heading.

## v117
- Windfury Totem, Grace of Air Totem and Tranquil Air Totem are one totem type: only one of the three can be on.
- Tranquil Air Totem and Blessing of Salvation do not stack their threat reduction.
- Grace of Air Totem gives 89 Agility (was 77).
- Windfury Totem has its icon.

## v116
- New raid buff: **Windfury Totem** (off by default). Pets with a melee attack — Succubus, Felhunter, Voidwalker — get a 20%
  chance on every hit of one extra attack with 246 extra attack power. The extra attack uses up a Demonic Brand charge like
  any other pet attack. Worth about 2–3% for Succubus builds.
- Windfury Totem and Grace of Air Totem do not stack: ticking one unticks the other.

## v115
- **Improved Shadow Bolt**: a Shadow Bolt crit now always applies it. Before, the debuff rolled a second hit check and could
  miss. Builds with the talent gain up to 0.3% at the default hit chance; nothing changes at the hit cap.

## v114
- **Demo Pact Shadow Bolt Imp** was taken off the build list. Seven builds remain; their numbers did not change.

## v113
- Blessing of Salvation and Tranquil Air Totem have their icons.

## v112
- Cooldown timeline: a placed use can follow the **execute phase** or the **first Bane of Doom explosion** instead of a fixed
  second (select the block, then "At execute" / "At the Doom explosion"). New rows for **Amplify Curse** and the **pet swap**.

## v111
- **Health:** Life Tap costs 430 health, Hellfire burns you too, a Demonic Rune costs 800. New setting in Fight & pets:
  "Healing you receive" — healed for X every Y seconds (default 1000 every 10 s). Drain Life, Siphon Life, Death Coil and
  Touch of the Grave give health back. Without enough health a Life Tap has to wait.
- **Voidwalker and Felhunter sacrifice** (2% mana / 3% health every 4 s) can be picked in the build editor.
- **Threat:** threat per second in a build's details and in compare; Searing Pain counts double (less with Demonic Brand),
  Suppression reduces it; new raid buffs Blessing of Salvation (−30%) and Tranquil Air Totem (−20%).

## v110
- Wrack's +10% now also applies to Siphon Life and Bane of Doom.
- Grace of Air Totem and the Scroll of Agility no longer stack (only the bigger one counts).
- Bosses have level resistance (+24), and Curse of the Elements removes it: only hits before the curse is up can be partly resisted.
- Soul shards never run out.

## v109
- 5-second rule: Spirit does not regenerate mana while you channel (Drain Life, Wrack, Hellfire, Rain of Fire). It does
  right after the channel if you then Life Tap, because the 5 seconds count from the start of the channel.

## v108
- **Rank for your race**: a race picker above the results ranks the builds for the race you play instead of each build's
  best race.
- **Fight & pets is shorter**: boss armor and resistances, run settings and pet scaling are under "Advanced".
- **Slimmer top strip**: spell power, hit, crit, fight length and Sim!. "Add this run" is now in the batch-compare card.
- New visitors see three short steps under the title until their first Sim!.

## v107
- **Presets moved to the top bar**, next to the quick-setup switches, and replace the gear sets (one way to save and load a
  setup instead of two). Gear sets you saved before are still in the list as "Your gear sets (gear only)".
- **"Share settings" is now "Input / output: settings and builds"**: one box that makes and loads both settings codes and
  build codes.
- **Compare two builds** shows more: a one-line verdict (how big the gap is and whether it is clear or too close to call,
  and where it comes from), DPS from you / the pet / procs, crit and miss rates, and where each build spends its time.

## v106
- **5-second rule**: Spirit now regenerates mana while you have spent none for 5 seconds (8 + Spirit / 4 mana every 2
  seconds). A cast-time spell counts from the end of its cast, an instant or a channel from its start. Life Tap does not
  restart the 5 seconds. MP5 ticks all the time, as before.
- For normal fights this changes little (at most 0.2% on the default sheet; Wrack gains the most). It matters with long
  movement phases and long channels. A build's details show the mana gained this way.

## v105
- The bar under each DPS number now runs from 20% behind the best build (empty) to the best build (full); it was 10%, which
  made small gaps look large.

## v104
- Tidied the texts on the page: no more internal reference codes (like "A58") in gear set names, tooltips or the footnote.
- Each build's details now have a short "About this build" description instead of the old research notes.
- The "Default" preset is named after the buffs and debuffs that really are the defaults.

## v103
- Quick setup: hit-capped gear is now 1000 SP / 17% hit (was 800 SP / 16%), and "Max" uses the Major Spellblasting Potion
  instead of the Major Mana Potion.

## v102
- **Eight builds instead of thirteen**: Aff Pact Fire Imp, Demo Pact Fire Succubus, Aff Pact Drain Life Succubus, Aff Shadow Bolt
  Succubus and DS Ruin are off the sheet. The other builds' numbers are unchanged.
- **Quick setup** above the settings: Gear (Default | Hit-capped: 800 SP / 16% hit / 20% crit) and Buffs & consumables
  (Default | Max). Each switch changes only its own part, so you can combine them. Also in the Presets list.
- **Rank arrows**: after you change settings and sim again, every build shows how many places it moved up or down.
- **Quick sim** now has its own panel next to the talent trees: a big DPS number, every race with a bar, and the damage
  breakdown per spell (click a race to see its breakdown).
- **Compare two builds** is rebuilt: pick a build and a race per side; numbers, stats, damage per source, uptimes, races,
  talents, priority and DPS spread side by side.
- DPS numbers in the results table are bigger and coloured.
- Elixir of the Owl and Elixir of Sages no longer stack their 2% crit (their Intellect and Spirit still both count).
- "Sword equipped (Human)" is only shown while the race is set to Human.

## v101
- The early Life Tap settings were searched again with the corrected Soul Fire cooldown. They hold; only Demo Pact Fire
  Succubus moves (80% / 60 s → 70% / 45 s, +0.2%).

## v100
- **Touch of the Grave (Undead) now scales with Shadow damage %**: Improved Shadow Bolt and Curse of the Elements on the
  target, Demonic Sacrifice (Imp), Master Demonologist (Succubus), Soul Link, Shadow and Flame, Power Infusion. It still
  scales with Stamina and not with spell power. Undead rows gain 0.2% to 0.8%; Undead is now the best race for 12 of
  the 13 builds.

## v99
- Fixed: **Soul Fire's cooldown now starts when the cast finishes**, not when it begins. In the execute phase that means
  fewer Soul Fires; the five builds that use it lose 0.35% to 0.73% (Demo Pact Fire Imp 725.6 → 722.4).

## v98
- New priority action with a box you fill in: **Wrack when the shortest DoT has more than _ s left** (default 6 s). It
  checks the DoTs your priority list keeps up (Corruption, Immolate, Siphon Life, Bane of Agony — not Bane of Doom); when
  the shortest one has less time left, the list moves on to the filler you put below it (Shadow Bolt, Drain Life, …).

## v97
- **Every built-in build now taps early**: "Life Tap when mana is below _% and more than _ s remain" sits right above
  the filler, with the best setting found for each build (for example 80% / 45 s on the Demo Pact builds, 60% / 10 s on
  Demo Pact Shadow Bolt Imp). Gains: +0.1% to +1.4%.
- Why it works: the number of Life Taps stays the same, but they move out of the execute phase and stop cutting in
  front of DoT refreshes and Soul Fire.
- New top numbers: Demo Pact Fire Imp 725.6, Demo Pact Shadow Bolt Succubus 710.9, Aff Pact Shadow Bolt Succubus 692.7.

## v96
- New priority action with two boxes you fill in: **Life Tap when mana is below _% and more than _ s remain** (default
  40% / 25 s). The automatic Life Tap when you cannot afford the next spell stays. Build codes carry your numbers.

## v95
- Links at the top of the page: this sim's GitHub, the 3D practice sim **Forever Warlocking** and its GitHub.

## v94
- Fixed: a **build code** (WFB1:…) pasted into the settings-code box was refused. Both code boxes now accept both kinds
  and load the code where it belongs; the buttons say which is which.

## v93
- New spells: **Hellfire** and **Rain of Fire**. Both hit every target of the fight (Fight & pets → Targets) and can be
  picked as the filler in the build editor. Their ticks can crit (Hellfire crits in Forever, unlike Classic). Hellfire's
  damage to yourself is not counted.
- As a filler Hellfire only pays off on 3 targets (and for a few builds on 2); Rain of Fire almost never. No built-in
  build uses them.
- The sim now also runs at **https://xnwlk.github.io/WarlockSIM/**.

## v92
- Data: every spell now carries its **range** (also the pet spells and the Engineering explosives), and Destructive Reach
  raises it in the spell table. No effect on the simulated numbers — the boss is always in range.

## v91
- New priority action: **Searing Pain in the execute phase only to trigger Decimation** — one Searing Pain right before
  each Soul Fire, your normal filler otherwise. For Drain Life, Wrack and Incinerate fillers, which do not trigger
  Decimation themselves. (The older "Searing Pain in the execute phase" keeps using Searing Pain as the execute filler.)

## v90
- New priority action: **Conflagrate only when Immolate is about to expire** (≤ 3 s left). Worth +3–4% on builds without
  Shadow and Flame, where Conflagrate consumes Immolate; with Shadow and Flame 5/5 keep Conflagrate on cooldown.

## v89
- **DoTs are dynamic** (Forever, unlike Classic): every tick, including the Bane of Doom explosion, uses the spell power you
  have at that moment — so Blood Fury and the Spellblasting potion now buff a Doom that explodes while they are up.
  Only Orc numbers change with the default settings (about +0.1%).

## v88
- Cooldown timeline: the **racial row** now shows one race at a time (Orc / Troll / Gnome buttons) with that racial's real
  duration and cooldown. The "=" button keeps one set of times for all three races; click it to give each race its own.

## v87
- Cooldown timeline rows reordered: racial, Power Infusion, Spellblasting, mana potions, rune, then the Engineering items.

## v86
- Cooldown timeline: **every cooldown always has a row with its own checkbox** — the same switch as in the Buffs &
  debuffs / Consumables tabs, so you can turn potions, runes, explosives and Power Infusion on and off right there.
  Switched-off rows are greyed. Each potion and explosive keeps its own placed times.

## v85
- **Custom cooldown timeline**: "Pop cooldowns → custom timeline" (Fight & pets) lets you place every use of your racial
  cooldown, potion, Power Infusion, rune and explosives on a timeline of the fight. Click a lane to place, drag to move,
  click a block to edit or remove. Anything you do not place is used automatically as before.

## v84
- The right settings panel now always has the **same height as the Stats panel**: switching tabs no longer shifts the
  page, and every tab fits without scrolling (more compact Consumables and Fight & pets layouts).
- Elixir of the Sages removed (Elixir of Sages stays).

## v83
- Consumables removed: Flask of Distilled Wisdom, Elixir of Greater Intellect, Elixir of Cunning, Elixir of Greater Spirit, Brilliant Mana Oil.

## v82
- **Boss armor and resistances** moved from Buffs & debuffs to the Fight & pets tab (always shown).

## v81
- The separate **Eureka! pop** setting is gone: Eureka! no longer affects DoTs, so it simply follows the Pop cooldowns setting.
- **Fight & pets**: the run settings and pet scaling are always shown (no "Advanced" fold).

## v80
- **Pop cooldowns** setting: pop your potion, racial cooldown and Power Infusion on the pull, when the first Bane of Doom
  explodes (default) or in the execute phase.
- **Major Spellblasting Potion** is now +47 spell damage (was 40).
- Consumables: only the biggest version of each is listed (removed Arcane / Minor Arcane Elixir, Mageblood Elixir,
  Sagefish Delight, Wizard Oil).

## v79
- **Spellstone / Firestone and weapon oils now stack** (found in game: they are not exclusive). Tick an oil in the
  Consumables tab and the stone stays on. Brilliant Wizard Oil on top is worth about +4%.

## v78
- **Light / dark button** next to the title. Auto (the default) follows your system as before.

## v77
- Talents you haven't picked now show how many points they can take (0/5, 0/3, …).

## v76
- **SM Ruin** now 30/0/21 (−3 Improved Corruption, +3 Cataclysm), **DS Ruin** −2 Improved Corruption +2 Improved Life Tap,
  **Wrack Succubus** keeps Improved Shadow Bolt up with Shadow Bolt: +0.7%, +1.2%, +4.1%.

## v75
- The race button is now a **"+4 races" pill**, and a **Show all races** switch above the table opens every build's races.
- Default fight length is now **2 minutes** (was 3); all builds were re-checked for it. Demo Pact Shadow Bolt Imp,
  Aff Pact Drain Life and Aff Shadow Bolt Succubus now switch to **Searing Pain in the execute phase** (+0.5 … +1.6%).

## v74
- **Shadow Bolt Rank 2 removed** (gutted in Forever): the Rank 2 filler and both Rank 2 priority actions are gone. Old build
  codes still load — Rank 2 becomes the normal Shadow Bolt; the "below 740 mana" action is dropped.

## v73
- Eureka! is now popped **before a long cast** by default (was: timed with Bane of Doom, which no longer gains from it).

## v72
- **Eureka! (Gnome)** follows the Forever patch: its +10% no longer applies to DoT ticks; direct hits and channel ticks
  (Drain Life, Drain Soul, Wrack) still get it. Gnome builds −0.3 … −0.8%.

## v71
- **Faster runs**: a full Sim! takes about 40% less time on a many-core PC (uses every CPU thread now) and ~20% less on
  any PC. The numbers are exactly the same as before.

## v70
- **Pushback**: new "Take a hit every (s)" option and a "Taking damage" preset in Fight & pets. Hits push casts back
  (1.0 / 0.8 / 0.6 / 0.4 / 0.2 s, then 0.2 s) and cut channels by 25%.
- **Intensity**, **Fel Concentration** and the new Paladin raid buff **Concentration Aura** give a chance to ignore it.
- Real icons for Grace of Air Totem and Scroll of Agility IV.

## v69
- **Wrack DS replaced by Wrack Succubus** (40/0/11): Succubus out instead of the Imp sacrifice, Bane of Agony only,
  Improved Bane of Agony, Improved Drains, Bane and Ruin. 499.9 DPS (Human), +7.7% over Wrack DS.

## v67
- **Loads instantly**: the default results come with the page (was ~2.5 min of simulating on a first visit).
- **Runs use all your CPU cores** (Web Workers): about 2–4× faster, and the page stays responsive.

## v66
- **Demonic Brand goes up early** (0–1.5 s) in the Fire builds and Demo Pact SB Imp (+0.03 … +0.16%).

## v65
- **Succubus melee crit now uses your melee crit (Agility)**, not your spell crit: Succubus builds −0.9 … −1.1%.
- New raid buffs: **Grace of Air Totem** (off) and **Scroll of Agility IV** (on); Agility and Melee crit rows in the stats.

## v64
- Spells & damage: Death Coil is shown last.

## v63
- Every build now finishes the fight with **Death Coil** (+0.13 … +0.50%).

## v62
- **Death Coil**: on cooldown, or as the **finisher** (the last spell before the boss dies).
- **Shadow Bolt Rank 2 below 740 mana** and **Rank 2 to keep ISB up** as priority actions.

## v61
- **Fight timeline** (build editor → super advanced): drag spells onto a timeline to cast them at exact times; the
  priority still fills the gaps, recasts misses and takes over after the end.

## v60
- **Faerie Fire and Curse of Recklessness don't stack** (like Sunder / Expose): Faerie Fire on by default, Curse of
  Recklessness off. Ticking one debuff of a pair unticks the other.

## v59
- New priority action **Conflagrate for Shadow and Flame**: Conflagrate only to keep the Shadow buff up (twin of the
  Shadowburn one).

## v58
- **All builds shown by default**; the cut-off applies instantly without a rerun.
- **Pin button** on every row: pinned builds stay visible when a cut-off is set.

## v57
- **Pinned reference builds**, always shown: **SM Ruin (classic)**, **DS Ruin (classic)** and **Wrack DS**, each with its
  best priority. SM Ruin is now the best Affliction build.

## v56
- New priority action **Shadow Bolt (max rank) to keep ISB up**: Shadow Bolt until Improved Shadow Bolt is up, then back
  to the filler (for Fire builds with Shadow DoTs). Works, but loses 6–8% in the Destruction builds.

## v55
- **Life Tap while moving** (Fight & pets → Encounter): with movement on, idle time while moving becomes Life Taps.

## v54
- Talents re-checked with the new raid-buff defaults: four builds move points from mana talents into damage
  (Improved Shadow Bolt, Suppression, Malevolence, Improved Corruption).

## v53
- Built-in presets: **Default**, **Self-buffed** (no raid buffs, the old defaults) and **Full raid buffs + consumables**.

## v52
- **Raid buffs on by default**: Arcane Intellect, Mark of the Wild, Fortitude, Divine Spirit, Kings, Wisdom, Moonkin
  aura, plus Curse of Recklessness and Judgement of Wisdom on the boss.

## v51
- Nightfall procs always use the **max-rank Shadow Bolt**, even with a Rank 2 filler; action renamed to match.

## v50
- **Shadow Bolt Rank 2** as a filler option.
- The editor's action list is grouped (Curses & DoTs, Multi-target, Cooldowns & procs, Pet & mana, Fillers).

## v49
- Priority action **Bane of Agony only** (never Bane of Doom).

## v48
- Adding or editing a build only simulates that build; a full rerun only after a settings change.

## v47
- Improved Shadow Bolt needs its own hit roll after a Shadow Bolt crit.

## v46
- **End-of-fight DoT check**: DoTs near the end are only recast if they still pay off (option, on by default).
- Details card "DoTs at the end of the fight".

## v45
- Wording of the documentation and tooltips (no value changes).

## v44
- Hit cap 100% (17% usable hit).

## v43
- Disclaimer under the title removed.

## v42
- "Spells & damage" column: fixed-width layout, Bane of Doom / Agony in one split icon.

## v41
- **Spells & damage** column (priority icons with damage share bars), DPS bars, new details layout.

## v40
- Out-of-date results banner, one row per build (other races under ▸), **compare two builds**, **DoT chart**,
  execute-phase DPS, **gear sets**, **quick sim** and drag-and-drop priority in the editor, stat weights as spell-power
  equivalents, "Add this run to compare", Advanced sections.

## v39
- Talent damage bonuses of the same type add up, auras multiply; Improved Sayaad only raises Lash of Pain's base damage.

## v38
- Trainer spell ranks by default + **AQ20 book ranks** option; spell damage from the in-game values.
- Succubus melee with glancing blows and crit suppression; Eureka! capped at 15 s; Soul Link on Demonic Brand.

## v37
- Two-target fixes: the encounter preset stays selected, Bane of Havoc shown in the rotation.

## v36
- **Partial resists** and boss resistances, **travel time**, Curse of the Elements and Improved Shadow Bolt on extra
  targets; default Stamina 160 / MP5 0.

## v35
- **Eureka!** as a live +10% aura with pop-timing options; **Judgement of Wisdom** debuff.

## v34
- Default gear Int 148 / Spirit 54.

## v33
- The no-race baseline is hidden in the "Best race" view.

## v32
- **Mid-fight pet swap** at execute (sacrifice, Fel Domination, summon) and "Searing Pain in the execute phase".

## v31
- **Boss health lane** in the timeline (execute phase marked).

## v30
- Run button renamed **Sim!**.

## v29
- The Succubus's melee inherits your spell crit.

## v28
- Pet scaling measured in Forever (10% of your spell power, 1 AP per 6 SP); Demonic Knowledge now also buffs the pet.

## v27
- Beta changes: Eureka! mana −10%, Touch of the Grave on DoT casts, Wizard Oil 24; two builds retuned.

## v26
- "Best Demonology / Destruction" tags (the best build of every tree is always shown); narrower page.

## v25
- **No-race baseline** ("vs no race" column), best Affliction build always shown; renamed to Xn's Forever Warlock Sim.

## v24
- **Multi-DoT** on up to 3 targets.

## v23
- Wider page; priority icons no longer overlap the DPS.

## v22
- Amplify Curse fixed; option "Shadowburn only to keep Shadow and Flame up"; Soul Fire during Decimation in two builds.

## v21
- Drain Life build added; Spell Pierce marker in the rotation log.

## v20
- Talent reset buttons in the build editor.

## v19
- **Reset to defaults** for the Stats panel.

## v18
- **Build editor** with build codes, **presets**, **encounter options** (latency, movement, second target), mana
  summary, "pin as reference".

## v17
- **Reset to defaults** for buffs, consumables and fight settings.

## v16
- Succubus melee with Season of Discovery values; only builds within 10% of the best are shown.

## v15
- Pet spell power fixed (15% instead of 100%); new build list led by Succubus builds.

## v14
- DPET column, buff & debuff uptimes, **cast timeline**, DPS histogram and error margin, **share settings code**,
  **batch compare**, Engineering explosives.

## v13
- Settings split into a Stats panel and tabs; default gear 500 SP.

## v12
- One stats tab, smaller build list, consumable icon fixes, Minor Arcane Elixir.

## v11
- **Consumables** (flasks, elixirs, food, oils, potions, runes) and a total-stats view.

## v10
- Talent point audit (four builds improved); fights vary ±10% in length.

## v9
- Buff and debuff icons with tooltips; technical documentation.

## v8
- **Raid buffs and boss debuffs** (12 buffs, 5 debuffs, boss armor).

## v7
- **Hover tooltips** for talents, spells and racials; Spell Pierce weight column.

## v6
- **Talent trees** in the details, pet-scaling settings, default crit 10%.

## v5
- Stat weights per 1% instead of per rating; Demonic Brand and Amplify Curse added.

## v4
- Start-up fix; crit on the sheet counts before talents and racials again.

## v3
- **Build search**: a new build list with Imp builds; rotation search.

## v2
- **Pets as their own actors**, Spell Pierce, **stat weights**, new results layout.

## v1
- First version: every build × race simulated, DPS ranking, talents, spells, rotation log and stats per build.
