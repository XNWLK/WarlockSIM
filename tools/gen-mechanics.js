// Fills the generated blocks of MECHANICS.md - the tables of spells, talents, races, pets, buffs, debuffs, consumables,
// builds and priority actions, and the worked examples - from the data and engine files, so the document cannot drift
// from what the sim uses.
//   node tools/gen-mechanics.js           rewrites the blocks between <!-- gen:NAME --> and <!-- /gen:NAME -->
//   node tools/gen-mechanics.js --check   changes nothing; exit code 1 if a block is out of date
// Every talent, spell and priority action needs a note below: the script stops if one is missing, so nothing new can
// be left out of the document. Every worked example is compared with the engine's own value before it is written.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const WL = require('./load-wl.js').load(ROOT);
const FILE = path.join(ROOT, 'MECHANICS.md');
// Round 211: the page's default settings — WL.DEFAULT_CONFIG with the page's gear mode (each build its own list; round 334, user:
// "now have a p1 bis gear preset in the sim as well and make that the default": Phase 1 BiS, was Realistic Pre-BiS).
const cfg = WL.applyPageDefaults(JSON.parse(JSON.stringify(WL.DEFAULT_CONFIG)));   // round 212: + the page's raid buffs and consumables
// Round 334: the name of the page's default gear in the text (GEAR_NAME) and how it reads in a sentence (gear name + " gear")
const GEAR_NAME = { p1Bis: 'Phase 1 BiS', preBis: 'Pre-BiS', maxBis: 'Max Pre-BiS' }[cfg.gearMode] || 'default';

// ---------- small helpers ----------
const n = (x, d) => Number(x).toLocaleString('en-US', { maximumFractionDigits: d == null ? 1 : d });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const tv = (b, k, f) => WL.talentValue(b, k, f);
const clean = s => String(s).replace(/\s*\[A\d+\]/g, '').replace(/\|/g, '/');
function near(a, b, what) { if (!(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)))) throw new Error('worked example differs from the engine: ' + what + ' ' + a + ' vs ' + b); }
function table(head, rows) {
  return ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|'].concat(rows.map(r => '| ' + r.join(' | ') + ' |')).join('\n');
}

