const VIBES = [
  {k:"saved", l:"♥ My Favorites"},
  {k:"water", l:"🌊 On the water"},
  {k:"music", l:"🎸 Live music"},
  {k:"dog", l:"🐶 Bring the pup"},
  {k:"cheap", l:"💸 Cheap eats"},
  {k:"date", l:"🕯 Date night"},
  {k:"breakfast", l:"🥞 Breakfast"},
  {k:"brewery", l:"🍺 Breweries"},
  {k:"family", l:"👨‍👩‍👧 Family"},
  {k:"oceanfront", l:"🏖 Oceanfront"}
];
const DO_VIBES = [
  {k:"saved", l:"♥ My Favorites"},
  {k:"holiday", l:"🎄 Holiday"},
  {k:"free", l:"🆓 Free"},
  {k:"kids", l:"🧒 Kids"},
  {k:"rainy", l:"☔ Rainy day"},
  {k:"outdoor", l:"🌳 Outdoors"},
  {k:"night", l:"🌙 Shows & nights"},
  {k:"pier", l:"🎣 Piers"}
];
const TAG_LABEL = {holiday:"Holiday", free:"Free", kids:"Kids", rainy:"Indoors", outdoor:"Outdoors", night:"Evenings", pier:"Pier", water:"Waterfront", music:"Live music", dog:"Dog-friendly", breakfast:"Breakfast", date:"Date night", brewery:"Brewery", family:"Family", oceanfront:"Oceanfront"};
const GRADS = ["#ffd6a5,#ffadad","#caffbf,#9bf6ff","#bdb2ff,#ffc6ff","#fdffb6,#ffd6a5","#a0c4ff,#bdb2ff","#9bf6ff,#caffbf"];
const DAYS = ["Su","Mo","Tu","We","Th","Fr","Sa"];
const DAY_NAMES = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const WHEN_MIN = {breakfast:8*60, lunch:12*60, dinner:19*60, late:22*60};

const update = () => { render(); fit(); };
const state = {mode:/[?&]do(&|=|$)/.test(location.search) ? "do" : "eat", vibes:new Set(), price:0, when:"any", day:new Date().getDay(), q:"", me:null, hl:null};
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem("gse-saved") || "[]")); } catch (e) {}
let ratings = {};
try { ratings = JSON.parse(localStorage.getItem("gse-ratings") || "{}") || {}; } catch (e) {}
const persist = () => { try { localStorage.setItem("gse-saved", JSON.stringify([...saved])); localStorage.setItem("gse-ratings", JSON.stringify(ratings)); } catch (e) {} };
const favLabel = () => "♥ My Favorites" + (saved.size ? " (" + saved.size + ")" : "");
const stars = id => `<div class="rate" aria-label="Your rating"><span>${ratings[id] ? "Your rating" : "Rate it"}</span>${[1,2,3,4,5].map(n => `<button data-star="${n}" data-for="${id}" class="${n <= (ratings[id] || 0) ? "on" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join("")}</div>`;

// Parses OpenStreetMap hours, e.g. "Mo-Th 11:00-15:00,17:00-21:00; Fr,Sa 11:00-02:00; Su off".
// week[day] is a list of [open, close] minute spans; close runs past 1440 when a place closes after midnight.
const DAY_RE = "(?:Mo|Tu|We|Th|Fr|Sa|Su)";
function parseHours(h) {
  if (!h) return null;
  const week = Array.from({length:7}, () => []);
  const rules = h.split(";").flatMap(r => r.split(new RegExp(`,\\s+(?=${DAY_RE})`))).map(s => s.trim()).filter(Boolean);
  for (const rule of rules) {
    const m = rule.match(new RegExp(`^(${DAY_RE}(?:-${DAY_RE})?(?:,${DAY_RE}(?:-${DAY_RE})?)*)\\s*(.*)$`));
    const dayPart = m ? m[1] : "Mo-Su", timePart = (m ? m[2] : rule).trim();
    const days = new Set();
    for (const seg of dayPart.split(",")) {
      const [a, b] = seg.split("-").map(d => DAYS.indexOf(d));
      if (b === undefined) days.add(a);
      else for (let i = a; ; i = (i + 1) % 7) { days.add(i); if (i === b) break; }
    }
    const spans = [];
    if (!/^(off|closed)?$/i.test(timePart)) {
      for (const t of timePart.split(",")) {
        const tm = t.match(/(\d{1,2}):(\d\d)\s*-+\s*(\d{1,2}):(\d\d)/);
        if (!tm) continue;
        const o = +tm[1] * 60 + +tm[2]; let c = +tm[3] * 60 + +tm[4];
        if (c <= o) c += 1440;
        spans.push([o, c]);
      }
    }
    days.forEach(d => week[d] = spans);
  }
  return week;
}
PLACES.forEach(p => p.week = parseHours(p.h));
const THINGS = window.THINGS || [];
THINGS.forEach(p => p.week = parseHours(p.h));
const DATA = () => state.mode === "do" ? THINGS : PLACES;

