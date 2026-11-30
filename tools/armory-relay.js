// Relay for the sim's "Import from the armory" (round 299) — a Cloudflare Worker. NOT DEPLOYED: the sim works without it (the
// page source is pasted, or the bookmark is used). With it, an armory link alone is enough.
//
// What it does: GET <worker address>?u=<armory character link>, only from https://xnwlk.github.io and localhost. It fetches
// that one public page (only https://worldofwarcraft.blizzard.com/<locale>/forever/<region>/armory/character/<slug>), takes the
// character out of it and answers with the trimmed JSON the sim needs (the same trimming as the bookmark). It sends no cookies
// and no visitor data to the armory, keeps no log, and holds an answer for 5 minutes. It never returns the page itself.
//
// How to set it up (about ten minutes, a free Cloudflare account is enough: 100,000 requests a day):
//   1. Sign in at https://dash.cloudflare.com → Compute (Workers) → Workers & Pages → Create → Worker ("Hello World").
//      Name it, for example, warlock-armory, and press Deploy.
//   2. Press "Edit code", delete what is there, paste this whole file in, press Deploy.
//   3. Copy the address it shows (https://warlock-armory.<your name>.workers.dev).
//   4. Recommended: Settings → Observability → leave Workers Logs off. If it is used a lot: Security → WAF → a rate limiting
//      rule on the address (for example 20 requests a minute per visitor; needs an own domain).
//   5. Put the address into WL.ARMORY_RELAY in app/armory.js ('https://warlock-armory.<your name>.workers.dev/'), run the tests,
//      push. The dialog then shows an Import button next to the link. Empty string = off again.
//   6. Check: open the sim on xnwlk.github.io, paste an armory link, press Import. If it says the armory did not answer, the
//      armory refuses requests from Cloudflare: set WL.ARMORY_RELAY back to '' (the paste and the bookmark keep working).
// The artifact copy of the sim may not call other addresses, so the relay works on the GitHub page only.
// Before using it, read the armory site's terms about automated requests; each import is one request made for one visitor.