// ---------- notes: what the sim does with each talent ----------
const TALENT_NOTES = {
  improvedLifeTap: 'Life Tap gives (424 + Spirit) × 1.10 / 1.20 mana. Its health cost stays 424 + Spirit.',
  suppression: 'Adds to your hit chance. Your pet\'s spells use your hit chance too, and its melee misses less (see Pets). Also lowers all the threat you cause.',
  improvedCorruption: 'Shortens Corruption\'s 2 s cast (instant at 5 points) and multiplies Corruption\'s damage, on top of Shadow Mastery.',
  grimReach: 'Only matters when "Your distance to the boss" is set (Fight & pets): your Affliction spells reach 10 / 20% farther (30 yd becomes 33 / 36 yd, Drain Life 20 yd becomes 22 / 24 yd). A spell that does not reach the boss is not cast. At the default distance (0) it changes nothing.',
  soulHarvesting: 'Only matters when "Add dies under Drain Soul every (s)" is set (Fight & pets): every that many seconds an add is about to die, and at your next free moment (not while moving) you put Drain Soul on it - one global cooldown and the mana of Drain Soul, no damage. It dies as that global cooldown ends: Soul Harvest for 10 s (a new kill restarts it). While it is up this share of your Spirit regeneration also runs inside the 5-second rule (added to Violet Meditation, at most 100%), and all of your Spirit regeneration is this much higher. MP5, Life Tap, Innervate and potions are not raised; nothing regenerates while you channel.',   // round 330 [A140]
  improvedDrains: 'Adds to the periodic talent group of Drain Life and Drain Soul (not Wrack).',
  improvedBaneOfAgony: 'Multiplies Bane of Agony\'s damage, on top of Shadow Mastery.',
  felConcentration: 'Only matters when "Take a hit every (s)" is set: chance to ignore the pushback on Drain Life, Drain Soul and Wrack.',
  amplifyCurse: 'Used with every Bane of Agony cast while its 3-minute cooldown is ready (off the global cooldown); the cooldown starts then. If that Bane of Agony misses, Amplify Curse stays up for the next one that lands. Every tick of that Bane of Agony is multiplied by 1.5 after everything else (talents, auras, curse, crit). Never used on Bane of Doom.',
  pandemic: 'Crits of Corruption, Bane of Agony, Bane of Doom, Drain Soul, Drain Life, Siphon Life and Wrack deal ×1.665 / ×1.835 / ×2.0 instead of ×1.5.',
  malevolence: 'Adds to the crit chance of every Shadow spell of yours. Not added when "Sheet crit % already includes talents, racials & oil" is ticked.',
  nightfall: 'Every tick of Corruption, Drain Soul, Drain Life and Wrack has this chance to give Shadow Trance for 10 s: your next Shadow Bolt has no cast time (it still costs its mana and a global cooldown).',
  curseOfExhaustion: 'Teaches Curse of Exhaustion, cast only by its priority action (or a line / timeline entry of your own). A curse: it replaces your Curse of the Elements on its target, and that curse replaces it. Its slow changes no number (the boss does not move).',
  siphonLife: 'Gives the spell Siphon Life.',
  soulSiphon: 'Multiplies the ticks of Drain Life, Drain Soul and Wrack by 1 + this much for each of these on the target: Corruption, Bane of Agony, Siphon Life - up to the maximum. A multiplier of its own.',
  shadowMastery: 'Adds to the direct and the periodic talent group of every Shadow spell of yours. Not applied to Touch of the Grave or to pets.',
  wrack: 'Gives the spell Wrack.',
  improvedHealthFunnel: 'Health Funnel (when it is in the priority) heals 20 / 40% more, costs 15 / 30% less health (the start and every second) and causes 50 / 100% less threat; it can then be cast on a demon at full health.',
  improvedImp: 'Multiplies the Imp\'s whole Firebolt hit by 1.10 / 1.20 / 1.30, and its Fire Shield\'s damage the same way. The Fire Shield part only counts with "Imp\'s Fire Shield on the tank" on (Fight & pets, off by default; see Pets).',   // round 330 [A139]
  demonicEmbrace: 'Multiplies your Stamina. That only matters for your health and for Touch of the Grave.',
  unholyPower: 'Multiplies everything your demon deals: melee, Firebolt, Lash of Pain, the Demonic Brand hit and the Imp\'s Fire Shield.',
  demonicAegis: 'Multiplies your Demon Armor (Fight & pets, on by default) by 1.15 / 1.30: its 15 health per 5 s become 17.25 / 19.5 (section 10). Its armor and Shadow resistance are only listed (the boss does not hit you); no damage of its own.',   // round 330 [A141]
  improvedVoidwalker: 'The Voidwalker\'s Torment and Suffering threat and its Sacrifice shield are 10 / 20 / 30% larger (with those settings on, Your demon). Consume Shadows is out of combat only and never cast.',
  felVitality: 'Multiplies your maximum mana (times the Gnome\'s Expansive Mind), your demon\'s maximum mana and your demon\'s maximum health (see Pets: demon health).',
  demonicEnergies: 'When you Life Tap, your demon gains 50 / 100% of the mana the tap gives, also of what your full mana bar wastes. Your demon is healed for 8 / 15% of all damage you deal (not the demon\'s own, not Bane of Havoc\'s copy).',
  improvedSayaad: 'Raises Lash of Pain\'s base value by 10 / 20 / 30%; its spell-power part is not raised. Soothing Kiss lowers 10 / 20 / 30% more threat (with its setting on, Your demon). The longer Seduction and Lesser Invisibility count for nothing: neither is cast in a boss fight.',
  demonicSacrifice: 'The demon is sacrificed before the pull. Imp: +15% Shadow damage. Succubus: +15% Fire damage (auras: they multiply). Voidwalker: 2% of your maximum mana every 4 s. Felhunter: 3% of your maximum health every 4 s. Without Demonic Pact it only counts with no demon out.',
  masterSummoner: 'Only used when a demon is summoned in the fight (the mid-fight pet swap, or a dead demon summoned again): summon 2 / 4 s faster and 20 / 40% cheaper.',
  decimation: 'Soul Fire\'s cooldown is 45 / 90% shorter (60 s becomes 33 s / 6 s). Shadow Bolt and Searing Pain deal 3 / 6% more at any boss health (added to the direct talent group; from public evidence notes of live-realm combat logs). One that lands while the boss is below 35% health also gives a 10 s buff: the next Soul Fire casts 20 / 40% faster and needs no soul shard.',
  felDomination: 'Only used when a demon is summoned in the fight (the mid-fight pet swap, or a dead demon summoned again): summon ' + cfg.petSwap.felDom.castRed + ' s faster and 50% cheaper, 5 min cooldown.',
  demonicBrand: 'With a demon out, a landed Searing Pain brands the boss for 10 s with 2 / 4 / 6 charges. Each landed attack of your demon spends a charge and adds a bonus hit (see Pets). Searing Pain causes 17 / 33 / 50% less threat.',
  improvedFelhunter: 'Tainted Blood (attack power taken from a melee attacker) and the Devour Magic heal are 10 / 20 / 30% larger, Spell Lock\'s cooldown is 2 / 4 / 6 s shorter (with those settings on, Your demon). Paranoia is passive stealth detection: no effect on a boss.',
  soulLink: 'While a demon is out: you and the demon deal 3% more (an aura: it multiplies), and the damage you do to yourself (Hellfire, Demonic Rune, Goblin Sapper) is 30% lower. Nothing of it after the demon is sacrificed.',
  demonicKnowledge: 'While a demon is out: +20 / 40 / 60 spell power for you, and the same amount on top of the demon\'s own spell power.',
  masterDemonologist: 'Succubus out: more Shadow damage for you and for her. Imp out: more Fire damage for you and for the Imp. An aura: it multiplies. Voidwalker and Felhunter: no damage effect.',
  demonicPact: 'Keeps the Demonic Sacrifice bonus while a different demon is out.',
  destructiveReach: 'Only matters when "Your distance to the boss" is set (Fight & pets): your Destruction spells (Shadow Bolt is one) reach 10 / 20% farther (30 yd becomes 33 / 36 yd; for Rain of Fire how far you can aim it, not its radius; Hellfire keeps its 10 yd around you). A spell that does not reach the boss is not cast. At the default distance (0) it changes nothing.',
  improvedShadowBolt: 'Every Shadow Bolt crit puts the debuff on that target for 12 s: your Shadow damage on it is this much higher - hits and ticks. No charges; a new crit restarts the 12 s. Another Warlock\'s debuff does not count for you, and demons do not benefit.',
  bane: 'Shorter cast of Shadow Bolt, Immolate and Incinerate (first values) and of Soul Fire (second values), before haste.',
  moltenSkin: 'Lowers the damage you do to yourself (Hellfire, Demonic Rune, Goblin Sapper). Multiplies with Soul Link. Life Tap is not reduced.',
  cataclysm: 'Lowers the mana cost of every Destruction spell.',
  aftermath: 'Multiplies Immolate\'s initial hit (not its burn), on top of Agonizing Flames. A landed Conflagrate dazes the target with its chance (shown and counted; nothing in the sim depends on a dazed target).',
  ruin: 'Crits of Destruction spells deal ×1.6 / 1.7 / 1.8 / 1.9 / 2.0 instead of ×1.5.',
  shadowburn: 'Gives the spell Shadowburn.',
  intensity: 'Only matters when "Take a hit every (s)" is set: chance to ignore the pushback on Destruction spells.',
  agonizingFlames: 'More crit chance for Searing Pain, and the damage value is added to both talent groups of every Destruction spell: direct hits and ticks (Immolate\'s burn, Rain of Fire) - except Hellfire.',
  conflagrate: 'Gives the spell Conflagrate.',
  pyroclasm: 'A landed Soul Fire stuns with its chance; Rain of Fire and Hellfire roll on every tick for every target they damage, at the per-tick share that makes the chance over the whole channel. The boss is immune to stuns (counted); extra targets are stunned for 3 s. No damage effect.',
  baneOfHavoc: 'Only with 2 or 3 targets: Bane of Havoc sits on target 2, and 15% of everything you (not your demon) deal to the other targets is dealt to it as well (× 0.916 on level 63 enemies).',
  fireAndBrimstone: 'Adds to Conflagrate\'s crit chance.',
  shadowAndFlame: 'A landed Conflagrate gives this much more Shadow damage for 20 s, a landed Shadowburn this much more Fire damage for 20 s (auras: they multiply). Second values: the chance that Conflagrate does not consume Immolate, and that Shadowburn refunds its soul shard.',
  incinerate: 'Gives the spell Incinerate.',
};
// label of each talent value: [text before the numbers, text after them]
const VALUE_LABELS = {
  'improvedLifeTap.manaPct': ['Life Tap mana +', '%'], 'suppression.hitPct': ['hit +', '%'], 'suppression.threatPct': ['threat −', '%'],
  'improvedCorruption.castRed': ['Corruption cast −', ' s'], 'improvedCorruption.dmgPct': ['Corruption damage +', '%'],
  'grimReach.rangePct': ['range +', '%'], 'soulHarvesting.castRegenPct': ['Spirit regeneration while casting ', '%'], 'soulHarvesting.regenPct': ['Spirit regeneration +', '%'], 'soulHarvesting.durSec': ['Soul Harvest ', ' s'], 'improvedDrains.dmgPct': ['drain damage +', '%'],
  'improvedBaneOfAgony.dmgPct': ['Bane of Agony damage +', '%'], 'felConcentration.resistPct': ['pushback ignored ', '%'],
  'amplifyCurse.boaPct': ['Bane of Agony +', '%'], 'pandemic.critBonusPct': ['crit bonus +', '%'],
  'malevolence.shadowCritPct': ['Shadow crit +', '%'], 'nightfall.procPct': ['chance per tick ', '%'],
  'soulSiphon.perEffectPct': ['per effect +', '%'], 'soulSiphon.maxPct': ['maximum +', '%'], 'shadowMastery.shadowPct': ['Shadow damage +', '%'],
  'improvedImp.firebolt': ['Firebolt +', '%'], 'improvedImp.fireShield': ['Fire Shield +', '%'], 'demonicEmbrace.staPct': ['Stamina +', '%'], 'unholyPower.petDmgPct': ['demon damage +', '%'],
  'felVitality.manaPct': ['maximum mana +', '%'], 'demonicEnergies.healPct': ['demon healed for ', '% of your damage'],
  'felVitality.healthPct': ['demon health +', '%'], 'improvedHealthFunnel.healPct': ['heal +', '%'], 'improvedHealthFunnel.costRedPct': ['health cost −', '%'],
  'improvedHealthFunnel.threatRedPct': ['threat −', '%'], 'improvedVoidwalker.effectPct': ['Torment / Suffering / Sacrifice +', '%'],
  'improvedSayaad.kissPct': ['Soothing Kiss +', '%'], 'improvedSayaad.durationPct': ['Seduction / Lesser Invisibility duration +', '%'],
  'improvedFelhunter.effectPct': ['Tainted Blood / Devour Magic +', '%'], 'improvedFelhunter.spellLockCdRed': ['Spell Lock cooldown −', ' s'], 'demonicEnergies.tapPct': ['Life Tap mana to the demon ', '%'],
  'demonicAegis.effectPct': ['Demon Armor +', '%'],   // round 330 [A141]
  'improvedSayaad.lashPct': ['Lash of Pain base +', '%'], 'demonicSacrifice.schoolPct': ['Shadow / Fire damage +', '%'],
  'decimation.sfCdRedPct': ['Soul Fire cooldown −', '%'], 'decimation.dmgPct': ['Shadow Bolt / Searing Pain damage +', '%'], 'decimation.sfCastRedPct': ['Soul Fire cast −', '%'],
  'demonicBrand.threatRedPct': ['Searing Pain threat −', '%'], 'demonicBrand.charges': ['charges ', ''],
  'soulLink.dmgPct': ['damage +', '%'], 'soulLink.toPetPct': ['damage to yourself −', '%'], 'demonicKnowledge.levelPct': ['spell power: ', '% of your level'],
  'masterDemonologist.schoolPct': ['Shadow / Fire damage +', '%'], 'destructiveReach.rangePct': ['range +', '%'],
  'improvedShadowBolt.debuffPct': ['Shadow damage taken +', '%'], 'bane.castRed': ['cast −', ' s'], 'bane.sfCastRed': ['Soul Fire cast −', ' s'],
  'moltenSkin.dmgTakenPct': ['damage to yourself −', '%'], 'cataclysm.costRedPct': ['mana cost −', '%'], 'aftermath.immoInitPct': ['Immolate hit +', '%'],
  'aftermath.dazePct': ['daze chance ', '%'], 'aftermath.dazeSlowPct': ['daze slow ', '%'], 'aftermath.dazeS': ['daze ', ' s'],   // round 330 [A144]
  'curseOfExhaustion.slowPct': ['slow ', '%'], 'curseOfExhaustion.durS': ['for ', ' s'], 'pyroclasm.stunPct': ['stun chance ', '%'], 'pyroclasm.stunS': ['stun ', ' s'],
  'ruin.critBonusPct': ['crit bonus +', '%'], 'intensity.resistPct': ['pushback ignored ', '%'],
  'agonizingFlames.spCritPct': ['Searing Pain crit +', '%'], 'agonizingFlames.dmgPct': ['Destruction damage +', '%'],
  'fireAndBrimstone.conflagCritPct': ['Conflagrate crit +', '%'], 'shadowAndFlame.schoolPct': ['Shadow / Fire damage +', '%'], 'shadowAndFlame.procPct': ['chance ', '%'],
};