const fmt = m => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; };

// Returns the span open at this moment, including last night's hours that run past midnight.
const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’`.]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
function spanAt(p, day, min) {
  return p.week[day].find(s => min >= s[0] && min < s[1]) ||
    p.week[(day + 6) % 7].find(s => s[1] > 1440 && min + 1440 < s[1]);
}

function openAt(p, day, min) {
  if (!p.week) return null;
  return !!spanAt(p, day, min);
}

function statusNow(p) {
  if (!p.week) return {cls:"unk", txt:p.hn || "Hours not confirmed yet"};
  const d = new Date(), day = d.getDay(), min = d.getHours() * 60 + d.getMinutes();
  const s = spanAt(p, day, min);
  if (s) return {cls:"open", txt:`Open · closes ${fmt(s[1])}`};
  const later = p.week[day].find(x => x[0] > min);
  if (later) return {cls:"closed", txt:`Closed · opens ${fmt(later[0])}`};
  for (let i = 1; i <= 7; i++) { const n = p.week[(day + i) % 7][0]; if (n) return {cls:"closed", txt:`Closed · opens ${i === 1 ? "tomorrow" : DAY_NAMES[(day + i) % 7]} ${fmt(n[0])}`}; }
  return {cls:"closed", txt:"Closed"};
}

function miles(a, b) {
  const R = 3958.8, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function matches(p) {
  for (const v of state.vibes) {
    if (v === "cheap") { if (p.p !== 1) return false; }
    else if (v === "free" && state.mode === "do") { if (p.cost !== "Free") return false; }
    else if (v === "saved") { if (!saved.has(p.id)) return false; }
    else if (!p.tags.includes(v)) return false;
  }
  if (state.mode === "eat" && state.price && p.p !== state.price) return false;
  if (state.when !== "any") {
    const now = new Date();
    const min = state.when === "now" ? now.getHours() * 60 + now.getMinutes() : WHEN_MIN[state.when];
    const day = state.when === "now" ? now.getDay() : state.day;
    if (openAt(p, day, min) === false) return false; // unknown hours stay visible
  }
  if (state.q) {
    // Forgiving search: ignores capitals, apostrophes, accents and punctuation ("driftwoods" finds "Driftwood's").
    const hay = norm(p.n + " " + p.c + " " + p.area + " " + (p.d || "")), tight = hay.replace(/ /g, "");
    if (!norm(state.q).split(" ").every(w => hay.includes(w) || tight.includes(w))) return false;
  }
  return true;
}

// ---------- UI ----------
const $ = id => document.getElementById(id);
function setMode(m) {
  state.mode = m; state.vibes.clear(); state.hl = null;
  $("vibes").innerHTML = (m === "do" ? DO_VIBES : VIBES).map(v => `<button class="vibe" data-k="${v.k}">${v.k === "saved" ? favLabel() : v.l}</button>`).join("");
  [...$("mode").children].forEach(b => b.classList.toggle("on", b.dataset.m === m));
  $("price").style.display = m === "do" ? "none" : "";
  $("ask").innerHTML = m === "do" ? "What do you feel like <span>doing</span>?" : "What's the <span>vibe</span> tonight?";
  $("q").placeholder = m === "do" ? "🔎 Search piers, museums, shows…" : "🔎 Search a restaurant or food…";
  try { history.replaceState(null, "", m === "do" ? "?do" : location.pathname); } catch (e) {}
}
$("mode").onclick = e => { const b = e.target.closest("button"); if (!b || b.dataset.m === state.mode) return; setMode(b.dataset.m); update(); };
$("price").innerHTML = ["All", "$", "$$", "$$$", "$$$$"].map((l, i) => `<button data-p="${i}" class="${i === 0 ? "on" : ""}">${l}</button>`).join("");
$("day").innerHTML = DAY_NAMES.map((d, i) => `<option value="${i}" ${i === state.day ? "selected" : ""}>${i === new Date().getDay() ? "Today" : d}</option>`).join("");

$("vibes").onclick = e => { const b = e.target.closest(".vibe"); if (!b) return; const k = b.dataset.k; state.vibes.has(k) ? state.vibes.delete(k) : state.vibes.add(k); b.classList.toggle("on"); update(); };
$("price").onclick = e => { const b = e.target.closest("button"); if (!b) return; state.price = +b.dataset.p; [...$("price").children].forEach(x => x.classList.toggle("on", x === b)); update(); };
$("when").onchange = e => { state.when = e.target.value; $("day").style.display = state.when === "now" ? "none" : ""; update(); };
$("day").onchange = e => { state.day = +e.target.value; update(); };
// On a phone, pressing Search/Enter hides the keyboard and jumps to the results.
$("q").onkeydown = e => { if (e.key === "Enter") { e.target.blur(); if (window.matchMedia("(max-width:820px)").matches) $("main").scrollIntoView({behavior:"smooth", block:"start"}); } };
$("q").oninput = e => { state.q = e.target.value.trim(); update(); };
$("viewtoggle").onclick = () => { const m = $("main").classList.toggle("showmap"); $("viewtoggle").textContent = m ? "📋 List" : "🗺 Map"; if (m) setTimeout(() => { map.invalidateSize(); fit(); }, 50); };

// ---------- Map ----------
const map = L.map("map", {zoomControl:false}).setView([33.70, -78.88], 11);
L.control.zoom({position:"topright"}).addTo(map);
// OpenFreeMap: free vector tiles, no key, commercial use allowed.
// Backup: if it fails to load, switch to OpenStreetMap's standard map.
let baseGL = null, usingBackup = false;
function backupMap() {
  if (usingBackup) return; usingBackup = true;
  if (baseGL) { try { map.removeLayer(baseGL); } catch (e) {} }
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'}).addTo(map);
}
try {
  baseGL = L.maplibreGL({style:"https://tiles.openfreemap.org/styles/liberty", attribution:'<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'}).addTo(map);
  const gl = baseGL.getMaplibreMap();
  gl.on("error", () => { if (!gl.isStyleLoaded()) backupMap(); });
  setTimeout(() => { if (!gl.isStyleLoaded()) backupMap(); }, 10000);
} catch (e) { backupMap(); }
const layer = L.layerGroup().addTo(map);
let meMarker = null;

// Opens an email to us with the subject started for them.
const MSG = t => `mailto:hello@grandstrandeats.com?subject=${encodeURIComponent(t.replace(/:\s*$/, ""))}`;
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// v = date we last checked a listing, "YYYY-MM-DD".
const checked = v => `${MON[+v.slice(5, 7) - 1]} ${v.slice(0, 4)}`;
// Shown under a search: a Google search for the name, and a way to ask us to add it.
function notListed(q) {
  const isDo = state.mode === "do";
  return `<div class="todo"><div class="todo-h">Not seeing “${esc(q)}”?</div>
    <div class="todo-links"><a href="https://www.google.com/search?q=${encodeURIComponent(q + " Myrtle Beach SC")}" target="_blank" rel="noopener">🔎 Search Google for it</a><a href="${MSG(`Please add this ${isDo ? "to Things to do" : "restaurant"} on Grand Strand Eats: ${q}`)}" target="_blank" rel="noopener">➕ Ask us to add it</a></div>
    <div class="todo-f">We only list local spots, no chains. Asking opens an email to hello@grandstrandeats.com.</div></div>`;
}

function card(p, i) {
  const st = statusNow(p);
  const dist = state.me ? `${miles(state.me, p).toFixed(1)} mi · ` : "";
  const isDo = state.mode === "do";
  const menu = p.web || `https://www.google.com/search?q=${encodeURIComponent(p.n + " " + p.area + " SC" + (isDo ? "" : " menu"))}`;
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
  return `<article class="card ${state.hl === p.id ? "hl" : ""} ${p.f ? "feat" : ""}" id="c${p.id}" data-id="${p.id}">
    <div class="thumb" style="background:linear-gradient(135deg,${GRADS[i % GRADS.length]})">${p.e}</div>
    <div>
      <div class="name"><span>${p.n}</span><button class="heart" data-save="${p.id}" aria-label="${saved.has(p.id) ? "Remove from My Favorites" : "Add to My Favorites"}" title="${saved.has(p.id) ? "In My Favorites" : "Add to My Favorites"}">${saved.has(p.id) ? "❤️" : "🤍"}</button></div>${saved.has(p.id) ? stars(p.id) : ""}
      <div class="meta">${dist}${p.area} · ${p.c}${p.p ? ` · <b>${"$".repeat(p.p)}</b>` : ""}${p.cost ? ` · <b>${p.cost}</b>` : ""}</div>
      ${p.d ? `<div class="desc">${p.d}</div>` : ""}${p.lp ? `<div class="desc">🙋 Locals' Pick: ${p.lp.o ? `${p.lp.n} ${p.lp.w ? "always orders" : "recommends"} the ${p.lp.o.replace(/ \([^()]*\)$/, "")}` : p.lp.q ? `“${p.lp.q}”` : `${p.lp.n} recommends this spot`}</div>` : ""}
      <div class="status" style="color:var(--${st.cls})"><span class="dot" style="background:var(--${st.cls})"></span>${st.txt}</div>${p.v ? `<span class="chk">✓ Checked ${checked(p.v)}</span>` : ""}
      <div class="tags">${p.f ? `<span class="tag feat">⭐ Featured</span>` : ""}${p.tags.filter(t => TAG_LABEL[t]).map(t => `<span class="tag">${TAG_LABEL[t]}</span>`).join("")}</div>
      <div class="acts">
        ${!isDo && window.SPOT_SLUG && SPOT_SLUG[p.id] ? `<a class="more" href="spot/${SPOT_SLUG[p.id]}/">ℹ️ Details</a>` : ""}
        <a href="${menu}" target="_blank" rel="noopener">${isDo ? "🌐 Website" : "📖 Menu"}</a>
        <a href="${dir}" target="_blank" rel="noopener">🧭 Go</a>
        ${p.tel ? `<a href="tel:${p.tel}">📞 Call</a>` : ""}
        <a class="fix" href="${MSG(`Update for ${p.n} (${p.area}): `)}" target="_blank" rel="noopener" title="Closed, moved or wrong info? Tell us">✏️ Fix</a>
      </div>
    </div>
  </article>`;
}

// GetYourGuide affiliate links (partner GFIFJ6X), shown as a "Things to do" box in the list.
const GYG = q => `https://www.getyourguide.com/s/?q=${encodeURIComponent(q)}&partner_id=GFIFJ6X&utm_medium=online_publisher`;
// Stay22 hotel links (aid grandstrandeats): a Booking.com search for the area.
const STAY = a => `https://www.stay22.com/allez/booking?link=${encodeURIComponent("https://www.booking.com/searchresults.html?ss=" + a + ", South Carolina")}&aid=grandstrandeats`;
const STAY_AREAS = ["Myrtle Beach", "North Myrtle Beach", "Surfside Beach", "Murrells Inlet", "Garden City"];
const TODO = [
  ["🐬", "Dolphin cruises", "Myrtle Beach dolphin"],
  ["🌅", "Sunset cruises", "Myrtle Beach sunset cruise"],
  ["🎭", "Dinner shows", "Myrtle Beach dinner show"],
  ["🛶", "Kayak & river tours", "Myrtle Beach kayak"],
  ["🎣", "Fishing trips", "Myrtle Beach fishing"],
  ["🎟", "All things to do", "Myrtle Beach"],
];
function todoBox() {
  return `<div class="todo"><div class="todo-h">After dinner: things to do on the Grand Strand</div>
    <div class="todo-links">${TODO.map(([e, label, q]) => `<a href="${GYG(q)}" target="_blank" rel="noopener sponsored">${e} ${label}</a>`).join("")}</div>
    <div class="todo-h" style="margin-top:12px">Where to stay</div>
    <div class="todo-links">${STAY_AREAS.map(a => `<a href="${STAY(a)}" target="_blank" rel="noopener sponsored">🏨 ${a}</a>`).join("")}</div>
    <div class="todo-f">Tours booked through GetYourGuide, hotels through Stay22. Affiliate links.</div></div>`;
}