const ORIGINS = ['https://xnwlk.github.io'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const HOST = 'worldofwarcraft.blizzard.com';
const REGIONS = ['us', 'eu', 'kr', 'tw'];
const TIMEOUT_MS = 10000, MAX_BYTES = 3000000, CACHE_SECONDS = 300;

// The same text as WL.armoryReduce in app/armory.js (tests/test-round299.js compares them).
const armoryReduce = function (state) {
  function pick(o, ks) { var r = {}; ks.split(' ').forEach(function (k) { if (o && o[k] != null) r[k] = o[k]; }); return r; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  var c = (state && state.character) || {}, o = pick(c, 'name surname slug region level isOutdated'), s = c.stats || {}, b = s.basic || {}, seen = {}, list = [], all;
  o.race = pick(c.race, 'enum name'); o['class'] = pick(c['class'], 'enum name'); o.ruleset = pick(c.ruleset, 'name');
  o.lastUpdatedTimestamp = pick(c.lastUpdatedTimestamp, 'iso8601'); o.gear = {};
  Object.keys(c.gear || {}).forEach(function (k) {
    var i = c.gear[k], t, set; if (!i || !i.id) { return; }
    t = i.set && (i.set.item_set || i.set);
    set = t ? { id: t.id, name: t.name, effects: arr(i.set.effects).filter(function (e) { return e && e.is_active; }).map(function (e) { return pick(e, 'required_count is_active display_string'); }) } : undefined;
    o.gear[k] = { id: i.id, name: i.name, quality: pick(i.quality, 'type'), inventory_type: pick(i.inventory_type, 'type'), item_subclass: pick(i.item_subclass, 'id'),
      stats: arr(i.stats).map(function (x) { return { type: pick(x && x.type, 'type name'), value: x && x.value }; }),
      enchantments: arr(i.enchantments).map(function (x) { return { display_string: x && x.display_string, enchantment_id: x && x.enchantment_id, source_item: pick(x && x.source_item, 'id name'), enchantment_slot: pick(x && x.enchantment_slot, 'id type') }; }),
      bonus_list: i.bonus_list, spells: arr(i.spells).map(function (x) { return pick(x, 'description'); }), set: set };
  });
  o.specs = arr(c.specs).map(function (x) { return { id: x && x.id, spentPoints: x && x.spentPoints, talents: arr(x && x.talents).map(function (t) { return pick(t, 'id name rank'); }) }; });
  all = arr(b.primary).concat(arr(s.overview)); arr(s.groups).forEach(function (g) { all = all.concat(arr(g && g.stats)); });
  all.forEach(function (x) {
    if (!x || seen[x.enum] || !/^(INTELLECT|STAMINA|SPIRIT|SPELLPOWER|CRITICALSTRIKE|HASTE|MANAREGEN|HEALTH|MANA)$/.test(x.enum)) { return; }
    seen[x.enum] = 1; list.push({ enum: x.enum, value: pick(x.value, 'value') });
  });
  o.stats = { groups: [{ stats: list }] };
  return { character: o };
};

function originOf(request) {
  const o = request.headers.get('Origin') || '';
  return ORIGINS.includes(o) || LOCAL.test(o) ? o : null;
}
// Only the exact host and path; rebuilt from its parts.
function targetOf(text) {
  let u, slug;
  if (!text || text.length > 300 || /[\s\\<>"'`]/.test(text)) return null;
  try { u = new URL(text); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.hostname !== HOST || u.port || u.username || u.password) return null;
  const m = /^\/(?:[a-z]{2}-[a-z]{2}\/)?forever\/([a-z]{2})\/armory\/character\/([^/]+)\/?$/i.exec(u.pathname);
  if (!m || !REGIONS.includes(m[1].toLowerCase())) return null;
  try { slug = decodeURIComponent(m[2]); } catch (e) { return null; }
  if (!/^[\p{L}\p{M}\p{N}-]{2,80}$/u.test(slug)) return null;
  return 'https://' + HOST + '/en-us/forever/' + m[1].toLowerCase() + '/armory/character/' + encodeURIComponent(slug);
}
function scan(text, at) {                                 // the JSON object that starts at text[at] === '{'
  let d = 0, inStr = false;
  for (let i = at; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (inStr) { if (ch === 92) i++; else if (ch === 34) inStr = false; continue; }
    if (ch === 34) inStr = true; else if (ch === 123) d++; else if (ch === 125 && --d === 0) return text.slice(at, i + 1);
  }
  return null;
}
function characterOf(html) {
  const re = /characterProfileInitialState\s*=\s*(?=\{)/g; let m;
  while ((m = re.exec(html))) {
    const json = scan(html, m.index + m[0].length); if (!json) continue;
    try { const o = JSON.parse(json); if (o && o.character && o.character.class) return armoryReduce(o); } catch (e) { /* the next one */ }
  }
  return null;
}
async function textOf(res) {                              // the body, at most MAX_BYTES of it
  const rd = res.body.getReader(), dec = new TextDecoder(); let n = 0, out = '';
  for (;;) {
    const r = await rd.read(); if (r.done) return out + dec.decode();
    n += r.value.length; if (n > MAX_BYTES) { await rd.cancel(); throw new Error('too big'); }
    out += dec.decode(r.value, { stream: true });
  }
}
function answer(origin, status, body) {
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin', 'Cache-Control': status === 200 ? 'private, max-age=' + CACHE_SECONDS : 'no-store' };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: h });
}

export default {
  async fetch(request, env, ctx) {
    const origin = originOf(request);
    if (!origin) return answer(null, 403, { error: 'origin' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } });
    if (request.method !== 'GET') return answer(origin, 405, { error: 'method' });
    let target = targetOf(new URL(request.url).searchParams.get('u'));
    if (!target) return answer(origin, 400, { error: 'link' });

    const cache = typeof caches !== 'undefined' && caches.default, key = new Request(target);
    if (cache) { const hit = await cache.match(key); if (hit) return answer(origin, 200, await hit.text()); }

    let res, html, signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      for (let hop = 0; hop < 2; hop++) {                 // one redirect, and only to another character link
        res = await fetch(target, { redirect: 'manual', signal, headers: { 'Accept': 'text/html', 'Accept-Language': 'en-US' } });
        if (res.status < 300 || res.status >= 400) break;
        let next = null; try { next = targetOf(new URL(res.headers.get('Location') || '', target).href); } catch (e) { next = null; }
        if (!next || next === target || hop) return answer(origin, 404, { error: 'not-found' });
        target = next;
      }
      if (res.status === 404 || res.status === 410) return answer(origin, 404, { error: 'not-found' });
      if (res.status === 401 || res.status === 403 || res.status === 451) return answer(origin, 502, { error: 'armory' });
      if (res.status === 429) return answer(origin, 429, { error: 'busy' });
      if (!res.ok) return answer(origin, 502, { error: 'armory' });
      html = await textOf(res);
    } catch (e) { return answer(origin, 504, { error: 'timeout' }); }

    const c = characterOf(html);
    if (!c) return answer(origin, 451, { error: 'private' });     // a page without a character
    const body = JSON.stringify(c);
    if (cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + CACHE_SECONDS } })));
    return answer(origin, 200, body);
  },
};