// ---------- notes: how each spell behaves in the sim ----------
const SPELL_NOTES = {
  shadowBoltMax: 'The same Shadow Bolt, always at its highest rank (Rank 9; Rank 10 with the AQ20 book ranks), for a build whose Shadow Bolt is picked at a lower rank (Spell ranks). Everything that counts for Shadow Bolt counts for it.',
  shadowBolt: 'A crit applies Improved Shadow Bolt (with the talent). No cast time under Shadow Trance. Decimation adds to its damage at any boss health; a hit while the boss is below 35% health gives the Decimation buff (with the talent). Projectile.',
  immolate: 'A direct hit plus a 15 s burn. Aftermath only raises the hit. Conflagrate needs it on the target, and Incinerate deals 25% more while it is there.',
  incinerate: '25% more damage if your Immolate is on the target when it lands. Projectile.',
  searingPain: 'Causes twice its damage as threat. Applies Demonic Brand (with the talent and a demon out). Decimation adds to its damage at any boss health; a hit while the boss is below 35% health gives the Decimation buff (with the talent).',
  conflagrate: 'Can only be cast with your Immolate on the target and consumes it - unless Shadow and Flame keeps it.',
  shadowburn: 'Uses a soul shard; shards never run out in the sim.',
  soulFire: 'Its cooldown starts when the cast is complete. Uses a soul shard (unlimited). With the Decimation buff: faster cast, no shard. Projectile.',
  hellfire: 'Channel. Every tick hits every target of the fight (each with its own hit, crit and resist roll) and hits you for the tick\'s value before talents (210.2 + 0.022 × SP), without a crit, reduced by Molten Skin and Soul Link. Only started when your health covers the whole channel, counting the heals due during it (a Hellfire placed on a fight timeline too: it waits for the health, and is skipped when the next entry is due first); it stops early if the next tick would kill you. Agonizing Flames does not apply.',
  rainOfFire: 'Channel. Every tick hits every target of the fight (each with its own hit, crit and resist roll). Agonizing Flames applies.',
  corruption: 'A DoT with a cast time, unless Improved Corruption makes it instant.',
  baneOfAgony: 'The ticks ramp up: its base damage counts 50% in ticks 1-4, 100% in ticks 5-8 and 150% in ticks 9-12; the part from spell power is the same in every tick. One Bane per target.',
  baneOfDoom: 'One hit after 60 s. It counts as a periodic tick (periodic talent group, it can crit). Only cast when at least 60 s of the fight are left. One Bane per target.',
  baneOfHavoc: 'Takes a global cooldown (patch of November 10); only cast with 2 or 3 targets, on target 2; without the mana for it you Life Tap first. While it is up, 15% of what you deal to the other targets is also dealt to target 2 (× 0.916 on level 63 enemies: a copy loses the health the enemy\'s level adds).',
  siphonLife: 'A DoT that heals you for the damage it deals × the leech factor.',
  drainLife: 'Channel; heals you for the damage it deals × the leech factor.',
  drainSoul: 'No priority action casts it. With Soul Harvesting and "Add dies under Drain Soul every (s)" set it is cast on the dying adds (see Soul Harvesting): those casts deal no damage here.',   // round 330 [A140]
  wrack: 'Channel. While it runs, your Corruption, Bane of Agony and Siphon Life on the target tick twice as often; they still last as long. It counts as a drain for Soul Siphon, Fel Concentration and Nightfall.',
  deathCoil: 'Heals you for the damage it deals × the leech factor. Projectile.',
  curseOfElements: 'Has to hit. On the target for 5 minutes: it takes 10% more damage from your spells, your demon\'s spells and your explosives, and its resistance drops by 75 (which removes the level resistance).',
  curseOfExhaustion: 'Talent spell. Has to hit. On the target for 12 s: 30% slower (50% with Amplify Curse, which a landed Curse of Exhaustion takes when a missed Bane of Agony left it up). One curse of yours per target: it replaces your Curse of the Elements and is replaced by it. No damage effect.',
  healthFunnel: 'A 10 s channel that heals your demon ' + WL.SPELLS.healthFunnel.healTick + ' a second (153 × 1.25: the December 2026 hotfixes made healthstones, Health Funnel, food, absorbs and item heals 25% stronger) for ' + WL.SPELLS.healthFunnel.healthCost + ' health at the start and ' + WL.SPELLS.healthFunnel.healthPerTick + ' a second (Improved Health Funnel: more heal, less cost and threat). Only from the priority (Health Funnel below a demon health %); needs a demon below its maximum health (any health with Improved Health Funnel) and your health for the whole channel. Hits push it back; it stops when the demon is full or dead. No spell power, no crit, no damage.',
  lifeTap: 'Instant, one global cooldown: 424 + Spirit health become (424 + Spirit) mana, more with Improved Life Tap and Demonheart Raiment (5). It does not restart the 5-second rule.',
};