// "Popular guides" box in the list (after the 14th card): the most-searched guides, seasonal first.
const GUIDES_EAT = [
  ["🎄", "Christmas lights & events", "christmas-lights-myrtle-beach"],
  ...(new Date() < new Date("2026-12-26") ? [["🍽", "Open on Christmas", "restaurants-open-christmas-day-myrtle-beach"]] : []),
  ...(new Date() < new Date("2027-01-03") ? [["🎆", "Open New Year's Day", "restaurants-open-new-years-day-myrtle-beach"]] : []),
  ...(new Date() < new Date("2026-11-27") ? [["🦃", "Open on Thanksgiving", "restaurants-open-thanksgiving-myrtle-beach"]] : []),
  ...(new Date() < new Date("2027-01-18") ? [["🍴", "Restaurant Week", "restaurant-week-myrtle-beach"]] : []),
  ...(new Date() < new Date("2027-02-15") ? [["❤️", "Valentine's dinner", "valentines-day-restaurants-myrtle-beach"]] : []),
  ["📅", "Events 2027", "myrtle-beach-events"],
  ["🙋", "Locals recommend", "what-myrtle-beach-locals-recommend"],
  ["🌊", "On the water", "waterfront-restaurants-myrtle-beach"],
  ["🦐", "Seafood", "seafood-restaurants-myrtle-beach"],
  ["🦀", "Seafood buffets", "buffets-myrtle-beach"],
  ["🥞", "Breakfast", "breakfast-myrtle-beach"],
  ["🥪", "Lunch", "lunch-myrtle-beach"],
  ["💸", "Cheap eats", "cheap-eats-myrtle-beach"],
  ["🌿", "Murrells Inlet & MarshWalk", "murrells-inlet-restaurants"],
  ["🏛", "Conway", "conway-sc-restaurants"],
  ["📺", "Diners, Drive-Ins & Dives", "diners-drive-ins-and-dives-myrtle-beach"],
];
const GUIDES_DO = [
  ["🎄", "Christmas lights & events", "christmas-lights-myrtle-beach"],
  ["📅", "Events 2027", "myrtle-beach-events"],
  ["🆓", "Free things to do", "free-things-to-do-myrtle-beach"],
  ["🧒", "With kids", "things-to-do-myrtle-beach-with-kids"],
  ["☔", "Rainy day", "rainy-day-things-to-do-myrtle-beach"],
  ["🎣", "Fishing piers", "myrtle-beach-fishing-piers"],
  ["🎡", "All things to do", "things-to-do-myrtle-beach"],
];
function guidesBox() {
  const g = state.mode === "do" ? GUIDES_DO : GUIDES_EAT;
  return `<div class="todo guidebox"><div class="todo-h">Popular local guides</div>
    <div class="todo-links">${g.map(([e, l, s]) => `<a href="${s}/">${e} ${l}</a>`).join("")}</div></div>`;
}

let shown = [];
function render() {
  shown = DATA().filter(matches);
  // Featured spots go first unless the list is sorted by distance.
  if (state.me) shown.sort((a, b) => miles(state.me, a) - miles(state.me, b));
  else shown.sort((a, b) => (b.f || 0) - (a.f || 0));
  // In My Favorites, the highest-rated spots go first.
  if (state.vibes.has("saved")) shown.sort((a, b) => (ratings[b.id] || 0) - (ratings[a.id] || 0));
  const list = $("list");
  list.innerHTML = (state.mode === "do" ? `<div class="note">🎡 New: ${THINGS.length} things to do on the Grand Strand, from free parks and piers to shows. Hours and prices change by season, so check the website before you go.</div>` : `<div class="note">📍 ${PLACES.length} local Grand Strand spots, no chains. Hours and prices change often, so call before you go.</div>`) + `
    <div class="count"><span>${shown.length} ${state.mode === "do" ? "thing" : "spot"}${shown.length === 1 ? "" : "s"} match</span>${state.vibes.size || state.price || state.when !== "any" || state.q ? `<button class="iconbtn" id="clear">Clear</button>` : ""}</div>` +
    (shown.length ? shown.map((p, i) => (i === 6 ? todoBox() : "") + (i === 14 ? guidesBox() : "") + card(p, i)).join("") + (shown.length <= 6 ? todoBox() : "") + (shown.length <= 14 ? guidesBox() : "") + (state.q ? notListed(state.q) : "") : (state.q ? `<div class="empty" style="padding:22px 10px">“${esc(state.q)}” isn't on our map yet.${state.vibes.size || state.price || state.when !== "any" ? " Your filters are still on, so try Clear first." : ""}</div>` + notListed(state.q) : `<div class="empty">${state.vibes.has("saved") && !saved.size ? "Your favorites list is empty. Tap the 🤍 heart on any spot to add it, then give it your own star rating. Your list is saved on this phone." : "No matches. Try fewer vibes."}</div>`) + todoBox()) +
    `<div class="foot">Some links on Grand Strand Eats are affiliate links. If you book a tour, activity or stay through them, we may earn a small commission at no extra cost to you. Spots marked ⭐ Featured may be paid placements; every other listing is free.<div class="guides">Closed, moved or wrong info? Tap ✏️ Fix on the listing, or <a href="${MSG("Update for Grand Strand Eats: ")}" target="_blank" rel="noopener">email us</a>.</div><div class="guides">Things to do: <a href="christmas-lights-myrtle-beach/">Christmas lights & holiday events</a> · <a href="things-to-do-myrtle-beach/">Things to do in Myrtle Beach</a> · <a href="free-things-to-do-myrtle-beach/">Free things to do</a> · <a href="things-to-do-myrtle-beach-with-kids/">With kids</a> · <a href="rainy-day-things-to-do-myrtle-beach/">Rainy day</a> · <a href="myrtle-beach-fishing-piers/">Fishing piers</a></div><div class="guides">Restaurant guides: <a href="restaurants-open-thanksgiving-myrtle-beach/">Open on Thanksgiving</a> · <a href="waterfront-restaurants-myrtle-beach/">Waterfront restaurants</a> · <a href="seafood-restaurants-myrtle-beach/">Seafood restaurants</a> · <a href="buffets-myrtle-beach/">Seafood buffets</a> · <a href="steakhouses-myrtle-beach/">Steakhouses</a> · <a href="breakfast-myrtle-beach/">Myrtle Beach breakfast</a> · <a href="murrells-inlet-restaurants/">Murrells Inlet &amp; MarshWalk</a> · <a href="north-myrtle-beach-restaurants/">North Myrtle Beach</a> · <a href="surfside-beach-restaurants/">Surfside Beach</a> · <a href="garden-city-restaurants/">Garden City</a> · <a href="pawleys-island-restaurants/">Pawleys Island &amp; Litchfield</a> · <a href="market-common-restaurants/">Market Common</a> · <a href="conway-sc-restaurants/">Conway</a> · <a href="romantic-restaurants-myrtle-beach/">Date night</a> · <a href="italian-restaurants-myrtle-beach/">Italian</a> · <a href="pizza-myrtle-beach/">Pizza</a> · <a href="mexican-restaurants-myrtle-beach/">Mexican</a> · <a href="live-music-myrtle-beach/">Live music</a> · <a href="lunch-myrtle-beach/">Lunch</a> · <a href="cheap-eats-myrtle-beach/">Cheap eats</a> · <a href="diners-drive-ins-and-dives-myrtle-beach/">Diners, Drive-Ins and Dives</a> · <a href="family-restaurants-myrtle-beach/">Kid-friendly</a> · <a href="grande-dunes-restaurants/">Grande Dunes</a> · <a href="broadway-at-the-beach-restaurants/">Broadway at the Beach</a> · <a href="barefoot-landing-restaurants/">Barefoot Landing</a> · <a href="main-street-north-myrtle-beach-restaurants/">Main Street NMB</a></div><div class="guides"><a href="about/">About</a> · <a href="privacy/">Privacy</a> · <a href="contact/">Contact</a></div></div>`;
  const c = $("clear"); if (c) c.onclick = clearAll;

  layer.clearLayers();
  shown.forEach(p => {
    const st = statusNow(p);
    const icon = L.divIcon({className:"", html:`<div class="pin ${st.cls === "closed" ? "closed" : ""}"><span>${p.e}</span></div>`, iconSize:[34, 34], iconAnchor:[17, 34]});
    L.marker([p.lat, p.lon], {icon}).addTo(layer).bindPopup(`${p.n}<br><small>${st.txt}</small>`).on("click", () => highlight(p.id, false));
  });
}