// ---------- notes: when each priority action casts ----------
const ACTION_NOTES = {
  activateTrinket: 'An on-use trinket you wear (not a mana one) is off cooldown and not set to "never": it is used, off the global cooldown, and the priority goes on to the next action at once. With this action in the priority, the "Use" setting of each trinket is not read.',   // round 219
  curseOfElements: 'The option "Keep Curse of the Elements up" is on, the curse is not on the boss and more than 10 s of the fight are left.',
  curseOfExhaustion: 'You have the talent, Curse of Exhaustion is missing or has at most 3 s left on the boss, and your own Curse of the Elements is not on the boss (another Warlock\'s does not count). No end-of-fight cut-off.',
  shadowTrance: 'Shadow Trance (Nightfall) is up: an instant Shadow Bolt.',
  bane: 'No Bane of yours is on the boss. Bane of Doom if it is off cooldown and at least 60 s are left; otherwise Bane of Agony, near the end only while it still pays off.',
  baneOfAgony: 'No Bane of yours is on the boss; near the end only while it still pays off. Never casts Bane of Doom.',
  corruption: 'Corruption is missing or would run out before a new cast lands; near the end only while it still pays off.',
  siphonLife: 'Siphon Life is missing or about to run out; near the end only while it still pays off.',
  immolate: 'Immolate is missing or would run out before a new cast lands; near the end only while it still pays off. With "Conflagrate only when Immolate is about to expire" in the list, a running Immolate is not refreshed while Conflagrate is ready.',
  conflagrate: 'Conflagrate is off cooldown and Immolate is on the boss.',
  conflagrateExpire: 'Conflagrate is off cooldown and Immolate has at most 3 s left.',
  shadowburn: 'Shadowburn is off cooldown.',
  shadowburnSnF: 'Shadow and Flame is talented, Shadowburn is off cooldown, and its Fire buff is missing or has at most 3 s left.',
  conflagrateSnF: 'Shadow and Flame is talented, Conflagrate is off cooldown, Immolate is on the boss, and the Shadow buff is missing or has at most 3 s left.',
  multiDot: 'With 2 or 3 targets: on each extra target, first your Curse of the Elements (if the option is on), then Corruption, Siphon Life, Bane of Agony and Immolate when missing or about to run out. No Bane of Agony on the Bane of Havoc target. Added by itself when "Multi-DoT the extra targets" is ticked and the list does not place it: right above Life Tap when needed, or right above the filler if the list has no such Life Tap (never below Shadow Bolt an extra target).',
  shadowBoltSpread: 'With 2 or 3 targets and Improved Shadow Bolt: a Shadow Bolt at an extra target that carries one of your DoTs and whose own Improved Shadow Bolt is missing or runs out before the bolt lands.',
  isbUpkeep: 'Improved Shadow Bolt is talented and the debuff on the boss is missing or runs out within one Shadow Bolt cast.',
  deathCoil: 'Death Coil is off cooldown.',
  deathCoilFinisher: 'Death Coil is off cooldown, less time is left than the filler\'s cast (a channel: one tick) and the coil can still land.',
  swapToImp: 'Once, at the first decision below 35% boss health: Demonic Sacrifice on the demon that is out, Fel Domination, then the Imp is summoned. Needs Demonic Sacrifice, Demonic Pact, Fel Domination and another demon out.',
  swapToSuccubus: 'The same, summoning the Succubus.',
  searingPainExecute: 'The boss is below 35% health.',
  searingPainDecimation: 'Below 35% health, with Decimation and a Soul Fire action in the list: one Searing Pain when Soul Fire comes off cooldown within one Searing Pain cast, the Decimation buff would not be up by then, and the Soul Fire still fits before the end.',
  soulFire: 'The Decimation buff is up and Soul Fire is off cooldown.',
  healthFunnel: 'Health Funnel when your demon is below the % you set (default 50), it is not full (or Improved Health Funnel), and your health pays the whole channel.',
  lifeTapPet: 'With Demonic Energies and a demon out: the demon has less mana than two of its spells cost, and you are missing at least one full Life Tap of mana.',
  lifeTapNeed: 'At the rate your mana has gone down so far in the fight (what you spent minus all you got back except Life Tap), the rest of the fight needs more mana than you have; and your mana is below the first number (% of maximum) and more than the second number of seconds are left. With plenty of mana coming in it taps less often.',
  lifeTapBelow: 'Your mana is below the first number (% of maximum) and more than the second number of seconds are left. Each build sets its own two numbers.',
  searingPainBrand: 'With Demonic Brand and a demon out: the brand is not on the boss, has no charges left, or has less than the build\'s number of seconds left (0 = only when it is down; Shadow Demo: 3 s).',
  soulFireShards: 'Soul Fire is off cooldown, with or without the Decimation buff.',
  wrackDots: 'The shortest of the DoTs this list keeps up (Corruption, Immolate, Siphon Life, Bane of Agony; not Bane of Doom) has more than the build\'s number of seconds left. Otherwise the list goes on to the filler below.',
  wrack: 'Always (filler). Its number: above 0, Wrack is cast again on itself after that tick, when the global cooldown is ready and nothing above it is due: the channel is cut the channel-end delay (+ latency) after the tick and the new Wrack starts at once; the ticks after it are lost. 0 = never (every build).',
  shadowBoltMax: 'Your mana is at least the build\'s share of the maximum, or the fight has at most the build\'s number of seconds left — and the bolt still lands before the end. Otherwise the list goes on to the filler below, a Shadow Bolt at a lower rank.',
  shadowBolt: 'Always (filler).',
  incinerate: 'Always (filler).',
  drainLife: 'Always (filler).',
  hellfire: 'Always (filler), if your health covers the whole channel.',
  rainOfFire: 'Always (filler).',
  searingPain: 'Always (filler).',
};

// ---------- blocks ----------
const B = {};
const SP = WL.SPELLS;
function ticksOf(s) { return s.tickBase != null ? Math.round(s.duration / s.tickEvery) : 0; }
function spellDamage(s) {
  if (s.heal) return 'heals your demon ' + s.healTick + ' every ' + s.tickEvery + ' s (no spell power)';   // round 330e: Health Funnel
  const t = ticksOf(s), tick = s.tickBase + ' + ' + s.tickCoef + ' × SP';
  if (s.kind === 'direct') return s.base + ' + ' + s.coef + ' × SP';
  if (s.kind === 'hybrid') return s.base + ' + ' + s.coef + ' × SP, then ' + t + ' ticks of ' + tick + ', one every ' + s.tickEvery + ' s';
  if (s.kind === 'dot' || s.kind === 'channel') return t === 1 ? tick + ', once, after ' + s.duration + ' s' : t + ' ticks of ' + tick + ', one every ' + s.tickEvery + ' s';
  return '—';
}
function spellName(s) { return s.name + (s.rank ? ' (Rank ' + s.rank + ')' : ''); }
B.spells = (function () {
  const rows = Object.keys(SP).map(k => {
    const s = SP[k];
    if (!SPELL_NOTES[k]) throw new Error('no note for the spell ' + k);
    return [spellName(s), cap(s.school), cap(s.tree), spellDamage(s),
      s.kind === 'channel' ? 'channel, ' + s.duration + ' s' : s.cast ? s.cast + ' s' : 'instant',
      s.healthCost ? s.healthCost + (k === 'lifeTap' ? ' + Spirit' : '') + ' health' + (s.healthPerTick ? ' + ' + s.healthPerTick + ' a second' : '') : String(s.cost), s.cd ? s.cd + ' s' : '—', s.range ? s.range + ' yd' + (s.radius ? ' (' + s.radius + ' yd radius)' : '') : s.radius ? s.radius + ' yd around you' : 'self'];
  });
  const fam = t => Object.keys(SP).filter(k => SP[k].tree === t && SP[k].kind !== 'utility' && !SP[k].heal).map(k => SP[k].name).join(', ');
  return table(['Spell', 'School', 'Family', 'Damage', 'Cast', 'Mana', 'Cooldown', 'Range'], rows) +
    '\n\n**Destruction spells** (Ruin, Agonizing Flames, Cataclysm, Intensity): ' + fam('destruction') + '.\n' +
    '**Affliction spells:** ' + fam('affliction') + '.\n\n' +
    '**Range:** with "Your distance to the boss" set (Fight & pets), a spell is only cast when it reaches that far: ' +
    'its range (Grim Reach adds 10 / 20% to Affliction spells, Destructive Reach to Destruction spells; no spell gets both), ' +
    'Hellfire only within its radius around you, Rain of Fire within its range to the centre + its radius. The priority skips a spell ' +
    'that does not reach and goes on to the next action; with nothing to cast you wait. Every enemy stands at that distance; your demon ' +
    'goes to the boss (its attacks always reach), and Health Funnel needs your demon within its 20 yd. Default 0: everything reaches.\n\n' +
    Object.keys(SP).map(k => '- **' + SP[k].name + '.** ' + SPELL_NOTES[k]).join('\n');
})();
B.bookranks = table(['Spell', 'Trainer rank (default)', 'Book rank (option)'], Object.keys(WL.BOOK_RANKS).map(k => {
  const a = SP[k], b = Object.assign({}, a, WL.BOOK_RANKS[k]);
  return [a.name, 'Rank ' + a.rank + ': ' + spellDamage(a) + '; ' + a.cost + ' mana', 'Rank ' + b.rank + ': ' + spellDamage(b) + '; ' + b.cost + ' mana'];
}));

Object.keys(WL.TREES).forEach(tree => {
  B['talents-' + tree] = table(['Talent', 'Points', 'Value per point', 'What it does in the sim'], WL.TALENTS.filter(t => t.tree === tree).map(t => {
    if (!TALENT_NOTES[t.key]) throw new Error('no note for the talent ' + t.key);
    const vals = Object.keys(t.v).map(f => {
      const l = VALUE_LABELS[t.key + '.' + f];
      if (!l) throw new Error('no label for the talent value ' + t.key + '.' + f);
      return l[0] + t.v[f].join(' / ') + l[1];
    });
    return [t.name, String(t.ranks), vals.join('; ') || '—', TALENT_NOTES[t.key]];
  }));
});
Object.keys(TALENT_NOTES).forEach(k => { if (!WL.TALENT_BY_KEY[k]) throw new Error('note for an unknown talent ' + k); });

B.races = (function () {
  const b = WL.WARLOCK_BASE_60, sign = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x);
  const rows = WL.RACE_KEYS.map(k => {
    const r = WL.RACES[k], o = r.offset;
    return [r.name, sign(o.int), sign(o.spi), sign(o.sta), r.racials.map(x => x.name).join(', ')];
  });
  return 'Level-60 Warlock before the race: Intellect ' + b.int + ', Spirit ' + b.spi + ', Stamina ' + b.sta + ', base mana ' + n(b.mana, 0) + ', base health ' + n(b.health, 0) + '.\n\n' +
    table(['Race', 'Intellect', 'Spirit', 'Stamina', 'Racials in the sim'], rows);
})();