// Zooms the map to whatever matches after a filter change.
function fit() {
  if (!shown.length) return;
  const pts = shown.map(p => [p.lat, p.lon]);
  if (state.me) pts.push([state.me.lat, state.me.lon]);
  map.fitBounds(pts, {padding:[40, 40], maxZoom:15});
}

function clearAll() {
  state.vibes.clear(); state.price = 0; state.when = "any"; state.q = "";
  document.querySelectorAll(".vibe").forEach(b => b.classList.remove("on"));
  [...$("price").children].forEach((x, i) => x.classList.toggle("on", i === 0));
  $("when").value = "any"; $("q").value = ""; $("day").style.display = "";
  update();
}

function highlight(id, fly) {
  state.hl = id;
  const p = DATA().find(x => x.id === id);
  document.querySelectorAll(".card").forEach(c => c.classList.toggle("hl", +c.dataset.id === id));
  const el = $("c" + id); if (el && getComputedStyle($("list")).display !== "none") el.scrollIntoView({behavior:"smooth", block:"center"});
  if (fly && p) map.flyTo([p.lat, p.lon], 15, {duration:.8});
}

$("list").onclick = e => {
  const s = e.target.closest("[data-save]");
  const favBtn = () => { const b = document.querySelector('.vibe[data-k="saved"]'); if (b) b.textContent = favLabel(); };
  const r = e.target.closest("[data-star]");
  if (r) { const id = +r.dataset.for, n = +r.dataset.star; if (ratings[id] === n) delete ratings[id]; else ratings[id] = n; saved.add(id); persist(); favBtn(); render(); return; }
  if (s) { const id = +s.dataset.save; if (saved.has(id)) { saved.delete(id); delete ratings[id]; } else saved.add(id); persist(); favBtn(); render(); return; }
  if (e.target.closest("a")) return;
  const c = e.target.closest(".card"); if (c) highlight(+c.dataset.id, true);
};