B.gear = (function () {
  // Round 211: Pre-BiS — each build its own list (the page's default gear); Custom = naked. Round 334: Phase 1 BiS (raid loot included).
  const f = cfg.fight, rows = WL.BUILDS.filter(b => !b.custom).map(b => { const g = WL.cfgFor(b, cfg).gear;
    return [b.short, n(g.sp, 0) + (g.shadowSp ? ' + ' + g.shadowSp + ' Shadow' : '') + (g.fireSp ? ' + ' + g.fireSp + ' Fire' : ''), g.hitPct + '%', g.critPct + '%', g.int, g.spi, g.sta, g.pierce]; });
  const what = cfg.gearMode === 'p1Bis' ? 'Phase 1 best-in-slot list, raid loot included (Barrow Deeps, Onyxia\'s Lair, Hyjal Summit)' : cfg.gearMode === 'maxBis' ? 'Max Pre-BiS list (Phase 1, no raid items)' : 'pre-raid best-in-slot list (Phase 1, no raid items)';
  return '- **Gear: ' + GEAR_NAME + '** — every build fights in its own ' + what + ', its items and set bonuses ' +
    'counted as in the gear builder (character sheet, before talents, racials and weapon stone):\n\n' +
    table(['Build', 'Spell power', 'Hit', 'Crit', 'Intellect', 'Spirit', 'Stamina', 'Spell Pierce'], rows) + '\n\n' +
    '- **Fight:** ' + f.duration + ' s ' + (WL.durVarText(f) || '(fixed length)') + ', ' + n(f.iterations, 0) + ' fights per build and race, ' + f.targets + ' target, execute phase below ' + f.executePct +
    '% boss health, healing on you ' + n(f.healAmount, 0) + ' every ' + f.healEvery + ' s.\n' +
    '- **Realistic Pre-BiS** and **Max Pre-BiS** (the other list buttons): every build in its own pre-raid list, no raid items.\n' +
    '- **Custom** (the last gear button): your own gear, starting naked — every gear value 0; the level-60 base Intellect, Spirit, Stamina and crit stay.';
})();

// Round 244: the demon's crit (cfg.petCrit) and your Intellect for the pets' regen (Demo Pact Shadow Bolt, Human, the engine's default gear).
const mechSt = WL.computeStats(WL.BUILDS[0], 'human', cfg);
function petCritWord(melee) { const pc = cfg.petCrit || { fromOwner: true }; return pc.fromOwner ? 'your spell crit' : 'its own ' + (melee ? pc.ownMeleePct : pc.ownSpellPct) + '% + your gear\'s crit'; }
B.pets = table(['Demon', 'Spell', 'Melee', 'Mana'], Object.keys(cfg.pets).map(k => {
  const p = cfg.pets[k], s = p.spell, m = p.melee;
  return [p.name,
    s ? s.name + ': ' + s.base + ' + ' + s.coef + ' × demon SP, ' + cap(s.school) + ', ' + (s.cast ? s.cast + ' s cast' : 'instant') + (s.cd ? ', ' + s.cd + ' s cooldown' : '') + ', ' + s.cost + ' mana' : '—',
    m ? m.baseDps + ' base DPS, one swing every ' + m.swing + ' s' + (m.dmgPct != null ? ', all of it × ' + m.dmgPct + '%' : '') + ', crit = ' + petCritWord(true) + (m.range ? ', ' + m.range + ' yd range' : '') : '—',
    n(p.mana, 0) + ', ' + (p.mp5PerOwnerInt != null ? (p.mp5PerOwnerInt * 100).toFixed(0) + '% of your Intellect as MP5 (' + n(p.mp5PerOwnerInt * mechSt.int / 5, 1) + ' a second at ' + n(mechSt.int, 0) + ' Intellect: ' + WL.BUILDS[0].short + ' in its ' + GEAR_NAME + ' gear, Human, the page buffs)' : '+' + p.manaRegen + ' per second')];   // round 244 [A45]
}));

function onOff(x) { return x.on ? 'on' : 'off'; }
B.buffs = table(['Buff', 'From', 'Default', 'Effect in the sim'], Object.keys(cfg.buffs).map(k => { const b = cfg.buffs[k]; return [b.name, b.cls, onOff(b), clean(b.desc)]; }));
B.debuffs = table(['Debuff', 'From', 'Default', 'Effect in the sim'], Object.keys(cfg.debuffs).map(k => { const d = cfg.debuffs[k]; return [d.name, d.cls, onOff(d), clean(d.desc)]; }));
B.consumables = (function () {
  const C = WL.CONSUMABLES, keys = Object.keys(C);
  return table(['Consumable', 'Kind', 'Default', 'Effect in the sim', 'Cannot be combined with'], keys.map(k => {
    const c = C[k], same = keys.filter(x => x !== k && C[x].group === c.group).map(x => C[x].name);
    return [c.name, c.cat, onOff(c), clean(c.desc), same.join(', ') || '—'];
  }));
})();

// Round 186: the engine's own label — with the build's numbers and any extra condition on the action ("— only when …").
function actionLabel(b, a) { return WL.actionLabel(b, a); }
B.builds = WL.BUILDS.map(b => {
  const pts = { affliction: 0, demonology: 0, destruction: 0 }, names = { affliction: [], demonology: [], destruction: [] };
  Object.keys(b.talents).forEach(k => { const t = WL.TALENT_BY_KEY[k]; pts[t.tree] += b.talents[k]; });
  WL.TALENTS.forEach(t => { if (b.talents[t.key]) names[t.tree].push(t.name + ' ' + b.talents[t.key] + '/' + t.ranks); });
  const pet = b.pet ? cfg.pets[b.pet].name + ' out' : 'no demon out', sac = b.sacrifice ? cfg.pets[b.sacrifice].name + ' sacrificed' : 'nothing sacrificed';
  return '### ' + b.short + ' (' + pts.affliction + '/' + pts.demonology + '/' + pts.destruction + ')\n' +
    '- ' + pet + ', ' + sac + ', ' + WL.OILS[b.oil].name + '.\n' +
    Object.keys(names).filter(t => names[t].length).map(t => '- ' + cap(t) + ': ' + names[t].join(', ') + '.').join('\n') + '\n' +
    (b.ranks ? '- Spell ranks: ' + Object.keys(b.ranks).map(k => (k === 'nightfall' ? 'Nightfall Shadow Bolt' : WL.SPELLS[k].name) + ' Rank ' + b.ranks[k]).join(', ') + ' (every other spell at its highest rank).\n' : '') +
    '- Priority: ' + b.rotation.map((a, i) => (i + 1) + '. ' + actionLabel(b, a)).join(' · ') + '.';
}).join('\n\n');

B.actions = table(['Priority action', 'It casts when'], Object.keys(WL.ACTIONS).map(k => {
  if (!ACTION_NOTES[k]) throw new Error('no note for the priority action ' + k);
  return [WL.ACTIONS[k].label.replace(/_/g, '…'), ACTION_NOTES[k]];
}));
Object.keys(ACTION_NOTES).forEach(k => { if (!WL.ACTIONS[k]) throw new Error('note for an unknown priority action ' + k); });

// ---------- worked examples ----------
B.examples = (function () {
  const out = [], P = s => out.push(s);
  const build = WL.BUILDS.filter(b => b.key === 'demo_pact_succ_sb')[0], race = 'undead';
  const st = WL.computeStats(build, race, cfg), tb = WL.buildSpellTable(build, st, cfg), cb = cfg.combat, g = WL.cfgFor(build, cfg).gear;   // round 211: the build's Pre-BiS gear (round 334: Phase 1 BiS)
  const coe = 1 + SP.curseOfElements.dmgTakenPct / 100, isb = 1 + tv(build, 'improvedShadowBolt', 'debuffPct') / 100;
  const bd = stat => st.breakdown.filter(e => e.stat === stat);
  const src = e => clean(e.source).replace(/^Base \(L60 Warlock\)$/, 'base').replace(/ offset$/, '').replace(/^Gear$/, 'gear');
  function statLine(stat, total) {
    const all = bd(stat), kings = all.filter(e => /^Blessing of Kings/.test(e.source))[0];
    // Round 197: a talent percentage (Demonic Embrace +x% Stamina) multiplies the flat sum before Blessing of Kings.
    const pcts = all.filter(e => e !== kings && /^Demonic Embrace \+\d+%$/.test(e.source)), flat = all.filter(e => e !== kings && pcts.indexOf(e) < 0);
    if (flat.some(e => /%/.test(e.source))) throw new Error('worked example: ' + stat + ' has a percentage bonus this text does not cover');
    const sum = flat.reduce((a, e) => a + e.value, 0), kp = WL.activeBuffs(cfg).reduce((a, x) => a + (x.statPct || 0), 0);
    const tp = pcts.map(e => +/\+(\d+)%/.exec(e.source)[1]), tm = tp.reduce((a, p) => a * (1 + p / 100), 1);
    pcts.forEach((e, i) => near(e.value, sum * tp[i] / 100, stat + ' ' + e.source));
    near(sum * tm * (1 + kp / 100), total, stat);
    return '(' + flat.map((e, i) => (i ? (e.value < 0 ? '− ' : '+ ') : '') + Math.abs(e.value) + ' ' + src(e)).join(' ') + ')' + pcts.map((e, i) => ' × ' + (1 + tp[i] / 100).toFixed(2) + ' ' + src(e).replace(/ \+\d+%$/, '')).join('') + (kings ? ' × ' + (1 + kp / 100).toFixed(2) + ' Blessing of Kings' : '') + ' = **' + n(total) + '**';
  }
  const auras = bd('shadowDmgPct').concat(bd('allDmgPct'));
  const auraMult = auras.reduce((a, e) => a * (1 + e.value / 100), 1);
  const auraText = auras.map(e => (1 + e.value / 100).toFixed(2) + ' ' + src(e)).join(' × ');
  near(auraMult, st.mult.shadow * st.mult.all, 'Shadow auras');

  P('The examples use the build **' + build.short + '** as an Undead in its ' + GEAR_NAME + ' gear with the default raid buffs and boss debuffs. Every number below is checked against the sim\'s own value when this document is generated.');
  P('');
  P('#### 1. The character\'s stats');
  P('- Intellect: ' + statLine('int', st.int));
  P('- Spirit: ' + statLine('spi', st.spi));
  P('- Stamina: ' + statLine('sta', st.sta));
  const manaFlat = WL.WARLOCK_BASE_60.mana + 20 + cb.manaPerInt * (st.int - 20), manaPct = tv(build, 'felVitality', 'manaPct');
  near(manaFlat * (1 + manaPct / 100), st.maxMana, 'mana');
  P('- Maximum mana: (' + n(WL.WARLOCK_BASE_60.mana, 0) + ' + 20 + ' + cb.manaPerInt + ' × (' + n(st.int) + ' − 20)) × ' + (1 + manaPct / 100).toFixed(2) + ' Fel Vitality = **' + n(st.maxMana) + '**');
  near(WL.WARLOCK_BASE_60.health + 20 + 15 * (st.sta - 20), st.maxHealth, 'health');
  P('- Maximum health: ' + n(WL.WARLOCK_BASE_60.health, 0) + ' + 20 + 15 × (' + n(st.sta) + ' − 20) = **' + n(st.maxHealth) + '**');
  const spE = bd('sp'), shE = bd('shadowSp');
  near(spE.reduce((a, e) => a + e.value, 0), st.sp, 'sp');
  P('- Spell power: ' + spE.map(e => e.value + ' ' + src(e).replace(/ \(.*\)$/, '')).join(' + ') + ' = **' + n(st.sp) + '**' + (shE.length ? '; Shadow spells: + ' + shE.map(e => e.value + ' ' + src(e)).join(' + ') + ' = **' + n(st.sp + st.schoolSp.shadow) + '**' : ''));
  const hitE = bd('hitPct');
  P('- Hit: ' + hitE.map(e => e.value + ' ' + src(e).replace(/^Base vs L63 boss$/, 'base against a level-63 boss')).join(' + ') + ' = **' + n(st.hitPct) + '%**');
  const critE = bd('critPct');
  near(critE.reduce((a, e) => a + e.value, 0), st.critPct, 'crit');
  P('- Crit: ' + critE.map(e => n(e.value, 2) + ' ' + src(e).replace(/^Character sheet \(base \+ Int \+ gear\)$/, 'sheet').replace(/^Extra Int (.*) \/ 60$/, 'from $1 Intellect above the sheet ÷ 60').replace(/^(\w+) Intellect (.*) \/ 60$/, 'from the $1\'s $2 Intellect ÷ 60')).join(' + ').replace(/\+ [-−]/g, '− ') + ' = **' + n(st.critPct, 2) + '%**');
  const haE = bd('hastePct');                                            // round 390: its real sources (Wizard Oil gives none)
  P('- Haste: ' + haE.map(e => n(e.value, 2) + ' ' + src(e)).join(' + ') + ' = **' + n(st.hastePct) + '%**.');
  P('');

  // Shadow Bolt
  const sb = tb.shadowBoltMax, sbS = SP.shadowBoltMax, sbBase = sbS.base + sbS.coef * sb.sp;
  const grp = [['Shadow Mastery', tv(build, 'shadowMastery', 'shadowPct')], ['Agonizing Flames', tv(build, 'agonizingFlames', 'dmgPct')]].filter(x => x[1]);
  near(sbBase * (1 + sb.op0) * auraMult, sb.directDmg, 'Shadow Bolt');
  near(grp.reduce((a, x) => a + x[1], 0) / 100, sb.op0, 'Shadow Bolt talent group');
  P('#### 2. Shadow Bolt (highest rank, Rank ' + sbS.rank + ')');
  P('1. Base hit: ' + sbS.base + ' + ' + sbS.coef + ' × ' + n(sb.sp) + ' = ' + n(sbBase));
  P('2. Direct talent group (these add up): ' + grp.map(x => x[0] + ' +' + x[1] + '%').join(', ') + ' → × ' + (1 + sb.op0).toFixed(2));
  P('3. Auras (each multiplies): ' + auraText + ' = × ' + n(auraMult, 4));
  P('4. Hit before the boss\'s debuffs: ' + n(sbBase) + ' × ' + (1 + sb.op0).toFixed(2) + ' × ' + n(auraMult, 4) + ' = **' + n(sb.directDmg) + '**');
  P('5. With Curse of the Elements (× ' + coe.toFixed(2) + ') and Improved Shadow Bolt (× ' + isb.toFixed(2) + ') on the boss: **' + n(sb.directDmg * coe * isb) + '**');
  P('6. A crit (chance ' + n(sb.critPct, 2) + '%) deals × ' + n(sb.critMult, 3) + ' with Ruin: **' + n(sb.directDmg * coe * isb * sb.critMult) + '**');
  P('7. Cast time: ' + sbS.cast + ' s − ' + tv(build, 'bane', 'castRed') + ' s Bane = ' + sb.cast + ' s, ÷ ' + (1 + st.hastePct / 100).toFixed(2) + ' haste = ' + n(sb.cast / (1 + st.hastePct / 100), 2) + ' s. It misses ' + n(100 - st.hitPct) + '% of the time.');
  P('');

  // Corruption
  const co = tb.corruption, coS = SP.corruption, coBase = coS.tickBase + coS.tickCoef * co.sp;
  const cgrp = [['Shadow Mastery', tv(build, 'shadowMastery', 'shadowPct')]].filter(x => x[1]), cown = tv(build, 'improvedCorruption', 'dmgPct');
  near(cown / 100, co.ownDot, 'Improved Corruption');
  near(coBase * (1 + co.op22) * (1 + co.ownDot) * auraMult, co.tickDmg, 'Corruption');
  near(cgrp.reduce((a, x) => a + x[1], 0) / 100, co.op22, 'Corruption talent group');
  P('#### 3. Corruption');
  P('1. Base tick: ' + coS.tickBase + ' + ' + coS.tickCoef + ' × ' + n(co.sp) + ' = ' + n(coBase));
  P('2. ' + (cgrp.length ? 'Periodic talent group: ' + cgrp.map(x => x[0] + ' +' + x[1] + '%').join(', ') + ' → × ' + (1 + co.op22).toFixed(2) + '; ' : '') + 'Improved Corruption multiplies: × ' + (1 + co.ownDot).toFixed(2));
  P('3. Auras: × ' + n(auraMult, 4) + ' as above → **' + n(co.tickDmg) + '** per tick');
  P('4. With the curse and Improved Shadow Bolt on the boss: **' + n(co.tickDmg * coe * isb) + '** per tick, ' + co.ticks + ' ticks = ' + n(co.tickDmg * coe * isb * co.ticks) + ' before crits');
  P('5. Every tick rolls its own crit (' + n(co.critPct, 2) + '%, × ' + n(co.critMult, 3) + '). The spell power is read at each tick, so a potion or Blood Fury that starts later still counts for the ticks after it.');
  P('');

  // Bane of Doom
  const bo = tb.baneOfDoom, boS = SP.baneOfDoom;
  near((boS.tickBase + boS.tickCoef * bo.sp) * (1 + bo.op22) * auraMult, bo.tickDmg, 'Bane of Doom');
  P('#### 4. Bane of Doom');
  P('(' + n(boS.tickBase, 0) + ' + ' + boS.tickCoef + ' × ' + n(bo.sp) + ') × ' + n(auraMult, 4) + ' auras = **' + n(bo.tickDmg) + '**; with the curse and Improved Shadow Bolt on the boss **' + n(bo.tickDmg * coe * isb) + '**; a crit deals × ' + n(bo.critMult, 3) + '.');
  P('');

  // Touch of the Grave
  const tog = WL.RACES.undead.racials.filter(r => r.effect === 'proc')[0], togBase = st.maxHealth * tog.maxHealthPct / 100;
  P('#### 5. Touch of the Grave');
  const togLf = cfg.fight.leechFactor != null ? cfg.fight.leechFactor : 1, togHm = tog.healMult || 1;   // round 328: the heal [A138]
  P(n(st.maxHealth) + ' health × ' + tog.maxHealthPct + '% = **' + n(togBase) + '**. Nothing multiplies it: no aura, no curse, no Improved Shadow Bolt, no Power Infusion. No spell power, no crit, no resist roll. ' + tog.chancePct + '% chance per landed damaging cast, then nothing for ' + tog.icd + ' s. It heals you for ' + n(togBase) + (togHm !== 1 ? ' × ' + togHm : '') + ' × the leech factor ' + togLf + ' = **' + n(togBase * togHm * togLf) + '**.');
  P('');

  // Succubus
  const pc = cfg.pets.succubus, m = pc.melee, pm = cb.petMelee, lash = pc.spell;
  const up = 1 + tv(build, 'unholyPower', 'petDmgPct') / 100, md = 1 + tv(build, 'masterDemonologist', 'schoolPct') / 100, all = st.mult.all;
  const spellHit = Math.max(0, st.hitPctUncapped - cb.baseHitPct), petHit = WL.petMeleeHit(st, cb), miss = Math.max(0, pm.missPct - petHit);
  const pcr = cfg.petCrit || { fromOwner: true }, petCritM = pcr.fromOwner ? st.critPct : pcr.ownMeleePct + st.gearCritPct, petCritS = pcr.fromOwner ? st.critPct : pcr.ownSpellPct + st.gearCritPct;   // round 244 [A95]
  const ownerSp = st.sp + (cfg.petSchoolSp === false ? 0 : Math.max(st.schoolSp.shadow || 0, st.schoolSp.fire || 0));   // round 244 [A26]
  const critCh = Math.max(0, petCritM - pm.critSuppressionPct), plain = 100 - miss - pm.dodgePct - pm.glancePct - critCh;
  const ap = m.apPerSp * ownerSp, dps = m.baseDps + ap / m.apPerDps, armor = WL.bossArmor(cfg), red = WL.armorReduction(cfg), swing = dps * m.swing * (1 - red) * up * all;
  const petSp = ownerSp * cfg.petSpPct / 100 + st.dkSp, lashBase = lash.base * (1 + tv(build, 'improvedSayaad', 'lashPct') / 100);
  const petShadow = up * all * md * coe, lashHit = (lashBase + lash.coef * petSp) * petShadow;
  const db = cfg.demonicBrand, brandBase = (db.baseMin + db.baseMax) / 2, brand = (brandBase + db.shadowSpCoef * (st.sp + st.schoolSp.shadow)) * petShadow;
  P('#### 6. The Succubus');
  P('- Attack table of one swing: her melee hit = 8/17 × your spell hit ' + n(spellHit) + '% = ' + n(petHit, 2) + '%; miss ' + pm.missPct + '% − ' + n(petHit, 2) + '% = **' + n(miss, 2) + '%**, dodge **' + pm.dodgePct + '%**, glancing blow **' + pm.glancePct + '%** (at ' + pm.glanceDmgPct + '% damage), crit ' +
    (pcr.fromOwner ? 'your spell crit ' + n(st.critPct, 2) : 'her own ' + pcr.ownMeleePct + ' + your gear\'s crit ' + n(st.gearCritPct, 2)) + ' − ' + pm.critSuppressionPct + ' = **' + n(critCh, 2) + '%** (× 2), normal hit the remaining **' + n(plain, 2) + '%**.');
  P('- Attack power from you: ' + n(ownerSp) + ' spell power (generic + your better school) ÷ 6 = ' + n(ap) + '. Damage per second: ' + m.baseDps + ' + ' + n(ap) + ' ÷ ' + m.apPerDps + ' = ' + n(dps, 2) + '.');
  P('- Boss armor: ' + n(cb.bossArmor, 0) + ' − armor debuffs = ' + n(armor, 0) + ' → ' + n(armor, 0) + ' ÷ (' + n(armor, 0) + ' + 5,500) = ' + n(red * 100, 2) + '% less physical damage.');
  P('- One normal swing: ' + n(dps, 2) + ' × ' + m.swing + ' s × (1 − ' + n(red, 4) + ') × ' + up.toFixed(2) + ' Unholy Power × ' + all.toFixed(2) + ' Soul Link = **' + n(swing) + '**. Master Demonologist and Curse of the Elements do not apply to melee.');
  P('- Her spell power: ' + cfg.petSpPct + '% of ' + n(ownerSp) + ' (generic + your better school) + ' + st.dkSp + ' Demonic Knowledge = ' + n(petSp) + '.');
  P('- Lash of Pain: (' + lash.base + ' × ' + (1 + tv(build, 'improvedSayaad', 'lashPct') / 100).toFixed(2) + ' Improved Sayaad + ' + lash.coef + ' × ' + n(petSp) + ') × ' + up.toFixed(2) + ' × ' + all.toFixed(2) + ' × ' + md.toFixed(2) + ' Master Demonologist × ' + coe.toFixed(2) + ' curse = **' + n(lashHit) + '**; it crits with ' + (pcr.fromOwner ? 'your spell crit' : 'her own ' + pcr.ownSpellPct + '% + your gear\'s crit') + ' (' + n(petCritS, 2) + '%) for × ' + cb.critMultiplier + '.');
  P('- Demonic Brand hit: (' + brandBase + ' + ' + db.shadowSpCoef + ' × ' + n(st.sp + st.schoolSp.shadow) + ' Shadow spell power) × the same four multipliers = **' + n(brand) + '**. It cannot miss or crit.');
  P('');

  // Life Tap
  // Round 335: + Demonheart Raiment (5) of the build's gear (× Improved Life Tap since round 406, as engine/sim.js K.tap and engine/explain.js)
  const ilt = tv(build, 'improvedLifeTap', 'manaPct'), stp = WL.gearTapPct ? WL.gearTapPct(WL.cfgFor(build, cfg)) : 0;
  const tapBase = SP.lifeTap.manaBase + st.spi, tap = tapBase * (1 + ilt / 100) * (1 + stp / 100);
  P('#### 7. Life Tap');
  P((ilt || stp ? '(' : '') + SP.lifeTap.manaBase + ' + ' + n(st.spi) + ' Spirit' + (ilt || stp ? ') × ' + [ilt ? (1 + ilt / 100).toFixed(2) + ' Improved Life Tap' : '', stp ? (1 + stp / 100).toFixed(2) + ' Demonheart Raiment (5)' : ''].filter(Boolean).join(' × ') : '') +
    ' = **' + n(tap) + ' mana** for ' + SP.lifeTap.healthCost + ' + ' + n(st.spi) + ' Spirit = ' + n(SP.lifeTap.healthCost + st.spi) + ' health (Improved Life Tap raises only the mana) and one global cooldown' +
    (ilt ? '.' : ' (this build has no Improved Life Tap; with 2/2 it would be ' + n(tapBase * 1.2 * (1 + stp / 100)) + ').'));
  P('');

  // Destruction: additive talent group
  const b2 = WL.BUILDS.filter(b => b.key === 'destro_incin_succ')[0], st2 = WL.computeStats(b2, race, cfg), t2 = WL.buildSpellTable(b2, st2, cfg);
  if (Math.abs(st2.mult.fire * st2.mult.all - 1) > 1e-9) throw new Error('worked example: the Destruction build has Fire auras this text does not cover');
  const im = t2.immolate, imS = SP.immolate, inc = t2.incinerate, inS = SP.incinerate;
  const agf = tv(b2, 'agonizingFlames', 'dmgPct'), aft = tv(b2, 'aftermath', 'immoInitPct'), snf = 1 + tv(b2, 'shadowAndFlame', 'schoolPct') / 100;
  near((imS.base + imS.coef * im.sp) * (1 + agf / 100) * (1 + aft / 100), im.directDmg, 'Immolate hit');
  near((imS.tickBase + imS.tickCoef * im.sp) * (1 + agf / 100), im.tickDmg, 'Immolate tick');
  near((inS.base + inS.coef * inc.sp) * (1 + agf / 100), inc.directDmg, 'Incinerate');
  P('#### 8. Immolate and Incinerate');
  P('Build **' + b2.short + '**, Undead, default settings; Fire spell power ' + n(st2.sp) + ' + ' + st2.schoolSp.fire + ' ' + st2.oilName + ' = ' + n(im.sp) + '. No auras: this build has no Demonology points.');
  P('- Immolate\'s hit: (' + imS.base + ' + ' + imS.coef + ' × ' + n(im.sp) + ') × (1 + ' + agf + '% Agonizing Flames) × (1 + ' + aft + '% Aftermath) = ' + n(imS.base + imS.coef * im.sp) + ' × ' + ((1 + agf / 100) * (1 + aft / 100)).toFixed(2) + ' = **' + n(im.directDmg) + '**. The two talents multiply (measured in combat logs).');
  P('- Immolate\'s burn, per tick: (' + imS.tickBase + ' + ' + imS.tickCoef + ' × ' + n(im.sp) + ') × (1 + ' + agf + '% Agonizing Flames) = **' + n(im.tickDmg) + '**; ' + im.ticks + ' ticks.');
  P('- Incinerate: (' + inS.base + ' + ' + inS.coef + ' × ' + n(inc.sp) + ') × ' + (1 + agf / 100).toFixed(2) + ' Agonizing Flames = ' + n(inc.directDmg) + '; × ' + (1 + inS.immolateBonusPct / 100).toFixed(2) + ' with Immolate on the boss × ' + coe.toFixed(2) + ' curse × ' + snf.toFixed(2) + ' Shadow and Flame (after a Shadowburn) = **' +
    n(inc.directDmg * (1 + inS.immolateBonusPct / 100) * coe * snf) + '**; a crit (' + n(inc.critPct, 2) + '%) deals × ' + n(inc.critMult, 3) + '.');
  P('');

  // Resistance
  // Round 336 (user: "this needs to be off by default"): level resistance is off by default; the example turns it on.
  const lcfg = JSON.parse(JSON.stringify(cfg)); lcfg.combat.levelResist.on = true;
  if (WL.levelResist(cfg) !== 0) throw new Error('worked example: level resistance is expected off by default (round 336)');
  const lr = WL.levelResist(lcfg), pr = WL.spellResist(lcfg, 0, 'shadow', false, 0, 'shadowBolt', false), pt = WL.spellResist(lcfg, 0, 'shadow', false, 0, 'corruption', true),
    pb = WL.spellResist(lcfg, 0, 'fire', false, 0, 'immolate', false), pv = WL.spellResist(cfg, 15, 'shadow', true, 0, 'shadowBolt', false);
  P('#### 9. Resistance before the curse, and Spell Pierce');
  P('- Level resistance is off by default: the boss resists nothing, with or without the curse. With it on (Fight & pets → Advanced), before Curse of the Elements is up the boss has ' + lr + ' level resistance: on average ' + n(-pr.mean * 100, 2) + '% of each direct hit is resisted - ' +
    pr.dist.map(d => n(d.p * 100) + '% of them lose ' + (-d.pct) + '%').join(', ') + '. A DoT or channel tick rolls a tenth of that (' + n(-pt.mean * 100, 2) + '%); so does a Rain of Fire tick, while Hellfire\'s ticks roll like hits.');
  P('- Binary spells (Immolate, Incinerate, Shadowburn, Death Coil, Bane of Agony, Drain Soul) land fully or are fully resisted: ' + n((1 - pb.landP) * 100, 2) + '% of their casts are resisted, and their hits and ticks roll no partial resists. Your demon is resisted the same way (Imp Firebolt binary, Lash of Pain and Demonic Brand partial) and gets none of your Spell Pierce.');
  P('- With the curse (or with level resistance off) the resistance is 0 and nothing is resisted. With 15 Spell Pierce on top it is −15: direct hits gain on average +' + n(pv.mean * 100, 2) + '% - ' +
    pv.dist.map(d => n(d.p * 100) + '% of hits gain ' + n(d.pct, 0) + '%').join(', ') + '. Ticks and Rain of Fire gain nothing (Spell Piercing hotfix of 2026-11-19).');
  // Round 249: the 1% cut (engine/resist.js WL.pierceBonusOn).
  const p5 = WL.spellResist(cfg, 5, 'shadow', true, 0, 'shadowBolt', false), p6 = WL.spellResist(cfg, 6, 'shadow', true, 0, 'shadowBolt', false);
  if (p5.mean !== 0 || !(p6.mean > 0)) throw new Error('worked example differs from the engine: the 1% Spell Pierce cut');
  P('- Spell Pierce gives no bonus while its share ' + 'Pierce ÷ (Pierce + 8 × level + 19) is under 1%: at level 60, 5 Spell Pierce make ' + n(-WL.fittedShare(-5, 60) * 100, 2) + '% and add nothing, 6 make ' +
    n(-WL.fittedShare(-6, 60) * 100, 2) + '% and add +' + n(p6.mean * 100, 2) + '% on average to direct hits.');
  // Round 358 (2026-12-15, a public combat-log study, EV-0301; Xn: "yes") [A151]: binary spells hit 1/6% more a point of
  // Spell Pierce beyond the resistance (engine/resist.js WL.binaryPierceHit).
  const h15 = WL.binaryPierceHit(WL.effectiveResist(cfg, 15, 'fire', true, 0)), h5 = WL.binaryPierceHit(WL.effectiveResist(cfg, 5, 'fire', true, 0)),
    h30 = WL.binaryPierceHit(WL.effectiveResist(lcfg, 30, 'fire', false, 0));
  if (Math.abs(h15 - 2.5) > 1e-9 || !(h5 > 0)) throw new Error('worked example differs from the engine: the binary Spell Pierce hit');
  P('- Binary spells also hit more (since 2026-12-15): +1/6% hit for each point of Spell Pierce beyond the resistance, the points under the 1% cut included, no cap, up to the ' +
    cfg.combat.maxHitPct + '% hit cap. 15 Spell Pierce with resistance 0 = +' + n(h15, 2) + '% hit (5 = +' + n(h5, 2) + '%); 30 Spell Pierce against the ' + lr + ' level resistance before the curse = 6 beyond = +' + n(h30, 2) + '%. Other spells and your demon: no change.');
  return out.join('\n');
})();

// ---------- write / check ----------
let text = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n'), stale = [], seen = {};
text = text.replace(/<!-- gen:([\w-]+) -->\n([\s\S]*?)<!-- \/gen:\1 -->/g, (all, name, old) => {
  if (B[name] == null) throw new Error('MECHANICS.md has an unknown block: ' + name);
  seen[name] = 1;
  const fresh = B[name] + '\n';
  if (fresh !== old) stale.push(name);
  return '<!-- gen:' + name + ' -->\n' + fresh + '<!-- /gen:' + name + ' -->';
});
Object.keys(B).forEach(k => { if (!seen[k]) throw new Error('MECHANICS.md has no block for: ' + k); });
if (process.argv.indexOf('--check') >= 0) {
  if (stale.length) { console.log('MECHANICS.md is out of date: ' + stale.join(', ') + '. Run: node tools/gen-mechanics.js'); process.exit(1); }
  console.log('MECHANICS.md is up to date (' + Object.keys(B).length + ' blocks).');
} else {
  fs.writeFileSync(FILE, text);
  console.log(stale.length ? 'MECHANICS.md updated: ' + stale.join(', ') : 'MECHANICS.md was already up to date.');
}