$("surprise").onclick = () => {
  if (!shown.length) return;
  const p = shown[Math.floor(Math.random() * shown.length)];
  if (window.matchMedia("(max-width:820px)").matches && !$("main").classList.contains("showmap")) { highlight(p.id, true); }
  else { highlight(p.id, true); }
  layer.eachLayer(m => { const ll = m.getLatLng(); if (ll.lat === p.lat && ll.lng === p.lon) setTimeout(() => m.openPopup(), 700); });
};

$("near").onclick = () => {
  if (!navigator.geolocation) return alert("Location isn't available on this device.");
  $("near").textContent = "📍 Finding you…";
  navigator.geolocation.getCurrentPosition(pos => {
    state.me = {lat:pos.coords.latitude, lon:pos.coords.longitude};
    $("near").textContent = "📍 Nearest first"; $("near").classList.add("on");
    if (meMarker) meMarker.remove();
    meMarker = L.marker([state.me.lat, state.me.lon], {icon:L.divIcon({className:"", html:'<div class="me"></div>', iconSize:[16, 16]})}).addTo(map);
    map.flyTo([state.me.lat, state.me.lon], 12);
    render();
  }, () => { $("near").textContent = "📍 Near me"; alert("Couldn't get your location. Check that location is allowed for this site."); }, {timeout:10000});
};

// ---------- Install as an app ----------
let deferred = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").style.display = "flex"; });
$("install").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("install").style.display = "none"; };
// iPhone/iPad: no install prompt, so show Add to Home Screen steps
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
if (isIOS && !isStandalone) {
  $("iosinstall").style.display = "flex";
  $("iosinstall").onclick = () => { $("iosnote").hidden = false; };
  $("iosclose").onclick = () => { $("iosnote").hidden = true; };
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

setMode(state.mode);
render();
// "Food near me" links from guide and spot pages land on /?near: sort by distance right away.
if (/[?&]near(&|=|$)/.test(location.search)) {
  try { history.replaceState(null, "", location.pathname); } catch (e) {}
  $("near").click();
}
setInterval(render, 60000); // keeps "open now" current
