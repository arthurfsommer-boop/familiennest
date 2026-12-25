// Familiennest – die App (Bildschirm, Knöpfe, Abgleich mit dem Server)
import * as Z from "./zeit.js";
import { spielDerWoche, SPIELE } from "./spiele.js";

const SERVER = "https://familiennest.quak-ente.workers.dev";
const L = { code: "fn-code", ich: "fn-ich", daten: "fn-daten", gesehen: "fn-gesehen", tipp: "fn-tipp-weg", push: "fn-push", pushTipp: "fn-push-tipp-weg", ordnung: "fn-ordnung", darfWechseln: "fn-darf-wechseln" };
const WECHSLER = "kneggbert"; // nur auf seinen Geräten darf man die Person wechseln

// ---------- Zustand ----------
let CODE = "", ICH = "", D = null;
const U = { seite: "start", monat: null, tag: "", reiter: "aufgaben", album: "", rezept: "", zeigeErledigt: false, suche: "", offline: false, upload: null, nachholen: false, laedt: false };

// ---------- kleine Helfer ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const heute = () => Z.iso(new Date());
const mitglieder = () => D?.mitglieder || [];
const person = (id) => mitglieder().find((m) => m.id === id) || { id, name: "?", tier: "❔" };
const name = (id) => person(id).name;
const ichPerson = () => person(ICH);
const istMama = () => ICH === (D?.chefin || "mama");
const fotoUrl = (id, klein = false) => `${SERVER}/foto/${id}${klein ? "/klein" : ""}?k=${encodeURIComponent(CODE)}`;
const zeitText = (ms) => { const d = new Date(ms); return `${Z.schoenesDatum(Z.iso(d), heute())}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const istIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const alsApp = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

// Papas majestätischer Hirsch (eigene Zeichnung)
function hirsch(gr) {
  return `<svg width="${gr}" height="${gr}" viewBox="8 0 84 88" aria-label="Hirsch" role="img">
<defs><linearGradient id="hf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8763c"/><stop offset="1" stop-color="#8a5226"/></linearGradient>
<linearGradient id="hg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a4f2a"/><stop offset="1" stop-color="#e9cf9a"/></linearGradient></defs>
<g fill="none" stroke="url(#hg)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M41 37 C35 30 30 22 27 7"/><path d="M36 30 C29 29 23 25 18 18"/><path d="M31 21 C25 19 20 14 17 7"/><path d="M29 14 C32 10 33 6 33 2"/><path d="M38 34 C33 36 27 36 22 33"/>
<path d="M59 37 C65 30 70 22 73 7"/><path d="M64 30 C71 29 77 25 82 18"/><path d="M69 21 C75 19 80 14 83 7"/><path d="M71 14 C68 10 67 6 67 2"/><path d="M62 34 C67 36 73 36 78 33"/></g>
<ellipse cx="31" cy="45" rx="9" ry="4.6" transform="rotate(-25 31 45)" fill="#9a5e2c"/><ellipse cx="31.5" cy="45" rx="5.5" ry="2.4" transform="rotate(-25 31.5 45)" fill="#e9b98a"/>
<ellipse cx="69" cy="45" rx="9" ry="4.6" transform="rotate(25 69 45)" fill="#9a5e2c"/><ellipse cx="68.5" cy="45" rx="5.5" ry="2.4" transform="rotate(25 68.5 45)" fill="#e9b98a"/>
<path d="M50 37 C59 37 63 42 62 52 C61 62 58 72 56 79 C54 85 46 85 44 79 C42 72 39 62 38 52 C37 42 41 37 50 37 Z" fill="url(#hf)"/>
<path d="M50 41 C54 41 56 44 55.5 49 L50 57 L44.5 49 C44 44 46 41 50 41 Z" fill="#c98d55" opacity=".7"/>
<ellipse cx="50" cy="78" rx="7.4" ry="6" fill="#e4bb8e"/><ellipse cx="50" cy="75.2" rx="4.3" ry="2.7" fill="#3a2315"/>
<circle cx="44" cy="55" r="2.6" fill="#2a1a10"/><circle cx="56" cy="55" r="2.6" fill="#2a1a10"/><circle cx="44.8" cy="54.2" r=".8" fill="#fff"/><circle cx="56.8" cy="54.2" r=".8" fill="#fff"/>
<path d="M46 24 L48 29 L50 25 L52 29 L54 24 L54 31 L46 31 Z" fill="#f0c65a" stroke="#c9962b" stroke-width=".8" stroke-linejoin="round"/>
</svg>`;
}
function tier(id, gr = 28) {
  const p = person(id);
  if (p.tier === "hirsch") return `<span class="tier" style="display:inline-block;width:${gr}px;height:${gr}px;vertical-align:middle">${hirsch(gr)}</span>`;
  return `<span class="tier" style="font-size:${Math.round(gr * 0.88)}px;line-height:1;vertical-align:middle">${p.tier}</span>`;
}

// ---------- Speicher auf dem Gerät ----------
function lesen(k, standard) { try { const v = localStorage.getItem(k); return v === null ? standard : JSON.parse(v); } catch { return standard; } }
function schreiben(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll oder privat: egal */ } }

// Code und Person aus der Adresse (QR-Code) übernehmen; sie bleiben in der Adresse,
// damit „Zum Home-Bildschirm“ auf dem iPhone sie mitnimmt (dort gibt es einen eigenen Speicher).
function ausAdresse() {
  const p = new URLSearchParams(location.search);
  const k = (p.get("k") || "").trim(), w = (p.get("w") || "").trim(), seite = p.get("s");
  if (["start", "kalender", "listen", "fotos"].includes(seite)) U.seite = seite;
  if (/^[a-z0-9]{6,40}$/i.test(k)) { CODE = k; schreiben(L.code, k); } else CODE = lesen(L.code, "");
  // Frisch gescannt (Code in der Adresse, aber keine Person): Auf Kneggberts Gerät immer fragen „Wer bist du?“.
  // Bei allen anderen bleibt die einmal gewählte Person. Als App vom Home-Bildschirm gilt immer die gemerkte Person.
  const gescannt = CODE && k === CODE && !w && !alsApp() && darfWechseln();
  ICH = /^[a-z]{2,20}$/.test(w) ? w : gescannt ? "" : lesen(L.ich, "");
  if (ICH) schreiben(L.ich, ICH);
  geraetMerken();
  adresseSetzen();
}
// Ein Gerät, auf dem Kneggbert einmal angemeldet war, darf wechseln – auch wenn dort gerade jemand anderes gewählt ist.
const darfWechseln = () => lesen(L.darfWechseln, false) === true || lesen(L.ich, "") === WECHSLER;
function geraetMerken() { if (ICH === WECHSLER) schreiben(L.darfWechseln, true); }
function adresseSetzen() {
  if (!CODE) return;
  const q = `?k=${encodeURIComponent(CODE)}${ICH ? `&w=${ICH}` : ""}`;
  if (location.search !== q) history.replaceState(null, "", location.pathname + q);
}

// ---------- Netz ----------
async function anfrage(pfad, opt = {}) {
  const r = await fetch(SERVER + pfad, { ...opt, headers: { "X-Code": CODE, ...(opt.headers || {}) } });
  let j = null; try { j = await r.json(); } catch { /* keine JSON-Antwort */ }
  if (r.status === 401) { CODE = ""; localStorage.removeItem(L.code); render(); throw new Error("Der Familien-Code stimmt nicht."); }
  if (!r.ok) throw new Error(j?.fehler || `Fehler ${r.status}`);
  return j;
}
function datenSetzen(neu) {
  if (!neu || neu.gleich) return false;
  const erstes = !D;
  D = neu; schreiben(L.daten, D);
  if (erstes && !lesen(L.gesehen, null)) allesGesehen();
  return true;
}
async function holeStand() {
  if (!CODE || U.laedt) return;
  U.laedt = true;
  try {
    const neu = await anfrage(`/stand${D ? `?v=${D.version}` : ""}`);
    const warOffline = U.offline; U.offline = false;
    if (datenSetzen(neu) || warOffline) sanftNeuZeichnen();
  } catch (e) {
    if (!U.offline && CODE) { U.offline = true; sanftNeuZeichnen(); }
  } finally { U.laedt = false; }
}
async function aktion(a, erfolg) {
  try {
    const neu = await anfrage("/aktion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...a, von: ICH }) });
    datenSetzen(neu); U.offline = false;
    if (erfolg) meldung(erfolg);
    render();
    return true;
  } catch (e) {
    meldung(navigator.onLine === false ? "Kein Internet – bitte gleich nochmal versuchen." : e.message);
    return false;
  }
}
// Neu zeichnen, aber nicht während jemand tippt
function sanftNeuZeichnen() {
  const f = document.activeElement;
  if (f && $("#app").contains(f) && /INPUT|TEXTAREA/.test(f.tagName)) { U.nachholen = true; return; }
  render();
}
document.addEventListener("focusout", () => setTimeout(() => { if (U.nachholen) { U.nachholen = false; sanftNeuZeichnen(); } }, 300));

// ---------- „Neu“-Punkte ----------
function idsFuer(bereich) {
  if (!D) return [];
  const fremd = (x) => x.von !== ICH;
  if (bereich === "kalender") return D.termine.filter(fremd).map((x) => x.id);
  if (bereich === "listen") return [...D.liste.filter(fremd).map((x) => x.id), ...D.rezepte.filter(fremd).map((x) => x.id)];
  if (bereich === "fotos") return [...D.fotos.filter(fremd).map((x) => x.id), ...D.alben.filter(fremd).map((x) => x.id)];
  return [];
}
function allesGesehen() { schreiben(L.gesehen, { kalender: idsFuer("kalender"), listen: idsFuer("listen"), fotos: idsFuer("fotos") }); }
function ungesehen(bereich) { const g = new Set((lesen(L.gesehen, {}) || {})[bereich] || []); return idsFuer(bereich).filter((id) => !g.has(id)).length; }
function gesehen(bereich) { const g = lesen(L.gesehen, {}) || {}; g[bereich] = idsFuer(bereich); schreiben(L.gesehen, g); }

// ---------- Meldungen, Blätter, Rückfragen ----------
let meldungTimer;
function meldung(text) {
  document.querySelector(".meldung")?.remove(); clearTimeout(meldungTimer);
  const el = document.createElement("div"); el.className = "meldung"; el.textContent = text; document.body.append(el);
  meldungTimer = setTimeout(() => el.remove(), 2800);
}
function blatt(titel, inhalt, beimOeffnen) {
  const alt = $("#blatt");
  if (alt) { // schon offen: nur den Inhalt tauschen, ohne erneut hochzufahren
    $(".bkopf h2", alt).textContent = titel; $(".binhalt", alt).innerHTML = inhalt;
    beimOeffnen?.(alt); return alt;
  }
  const el = document.createElement("div");
  el.className = "schleier"; el.id = "blatt";
  el.innerHTML = `<div class="blatt" role="dialog" aria-modal="true" aria-label="${esc(titel)}"><div class="griff"></div><div class="bkopf"><h2>${esc(titel)}</h2><button class="zu" data-act="blatt-zu" aria-label="Schließen">✕</button></div><div class="binhalt">${inhalt}</div></div>`;
  el.addEventListener("click", (e) => { if (e.target === el) schliesseBlatt(); });
  document.body.append(el);
  document.body.style.overflow = "hidden";
  beimOeffnen?.(el);
  return el;
}
function schliesseBlatt() {
  const el = $("#blatt"); if (!el) return;
  el.remove(); document.body.style.overflow = "";
  if (U.nachholen) { U.nachholen = false; render(); }
}
function frage(text, jaText, ja, gefaehrlich = true) {
  blatt("Sicher?", `<p style="margin:0 0 18px;font-size:19px">${esc(text)}</p><div class="reihe"><button class="knopf sanft" data-act="blatt-zu">Abbrechen</button><button class="knopf ${gefaehrlich ? "rot" : ""}" id="fja">${esc(jaText)}</button></div>`,
    (el) => { $("#fja", el).onclick = () => { schliesseBlatt(); ja(); }; });
}
const formWerte = (form) => Object.fromEntries(new FormData(form).entries());

// ---------- Zeichnen ----------
function render() {
  if (zug) { U.nachholen = true; return; } // nicht neu zeichnen, solange der Finger auf einem Block liegt (sonst ist der gehaltene Block weg)
  const app = $("#app"), nav = $("#nav");
  const th = Z.themaFuer(heute(), { ich: ICH ? ichPerson() : null, termine: D?.termine || [], stunde: new Date().getHours() });
  themaAnwenden(th);
  if (!CODE) { nav.hidden = true; app.innerHTML = seiteCode(); return; }
  if (!D) { nav.hidden = true; app.innerHTML = `<div class="held"><div class="deko">${th.deko}</div><h1>Familiennest</h1><p class="unter">${U.offline ? "Keine Verbindung. Bitte Internet prüfen – es geht gleich weiter." : "Wird geladen …"}</p></div>`; return; }
  if (!ICH || !mitglieder().some((m) => m.id === ICH)) { nav.hidden = true; app.innerHTML = seiteWer(); return; }
  const seiten = { start: seiteStart, kalender: seiteKalender, listen: seiteListen, fotos: seiteFotos };
  const scroll = window.scrollY;
  app.innerHTML = (U.offline ? `<div class="offline">Gerade offline – du siehst den letzten Stand.</div>` : "") + (seiten[U.seite] || seiteStart)(th) + (U.album && U.seite === "fotos" || U.rezept && U.seite === "listen" ? "" : `<p class="klein" style="color:var(--hero2);text-align:center;margin:4px 0 14px">Block gedrückt halten und auf einen anderen ziehen: Plätze tauschen</p>`);
  if (U.seite === "kalender" || U.seite === "listen" || U.seite === "fotos") gesehen(U.seite);
  window.scrollTo(0, U.scrollOben ? 0 : scroll);
  if (U.scrollOben) { app.classList.remove("gleiten"); void app.offsetWidth; app.classList.add("gleiten"); clearTimeout(U.gleitTimer); U.gleitTimer = setTimeout(() => app.classList.remove("gleiten"), 900); }
  U.scrollOben = false;
  nav.hidden = false;
  const knopf = (id, ic, text) => { const n = id === "start" ? 0 : ungesehen(id); return `<button data-act="geh" data-seite="${id}" class="${U.seite === id ? "an" : ""}" aria-label="${text}"><span class="ic">${ic}</span>${text}${n ? `<span class="punkt">${n > 9 ? "9+" : n}</span>` : ""}</button>`; };
  nav.innerHTML = `<div class="innen">${bloecke("leiste", { start: knopf("start", "🏠", "Start"), kalender: knopf("kalender", "📅", "Kalender"), listen: knopf("listen", "📝", "Listen"), fotos: knopf("fotos", "📷", "Fotos") })}</div>`;
}

function themaAnwenden(th) {
  const r = document.documentElement.style;
  r.setProperty("--bg", th.bg); r.setProperty("--akzent", th.akzent);
  r.setProperty("--hero", th.dunkel ? "#fff" : "#2b2620"); r.setProperty("--hero2", th.dunkel ? "rgba(255,255,255,.82)" : "rgba(43,38,32,.72)");
  document.body.classList.toggle("hell", !th.dunkel);
  $('meta[name="theme-color"]').content = th.dunkel ? "#3a1a12" : "#efe3d2";
  himmel(th.partikel, th.dunkel);
}

function kopf(titel) {
  return `<div class="kopf"><h1>${titel}</h1><button class="ich" data-act="einstellungen" aria-label="Einstellungen">${tier(ICH, 32)}</button></div>`;
}

// ---------- Erster Start ----------
function seiteCode() {
  return `<div class="held"><div class="deko">🪺</div><h1>Willkommen im Familiennest</h1><p class="unter">Scanne den QR-Code auf deiner Karte mit der Kamera. Oder tippe den Familien-Code hier ein:</p></div>
  <form class="karte" data-form="code"><label class="feld"><span>Familien-Code</span><input type="text" name="code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required></label><button class="knopf voll">Los geht's</button></form>`;
}
function seiteWer() {
  return `<div class="held"><div class="deko">🪺</div><h1>Wer bist du?</h1><p class="unter">${darfWechseln() ? "Einmal antippen – das merkt sich das Familiennest." : "Bitte genau hinschauen: Danach kann nur Kneggbert das ändern."}</p></div>
  <div class="wer-gitter">${mitglieder().map((m) => `<button data-act="ich-bin" data-id="${m.id}"><span class="tier" style="height:56px;display:grid;place-items:center">${m.tier === "hirsch" ? hirsch(58) : m.tier}</span>${esc(m.name)}</button>`).join("")}</div>`;
}

// ---------- Startseite ----------
function seiteStart(th) {
  const h = heute();
  const [j, m, t] = h.split("-").map(Number);
  const anlass = Z.naechsterAnlass(h, D.termine);
  let countdown = "";
  if (anlass) { const n = Z.tageZwischen(h, anlass.am); countdown = `<div class="countdown">${anlass.symbol} ${n === 1 ? "Morgen" : `Noch ${n} Tage`}: ${esc(anlass.titel)}</div>`; }
  const ansage = D.ansage
    ? `<div class="karte ansage"><div class="wer">${tier("mama", 30)} Mamas Ansage<span class="leise klein" style="margin-left:auto;font-weight:500;white-space:nowrap">${new Date(D.ansage.zeit).getDate()}.${new Date(D.ansage.zeit).getMonth() + 1}.</span></div><div class="text">${esc(D.ansage.text)}</div>${istMama() ? `<div class="reihe" style="margin-top:12px"><button class="knopf klein sanft" data-act="ansage">✏️ Ändern</button></div>` : ""}</div>`
    : istMama() ? `<button class="karte ansage" data-act="ansage" style="width:100%;text-align:left"><div class="wer">${tier("mama", 30)} Mamas Ansage</div><div class="leise">Tippe hier, um allen etwas Wichtiges zu sagen.</div></button>` : "";
  const pushTipp = pushZeigen() && Notification.permission === "default" && lesen(L.push, "") !== ICH && !lesen(L.pushTipp, false)
    ? `<div class="karte"><h3>🔔 Nichts mehr verpassen</h3><p style="margin:0 0 12px">Soll dein Handy Bescheid sagen, wenn Mama eine Ansage macht, ein Termin dazukommt oder neue Fotos da sind?</p><div class="reihe"><button class="knopf klein" data-act="push-an">Ja, gerne</button><button class="knopf klein sanft" data-act="push-tipp-weg">Später</button></div></div>` : "";
  const tipp = istIos() && !alsApp() && !lesen(L.tipp, false)
    ? `<div class="karte"><h3>📲 Als App aufs iPhone</h3><p style="margin:0 0 12px">Tippe unten in Safari auf <b>Teilen</b> (das Viereck mit Pfeil ⬆️) und dann auf <b>„Zum Home-Bildschirm“</b>. Dann ist das Familiennest wie eine richtige App da.</p><button class="knopf klein sanft" data-act="tipp-weg">Verstanden</button></div>` : "";
  const bald = Z.kommende(D.termine, h, { anzahl: 5, tage: 60 });
  const geburtstage = Z.kommende(D.termine, h, { anzahl: 3, tage: 45, filter: (x) => x.art === "geburtstag" });
  const meine = D.liste.filter((x) => x.liste === "aufgaben" && !x.erledigt && (x.uebernimmt === ICH || (!x.uebernimmt && x.fuer?.includes(ICH))));
  const offen = D.liste.filter((x) => x.liste === "aufgaben" && !x.erledigt && !x.uebernimmt && !x.fuer?.includes(ICH));
  const fotos = D.fotos.slice(0, 12);
  return `
  <div class="kopf" style="margin-bottom:0"><span style="flex:1"></span><button class="ich" data-act="einstellungen" aria-label="Einstellungen">${tier(ICH, 32)}</button></div>
  <div class="held"><div class="deko">${deko(th.deko)}</div><h1>${esc(th.gruss)}</h1><div class="unter">${esc(th.unter)}</div><div class="datum">${Z.TAGE[Z.wochentag(h)]}, ${t}. ${Z.MONATE[m - 1]} ${j}</div>${countdown}</div>
  ${tipp}${pushTipp}
  ${bloecke("start", { ansage, homebase: woKarte(), umfragen: umfragenStart(), spiel: spielKarte(),
  naechstes: `<div class="karte"><h2>📅 Als Nächstes<button class="mehr" data-act="geh" data-seite="kalender">Kalender ›</button></h2>
    ${bald.length ? bald.map(({ t, am }) => terminZeile(t, am)).join("") : `<div class="leer">Nichts in den nächsten Wochen.<br><button class="knopf klein" style="margin-top:10px" data-act="termin-neu">＋ Termin eintragen</button></div>`}</div>`,
  geburtstage: geburtstage.length ? `<div class="karte"><h2>🎂 Geburtstage bald</h2>${geburtstage.map(({ t, am }) => { const a = Z.alter(t, am); const n = Z.tageZwischen(h, am); return `<div class="zeile"><span style="font-size:28px">🎂</span><div class="haupt"><div class="titel">${esc(t.titel)}${a ? ` wird ${a}` : ""}</div><div class="info">${Z.schoenesDatum(am, h)}${n > 1 ? ` · in ${n} Tagen` : ""}</div></div></div>`; }).join("")}</div>` : "",
  aufgaben: meine.length || offen.length ? `<div class="karte"><h2>✅ Aufgaben<button class="mehr" data-act="geh" data-seite="listen" data-reiter="aufgaben">Alle ›</button></h2>
    ${meine.length ? `<p style="margin:0 0 6px"><b>Für dich:</b></p>${meine.map((x) => `<div class="zeile"><span>${x.uebernimmt === ICH ? "🙋" : "👉"}</span><div class="haupt"><div class="titel">${esc(x.text)}</div>${x.bis ? `<div class="info">bis ${Z.schoenesDatum(x.bis, h)}</div>` : ""}</div></div>`).join("")}` : ""}
    ${offen.length ? `<p class="leise" style="margin:${meine.length ? "10px" : "0"} 0 0">${offen.length === 1 ? "1 Aufgabe sucht" : `${offen.length} Aufgaben suchen`} noch jemanden.</p>` : ""}</div>` : "",
  fotos: fotos.length ? `<div class="karte"><h2>📷 Neueste Fotos<button class="mehr" data-act="geh" data-seite="fotos">Alben ›</button></h2><div class="vorschau">${fotos.map((f) => `<button data-act="foto-zeigen" data-id="${f.id}" data-quelle="neu" style="background-image:url('${fotoUrl(f.id, true)}')" aria-label="Foto von ${esc(name(f.von))}"></button>`).join("")}</div></div>` : "" })}
  `;
}

// ---------- Blöcke verschieben: gedrückt halten, auf einen anderen ziehen, loslassen = Plätze tauschen ----------
// Gilt für Blöcke, die Leiste unten und die Listen-Reiter. Jeder für sich: gemerkt wird nur auf diesem Gerät, je Person.
const gezeichnet = {}; // normale Reihenfolge der Blöcke je Bereich
function ordnungMerken(bereich, ids) {
  const alles = lesen(L.ordnung, null) || {};
  schreiben(L.ordnung, { ...alles, [ICH]: { ...(alles[ICH] || {}), [bereich]: ids } });
}
// Gemerkte Reihenfolge anwenden. Blöcke, die es beim Merken noch nicht gab, kommen hinter ihren normalen Vorgänger.
function sortiert(bereich, normal) {
  const gemerkt = lesen(L.ordnung, null)?.[ICH]?.[bereich];
  if (!Array.isArray(gemerkt)) return normal;
  const r = [...new Set(gemerkt)].filter((id) => normal.includes(id));
  normal.forEach((id, i) => { if (!r.includes(id)) r.splice(i ? r.indexOf(normal[i - 1]) + 1 : 0, 0, id); });
  return r;
}
function bloecke(bereich, teile) {
  gezeichnet[bereich] = Object.keys(teile);
  const marke = (id) => `data-bereich="${bereich}" data-block="${id}"`;
  return sortiert(bereich, gezeichnet[bereich]).filter((id) => teile[id]).map((id) =>
    bereich === "leiste" || bereich === "reiter" ? teile[id].replace("<button", `<button ${marke(id)}`) : `<div class="block" ${marke(id)}>${teile[id]}</div>`).join("\n");
}
function tauschen(bereich, a, b) {
  const r = [...sortiert(bereich, gezeichnet[bereich])], i = r.indexOf(a), j = r.indexOf(b);
  if (i < 0 || j < 0 || i === j) return;
  [r[i], r[j]] = [r[j], r[i]]; ordnungMerken(bereich, r); navigator.vibrate?.(15);
}
const HALTEN_MS = 350;
let zug = null; // { el, bereich, x0, y0, x, y, s0, aktiv, ziel, timer, id }
function zugBewegen() {
  const { el, x0, y0, x, y, s0, fest } = zug;
  el.style.transform = `translate(${x - x0}px,${y - y0 + (fest ? 0 : scrollY - s0)}px) scale(${fest ? 1.12 : 0.6})`;
  const unter = document.elementFromPoint(x, y)?.closest?.("[data-block]"); // der gezogene Block selbst ist für den Finger durchsichtig
  const ziel = unter && unter !== el && unter.dataset.bereich === zug.bereich ? unter : null;
  if (ziel !== zug.ziel) { zug.ziel?.classList.remove("ziel"); ziel?.classList.add("ziel"); zug.ziel = ziel; }
}
function zugStart() {
  const { el, x0, y0 } = zug, r = el.getBoundingClientRect();
  zug.aktiv = true; zug.s0 = scrollY; zug.fest = zug.bereich === "leiste" || zug.bereich === "reiter";
  el.style.transformOrigin = `${x0 - r.left}px ${y0 - r.top}px`;
  el.classList.add("zieht"); document.body.classList.add("verschiebt"); getSelection()?.removeAllRanges(); navigator.vibrate?.(25);
  zugBewegen();
  const roll = () => { // am oberen/unteren Rand rollt die Seite mit
    if (!zug?.aktiv) return;
    if (!zug.fest) { const oben = 90 - zug.y, unten = zug.y - (innerHeight - 150), v = oben > 0 ? -oben : unten > 0 ? unten : 0; if (v) { scrollBy(0, Math.max(-14, Math.min(14, v / 5))); zugBewegen(); } }
    requestAnimationFrame(roll);
  };
  requestAnimationFrame(roll);
}
function zugEnde(tausch) {
  if (!zug) return;
  const z = zug; zug = null; clearTimeout(z.timer);
  if (!z.aktiv) { if (U.nachholen) setTimeout(() => { if (U.nachholen && !zug) { U.nachholen = false; sanftNeuZeichnen(); } }, 60); return; } // erst das Antippen durchlassen
  z.el.classList.remove("zieht"); z.ziel?.classList.remove("ziel"); z.el.style.transform = z.el.style.transformOrigin = ""; document.body.classList.remove("verschiebt");
  U.keinKlick = Date.now() + 400; // das Loslassen soll nichts antippen
  if (tausch && z.ziel) tauschen(z.bereich, z.el.dataset.block, z.ziel.dataset.block);
  U.nachholen = false; render();
}
document.addEventListener("pointerdown", (e) => {
  if (zug) { zugEnde(false); return; } // zweiter Finger: abbrechen
  if (e.button || e.target.closest("input,textarea,select")) return;
  const el = e.target.closest("[data-block]"); if (!el) return;
  zug = { el, bereich: el.dataset.bereich, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, aktiv: false, ziel: null };
  zug.timer = setTimeout(() => { if (zug && el.isConnected) zugStart(); else zug = null; }, HALTEN_MS);
});
document.addEventListener("pointermove", (e) => {
  if (!zug || e.pointerId !== zug.id) return;
  zug.x = e.clientX; zug.y = e.clientY;
  if (zug.aktiv) zugBewegen(); else if (Math.hypot(zug.x - zug.x0, zug.y - zug.y0) > 10) zugEnde(false); // vorher bewegt = normales Scrollen
});
document.addEventListener("pointerup", (e) => { if (zug?.id === e.pointerId) zugEnde(true); });
document.addEventListener("pointercancel", (e) => { if (zug?.id === e.pointerId) zugEnde(false); });
document.addEventListener("touchmove", (e) => { if (zug?.aktiv) e.preventDefault(); }, { passive: false }); // beim Ziehen nicht scrollen
document.addEventListener("contextmenu", (e) => { if (zug) e.preventDefault(); });
document.addEventListener("dragstart", (e) => { if (zug) e.preventDefault(); });
document.addEventListener("click", (e) => { if (Date.now() < (U.keinKlick || 0)) { e.preventDefault(); e.stopPropagation(); } }, true);

// ---------- Wer ist wo? ----------
// Alle sehen, wo die Studis gerade sind; die Knöpfe hat nur, wer selbst Studi ist (Server prüft das auch).
// „Komme am“ läuft von selbst weiter: vor der Ankunft „Kommt am …“, danach „Zuhause“, nach dem Abreisetag „Studi-Stadt“.
function woStand(id) {
  const w = D.wo?.[id], h = heute();
  if (!w) return { knopf: "", symbol: "❔", text: "noch nichts eingetragen" };
  if (w.ort === "studi") return { knopf: "studi", symbol: "🎓", text: "In der Studi-Stadt" };
  const n = w.ort === "zuhause" ? -1 : Z.tageZwischen(h, w.am), lang = (s) => `${Z.TAGE[Z.wochentag(s)]}, ${+s.slice(8)}. ${Z.MONATE[+s.slice(5, 7) - 1]}`;
  if (w.ab && w.ab < h) return { knopf: "studi", symbol: "🎓", text: "In der Studi-Stadt" };
  if (n < 0) return { knopf: "zuhause", symbol: "🏠", text: "Zuhause", info: !w.ab ? "" : w.ab === h ? "Abreise heute" : `Abreise ${lang(w.ab)}` };
  return { knopf: "kommt", symbol: "🧳", text: n === 0 ? "Kommt heute!" : n === 1 ? "Kommt morgen" : `Kommt am ${lang(w.am)}`, info: [n > 1 ? `noch ${n} Tage` : "", w.ab ? `Abreise ${w.ab === h ? "heute" : lang(w.ab)}` : ""].filter(Boolean).join(" · ") };
}
function woKarte() {
  const studis = mitglieder().filter((m) => m.studi);
  if (!studis.length) return "";
  const ich = studis.some((m) => m.id === ICH) ? woStand(ICH).knopf : null;
  const knopf = (ort, symbol, text) => `<button class="${ich === ort ? "an" : ""}" aria-pressed="${ich === ort}" data-act="${ort === "kommt" ? "wo-kommt" : "wo"}" data-ort="${ort}"><span>${symbol}</span>${text}</button>`;
  return `<div class="karte wo"><h2>📍 Homebase</h2>
    ${studis.map((m) => { const s = woStand(m.id); return `<div class="zeile">${tier(m.id, 34)}<div class="haupt"><div class="titel">${esc(m.name)}</div><div class="info">${s.symbol} ${s.text}${s.info ? ` · ${s.info}` : ""}</div></div></div>`; }).join("")}
    ${ich !== null ? `<p class="klein" style="margin:10px 0 8px"><b>Und du? Tippe an:</b></p><div class="wo-knoepfe">${knopf("zuhause", "🏠", "Zuhause")}${knopf("studi", "🎓", "Studi-Stadt")}${knopf("kommt", "🧳", "Komme am …")}</div>${ich === "zuhause" ? `<button class="knopf sanft voll" style="margin-top:8px" data-act="wo-abreise">🚆 ${D.wo[ICH].ab ? "Abreise ändern" : "Abreise eintragen"}</button>` : ""}` : ""}</div>`;
}
function abreiseFormular() {
  blatt("🚆 Wann fährst du wieder?", `<form data-form="abreise">
    <label class="feld"><span>Abreise</span><input type="date" name="ab" min="${heute()}" value="${D.wo?.[ICH]?.ab || ""}"></label>
    <button class="knopf voll">Allen zeigen</button></form>`);
}
function woFormular() {
  const w = D.wo?.[ICH], alt = w?.ort === "kommt" && (w.ab || w.am) >= heute() ? w : null;
  blatt("🧳 Wann kommst du?", `<form data-form="wo">
    <label class="feld"><span>Ankunft</span><input type="date" name="am" min="${alt && alt.am < heute() ? alt.am : heute()}" value="${alt?.am || ""}" required></label>
    <label class="feld"><span>Abreise (frei)</span><input type="date" name="ab" min="${heute()}" value="${alt?.ab || ""}"></label>
    <button class="knopf voll">Allen zeigen</button></form>`);
}

// ---------- Abstimmungen ----------
// Offene Abstimmungen + beendete der letzten 3 Tage stehen auf der Startseite. Jeder sieht, wer was gewählt hat.
const DREI_TAGE = 3 * 86400_000;
function umfragenStart() {
  const liste = (D.umfragen || []).filter((u) => !u.zu || Date.now() - u.zu < DREI_TAGE);
  return liste.map(umfrageKarte).join("") +
    `<button class="umfrage-neu" data-act="umfrage-neu">🗳️ Etwas abstimmen<span>Frage stellen, alle tippen an</span></button>`;
}
function umfrageKarte(u) {
  const stimmen = Object.entries(u.stimmen || {});
  const zaehl = (oid) => stimmen.filter(([, a]) => a.includes(oid)).map(([p]) => p);
  const max = Math.max(0, ...u.optionen.map((o) => zaehl(o.id).length));
  const meine = u.stimmen?.[ICH] || [];
  const offen = mitglieder().filter((m) => !u.stimmen?.[m.id]);
  const darf = u.von === ICH || istMama();
  const sieger = u.zu && max > 0 ? u.optionen.filter((o) => zaehl(o.id).length === max) : [];
  return `<div class="karte umfrage${u.zu ? " zu" : ""}" id="umfrage-${u.id}">
    <div class="wer">${u.zu ? "🏁 Ergebnis" : "🗳️ Abstimmung"}<span class="leise klein" style="margin-left:auto;font-weight:600;display:flex;align-items:center;gap:4px">${tier(u.von, 20)} ${esc(name(u.von))} fragt</span></div>
    <div class="frage">${esc(u.frage)}</div>
    ${!u.zu ? `<p class="klein leise" style="margin:-4px 0 10px">${u.mehrere ? "Mehrere Antworten möglich." : "Eine Antwort."} ${meine.length ? "Nochmal tippen zum Ändern." : "Tippe an, was dir passt."}</p>` : ""}
    ${u.optionen.map((o) => {
      const wer = zaehl(o.id), n = wer.length, breite = max ? Math.round((n / mitglieder().length) * 100) : 0;
      const gewaehlt = meine.includes(o.id), gewinnt = sieger.includes(o);
      return `<button class="option${gewaehlt ? " gewaehlt" : ""}${gewinnt ? " sieger" : ""}" ${u.zu ? "disabled" : `data-act="stimme" data-id="${u.id}" data-o="${o.id}"`}>
        <span class="balken" style="width:${breite}%"></span>
        <span class="haken${gewaehlt ? " an" : ""}${gewinnt ? " pokal" : ""}">${gewinnt ? "🏆" : gewaehlt ? "✓" : ""}</span><span class="otext">${esc(o.text)}</span>
        <span class="tiere">${wer.map((p) => tier(p, 20)).join("")}</span><span class="zahl">${n || ""}</span></button>`;
    }).join("")}
    <div class="fuss">${u.zu
      ? sieger.length ? `<span>${sieger.length > 1 ? "Gleichstand" : "Gewonnen"}: <b>${sieger.map((o) => esc(o.text)).join(" & ")}</b></span>` : `<span>Niemand hat abgestimmt.</span>`
      : offen.length ? `<span>Fehlt noch: ${offen.map((m) => tier(m.id, 20)).join("")}</span>` : `<span>Alle haben abgestimmt 🎉</span>`}
      ${darf ? `<button class="knopf klein sanft" data-act="umfrage-menue" data-id="${u.id}">${u.zu ? "⋯" : "Beenden"}</button>` : ""}</div>
  </div>`;
}
function umfrageFormular() {
  blatt("🗳️ Abstimmung starten", `<form data-form="umfrage">
    <label class="feld"><span>Frage</span><input type="text" name="frage" maxlength="120" required placeholder="z. B. Wo feiern wir Ostern?" autocomplete="off"></label>
    <div class="feld"><span>Antworten</span><div id="optionen" style="display:grid;gap:8px">
      ${[0, 1, 2].map((i) => `<input type="text" name="option" maxlength="60" placeholder="${["z. B. Bei Mama und Papa", "z. B. Bei Henne", "(frei)"][i]}" ${i < 2 ? "required" : ""} autocomplete="off">`).join("")}
    </div><button type="button" class="knopf klein sanft" style="margin-top:8px" data-act="option-dazu">＋ Antwort</button></div>
    <label class="feld" style="display:flex;align-items:center;gap:10px;font-weight:600"><input type="checkbox" name="mehrere" style="width:24px;height:24px"> Man darf mehrere ankreuzen</label>
    <button class="knopf voll">Abstimmung starten</button></form>`, (el) => setTimeout(() => $("input[name=frage]", el).focus(), 250));
}
function umfrageMenue(id) {
  const u = D.umfragen.find((x) => x.id === id); if (!u) return;
  blatt("🗳️ " + u.frage, `<div style="display:grid;gap:10px">
    ${u.zu ? `<button class="knopf voll sanft" data-act="umfrage-auf" data-id="${id}">🔓 Wieder öffnen</button>` : `<button class="knopf voll" data-act="umfrage-zu" data-id="${id}">🏁 Jetzt beenden und Ergebnis zeigen</button>`}
    <button class="knopf voll rot" data-act="umfrage-weg" data-id="${id}">🗑️ Löschen</button></div>`);
}
async function stimmeAb(el) {
  const u = D.umfragen.find((x) => x.id === el.dataset.id); if (!u || u.zu) return;
  const o = el.dataset.o, alt = u.stimmen?.[ICH] || [];
  const neu = u.mehrere ? (alt.includes(o) ? alt.filter((x) => x !== o) : [...alt, o]) : (alt.includes(o) ? [] : [o]);
  u.stimmen = { ...u.stimmen, [ICH]: neu }; if (!neu.length) delete u.stimmen[ICH];
  render(); // sofort zeigen, der Server bestätigt gleich
  if (!(await aktion({ typ: "umfrage_stimme", id: u.id, auswahl: neu }))) holeStand().catch(() => {});
}

// Deko-Zeichen einzeln flackern lassen (wie Kerzenlicht), jedes mit eigenem Takt
function deko(text) {
  return [...text.split(" ")].filter(Boolean).map((z, i) => `<span class="flacker" style="animation-delay:-${(i * 0.83 + 0.2).toFixed(2)}s;animation-duration:${(2.2 + (i % 3) * 0.55).toFixed(2)}s">${z}</span>`).join(" ");
}
function terminSymbol(t) { return t.art === "geburtstag" ? "🎂" : t.art === "feier" ? "🎉" : "📌"; }
function terminZeile(t, am) {
  const h = heute(), [, m, tg] = am.split("-").map(Number);
  const a = Z.alter(t, am);
  const info = [t.zeit ? `${t.zeit} Uhr` : "", t.bis ? `bis ${Z.schoenesDatum(Z.plusTage(am, Z.tageZwischen(t.datum, t.bis)), h)}` : "", t.ort, t.fuer?.length ? t.fuer.map((x) => name(x)).join(", ") : ""].filter(Boolean).join(" · ");
  const ja = Object.entries(t.zusagen || {}).filter(([, v]) => v === "ja").map(([k]) => tier(k, 18)).join("");
  return `<button class="zeile" style="width:100%;text-align:left" data-act="termin-zeigen" data-id="${t.id}" data-am="${am}">
    <div class="tagbox ${am === h ? "heute" : ""}"><b>${tg}</b><span>${Z.MONATE[m - 1].slice(0, 3)}</span></div>
    <div class="haupt"><div class="titel">${terminSymbol(t)} ${esc(t.titel)}${a ? ` wird ${a}` : ""}</div><div class="info">${esc(Z.schoenesDatum(am, h))}${info ? " · " + esc(info) : ""}</div>${ja ? `<div style="margin-top:3px">${ja}</div>` : ""}</div></button>`;
}

// ---------- Kalender ----------
function seiteKalender() {
  const h = heute();
  if (!U.monat) U.monat = { j: +h.slice(0, 4), m: +h.slice(5, 7) };
  if (!U.tag) U.tag = h;
  const { j, m } = U.monat;
  const tage = Z.monatsRaster(j, m);
  const zelle = (s) => {
    const hier = D.termine.filter((t) => Z.vorkommenAm(t, s));
    const gb = hier.filter((t) => t.art === "geburtstag").length, fe = hier.filter((t) => t.art === "feier").length, an = hier.length - gb - fe;
    const zeichen = (gb ? "🎂" : "") + (fe ? "🎉" : "");
    const klassen = ["tag", +s.slice(5, 7) !== m ? "fremd" : "", s === h ? "heute" : "", s === U.tag ? "gewaehlt" : ""].join(" ");
    return `<button class="${klassen}" data-act="tag" data-tag="${s}" aria-label="${+s.slice(8)}. ${Z.MONATE[+s.slice(5, 7) - 1]}${hier.length ? `, ${hier.length} Termine` : ""}">${+s.slice(8)}${zeichen ? `<span class="p">${zeichen}</span>` : ""}${an ? `<span class="pkt">${"<i></i>".repeat(Math.min(an, 3))}</span>` : ""}</button>`;
  };
  const amTag = D.termine.map((t) => ({ t, am: Z.vorkommenAm(t, U.tag) })).filter((x) => x.am).sort((a, b) => (a.t.zeit || "99").localeCompare(b.t.zeit || "99"));
  const bald = Z.kommende(D.termine, h, { anzahl: 8, tage: 120 });
  return kopf("Kalender") + bloecke("kalender", { monat: `<div class="karte">
    <div class="monat"><button data-act="monat" data-d="-1" aria-label="Voriger Monat">‹</button><h2>${Z.MONATE[m - 1]} ${j}</h2><button data-act="monat" data-d="1" aria-label="Nächster Monat">›</button></div>
    <div class="raster">${Z.TAGE_KURZ.map((x) => `<div class="wt">${x}</div>`).join("")}${tage.map(zelle).join("")}</div>
    ${U.tag !== h || j !== +h.slice(0, 4) || m !== +h.slice(5, 7) ? `<div style="text-align:center;margin-top:10px"><button class="knopf klein sanft" data-act="heute">Zu heute springen</button></div>` : ""}
  </div>`,
  tag: `<div class="karte"><h2>${esc(Z.schoenesDatum(U.tag, h, true))}</h2>
    ${amTag.length ? amTag.map(({ t, am }) => terminZeile(t, am)).join("") : `<div class="leer">Kein Termin an diesem Tag.</div>`}
    <button class="knopf voll" style="margin-top:10px" data-act="termin-neu" data-datum="${U.tag}">＋ Termin am ${+U.tag.slice(8)}.${+U.tag.slice(5, 7)}. eintragen</button>
  </div>`,
  demnaechst: `<div class="karte"><h2>Demnächst</h2>${bald.length ? bald.map(({ t, am }) => terminZeile(t, am)).join("") : `<div class="leer">Noch keine Termine eingetragen.</div>`}</div>`,
  abo: `<div class="karte"><h3>📲 Im iPhone-Kalender sehen</h3><p class="klein" style="margin:0 0 10px">Einmal abonnieren – dann stehen alle Familien-Termine automatisch auch in deiner normalen Kalender-App.</p><a class="knopf voll sanft" href="${`webcal://${SERVER.replace(/^https:\/\//, "")}/kalender.ics?k=${encodeURIComponent(CODE)}`}">Kalender abonnieren</a></div>` });
}

function terminZeigen(id, am) {
  const t = D.termine.find((x) => x.id === id); if (!t) return;
  const h = heute(), a = Z.alter(t, am);
  const z = t.zusagen || {}, meine = z[ICH] || "";
  const antw = (wert, text) => `<button class="knopf klein ${meine === wert ? "" : "sanft"}" data-act="zusage" data-id="${t.id}" data-wert="${meine === wert ? "" : wert}" data-am="${am}">${text}</button>`;
  const leute = (wert) => Object.entries(z).filter(([, v]) => v === wert).map(([k]) => `<span class="chip">${tier(k, 18)} ${esc(name(k))}</span>`).join("");
  const art = { termin: "Termin", feier: "Feier", geburtstag: "Geburtstag" }[t.art];
  blatt(`${terminSymbol(t)} ${t.titel}${a ? ` wird ${a}` : ""}`, `
    <div class="zeile"><span style="font-size:24px">🗓️</span><div class="haupt"><div class="titel">${esc(Z.schoenesDatum(am, h, true))}${t.bis ? ` bis ${esc(Z.schoenesDatum(Z.plusTage(am, Z.tageZwischen(t.datum, t.bis)), h, true))}` : ""}</div><div class="info">${t.zeit ? `${t.zeit} Uhr · ` : "ganztägig · "}${art}${t.jaehrlich ? " · jedes Jahr" : ""}</div></div></div>
    ${t.ort ? `<div class="zeile"><span style="font-size:24px">📍</span><div class="haupt"><a href="https://maps.apple.com/?q=${encodeURIComponent(t.ort)}" target="_blank" rel="noopener">${esc(t.ort)}</a></div></div>` : ""}
    ${t.fuer?.length ? `<div class="zeile"><span style="font-size:24px">👥</span><div class="haupt">${t.fuer.map((x) => `${tier(x, 20)} ${esc(name(x))}`).join(", ")}</div></div>` : ""}
    ${t.notiz ? `<div class="zeile"><span style="font-size:24px">📝</span><div class="haupt" style="white-space:pre-wrap">${esc(t.notiz)}</div></div>` : ""}
    <div class="zeile"><span style="font-size:24px">✍️</span><div class="haupt info">Eingetragen von ${esc(name(t.von))}${t.geaendertVon ? `, zuletzt geändert von ${esc(name(t.geaendertVon))}` : ""}</div></div>
    ${t.art !== "geburtstag" ? `<h3 style="margin:16px 0 10px">Bist du dabei?</h3><div class="reihe">${antw("ja", "👍 Dabei")}${antw("vielleicht", "🤔 Vielleicht")}${antw("nein", "👎 Nein")}</div>
    ${leute("ja") ? `<p style="margin:12px 0 4px"><b>Dabei:</b></p><div class="chips">${leute("ja")}</div>` : ""}${leute("vielleicht") ? `<p style="margin:10px 0 4px"><b>Vielleicht:</b></p><div class="chips">${leute("vielleicht")}</div>` : ""}${leute("nein") ? `<p style="margin:10px 0 4px"><b>Nicht dabei:</b></p><div class="chips">${leute("nein")}</div>` : ""}` : ""}
    <div class="reihe" style="margin-top:20px"><button class="knopf sanft" data-act="termin-bearbeiten" data-id="${t.id}">✏️ Ändern</button><button class="knopf rot" data-act="termin-loeschen" data-id="${t.id}">🗑️ Löschen</button></div>`);
}

function terminFormular(t, datum) {
  const neu = !t;
  t = t || { titel: "", datum: datum || heute(), bis: "", zeit: "", ort: "", notiz: "", art: "termin", jaehrlich: false, fuer: [] };
  const art = (w, text) => `<label class="chip ${t.art === w ? "an" : ""}" style="min-height:44px;padding:0 14px;cursor:pointer"><input type="radio" name="art" value="${w}" ${t.art === w ? "checked" : ""} hidden>${text}</label>`;
  blatt(neu ? "Neuer Termin" : "Termin ändern", `<form data-form="termin" data-id="${neu ? "" : t.id}">
    <label class="feld"><span>Was?</span><input type="text" name="titel" value="${esc(t.titel)}" maxlength="80" required placeholder="z. B. Familienessen"></label>
    <div class="feld"><span>Art</span><div class="chips" id="arten">${art("termin", "📌 Termin")}${art("feier", "🎉 Feier")}${art("geburtstag", "🎂 Geburtstag")}</div></div>
    <p class="klein leise" id="gb-hinweis" ${t.art === "geburtstag" ? "" : "hidden"} style="margin:-4px 0 12px">Mit Geburtsjahr eintragen, dann zeigt das Familiennest das Alter an. Geburtstage wiederholen sich automatisch.</p>
    <div class="zweispaltig"><label class="feld"><span>Datum</span><input type="date" name="datum" value="${t.datum}" required></label><label class="feld" id="zeit-feld"><span>Uhrzeit (frei)</span><input type="time" name="zeit" value="${t.zeit}"></label></div>
    <label class="schalter" id="mehrtaegig-feld"><input type="checkbox" name="mehrtaegig" ${t.bis ? "checked" : ""}> Mehrere Tage</label>
    <label class="feld" id="bis-feld" ${t.bis ? "" : "hidden"}><span>Bis</span><input type="date" name="bis" value="${t.bis}"></label>
    <label class="schalter" id="jaehrlich-feld"><input type="checkbox" name="jaehrlich" ${t.jaehrlich ? "checked" : ""}> 🔁 Jedes Jahr wiederholen</label>
    <label class="feld"><span>Wo? (frei)</span><input type="text" name="ort" value="${esc(t.ort)}" maxlength="80" placeholder="z. B. bei Mama und Papa"></label>
    <div class="feld"><span>Für wen? (frei)</span><div class="chips">${mitglieder().map((p) => `<label class="chip ${t.fuer.includes(p.id) ? "an" : ""}" style="min-height:42px;cursor:pointer"><input type="checkbox" name="fuer" value="${p.id}" ${t.fuer.includes(p.id) ? "checked" : ""} hidden>${tier(p.id, 20)} ${esc(p.name)}</label>`).join("")}</div></div>
    <label class="feld"><span>Notiz (frei)</span><textarea name="notiz" maxlength="500" rows="3">${esc(t.notiz)}</textarea></label>
    <button class="knopf voll">${neu ? "Eintragen" : "Speichern"}</button></form>`, (el) => {
    const f = $("form", el);
    const aktual = () => {
      const a = f.art.value, gb = a === "geburtstag";
      $("#gb-hinweis", el).hidden = !gb; $("#jaehrlich-feld", el).hidden = gb; $("#mehrtaegig-feld", el).hidden = gb; $("#zeit-feld", el).hidden = gb;
      $("#bis-feld", el).hidden = gb || !f.mehrtaegig.checked;
      f.querySelectorAll("label.chip").forEach((l) => l.classList.toggle("an", $("input", l).checked));
    };
    f.addEventListener("change", aktual); aktual();
    if (neu) setTimeout(() => f.titel.focus(), 250);
  });
}

// ---------- Listen ----------
function seiteListen() {
  const r = U.rezept ? "rezepte" : U.reiter;
  const reiter = (id, text) => `<button class="${r === id ? "an" : ""}" data-act="reiter" data-reiter="${id}">${text}</button>`;
  const inhalt = r === "aufgaben" ? listeAufgaben() : r === "wuensche" ? listeWuensche() : r === "filme" ? listeFilme() : U.rezept ? rezeptAnsicht() : listeRezepte();
  return `${kopf("Listen")}<div class="reiter vier">${bloecke("reiter", { aufgaben: reiter("aufgaben", "✅<span>Aufgaben</span>"), wuensche: reiter("wuensche", "🎁<span>Wünsche</span>"), rezepte: reiter("rezepte", "🍲<span>Rezepte</span>"), filme: reiter("filme", "🎬<span>Filme</span>") })}</div>${inhalt}`;
}

const personenWahl = (gewaehlt) => `<div class="chips">${mitglieder().map((p) => `<label class="chip ${(gewaehlt || []).includes(p.id) ? "an" : ""}" style="min-height:40px;cursor:pointer"><input type="checkbox" name="fuer" value="${p.id}" ${(gewaehlt || []).includes(p.id) ? "checked" : ""} hidden>${tier(p.id, 18)} ${esc(p.name)}</label>`).join("")}</div>`;
function listeAufgaben() {
  const h = heute();
  const alle = D.liste.filter((x) => x.liste === "aufgaben");
  const offen = alle.filter((x) => !x.erledigt).sort((a, b) => (a.bis || "9999").localeCompare(b.bis || "9999") || a.zeit - b.zeit);
  const fertig = alle.filter((x) => x.erledigt).sort((a, b) => (b.erledigtZeit || 0) - (a.erledigtZeit || 0));
  const zeile = (x) => {
    const ueber = x.uebernimmt === ICH ? `<button class="chip an" data-act="uebernehmen" data-id="${x.id}">🙋 Machst du</button>`
      : x.uebernimmt ? `<span class="chip">${tier(x.uebernimmt, 18)} macht ${esc(name(x.uebernimmt))}</span>`
      : x.erledigt ? "" : `<button class="chip" data-act="uebernehmen" data-id="${x.id}">🙋 Mach ich</button>`;
    const spaet = x.bis && !x.erledigt && x.bis < h;
    return `<div class="zeile ${x.erledigt ? "erledigt" : ""}"><button class="haken ${x.erledigt ? "an" : ""}" data-act="abhaken" data-id="${x.id}" aria-label="${x.erledigt ? "Wieder öffnen" : "Erledigt"}">${x.erledigt ? "✓" : ""}</button>
      <div class="haupt"><div class="titel">${esc(x.text)}</div>${x.notiz ? `<div class="info" style="white-space:pre-wrap">${esc(x.notiz)}</div>` : ""}
      <div class="chips" style="margin-top:6px">${x.fuer?.length ? `<span class="chip" style="background:#e7f0fb">👉 für ${x.fuer.map((p) => `${tier(p, 16)} ${esc(name(p))}`).join(", ")}</span>` : ""}${x.bis ? `<span class="chip ${spaet ? "warn" : ""}">⏰ ${spaet ? "überfällig: " : "bis "}${esc(Z.schoenesDatum(x.bis, h))}</span>` : ""}${ueber}<span class="chip" style="background:none;padding-left:0">${tier(x.von, 16)}</span></div></div>
      ${x.von === ICH ? `<button class="chip" data-act="eintrag-mehr" data-id="${x.id}" aria-label="Mehr">⋯</button>` : ""}</div>`;
  };
  return bloecke("aufgaben", { neu: `<form class="karte" data-form="aufgabe"><h2>Neue Aufgabe</h2><label class="feld"><input type="text" name="text" maxlength="120" required placeholder="z. B. Tisch fürs Familienessen reservieren" enterkeyhint="done"></label>
    <div class="feld"><span>Für wen? (frei)</span>${personenWahl([])}</div>
    <div class="zweispaltig"><label class="feld" style="margin:0"><span>Bis wann? (frei)</span><input type="date" name="bis"></label><div style="display:flex;align-items:flex-end"><button class="knopf voll">＋ Dazu</button></div></div></form>`,
  offen: `<div class="karte"><h2>Offen (${offen.length})</h2>${offen.length ? offen.map(zeile).join("") : `<div class="leer">Alles erledigt! 🎉</div>`}</div>`,
  erledigt: fertig.length ? `<div class="karte"><h2><button data-act="erledigte" style="font-weight:750;display:flex;gap:8px;width:100%">${U.zeigeErledigt ? "▾" : "▸"} Erledigt (${fertig.length})</button></h2>${U.zeigeErledigt ? fertig.map(zeile).join("") : ""}</div>` : "" });
}

function listeWuensche() {
  const wuensche = D.liste.filter((x) => x.liste === "wuensche");
  const reihenfolge = [ICH, ...mitglieder().map((m) => m.id).filter((id) => id !== ICH)];
  return bloecke("wuensche", Object.fromEntries(reihenfolge.map((id) => [id, (() => {
    const seine = wuensche.filter((x) => x.von === id).sort((a, b) => a.zeit - b.zeit);
    const selbst = id === ICH;
    if (!selbst && !seine.length) return "";
    const zeile = (x) => {
      let knopf = "";
      if (!selbst) knopf = x.uebernimmt === ICH ? `<button class="chip an" data-act="uebernehmen" data-id="${x.id}">🎁 Besorgst du</button>`
        : x.uebernimmt ? `<span class="chip">✓ Besorgt ${esc(name(x.uebernimmt))}</span>` : `<button class="chip" data-act="uebernehmen" data-id="${x.id}">🎁 Besorg ich</button>`;
      return `<div class="zeile"><span style="font-size:24px">🎁</span><div class="haupt"><div class="titel">${esc(x.text)}</div>${x.notiz ? `<div class="info" style="white-space:pre-wrap">${esc(x.notiz)}</div>` : ""}
        <div class="chips" style="margin-top:6px">${x.link ? `<a class="chip" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">🔗 Ansehen</a>` : ""}${knopf}</div></div>
        ${selbst ? `<button class="chip" data-act="eintrag-mehr" data-id="${x.id}" aria-label="Mehr">⋯</button>` : ""}</div>`;
    };
    return `<div class="karte"><div class="wunsch-person">${tier(id, 34)}<h2>${selbst ? "Meine Wünsche" : `${esc(name(id))}s Wünsche`}</h2></div>
      ${selbst ? `<p class="klein leise" style="margin:0 0 8px">Die anderen sehen, was du dir wünschst. Wer was besorgt, bleibt für dich geheim. 🤫</p>` : ""}
      ${seine.map(zeile).join("") || (selbst ? "" : "")}
      ${selbst ? `<form data-form="wunsch" style="margin-top:10px"><label class="feld"><input type="text" name="text" maxlength="120" required placeholder="Ich wünsche mir …"></label><label class="feld"><input type="url" name="link" placeholder="Link (frei), z. B. zum Shop" inputmode="url" autocapitalize="off"></label><button class="knopf voll">＋ Auf meinen Wunschzettel</button></form>` : ""}</div>`;
  })()])));
}

// ---------- Filme & Serien ----------
const GENRES = { action: "💥 Action", komoedie: "😂 Komödie", drama: "🎭 Drama", krimi: "🕵️ Krimi", thriller: "😱 Thriller", horror: "👻 Horror", scifi: "🚀 Sci-Fi", fantasy: "🐉 Fantasy", romantik: "💕 Romantik", animation: "🧸 Animation", familie: "👨‍👩‍👧 Familie", doku: "🌍 Doku", abenteuer: "🧭 Abenteuer", musik: "🎵 Musik" };
const schnitt = (f) => { const w = Object.values(f.sterne || {}); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0; };
function listeFilme() {
  const alle = D.filme || [];
  const genutzt = Object.keys(GENRES).filter((g) => alle.some((f) => f.genres.includes(g)));
  const treffer = alle.filter((f) => (!U.filmArt || f.art === U.filmArt) && (!U.filmGenre || f.genres.includes(U.filmGenre)) && (!U.filmNeu || !f.gesehen.includes(ICH)))
    .sort((a, b) => schnitt(b) - schnitt(a) || b.zeit - a.zeit);
  const chip = (act, wert, aktiv, text) => `<button class="chip${aktiv ? " an" : ""}" data-act="${act}" data-wert="${wert}">${text}</button>`;
  const karte = (f) => {
    const s = schnitt(f), n = Object.keys(f.sterne).length, meine = f.sterne[ICH] || 0, gesehen = f.gesehen.includes(ICH);
    return `<div class="film">
      <div class="fkopf"><span class="fsym">${f.art === "serie" ? "📺" : "🎬"}</span><div class="haupt"><div class="titel">${esc(f.titel)}</div>
        <div class="info">${tier(f.von, 16)} ${esc(name(f.von))} empfiehlt${f.wo ? ` · ${esc(f.wo)}` : ""}</div></div>
        ${n ? `<div class="fschnitt"><b>${s.toFixed(1).replace(".", ",")}</b><span>★ · ${n}</span></div>` : ""}</div>
      ${f.genres.length ? `<div class="chips" style="margin:6px 0 0">${f.genres.map((g) => `<span class="chip klein">${GENRES[g] || g}</span>`).join("")}</div>` : ""}
      ${f.notiz ? `<div class="info" style="margin-top:6px;white-space:pre-wrap">${esc(f.notiz)}</div>` : ""}
      <div class="ffuss"><div class="sterne" role="group" aria-label="Deine Sterne">${[1, 2, 3, 4, 5].map((i) => `<button data-act="film-sterne" data-id="${f.id}" data-n="${i === meine ? 0 : i}" class="${i <= meine ? "an" : ""}" aria-label="${i} Sterne">★</button>`).join("")}</div>
        <button class="chip${gesehen ? " an" : ""}" data-act="film-gesehen" data-id="${f.id}">👀 ${gesehen ? "Gesehen" : "Gesehen?"}</button>
        ${f.von === ICH ? `<button class="chip" data-act="film-mehr" data-id="${f.id}" aria-label="Mehr">⋯</button>` : ""}</div>
      ${f.gesehen.length ? `<div class="info" style="margin-top:4px;display:flex;align-items:center;gap:3px">Schon gesehen: ${f.gesehen.map((p) => tier(p, 18)).join("")}</div>` : ""}
    </div>`;
  };
  return bloecke("filme", { neu: `<div class="karte"><button class="knopf voll" data-act="film-neu">＋ Film oder Serie empfehlen</button>
    ${alle.length ? `<div class="chips" style="margin-top:12px">${chip("film-art", "", !U.filmArt, "Alle")}${chip("film-art", "film", U.filmArt === "film", "🎬 Filme")}${chip("film-art", "serie", U.filmArt === "serie", "📺 Serien")}${chip("film-neu-nur", "", U.filmNeu, "👀 Noch nicht gesehen")}</div>
    ${genutzt.length > 1 ? `<div class="chips genrewahl" style="margin-top:8px">${genutzt.map((g) => chip("film-genre", g, U.filmGenre === g, GENRES[g])).join("")}</div>` : ""}` : ""}</div>`,
  tipps: `<div class="karte"><h2>🍿 ${U.filmArt === "serie" ? "Serien" : U.filmArt === "film" ? "Filme" : "Filme & Serien"}${U.filmGenre ? ` · ${GENRES[U.filmGenre]}` : ""} <span class="leise klein" style="font-weight:600">${treffer.length}</span></h2>
    ${treffer.length ? treffer.map(karte).join("") : `<div class="leer">${alle.length ? "Nichts passt zum Filter." : "Noch keine Tipps. Was habt ihr zuletzt gern geschaut?"}</div>`}</div>` });
}
function filmFormular(f) {
  f = f || { titel: "", art: "film", genres: [], wo: "", notiz: "" };
  blatt(f.id ? "🎬 Tipp ändern" : "🎬 Film oder Serie empfehlen", `<form data-form="film" ${f.id ? `data-id="${f.id}"` : ""}>
    <label class="feld"><span>Titel</span><input type="text" name="titel" maxlength="100" required value="${esc(f.titel)}" placeholder="z. B. Der Pate" autocomplete="off"></label>
    <div class="feld"><span>Was ist es?</span><div class="chips">${[["film", "🎬 Film"], ["serie", "📺 Serie"]].map(([w, t]) => `<label class="chip ${f.art === w ? "an" : ""}" style="min-height:40px;cursor:pointer"><input type="radio" name="art" value="${w}" ${f.art === w ? "checked" : ""} hidden>${t}</label>`).join("")}</div></div>
    <div class="feld"><span>Genre (bis zu 4)</span><div class="chips">${Object.entries(GENRES).map(([g, t]) => `<label class="chip ${f.genres.includes(g) ? "an" : ""}" style="min-height:38px;cursor:pointer"><input type="checkbox" name="genre" value="${g}" ${f.genres.includes(g) ? "checked" : ""} hidden>${t}</label>`).join("")}</div></div>
    <label class="feld"><span>Wo zu sehen? (frei)</span><input type="text" name="wo" maxlength="40" value="${esc(f.wo)}" placeholder="z. B. Netflix, ARD-Mediathek, Kino" list="anbieter" autocomplete="off">
      <datalist id="anbieter">${["Netflix", "Prime Video", "Disney+", "ARD-Mediathek", "ZDF-Mediathek", "Apple TV", "Sky / WOW", "RTL+", "Kino", "DVD"].map((x) => `<option value="${x}">`).join("")}</datalist></label>
    <label class="feld"><span>Warum gut? (frei)</span><textarea name="notiz" maxlength="300" rows="2" placeholder="z. B. Perfekt für einen Sonntagabend">${esc(f.notiz)}</textarea></label>
    ${f.id ? "" : `<div class="feld"><span>Deine Sterne</span><div class="sterne gross">${[1, 2, 3, 4, 5].map((i) => `<label><input type="radio" name="sterne" value="${i}" hidden><span>★</span></label>`).join("")}</div></div>`}
    <button class="knopf voll">${f.id ? "Speichern" : "Empfehlen"}</button>
    ${f.id ? `<button type="button" class="knopf rot voll" style="margin-top:10px" data-act="film-weg" data-id="${f.id}">Löschen</button>` : ""}</form>`);
}

function listeRezepte() {
  return bloecke("rezepte", { neu: `<div class="karte"><div class="reihe"><input type="search" id="rsuche" placeholder="🔍 Rezept oder Zutat suchen" value="${esc(U.suche)}" style="flex:1"></div>
    <p class="klein" style="margin:12px 0 6px;font-weight:700">Neues Rezept:</p>
    <div class="reihe"><button class="knopf" style="flex:1" data-act="rezept-foto" data-quelle="kamera">📷 Kamera</button><button class="knopf" style="flex:1" data-act="rezept-foto" data-quelle="galerie">🖼️ Galerie</button></div>
    <button class="knopf sanft voll" style="margin-top:8px" data-act="rezept-neu">✍️ Selbst eintippen</button></div>`,
  ordner: `<div class="karte" id="rliste">${rezeptTreffer()}</div>` });
}
const registerBuchstabe = (titel) => { const b = titel.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase(); return /[A-Z]/.test(b) ? b : "#"; };
function rezeptTreffer() {
  const s = U.suche.trim().toLowerCase();
  const liste = D.rezepte.filter((r) => !s || r.titel.toLowerCase().includes(s) || r.zutaten.toLowerCase().includes(s)).sort((a, b) => a.titel.localeCompare(b.titel, "de", { sensitivity: "base" }));
  const gruppen = [];
  for (const r of liste) { const b = registerBuchstabe(r.titel); if (!gruppen.length || gruppen.at(-1).b !== b) gruppen.push({ b, r: [] }); gruppen.at(-1).r.push(r); }
  const zeile = (r) => `<button class="zeile" style="width:100%;text-align:left" data-act="rezept-zeigen" data-id="${r.id}">
    ${r.foto || r.original ? `<span style="flex:none;width:64px;height:64px;border-radius:12px;background:#eee url('${fotoUrl(r.foto || r.original, true)}') center/cover"></span>` : `<span style="flex:none;width:64px;height:64px;border-radius:12px;background:#f3eee6;display:grid;place-items:center;font-size:30px">🍲</span>`}
    <div class="haupt"><div class="titel">${esc(r.titel)}${r.original ? " 📜" : ""}</div><div class="info">${tier(r.von, 16)} ${esc(name(r.von))}${r.dauer ? ` · ⏱️ ${esc(r.dauer)}` : ""}${r.portionen ? ` · 🍽️ ${esc(r.portionen)}` : ""}</div></div><span class="leise">›</span></button>`;
  if (!liste.length) return `<h2>📒 Rezeptordner</h2><div class="leer">${s ? "Nichts gefunden." : "Noch keine Rezepte. Wer fängt an? 👩‍🍳"}</div>`;
  return `<h2>📒 Rezeptordner <span class="leise klein" style="font-weight:600">${D.rezepte.length} Rezepte</span></h2>
    ${gruppen.length > 1 ? `<div class="register">${gruppen.map((g) => `<button data-act="register" data-b="${g.b}">${g.b}</button>`).join("")}</div>` : ""}
    ${gruppen.map((g) => `<div class="registerblatt" id="reg-${g.b}"><div class="reiterkante">${g.b}</div>${g.r.map(zeile).join("")}</div>`).join("")}`;
}

function rezeptAnsicht() {
  const r = D.rezepte.find((x) => x.id === U.rezept);
  if (!r) { U.rezept = ""; return listeRezepte(); }
  const weg = new Set(lesen("fn-zutaten-" + r.id, []));
  const zutaten = r.zutaten.split("\n").map((z) => z.trim()).filter(Boolean);
  const schritte = r.zubereitung.split(/\n\s*\n|\n(?=\d+[.)]\s)/).map((z) => z.replace(/^\d+[.)]\s*/, "").trim()).filter(Boolean);
  return `<button class="knopf klein sanft" data-act="rezept-zurueck" style="margin-bottom:12px">‹ Alle Rezepte</button>
  <div class="karte">${r.foto ? `<img class="rezept-bild" src="${fotoUrl(r.foto)}" alt="">` : ""}
    <h2 style="font-size:26px">${esc(r.titel)}</h2>
    <p class="leise" style="margin:6px 0 0">${tier(r.von, 20)} von ${esc(name(r.von))}${r.dauer ? ` · ⏱️ ${esc(r.dauer)}` : ""}${r.portionen ? ` · 🍽️ ${esc(r.portionen)}` : ""}</p></div>
  ${zutaten.length ? `<div class="karte"><h2>🧺 Zutaten</h2><p class="klein leise" style="margin:-4px 0 6px">Antippen zum Abhaken beim Kochen.</p>${zutaten.map((z, i) => `<button class="zutat ${weg.has(i) ? "weg" : ""}" style="width:100%;text-align:left" data-act="zutat" data-i="${i}"><span class="haken ${weg.has(i) ? "an" : ""}" style="width:28px;height:28px">${weg.has(i) ? "✓" : ""}</span><span>${esc(z)}</span></button>`).join("")}</div>` : ""}
  ${schritte.length ? `<div class="karte"><h2>👩‍🍳 Zubereitung</h2>${schritte.length > 1 ? `<ol class="schritte">${schritte.map((s) => `<li>${esc(s).replace(/\n/g, "<br>")}</li>`).join("")}</ol>` : `<p style="white-space:pre-wrap;margin:0">${esc(schritte[0])}</p>`}</div>` : ""}
  ${r.original ? `<button class="knopf voll sanft" style="margin-bottom:14px" data-act="bild-zeigen" data-id="${r.original}">📜 Original-Karte ansehen</button>` : ""}
  ${r.von === ICH ? `<div class="reihe"><button class="knopf sanft" data-act="rezept-bearbeiten" data-id="${r.id}">✏️ Ändern</button><button class="knopf rot" data-act="rezept-loeschen" data-id="${r.id}">🗑️ Löschen</button></div>` : ""}`;
}

function rezeptFormular(r) {
  const neu = !r;
  r = r || { titel: "", portionen: "", dauer: "", zutaten: "", zubereitung: "", foto: "", original: "" };
  blatt(neu ? "Neues Rezept" : "Rezept ändern", `<form data-form="rezept" data-id="${neu ? "" : r.id}" data-foto="${r.foto}" data-original="${r.original || ""}">
    <div class="karte" style="background:#fff7e0;border:2px dashed #e0b44c;box-shadow:none;padding:14px">
      <b style="display:block;text-align:center;margin-bottom:8px">📜 Handgeschriebenes Rezept einlesen</b>
      <div class="reihe" id="lesen-knopf"><label class="knopf" style="flex:1">📷 Kamera<input type="file" accept="image/*" capture="environment" name="karte" hidden></label><label class="knopf sanft" style="flex:1">🖼️ Galerie<input type="file" accept="image/*" name="karte_galerie" hidden></label></div>
      <p class="klein leise" id="lesen-info" style="margin:8px 0 0;text-align:center">${r.original ? "✓ Original-Karte ist gespeichert. Neues Foto = neu einlesen." : "Die Felder füllen sich dann von selbst – bitte danach kurz prüfen."}</p>
      ${r.foto && !r.original && !r.zutaten.trim() && !r.zubereitung.trim() ? `<button type="button" class="knopf voll sanft" style="margin-top:10px" id="altfoto-lesen">📝 Schrift aus dem gespeicherten Foto lesen</button>` : ""}
    </div>
    <label class="feld"><span>Name des Gerichts</span><input type="text" name="titel" value="${esc(r.titel)}" maxlength="80" required placeholder="z. B. Mamas Rouladen"></label>
    <div class="feld"><span>Foto vom fertigen Essen (frei)</span><div class="reihe"><label class="knopf sanft" style="flex:1">📷 Kamera<input type="file" accept="image/*" capture="environment" name="bild" hidden></label><label class="knopf sanft" style="flex:1">🖼️ Galerie<input type="file" accept="image/*" name="bild_galerie" hidden></label></div><p class="klein leise" id="foto-info" style="margin:6px 0 0"></p></div>
    <div class="zweispaltig"><label class="feld"><span>Portionen</span><input type="text" name="portionen" value="${esc(r.portionen)}" maxlength="30" placeholder="4 Personen"></label><label class="feld"><span>Dauer</span><input type="text" name="dauer" value="${esc(r.dauer)}" maxlength="30" placeholder="1 Stunde"></label></div>
    <label class="feld"><span>Zutaten (eine pro Zeile)</span><textarea name="zutaten" maxlength="3000" rows="6" placeholder="4 Rinderrouladen&#10;2 EL Senf&#10;4 Scheiben Speck">${esc(r.zutaten)}</textarea></label>
    <label class="feld"><span>Zubereitung (Schritte mit Leerzeile trennen)</span><textarea name="zubereitung" maxlength="8000" rows="8">${esc(r.zubereitung)}</textarea></label>
    <button class="knopf voll">${neu ? "Ins Rezeptbuch" : "Speichern"}</button></form>`, (el) => {
    const f = $("form", el);
    // Falls jemand die Rezeptkarte versehentlich als Essens-Foto wählt: anbieten, die Schrift zu lesen
    f.bild.addEventListener("change", () => {
      const info = $("#foto-info", el), d = f.bild.files[0];
      if (!d) { info.textContent = ""; return; }
      if (!f.zutaten.value.trim() && !f.zubereitung.value.trim()) {
        info.innerHTML = `✓ Foto ausgewählt. <b>Ist das eine Rezeptkarte?</b><br><button type="button" class="knopf klein" style="margin-top:6px" id="bild-lesen">📝 Ja – Schrift lesen</button>`;
        $("#bild-lesen", el).addEventListener("click", () => { f.bild.value = ""; info.textContent = ""; karteLesen(d, f, el); });
      } else info.textContent = "✓ Foto ausgewählt";
    });
    $("#altfoto-lesen", el)?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try {
        const blob = await (await fetch(fotoUrl(r.foto))).blob();
        if (await karteLesen(blob, f, el)) { f.dataset.foto = ""; e.target.remove(); } // das Foto war die Karte: als Original behalten, nicht als Essens-Foto
      } catch (err) { meldung(err.message); } finally { e.target.disabled = false; }
    });
    for (const feld of [f.karte, f.karte_galerie]) feld.addEventListener("change", () => { const d = feld.files[0]; feld.value = ""; if (d) karteLesen(d, f, el); });
    // Essens-Foto aus der Galerie: in das eigentliche Feld übernehmen (DataTransfer kopiert die Datei)
    f.bild_galerie.addEventListener("change", () => {
      const d = f.bild_galerie.files[0]; if (!d) return;
      const dt = new DataTransfer(); dt.items.add(d); f.bild.files = dt.files; f.bild_galerie.value = "";
      f.bild.dispatchEvent(new Event("change"));
    });
  });
}

// Foto der handgeschriebenen Karte: KI liest es (kostenlos über Cloudflare), Original wird mitgespeichert
async function karteLesen(datei, f, el) {
  const info = $("#lesen-info", el), knopf = $("#lesen-knopf", el);
  f.dataset.liest = "1"; knopf.style.opacity = ".6";
  info.innerHTML = "⏳ Ich lese das Rezept … (dauert ein paar Sekunden)";
  try {
    const bild = await verkleinere(datei, 1800, 0.85);
    const [gelesen, original] = await Promise.all([
      anfrage("/rezept-lesen", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: bild.blob }),
      ladeFotoHoch(datei, { zweck: "rezept" }).catch(() => null),
    ]);
    const r = gelesen.rezept;
    if (r.titel) f.titel.value = r.titel;
    if (r.portionen) f.portionen.value = r.portionen;
    if (r.dauer) f.dauer.value = r.dauer;
    if (r.zutaten.length) f.zutaten.value = r.zutaten.join("\n");
    if (r.schritte.length) f.zubereitung.value = r.schritte.join("\n\n");
    if (original?.id) f.dataset.original = original.id;
    info.innerHTML = `✅ Gelesen! Bitte kurz prüfen.${r.unsicher.length ? `<br><b>Unsicher:</b> ${r.unsicher.map(esc).join(", ")}` : ""}${original?.id ? "<br>📜 Die Original-Karte wird beim Rezept aufbewahrt." : ""}`;
    f.titel.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  } catch (e) {
    info.innerHTML = `😕 ${esc(e.message)}<br>Du kannst es nochmal versuchen oder selbst eintippen.`;
    return false;
  } finally { delete f.dataset.liest; knopf.style.opacity = ""; }
}

// ---------- Fotos ----------
function seiteFotos() {
  if (U.album && !D.alben.some((a) => a.id === U.album)) U.album = "";
  if (U.album) return albumAnsicht();
  const anzahl = (id) => D.fotos.filter((f) => f.album === id).length;
  const titelbild = (a) => a.titelfoto || D.fotos.find((f) => f.album === a.id)?.id || "";
  return kopf("Fotos") + bloecke("fotos", { kinder: kinderKarte(),
  alben: `${D.alben.length ? "" : `<div class="karte leer">${istMama() ? "Leg das erste Album an, z. B. „Weihnachten 2026“. Die anderen können dann Fotos hineinlegen." : "Noch keine Alben. Neue Alben legt Mama an 🦉 – dann kann jeder Fotos dazulegen."}</div>`}
  <div class="alben">
    ${istMama() ? `<button class="album neu" data-act="album-neu"><div class="bild">＋</div><div class="unter"><b>Neues Album</b><span class="leise klein">Thema festlegen</span></div></button>` : ""}
    ${D.alben.map((a) => { const b = titelbild(a); return `<button class="album" data-act="album" data-id="${a.id}"><div class="bild" ${b ? `style="background-image:url('${fotoUrl(b, true)}')"` : ""}>${b ? "" : "📷"}</div><div class="unter"><b>${esc(a.titel)}</b><span class="leise klein">${anzahl(a.id)} Fotos</span></div></button>`; }).join("")}
  </div>
  ${!istMama() && D.alben.length ? `<p class="klein" style="color:var(--hero2);text-align:center;margin-top:14px">Neue Alben legt Mama an 🦉</p>` : ""}` });
}

function albumAnsicht() {
  const a = D.alben.find((x) => x.id === U.album);
  const fotos = D.fotos.filter((f) => f.album === a.id);
  const up = U.upload;
  return `<div class="kopf"><button class="ich" data-act="album-zurueck" aria-label="Zurück" style="font-size:26px">‹</button><h1 style="font-size:24px">${esc(a.titel)}</h1>${istMama() ? `<button class="ich" data-act="album-bearbeiten" aria-label="Album bearbeiten" style="font-size:22px">✏️</button>` : ""}</div>
  ${a.beschreibung ? `<div class="karte" style="white-space:pre-wrap">${esc(a.beschreibung)}</div>` : ""}
  <div class="karte">
    ${up ? `<b>Lade Fotos hoch … ${up.fertig} von ${up.gesamt}</b><div class="fortschritt"><i style="width:${Math.round((up.fertig / up.gesamt) * 100)}%"></i></div>${up.fehler ? `<p class="klein" style="color:var(--rot);margin:6px 0 0">${up.fehler} Foto(s) gingen nicht.</p>` : ""}`
      : `<div class="reihe"><label class="knopf" style="flex:2">📷 Fotos hinzufügen<input type="file" accept="image/*" multiple hidden data-upload="${a.id}"></label>${fotos.length > 1 ? `<button class="knopf sanft" style="flex:1" data-act="diashow" data-id="${a.id}">▶ Diashow</button>` : ""}</div><p class="klein leise" style="margin:8px 0 0;text-align:center">Du kannst mehrere Fotos auf einmal auswählen.</p>`}
  </div>
  ${fotos.length ? `<div class="gitter">${fotos.map((f) => `<button data-act="foto-zeigen" data-id="${f.id}" data-quelle="album" style="background-image:url('${fotoUrl(f.id, true)}')" aria-label="Foto von ${esc(name(f.von))}"></button>`).join("")}</div>
  <p class="klein" style="color:var(--hero2);text-align:center">${fotos.length} Fotos · ${[...new Set(fotos.map((f) => f.von))].map((v) => tier(v, 18)).join(" ")}</p>` : `<div class="karte leer">Noch keine Fotos in diesem Album.</div>`}`;
}

function albumFormular(a) {
  const neu = !a; a = a || { titel: "", beschreibung: "" };
  blatt(neu ? "Neues Album" : "Album bearbeiten", `<form data-form="album" data-id="${neu ? "" : a.id}">
    <label class="feld"><span>Thema</span><input type="text" name="titel" value="${esc(a.titel)}" maxlength="60" required placeholder="z. B. Weihnachten 2026"></label>
    <label class="feld"><span>Beschreibung (frei)</span><textarea name="beschreibung" maxlength="300" rows="3" placeholder="Was soll hier rein?">${esc(a.beschreibung)}</textarea></label>
    <button class="knopf voll">${neu ? "Album anlegen" : "Speichern"}</button></form>
    ${neu ? "" : `<button class="knopf rot voll" style="margin-top:12px" data-act="album-loeschen" data-id="${a.id}">🗑️ Album löschen</button>`}`);
}

// Fotos verkleinern (auf dem Handy, spart Daten) und hochladen
async function verkleinere(datei, max, guete) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const b = Math.max(1, Math.round(img.naturalWidth * f)), h = Math.max(1, Math.round(img.naturalHeight * f));
    const c = document.createElement("canvas"); c.width = b; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, b, h);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", guete));
    if (!blob) throw new Error("Foto konnte nicht umgewandelt werden");
    return { blob, b, h };
  } finally { URL.revokeObjectURL(url); }
}
async function ladeFotoHoch(datei, parameter) {
  const gross = await verkleinere(datei, 1600, 0.82);
  const q = new URLSearchParams({ von: ICH, b: gross.b, h: gross.h, ...parameter });
  const antwort = await anfrage(`/foto?${q}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: gross.blob });
  try { const klein = await verkleinere(datei, 480, 0.72); await anfrage(`/foto?klein=${antwort.id}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: klein.blob }); } catch { /* ohne Vorschaubild geht es auch */ }
  return antwort;
}
async function fotosHochladen(dateien, album) {
  if (!dateien.length || U.upload) return;
  U.upload = { fertig: 0, gesamt: dateien.length, fehler: 0 }; render();
  for (const d of dateien) {
    try { const a = await ladeFotoHoch(d, { album }); if (a.version) datenSetzen(a); } catch (e) { U.upload.fehler++; console.warn(e); }
    U.upload.fertig++; render();
  }
  const { fehler, gesamt } = U.upload; U.upload = null; render();
  meldung(fehler ? `${gesamt - fehler} von ${gesamt} Fotos hochgeladen.` : gesamt === 1 ? "Foto ist drin! 📷" : `${gesamt} Fotos sind drin! 📷`);
}

// Konfetti-Regen aus Emojis (für Erfolge in Spielen)
function konfetti(ziel = document.body, zeichen = ["🎉", "⭐", "🎊", "✨", "💛"]) {
  for (let n = 0; n < 28; n++) {
    const k = document.createElement("span"); k.className = "konfetti"; k.textContent = zeichen[n % zeichen.length];
    k.style.left = Math.random() * 100 + "%"; k.style.animationDelay = Math.random() * 0.4 + "s"; k.style.animationDuration = 1.6 + Math.random() * 1.2 + "s";
    k.style.setProperty("--dx", (Math.random() * 120 - 60).toFixed(0) + "px"); k.style.fontSize = 18 + Math.random() * 16 + "px";
    ziel.append(k); setTimeout(() => k.remove(), 3200);
  }
}
// ---------- Spiel der Woche ----------
function wochenStand() {
  const sp = spielDerWoche(heute());
  const sw = D.spielWoche && D.spielWoche.woche === sp.woche ? D.spielWoche.punkte : {};
  const letzte = D.spielWoche && D.spielWoche.woche < sp.woche ? D.spielWoche : D.spielLetzte;
  return { sp, liste: Object.entries(sw).sort((a, b) => b[1] - a[1]), letzte };
}
function rangliste(liste) {
  return liste.map(([p, n], i) => `<span class="${p === ICH ? "ich-rang" : ""}">${i === 0 ? "👑" : `${i + 1}.`} ${tier(p, 22)} <b>${n}</b></span>`).join("");
}
function spielKarte() {
  const { sp, liste, letzte } = wochenStand();
  const sieger = letzte && Object.entries(letzte.punkte).sort((a, b) => b[1] - a[1])[0];
  const bisTag = Z.tageZwischen(heute(), sp.bis);
  return `<div class="karte spielkarte">
    <div class="skarte-kopf"><span class="ssym">${sp.symbol}</span><div style="flex:1;min-width:0"><div class="klein" style="font-weight:700;color:#8a5a00">🎯 SPIEL DER WOCHE</div><h3>${esc(sp.titel)}</h3><div class="klein leise">${esc(sp.kurz)} · ${bisTag === 0 ? "nur noch heute" : `noch ${bisTag + 1} Tage`}</div></div></div>
    ${liste.length ? `<div class="rekorde">${rangliste(liste)}</div>` : `<p class="klein leise" style="margin:8px 0 0">Noch hat keiner gespielt – sei die/der Erste!</p>`}
    ${sieger && !liste.length ? `<p class="klein" style="margin:6px 0 0">Letzte Woche gewann ${tier(sieger[0], 18)} <b>${esc(name(sieger[0]))}</b> (${SPIELE[letzte.spiel]?.symbol || ""} ${sieger[1]})</p>` : ""}
    <button class="knopf voll" style="margin-top:12px" data-act="spiel-start">▶ Spielen</button></div>`;
}
function spielStarten() {
  // Für Tests: #spiel=eis erzwingt ein bestimmtes Spiel (die Woche bleibt dieselbe)
  const zwang = new URLSearchParams(location.hash.slice(1)).get("spiel");
  const sp = zwang && SPIELE[zwang] ? { ...spielDerWoche(heute()), id: zwang, ...SPIELE[zwang] } : spielDerWoche(heute());
  const el = document.createElement("div"); el.className = "spiel spielfeld"; el.id = "betrachter";
  el.innerHTML = `<div class="skopf"><button data-s="zu" aria-label="Beenden">✕</button><div class="punkte">⭐ 0</div><div class="sinfo leise"></div></div>
    <div class="leinwand"><canvas></canvas>
      <div class="sstart"><div class="gross-sym">${sp.symbol}</div><h2>${esc(sp.titel)}</h2><p>${esc(sp.regel)}</p><button class="knopf" data-s="los">Los geht's!</button></div></div>`;
  document.body.append(el); document.body.style.overflow = "hidden";
  const huelle = $(".leinwand", el), cv = $("canvas", el), c = cv.getContext("2d");
  let lauf = null, raf = 0, punkte = 0, vorbei = false;
  const api = {
    punkte: (n) => { punkte = n; $(".punkte", el).textContent = `⭐ ${n}`; },
    info: (t) => { $(".sinfo", el).textContent = t; },
    ende: () => { if (!vorbei) { vorbei = true; endbild(); } },
  };
  const zu = () => { cancelAnimationFrame(raf); el.remove(); document.body.style.overflow = ""; render(); };
  const start = () => {
    $(".sstart, .sende", el)?.remove(); el.querySelector(".sende")?.remove();
    const W = huelle.clientWidth, H = huelle.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    punkte = 0; vorbei = false; api.punkte(0); api.info("");
    lauf = sp.start(W, H, api);
    if (zwang) window.__lauf = lauf; // nur für Tests
    let letzt = performance.now();
    cancelAnimationFrame(raf);
    const schritt = (t) => { const dt = Math.min(0.05, (t - letzt) / 1000); letzt = t; c.clearRect(0, 0, W, H); lauf.zeichne(c, dt); if (!vorbei || lauf) raf = requestAnimationFrame(schritt); };
    raf = requestAnimationFrame(schritt);
  };
  const endbild = async () => {
    const vorher = D.spielWoche?.woche === sp.woche ? D.spielWoche.punkte[ICH] ?? -1 : -1;
    const box = document.createElement("div"); box.className = "sende";
    box.innerHTML = `<div class="gross">${punkte}</div><p>${punkte > vorher && vorher >= 0 ? "Neuer Bestwert! 🎉" : vorher < 0 ? "Erste Runde geschafft!" : `Dein Bestwert: ${vorher}`}</p><div class="rekorde" id="sp-rang"></div>
      <div class="reihe" style="justify-content:center;margin-top:16px"><button class="knopf" data-s="nochmal">🔄 Nochmal</button><button class="knopf sanft" data-s="zu">Fertig</button></div>`;
    huelle.append(box);
    if (punkte > vorher && punkte > 0) konfetti(el);
    await aktion({ typ: "spiel_punkte", woche: sp.woche, spiel: sp.id, punkte });
    const r = $("#sp-rang", el); if (r) r.innerHTML = rangliste(wochenStand().liste);
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-s]"); if (!b) return;
    if (b.dataset.s === "zu") zu(); else start();
  });
  // Finger/Maus: Pointer-Ereignisse in Leinwand-Koordinaten umrechnen
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => { if (!lauf || vorbei) return; cv.setPointerCapture(e.pointerId); lauf.runter?.(...pos(e)); e.preventDefault(); });
  cv.addEventListener("pointermove", (e) => { if (!lauf || vorbei) return; lauf.ziehe?.(...pos(e)); });
  cv.addEventListener("pointerup", (e) => { if (!lauf) return; lauf.hoch?.(...pos(e)); });
  cv.addEventListener("pointercancel", () => lauf?.hoch?.(0, 0));
}

// ---------- Kinderfotos-Raten ----------
const KINDER_START = 30;
function kinderKarte() {
  const n = (D.kinder || []).length, offen = n >= KINDER_START, meine = (D.kinder || []).filter((k) => k.von === ICH).length;
  const rekorde = Object.entries(D.kinderRekord || {}).sort((a, b) => b[1].punkte / b[1].von10 - a[1].punkte / a[1].von10);
  const up = U.kindUpload;
  return `<div class="karte kinder">
    <h2>👶 Kinderfotos-Raten${offen ? `<span class="leise klein" style="margin-left:auto;font-weight:600">${n} Fotos</span>` : ""}</h2>
    ${offen ? `<button class="knopf voll gross-start" data-act="kinder-spiel">▶ Wer ist das? – Rätsel starten</button>`
      : `<p style="margin:0 0 8px">Ladet alte Kinderfotos hoch und sagt, wer drauf ist. Die anderen sehen sie erst im Rätsel! 🤫</p>
         <div class="fortschritt"><i style="width:${Math.round((n / KINDER_START) * 100)}%"></i></div>
         <p class="klein" style="margin:6px 0 0;font-weight:700">${n} von ${KINDER_START} – noch ${KINDER_START - n}, dann geht's los!</p>`}
    ${rekorde.length ? `<div class="rekorde">${rekorde.map(([p, r], i) => `<span>${i === 0 ? "👑" : ""}${tier(p, 22)} ${r.punkte}/${r.von10}</span>`).join("")}</div>` : ""}
    ${up ? `<p style="margin:10px 0 0"><b>Lade hoch … ${up.fertig} von ${up.gesamt}</b></p>` : `<div class="reihe" style="margin-top:10px"><button class="knopf ${offen ? "sanft" : ""}" style="flex:2" data-act="kind-neu">＋ Kinderfoto</button>${meine ? `<button class="knopf sanft" style="flex:1" data-act="kind-meine">Meine (${meine})</button>` : ""}</div>`}
  </div>`;
}
function kindFormular() {
  blatt("👶 Kinderfoto hinzufügen", `<form data-form="kind">
    <div class="feld"><span>Wer ist auf dem Foto? (bleibt geheim)</span><div class="chips">${mitglieder().map((m) => `<label class="chip" style="min-height:44px;cursor:pointer"><input type="radio" name="wer" value="${m.id}" hidden required>${tier(m.id, 20)} ${esc(m.name)}</label>`).join("")}</div></div>
    <label class="knopf voll" style="margin-top:6px">📷 Foto(s) auswählen<input type="file" name="bilder" accept="image/*" multiple hidden data-kind-dateien></label>
    <p class="klein leise" style="margin:8px 0 0;text-align:center">Mehrere Fotos auf einmal gehen auch – alle von derselben Person.<br>Tipp: altes Papierfoto einfach mit dem Handy abfotografieren.</p></form>`);
}
async function kinderHochladen(dateien, wer) {
  if (!dateien.length || U.kindUpload) return;
  schliesseBlatt();
  U.kindUpload = { fertig: 0, gesamt: dateien.length, fehler: 0 }; render();
  for (const d of dateien) {
    try { const a = await ladeFotoHoch(d, { zweck: "kind", wer }); if (a.version) datenSetzen(a); } catch (e) { U.kindUpload.fehler++; meldung(e.message); }
    U.kindUpload.fertig++; render();
  }
  const { fehler, gesamt } = U.kindUpload; U.kindUpload = null; render();
  if (gesamt > fehler) meldung(`${gesamt - fehler === 1 ? "Kinderfoto ist" : `${gesamt - fehler} Kinderfotos sind`} drin 👶`);
}
function kindMeine() {
  const meine = (D.kinder || []).filter((k) => k.von === ICH);
  blatt("👶 Meine Kinderfotos", `<p class="klein leise" style="margin:0 0 10px">Nur du siehst deine hochgeladenen Kinderfotos hier. Antippen zum Löschen.</p>
    <div class="gitter">${meine.map((k) => `<button data-act="kind-weg" data-id="${k.id}" style="background-image:url('${fotoUrl(k.id, true)}')" aria-label="Kinderfoto löschen"></button>`).join("")}</div>`);
}

// Das Rätsel: eigene Vollbild-Ebene mit eigenen Knöpfen (data-k), damit die normale Klick-Verteilung nicht dazwischenfunkt
async function kinderSpiel() {
  let runde;
  try { runde = await anfrage(`/kinder-runde?wer=${ICH}`); } catch (e) { meldung(e.message); return; }
  if (!runde.fotos.length) { meldung("Für dich sind noch keine Fotos von anderen da 🙈"); return; }
  const el = document.createElement("div"); el.className = "spiel"; el.id = "betrachter";
  document.body.append(el); document.body.style.overflow = "hidden";
  let i = 0, punkte = 0, wartet = false;
  const vorladen = (n) => { if (runde.fotos[n]) new Image().src = fotoUrl(runde.fotos[n]); };
  const zu = () => { el.remove(); document.body.style.overflow = ""; render(); };
  const frage = () => {
    wartet = false; vorladen(i + 1);
    el.innerHTML = `<div class="skopf"><button data-k="zu" aria-label="Beenden">✕</button><div class="punkte">⭐ ${punkte}</div><div class="leise">${i + 1} / ${runde.fotos.length}</div></div>
      <div class="sbild"><img src="${fotoUrl(runde.fotos[i])}" alt="Kinderfoto"></div>
      <h2 class="sfrage">Wer ist das? 🤔</h2>
      <div class="swahl">${runde.personen.map((p) => `<button data-k="tipp" data-p="${p}">${tier(p, 34)}<span>${esc(name(p))}</span></button>`).join("")}</div>
      <div class="sweiter"></div>`;
  };
  const ende = async () => {
    const von10 = runde.fotos.length;
    const satz = punkte === von10 ? "Perfekt! Du kennst alle! 🏆" : punkte >= von10 * 0.7 ? "Stark! Familien-Profi 🌟" : punkte >= von10 * 0.4 ? "Gar nicht schlecht! 👍" : "Die waren aber auch süß und klein! 😄";
    el.innerHTML = `<div class="skopf"><button data-k="zu" aria-label="Schließen">✕</button></div>
      <div class="sende"><div class="gross">${punkte} / ${von10}</div><p>${satz}</p><div class="rekorde" id="sp-rek"></div>
      <div class="reihe" style="justify-content:center;margin-top:18px"><button class="knopf" data-k="nochmal">🔄 Nochmal</button><button class="knopf sanft" data-k="zu">Fertig</button></div></div>`;
    if (punkte >= von10 * 0.7) konfetti(el);
    await aktion({ typ: "kinder_rekord", punkte, von10 });
    const rek = Object.entries(D.kinderRekord || {}).sort((a, b) => b[1].punkte / b[1].von10 - a[1].punkte / a[1].von10);
    const box = $("#sp-rek", el); if (box) box.innerHTML = rek.map(([p, r], j) => `<span>${j === 0 ? "👑" : ""}${tier(p, 24)} ${r.punkte}/${r.von10}</span>`).join("");
  };
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    const k = b.dataset.k;
    if (k === "zu") return zu();
    if (k === "nochmal") { zu(); return kinderSpiel(); }
    if (k === "weiter") { i++; return i < runde.fotos.length ? frage() : ende(); }
    if (k === "tipp" && !wartet) {
      wartet = true; b.classList.add("gedrueckt");
      let r; try { r = await anfrage("/kinder-raten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: runde.fotos[i], tipp: b.dataset.p }) }); }
      catch (err) { meldung(err.message); wartet = false; b.classList.remove("gedrueckt"); return; }
      el.querySelectorAll("[data-k=tipp]").forEach((x) => { x.disabled = true; if (x.dataset.p === r.loesung) x.classList.add("richtig"); });
      if (r.richtig) { punkte++; $(".punkte", el).textContent = `⭐ ${punkte}`; $(".punkte", el).classList.add("hops"); }
      else b.classList.add("falsch");
      $(".sfrage", el).innerHTML = r.richtig ? `Richtig! Das ist ${esc(name(r.loesung))} ${tier(r.loesung, 28)} 🎉` : `Knapp daneben – das ist ${esc(name(r.loesung))} ${tier(r.loesung, 28)}`;
      $(".sweiter", el).innerHTML = `<button class="knopf voll" data-k="weiter">${i + 1 < runde.fotos.length ? "Weiter ›" : "Ergebnis ansehen 🏁"}</button>`;
    }
  });
  frage();
}

// Großansicht mit Wischen
function fotoZeigen(id, quelle) {
  const f0 = D.fotos.find((x) => x.id === id); if (!f0) return;
  const liste = quelle === "album" ? D.fotos.filter((x) => x.album === f0.album) : D.fotos.slice(0, 12);
  let i = liste.findIndex((x) => x.id === id);
  const el = document.createElement("div"); el.className = "betrachter"; el.id = "betrachter";
  document.body.append(el); document.body.style.overflow = "hidden";
  const zu = () => { el.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", taste); if (U.nachholen) { U.nachholen = false; render(); } };
  const zeig = () => {
    const f = liste[i], al = D.alben.find((a) => a.id === f.album);
    el.innerHTML = `<div class="oben"><button data-b="zu" aria-label="Schließen">✕</button><div style="flex:1;min-width:0"><b>${tier(f.von, 20)} ${esc(name(f.von))}</b><div class="klein" style="opacity:.75">${esc(zeitText(f.zeit))}${al ? ` · ${esc(al.titel)}` : ""}</div></div><span class="klein" style="opacity:.75">${i + 1}/${liste.length}</span></div>
      <div class="flaeche"><img src="${fotoUrl(f.id)}" alt="Foto von ${esc(name(f.von))}"></div>
      <div class="leiste">${i > 0 ? `<button data-b="zurueck" aria-label="Vorheriges">‹</button>` : `<span style="width:46px"></span>`}<span style="flex:1"></span>
        <button data-b="sichern">⬇️ Sichern</button>${istMama() && quelle === "album" ? `<button data-b="titel" aria-label="Als Titelbild">⭐</button>` : ""}${f.von === ICH || istMama() ? `<button data-b="loeschen" aria-label="Löschen">🗑️</button>` : ""}
        <span style="flex:1"></span>${i < liste.length - 1 ? `<button data-b="weiter" aria-label="Nächstes">›</button>` : `<span style="width:46px"></span>`}</div>`;
  };
  const schritt = (n) => { const j = i + n; if (j >= 0 && j < liste.length) { i = j; zeig(); } };
  const taste = (e) => { if (e.key === "Escape") zu(); if (e.key === "ArrowRight" || e.key === "d") schritt(1); if (e.key === "ArrowLeft" || e.key === "a") schritt(-1); };
  document.addEventListener("keydown", taste);
  let x0 = null;
  el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) schritt(dx < 0 ? 1 : -1); });
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-b]")?.dataset.b; if (!b) return;
    const f = liste[i];
    if (b === "zu") zu();
    if (b === "weiter") schritt(1);
    if (b === "zurueck") schritt(-1);
    if (b === "titel") { await aktion({ typ: "album_aendern", id: f.album, titelfoto: f.id }, "Ist jetzt das Titelbild ⭐"); }
    if (b === "loeschen") { zu(); frage("Dieses Foto für alle löschen?", "Löschen", () => aktion({ typ: "foto_loeschen", id: f.id }, "Foto gelöscht")); }
    if (b === "sichern") {
      try {
        const blob = await (await fetch(fotoUrl(f.id))).blob();
        const datei = new File([blob], `familiennest-${Z.iso(new Date(f.zeit))}.jpg`, { type: "image/jpeg" });
        if (navigator.canShare?.({ files: [datei] })) await navigator.share({ files: [datei] });
        else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      } catch (err) { if (err?.name !== "AbortError") meldung("Speichern ging nicht."); }
    }
  });
  zeig();
}

// Diashow: Fotos eines Albums laufen von selbst (Überblenden + langsames Heranzoomen), Bildschirm bleibt an
async function diashow(albumId) {
  const al = D.alben.find((a) => a.id === albumId);
  const liste = D.fotos.filter((f) => f.album === albumId).slice().reverse(); // älteste zuerst, wie ein Erinnerungsfilm
  if (liste.length < 2) return;
  const DAUER = 6000;
  let i = 0, pause = false, timer = null, ruheTimer = null, wach = null;
  const el = document.createElement("div"); el.className = "diashow"; el.id = "betrachter";
  el.innerHTML = `<div class="dia"></div><div class="dia"></div>
    <div class="oben"><button data-d="zu" aria-label="Diashow beenden">✕</button><b style="flex:1">${esc(al?.titel || "Diashow")}</b><span class="klein" id="ds-zahl"></span></div>
    <div class="unten"><div style="flex:1;min-width:0"><div id="ds-wer" style="font-weight:700"></div><div id="ds-wann" class="klein" style="opacity:.8"></div></div><button data-d="pause" id="ds-pause" aria-label="Pause">⏸</button></div>
    <div class="balken"></div>`;
  document.body.append(el); document.body.style.overflow = "hidden";
  const dias = el.querySelectorAll(".dia"), balken = $(".balken", el);
  try { wach = await navigator.wakeLock?.request("screen"); } catch { /* nicht überall erlaubt */ }
  const vorladen = (n) => { const img = new Image(); img.src = fotoUrl(liste[n % liste.length].id); };
  const zeig = () => {
    const f = liste[i], neu = dias[i % 2], alt = dias[(i + 1) % 2];
    neu.style.backgroundImage = `url('${fotoUrl(f.id)}')`;
    neu.classList.remove("zoom"); void neu.offsetWidth; neu.classList.add("an", "zoom"); alt.classList.remove("an");
    $("#ds-wer", el).innerHTML = `${tier(f.von, 20)} ${esc(name(f.von))}${f.text ? ` · ${esc(f.text)}` : ""}`;
    $("#ds-wann", el).textContent = zeitText(f.zeit);
    $("#ds-zahl", el).textContent = `${i + 1} / ${liste.length}`;
    balken.classList.remove("lauf"); void balken.offsetWidth; balken.style.animationDuration = DAUER + "ms"; if (!pause) balken.classList.add("lauf");
    vorladen(i + 1);
  };
  const weiter = () => { i = (i + 1) % liste.length; zeig(); plane(); };
  const plane = () => { clearTimeout(timer); if (!pause) timer = setTimeout(weiter, DAUER); };
  const ruhe = () => { el.classList.remove("ruhig"); clearTimeout(ruheTimer); ruheTimer = setTimeout(() => el.classList.add("ruhig"), 3000); };
  const zu = () => { clearTimeout(timer); clearTimeout(ruheTimer); wach?.release?.().catch(() => {}); el.remove(); document.body.style.overflow = ""; document.removeEventListener("visibilitychange", sichtbar); };
  const sichtbar = async () => { // nach dem Zurückkehren in die App das Wachhalten erneuern (das System hebt es beim Wegwechseln auf)
    if (document.visibilityState === "visible" && document.body.contains(el) && (!wach || wach.released)) { try { wach = await navigator.wakeLock?.request("screen"); } catch {} }
  };
  document.addEventListener("visibilitychange", sichtbar);
  el.addEventListener("click", (e) => {
    const d = e.target.closest("[data-d]")?.dataset.d;
    if (d === "zu") return zu();
    if (d === "pause" || !d) {
      if (!d && el.classList.contains("ruhig")) return ruhe(); // erstes Antippen zeigt nur die Knöpfe
      pause = !pause; $("#ds-pause", el).textContent = pause ? "▶" : "⏸";
      if (pause) balken.classList.remove("lauf"); else { balken.classList.remove("lauf"); void balken.offsetWidth; balken.classList.add("lauf"); }
      plane();
    }
    ruhe();
  });
  let x0 = null;
  el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) { i = (i + (dx < 0 ? 1 : liste.length - 1)) % liste.length; zeig(); plane(); ruhe(); } });
  zeig(); plane(); ruhe();
}

// Einzelnes Bild groß (z. B. Original-Rezeptkarte), mit Zoomen per Fingern
function bildZeigen(id) {
  const el = document.createElement("div"); el.className = "betrachter"; el.id = "betrachter";
  el.innerHTML = `<div class="oben"><button data-b="zu" aria-label="Schließen">✕</button><b style="flex:1">📜 Original-Karte</b></div><div class="flaeche" style="touch-action:pinch-zoom;overflow:auto"><img src="${fotoUrl(id)}" alt="Original-Rezeptkarte"></div>`;
  document.body.append(el); document.body.style.overflow = "hidden";
  el.addEventListener("click", (e) => { if (e.target.closest("[data-b=zu]")) { el.remove(); document.body.style.overflow = ""; } });
}

// ---------- Mitteilungen aufs Handy ----------
// Ablauf: Erlaubnis fragen → beim Push-Dienst des Handys anmelden (Apple/Google) → diese Anmeldung unserem Server geben.
// Auf dem iPhone geht das nur, wenn das Familiennest als App auf dem Home-Bildschirm liegt (Apple-Regel).
const pushGeraet = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol === "https:";
const pushZeigen = () => pushGeraet() && (!istIos() || alsApp());
const pushIstAn = () => pushGeraet() && Notification.permission === "granted" && lesen(L.push, "") === ICH;
function pushZeile() {
  const kopf = (info, knopf) => `<div class="zeile"><span style="font-size:30px">🔔</span><div class="haupt"><div class="titel">Mitteilungen</div><div class="info">${info}</div></div>${knopf}</div>`;
  if (istIos() && !alsApp()) return kopf("Erst als App auf den Home-Bildschirm legen, dann hier einschalten.", "");
  if (!pushGeraet()) return kopf("Dieses Gerät oder dieser Browser kann leider keine Mitteilungen.", "");
  if (Notification.permission === "denied") return kopf("Im Handy ausgeschaltet. Einschalten unter Einstellungen → Mitteilungen.", "");
  if (pushIstAn()) return kopf("An: Ansagen, neue Termine, Aufgaben für dich, Alben und Fotos.",
    `<div style="display:flex;gap:6px"><button class="knopf klein sanft" data-act="push-probe">Probe</button><button class="knopf klein sanft" data-act="push-aus">Aus</button></div>`);
  return kopf("Handy sagt Bescheid, wenn es etwas Neues gibt.", `<button class="knopf klein" data-act="push-an">Einschalten</button>`);
}
function schluesselBytes(t) { const b = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
async function pushMelden(abo) {
  await anfrage("/push-an", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ wer: ICH, abo: abo.toJSON() }) });
  schreiben(L.push, ICH);
}
async function pushAn(knopf) {
  if (!pushZeigen()) { meldung(istIos() ? "Erst als App auf den Home-Bildschirm legen 📲" : "Hier gehen leider keine Mitteilungen."); return; }
  if (knopf) { knopf.disabled = true; knopf.textContent = "Moment …"; }
  try {
    const erlaubnis = await Notification.requestPermission(); // muss direkt nach dem Antippen kommen (sonst blockt iOS)
    if (erlaubnis !== "granted") { schreiben(L.pushTipp, true); meldung("Okay, keine Mitteilungen. Geht später in den Einstellungen."); return; }
    const { schluessel } = await anfrage("/push-schluessel");
    const reg = await navigator.serviceWorker.ready;
    let abo = await reg.pushManager.getSubscription();
    if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluesselBytes(schluessel) });
    await pushMelden(abo);
    meldung("🔔 Mitteilungen sind an");
  } catch (e) {
    console.warn("Push", e);
    meldung("Das hat nicht geklappt: " + (e?.message || e));
  } finally { render(); if (document.querySelector(".blatt")) einstellungen(); }
}
async function pushAus() {
  try {
    const abo = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (abo) { await anfrage("/push-ab", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ wer: ICH, endpoint: abo.endpoint }) }).catch(() => {}); await abo.unsubscribe(); }
  } catch (e) { console.warn("Push aus", e); }
  localStorage.removeItem(L.push); schreiben(L.pushTipp, true);
  meldung("🔕 Mitteilungen sind aus"); einstellungen();
}
async function pushProbe(knopf) {
  knopf.disabled = true;
  try { await anfrage("/push-probe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ wer: ICH }) }); meldung("Gesendet – gleich sollte es klingeln 🔔"); }
  catch (e) { meldung(e.message); }
  finally { knopf.disabled = false; }
}
// Beim Start: bestehende Anmeldung beim Server auffrischen (auch, wenn auf dem Gerät die Person gewechselt wurde)
async function pushAuffrischen() {
  if (!pushGeraet() || Notification.permission !== "granted" || !ICH || !CODE) return;
  try {
    const abo = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (abo && lesen(L.push, "")) await pushMelden(abo);
  } catch (e) { console.warn("Push auffrischen", e); }
}

// ---------- Einstellungen und Ansage ----------
function einstellungen() {
  const abo = `webcal://${SERVER.replace(/^https:\/\//, "")}/kalender.ics?k=${encodeURIComponent(CODE)}`;
  blatt("Einstellungen", `
    <div class="zeile"><span>${tier(ICH, 44)}</span><div class="haupt"><div class="titel">Du bist ${esc(name(ICH))}</div><div class="info">${darfWechseln() ? "Falsch? Hier wechseln." : "Falsch? Sag Kneggbert Bescheid."}</div></div>${darfWechseln() ? `<button class="knopf klein sanft" data-act="wechseln">Wechseln</button>` : ""}</div>
    ${istMama() ? `<div class="zeile"><span style="font-size:30px">📣</span><div class="haupt"><div class="titel">Mamas Ansage</div><div class="info">Steht für alle ganz oben.</div></div><button class="knopf klein sanft" data-act="ansage">Schreiben</button></div>` : ""}
    <div class="zeile"><span style="font-size:30px">📅</span><div class="haupt"><div class="titel">Im iPhone-Kalender</div><div class="info">Familien-Termine in deiner Kalender-App</div></div><a class="knopf klein sanft" href="${abo}">Abonnieren</a></div>
    ${istIos() && !alsApp() ? `<div class="zeile"><span style="font-size:30px">📲</span><div class="haupt"><div class="titel">Als App aufs iPhone</div><div class="info">Teilen ⬆️ → „Zum Home-Bildschirm“</div></div></div>` : ""}
    ${pushZeile()}
    <div class="zeile"><span style="font-size:30px">↕️</span><div class="haupt"><div class="titel">Blöcke verschieben</div><div class="info">Gedrückt halten und auf einen anderen ziehen. Gilt nur für dich, auch für die Leiste unten.</div></div><button class="knopf klein sanft" data-act="ord-normal">Wie am Anfang</button></div>
    <div class="zeile"><span style="font-size:30px">🔄</span><div class="haupt"><div class="titel">Neu laden</div><div class="info">Falls etwas hängt</div></div><button class="knopf klein sanft" data-act="neu-laden">Neu laden</button></div>
    <p class="klein leise" style="text-align:center;margin:16px 0 0">🪺 Familiennest · gebaut von Kneggbert, Weihnachten 2026</p>`);
}
function ansageFormular() {
  blatt("📣 Mamas Ansage", `<form data-form="ansage"><label class="feld"><span>Was sollen alle wissen?</span><textarea name="text" maxlength="500" rows="4" placeholder="z. B. Sonntag 13 Uhr Essen bei uns!">${esc(D.ansage?.text || "")}</textarea></label>
    <button class="knopf voll">Für alle anzeigen</button>${D.ansage ? `<button type="button" class="knopf rot voll" style="margin-top:10px" data-act="ansage-weg">Ansage entfernen</button>` : ""}</form>`,
    (el) => setTimeout(() => $("textarea", el).focus(), 250));
}

function ichBin(id) { ICH = id; schreiben(L.ich, ICH); geraetMerken(); allesGesehen(); adresseSetzen(); U.seite = "start"; render(); meldung(`Hallo ${name(ICH)}! 👋`); pushAuffrischen(); }
// ---------- Klicks (ein einziger Empfänger für alles) ----------
const AKTIONEN = {
  "blatt-zu": () => schliesseBlatt(),
  geh: (el) => { U.seite = el.dataset.seite; if (el.dataset.reiter) U.reiter = el.dataset.reiter; U.album = ""; U.rezept = ""; U.scrollOben = true; render(); },
  "ich-bin": (el) => { const id = el.dataset.id; if (darfWechseln()) ichBin(id); else frage(`Bist du wirklich ${name(id)}? Danach kann nur Kneggbert das ändern.`, `Ja, ${name(id)}`, () => ichBin(id), false); },
  wechseln: () => { if (!darfWechseln()) return; schliesseBlatt(); ICH = ""; localStorage.removeItem(L.ich); adresseSetzen(); history.replaceState(null, "", location.pathname + `?k=${encodeURIComponent(CODE)}`); render(); },
  einstellungen: () => einstellungen(),
  "neu-laden": () => location.reload(),
  "tipp-weg": () => { schreiben(L.tipp, true); render(); },
  "push-an": (el) => pushAn(el),
  "ord-normal": () => { const alles = lesen(L.ordnung, null) || {}; delete alles[ICH]; schreiben(L.ordnung, alles); schliesseBlatt(); render(); meldung("Alles wieder wie am Anfang"); },
  wo: (el) => aktion({ typ: "wo", ort: el.dataset.ort }, "Alle sehen es jetzt 📍"),
  "wo-kommt": () => woFormular(),
  "wo-abreise": () => abreiseFormular(),
  "umfrage-neu": () => umfrageFormular(),
  "option-dazu": (el) => { const box = $("#optionen"); if (box.children.length >= 6) { meldung("Höchstens 6 Antworten"); return; } const i = document.createElement("input"); i.type = "text"; i.name = "option"; i.maxLength = 60; i.placeholder = "(frei)"; i.autocomplete = "off"; box.append(i); i.focus(); if (box.children.length >= 6) el.hidden = true; },
  stimme: (el) => stimmeAb(el),
  "umfrage-menue": (el) => umfrageMenue(el.dataset.id),
  "umfrage-zu": async (el) => { schliesseBlatt(); await aktion({ typ: "umfrage_ende", id: el.dataset.id }, "Abstimmung beendet 🏁"); },
  "umfrage-auf": async (el) => { schliesseBlatt(); await aktion({ typ: "umfrage_ende", id: el.dataset.id, wieder: true }, "Wieder offen"); },
  "umfrage-weg": async (el) => { schliesseBlatt(); await aktion({ typ: "umfrage_loeschen", id: el.dataset.id }, "Gelöscht"); },
  "push-aus": () => pushAus(),
  "push-probe": (el) => pushProbe(el),
  "push-tipp-weg": () => { schreiben(L.pushTipp, true); render(); },
  ansage: () => ansageFormular(),
  "ansage-weg": async () => { if (await aktion({ typ: "ansage", text: "" }, "Ansage entfernt")) schliesseBlatt(); },
  // Kalender
  monat: (el) => { let { j, m } = U.monat; m += +el.dataset.d; if (m < 1) { m = 12; j--; } if (m > 12) { m = 1; j++; } U.monat = { j, m }; render(); },
  heute: () => { U.monat = null; U.tag = heute(); render(); },
  tag: (el) => { U.tag = el.dataset.tag; const m = +U.tag.slice(5, 7), j = +U.tag.slice(0, 4); if (m !== U.monat.m) U.monat = { j, m }; render(); },
  "termin-neu": (el) => terminFormular(null, el.dataset.datum),
  "termin-zeigen": (el) => terminZeigen(el.dataset.id, el.dataset.am),
  "termin-bearbeiten": (el) => terminFormular(D.termine.find((t) => t.id === el.dataset.id)),
  "termin-loeschen": (el) => { const t = D.termine.find((x) => x.id === el.dataset.id); frage(`„${t.titel}“ für alle löschen?${t.jaehrlich ? " (Auch alle Wiederholungen.)" : ""}`, "Löschen", () => aktion({ typ: "termin_loeschen", id: t.id }, "Termin gelöscht")); },
  zusage: async (el) => { if (await aktion({ typ: "termin_zusage", id: el.dataset.id, antwort: el.dataset.wert })) terminZeigen(el.dataset.id, el.dataset.am); },
  // Listen
  reiter: (el) => { U.reiter = el.dataset.reiter; U.rezept = ""; render(); },
  "film-neu": () => filmFormular(),
  "kind-neu": () => kindFormular(),
  "kind-meine": () => kindMeine(),
  "kind-weg": async (el) => { if (await aktion({ typ: "kind_loeschen", id: el.dataset.id }, "Kinderfoto gelöscht")) kindMeine(); },
  "kinder-spiel": () => kinderSpiel(),
  "spiel-start": () => spielStarten(),
  "film-mehr": (el) => filmFormular((D.filme || []).find((f) => f.id === el.dataset.id)),
  "film-weg": async (el) => { schliesseBlatt(); await aktion({ typ: "film_loeschen", id: el.dataset.id }, "Gelöscht"); },
  "film-art": (el) => { U.filmArt = el.dataset.wert; render(); },
  "film-genre": (el) => { U.filmGenre = U.filmGenre === el.dataset.wert ? "" : el.dataset.wert; render(); },
  "film-neu-nur": () => { U.filmNeu = !U.filmNeu; render(); },
  "film-gesehen": async (el) => { const f = D.filme.find((x) => x.id === el.dataset.id); if (!f) return; f.gesehen = f.gesehen.includes(ICH) ? f.gesehen.filter((x) => x !== ICH) : [...f.gesehen, ICH]; render(); await aktion({ typ: "film_gesehen", id: f.id }); },
  "film-sterne": async (el) => { const f = D.filme.find((x) => x.id === el.dataset.id); if (!f) return; const n = +el.dataset.n; if (n) f.sterne[ICH] = n; else delete f.sterne[ICH]; render(); await aktion({ typ: "film_sterne", id: f.id, sterne: n }); },
  abhaken: (el) => aktion({ typ: "liste_abhaken", id: el.dataset.id }),
  uebernehmen: (el) => aktion({ typ: "liste_uebernehmen", id: el.dataset.id }),
  erledigte: () => { U.zeigeErledigt = !U.zeigeErledigt; render(); },
  "eintrag-mehr": (el) => {
    const x = D.liste.find((e) => e.id === el.dataset.id); if (!x) return;
    blatt(x.liste === "wuensche" ? "Wunsch" : "Aufgabe", `<form data-form="eintrag" data-id="${x.id}">
      <label class="feld"><span>Text</span><input type="text" name="text" value="${esc(x.text)}" maxlength="120" required></label>
      ${x.liste === "aufgaben" ? `<div class="feld"><span>Für wen? (frei)</span>${personenWahl(x.fuer)}</div><label class="feld"><span>Bis wann? (frei)</span><input type="date" name="bis" value="${x.bis}"></label>` : `<label class="feld"><span>Link (frei)</span><input type="url" name="link" value="${esc(x.link)}" autocapitalize="off"></label>`}
      <label class="feld"><span>Notiz (frei)</span><textarea name="notiz" maxlength="500" rows="3">${esc(x.notiz)}</textarea></label>
      <button class="knopf voll">Speichern</button></form><button class="knopf rot voll" style="margin-top:10px" data-act="eintrag-loeschen" data-id="${x.id}">🗑️ Löschen</button>`);
  },
  "eintrag-loeschen": (el) => frage("Diesen Eintrag löschen?", "Löschen", () => aktion({ typ: "liste_loeschen", id: el.dataset.id }, "Gelöscht")),
  "rezept-neu": () => rezeptFormular(null),
  // Formular öffnen und sofort Kamera/Fotoauswahl zeigen (muss im selben Antippen passieren, sonst blockt das Handy)
  "rezept-foto": (el) => { rezeptFormular(null); $(`#blatt input[name=${el.dataset.quelle === "galerie" ? "karte_galerie" : "karte"}]`)?.click(); },
  register: (el) => document.getElementById("reg-" + el.dataset.b)?.scrollIntoView({ behavior: "smooth", block: "start" }),
  "rezept-zeigen": (el) => { U.rezept = el.dataset.id; U.scrollOben = true; render(); },
  "rezept-zurueck": () => { U.rezept = ""; U.reiter = "rezepte"; render(); },
  "rezept-bearbeiten": (el) => rezeptFormular(D.rezepte.find((r) => r.id === el.dataset.id)),
  "rezept-loeschen": (el) => frage("Dieses Rezept löschen?", "Löschen", async () => { if (await aktion({ typ: "rezept_loeschen", id: el.dataset.id }, "Rezept gelöscht")) { U.rezept = ""; render(); } }),
  zutat: (el) => { const k = "fn-zutaten-" + U.rezept, s = new Set(lesen(k, [])), i = +el.dataset.i; s.has(i) ? s.delete(i) : s.add(i); schreiben(k, [...s]); render(); },
  // Fotos
  album: (el) => { U.album = el.dataset.id; U.scrollOben = true; render(); },
  "album-zurueck": () => { U.album = ""; render(); },
  "album-neu": () => albumFormular(null),
  "album-bearbeiten": () => albumFormular(D.alben.find((a) => a.id === U.album)),
  "album-loeschen": (el) => {
    const n = D.fotos.filter((f) => f.album === el.dataset.id).length;
    if (n) { meldung(`Im Album sind noch ${n} Fotos – erst die Fotos löschen.`); return; }
    frage("Dieses (leere) Album löschen?", "Löschen", async () => { if (await aktion({ typ: "album_loeschen", id: el.dataset.id }, "Album gelöscht")) { U.album = ""; render(); } });
  },
  "foto-zeigen": (el) => fotoZeigen(el.dataset.id, el.dataset.quelle),
  "bild-zeigen": (el) => bildZeigen(el.dataset.id),
  diashow: (el) => diashow(el.dataset.id),
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.closest("#betrachter")) return;
  const f = AKTIONEN[el.dataset.act];
  if (f) { e.preventDefault(); f(el); }
});

// ---------- Formulare ----------
const FORMULARE = {
  code: async (f, w) => { CODE = w.code.trim(); schreiben(L.code, CODE); adresseSetzen(); render(); await holeStand(); },
  termin: async (f, w) => {
    const a = { titel: w.titel, art: w.art || "termin", datum: w.datum, zeit: w.art === "geburtstag" ? "" : w.zeit, bis: w.mehrtaegig && w.art !== "geburtstag" ? w.bis : "", ort: w.ort, notiz: w.notiz, jaehrlich: !!w.jaehrlich, fuer: new FormData(f).getAll("fuer") };
    if (a.bis && a.bis < a.datum) { meldung("„Bis“ liegt vor dem Anfang."); return; }
    const ok = f.dataset.id ? await aktion({ typ: "termin_aendern", id: f.dataset.id, ...a }, "Gespeichert ✓") : await aktion({ typ: "termin_neu", ...a }, "Eingetragen ✓");
    if (ok) { schliesseBlatt(); U.tag = a.datum; U.monat = { j: +a.datum.slice(0, 4), m: +a.datum.slice(5, 7) }; render(); }
  },
  film: async (f, w) => {
    const fd = new FormData(f), id = f.dataset.id;
    const a = { typ: id ? "film_aendern" : "film_neu", id, titel: w.titel, art: w.art || "film", genres: fd.getAll("genre"), wo: w.wo, notiz: w.notiz, sterne: +w.sterne || 0 };
    if (a.genres.length > 4) { meldung("Bitte höchstens 4 Genres"); return; }
    if (await aktion(a, id ? "Gespeichert ✓" : "Danke für den Tipp 🍿")) { schliesseBlatt(); U.reiter = "filme"; render(); }
  },
  abreise: async (f, w) => {
    if (w.ab && w.ab < heute()) { meldung("Bitte einen Tag ab heute wählen"); return; }
    if (await aktion({ typ: "wo", ort: "zuhause", ab: w.ab }, w.ab ? "Alle sehen es jetzt 🚆" : "Abreise entfernt")) schliesseBlatt();
  },
  wo: async (f, w) => {
    const schonDa = D.wo?.[ICH]?.ort === "kommt" && D.wo[ICH].am === w.am; // Ankunft liegt zurück, nur die Abreise wird geändert
    if (!w.am || (w.am < heute() && !schonDa)) { meldung("Bitte die Ankunft ab heute wählen"); return; }
    if (w.ab && (w.ab < w.am || w.ab < heute())) { meldung("Die Abreise muss nach der Ankunft liegen"); return; }
    if (await aktion({ typ: "wo", ort: "kommt", am: w.am, ab: w.ab }, "Alle sehen es jetzt 🧳")) schliesseBlatt();
  },
  umfrage: async (f, w) => {
    const optionen = new FormData(f).getAll("option").map((x) => x.trim()).filter(Boolean);
    if (optionen.length < 2) { meldung("Bitte mindestens 2 Antworten eintragen"); return; }
    if (await aktion({ typ: "umfrage_neu", frage: w.frage, optionen, mehrere: !!w.mehrere }, "Abstimmung läuft 🗳️")) { schliesseBlatt(); U.scrollOben = true; render(); }
  },
  aufgabe: async (f, w) => { if (await aktion({ typ: "liste_neu", liste: "aufgaben", text: w.text, bis: w.bis, fuer: new FormData(f).getAll("fuer") }, "Aufgabe ist drin ✓")) { f.reset(); } },
  wunsch: async (f, w) => { if (await aktion({ typ: "liste_neu", liste: "wuensche", text: w.text, link: w.link }, "Auf deinem Wunschzettel 🎁")) f.reset(); },
  eintrag: async (f, w) => { if (await aktion({ typ: "liste_aendern", id: f.dataset.id, text: w.text, notiz: w.notiz, ...(f.querySelector("[name=fuer]") ? { fuer: new FormData(f).getAll("fuer") } : {}), ...(w.bis !== undefined ? { bis: w.bis } : {}), ...(w.link !== undefined ? { link: w.link } : {}) }, "Gespeichert ✓")) schliesseBlatt(); },
  ansage: async (f, w) => { if (await aktion({ typ: "ansage", text: w.text }, w.text.trim() ? "Alle sehen jetzt deine Ansage 📣" : "Ansage entfernt")) schliesseBlatt(); },
  album: async (f, w) => {
    const ok = f.dataset.id ? await aktion({ typ: "album_aendern", id: f.dataset.id, titel: w.titel, beschreibung: w.beschreibung }, "Gespeichert ✓")
      : await aktion({ typ: "album_neu", titel: w.titel, beschreibung: w.beschreibung }, "Album angelegt 📷");
    if (ok) { if (!f.dataset.id) U.album = D.alben[0]?.id || ""; schliesseBlatt(); render(); }
  },
  rezept: async (f, w) => {
    const knopf = $("button.knopf.voll", f); knopf.disabled = true; knopf.textContent = "Speichert …";
    try {
      let foto = f.dataset.foto || "";
      if (f.bild.files[0]) { knopf.textContent = "Lade Foto hoch …"; foto = (await ladeFotoHoch(f.bild.files[0], { zweck: "rezept" })).id; }
      if (f.dataset.liest) { meldung("Moment, das Rezept wird noch gelesen …"); return; }
      const a = { titel: w.titel, portionen: w.portionen, dauer: w.dauer, zutaten: w.zutaten, zubereitung: w.zubereitung, foto, original: f.dataset.original || "" };
      const ok = f.dataset.id ? await aktion({ typ: "rezept_aendern", id: f.dataset.id, ...a }, "Gespeichert ✓") : await aktion({ typ: "rezept_neu", ...a }, "Im Rezeptbuch 🍲");
      if (ok) { schliesseBlatt(); if (!f.dataset.id) U.rezept = D.rezepte.at(-1)?.id || ""; U.scrollOben = true; render(); }
    } catch (e) { meldung(e.message); } finally { knopf.disabled = false; knopf.textContent = f.dataset.id ? "Speichern" : "Ins Rezeptbuch"; }
  },
};
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("form[data-form]"); if (!f) return;
  e.preventDefault();
  if (f.dataset.busy) return; f.dataset.busy = "1";
  try { await FORMULARE[f.dataset.form]?.(f, formWerte(f)); } finally { delete f.dataset.busy; }
});
document.addEventListener("change", (e) => {
  const chip = e.target.closest?.("label.chip");
  if (chip && e.target.type === "checkbox") chip.classList.toggle("an", e.target.checked);
  if (chip && e.target.type === "radio") chip.parentElement.querySelectorAll("label.chip").forEach((c) => c.classList.toggle("an", c.contains(e.target)));
  if (e.target.name === "sterne" && e.target.type === "radio") { const n = +e.target.value; e.target.closest(".sterne").querySelectorAll("label").forEach((l, i) => l.classList.toggle("an", i < n)); }
  if (e.target.matches?.("[data-kind-dateien]")) {
    const wer = e.target.form?.querySelector("input[name=wer]:checked")?.value;
    if (!wer) { meldung("Bitte erst antippen, wer auf dem Foto ist"); e.target.value = ""; return; }
    kinderHochladen([...e.target.files], wer); e.target.value = ""; return;
  }
  const u = e.target.closest("[data-upload]");
  if (u) { fotosHochladen([...u.files], u.dataset.upload); u.value = ""; }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "rsuche") {
    U.suche = e.target.value;
    const l = $("#rliste"); if (l) l.innerHTML = rezeptTreffer();
  }
});

// ---------- Himmel: Schnee, Konfetti, Feuerwerk … ----------
let himmelArt = "", teile = [], himmelLaeuft = false, letzteZeit = 0, himmelDunkel = true;
function himmel(art, dunkel) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) art = "";
  if (art === himmelArt) return;
  himmelArt = art; teile = [];
  const c = $("#himmel");
  const groesse = () => { const r = devicePixelRatio || 1; c.width = innerWidth * r; c.height = innerHeight * r; c.getContext("2d").setTransform(r, 0, 0, r, 0, 0); };
  groesse(); window.onresize = groesse;
  const anzahl = { schnee: 55, konfetti: 40, blueten: 18, blaetter: 16, herzen: 16, sonne: 26, feuerwerk: 0 }[art] || 0;
  himmelDunkel = dunkel;
  for (let i = 0; i < anzahl; i++) teile.push(neuesTeil(art, true, dunkel));
  if (!himmelLaeuft && art) { himmelLaeuft = true; requestAnimationFrame(zeichneHimmel); }
}
const FARBEN = ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93", "#ff8fab", "#f0c65a"];
const ZEICHEN = { blueten: ["🌸", "🌼", "🌷"], blaetter: ["🍂", "🍁", "🍂"], herzen: ["💕", "❤️", "💗"] };
function neuesTeil(art, irgendwo, dunkel) {
  const w = innerWidth, h = innerHeight, r = Math.random;
  const y = irgendwo ? r() * h : -20;
  if (art === "schnee") return { x: r() * w, y, g: 1 + r() * 2.6, v: 18 + r() * 30, p: r() * 6, f: dunkel ? `rgba(255,248,235,${0.5 + r() * 0.45})` : `rgba(150,170,195,${0.45 + r() * 0.35})` };
  if (art === "konfetti") return { x: r() * w, y, g: 5 + r() * 5, v: 45 + r() * 60, p: r() * 6, d: r() * 6, dv: (r() - 0.5) * 6, f: FARBEN[Math.floor(r() * FARBEN.length)] };
  if (art === "sonne") return { x: r() * w, y: irgendwo ? y : h + 10, g: 1.5 + r() * 2.5, v: -(6 + r() * 14), p: r() * 6, f: `rgba(255,200,80,${0.25 + r() * 0.35})` };
  if (ZEICHEN[art]) return { x: r() * w, y, g: 14 + r() * 12, v: 22 + r() * 26, p: r() * 6, d: r() * 6, dv: (r() - 0.5) * 1.4, z: ZEICHEN[art][Math.floor(r() * 3)] };
  return null;
}
function zeichneHimmel(t) {
  if (!himmelArt) { himmelLaeuft = false; const c = $("#himmel"); c.getContext("2d").clearRect(0, 0, c.width, c.height); return; }
  requestAnimationFrame(zeichneHimmel);
  if (document.hidden) return;
  const dt = Math.min(0.05, (t - (letzteZeit || t)) / 1000); letzteZeit = t;
  const c = $("#himmel"), x = c.getContext("2d"), w = innerWidth, h = innerHeight;
  x.clearRect(0, 0, w, h);
  if (himmelArt === "feuerwerk") {
    if (Math.random() < dt * 1.1) { // neue Rakete
      const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.12 + Math.random() * 0.3), f = FARBEN[Math.floor(Math.random() * FARBEN.length)];
      for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2, s = 50 + Math.random() * 90; teile.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, f }); }
    }
    teile = teile.filter((p) => p.l > 0);
    for (const p of teile) {
      p.vy += 45 * dt; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 0.55;
      x.globalAlpha = Math.max(0, p.l); x.fillStyle = p.f; x.beginPath(); x.arc(p.x, p.y, 2.2, 0, 7); x.fill();
    }
    x.globalAlpha = 1; return;
  }
  for (let i = 0; i < teile.length; i++) {
    const p = teile[i];
    p.y += p.v * dt; p.p += dt; p.x += Math.sin(p.p) * (p.z ? 18 : 12) * dt;
    if (p.y > h + 30 || p.y < -40) { teile[i] = neuesTeil(himmelArt, false, himmelDunkel); if (himmelArt === "sonne") teile[i].y = h + 10; continue; }
    if (p.z) { p.d += p.dv * dt; x.save(); x.translate(p.x, p.y); x.rotate(Math.sin(p.d) * 0.6); x.font = `${p.g}px serif`; x.globalAlpha = 0.85; x.fillText(p.z, -p.g / 2, p.g / 2); x.restore(); continue; }
    if (himmelArt === "konfetti") { p.d += p.dv * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.d); x.fillStyle = p.f; x.fillRect(-p.g / 2, -p.g / 4, p.g, p.g / 2 * Math.abs(Math.cos(p.d * 1.3)) + 1); x.restore(); continue; }
    x.fillStyle = p.f; x.beginPath(); x.arc(p.x, p.y, p.g, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
}

// ---------- Start ----------
ausAdresse();
U.scrollOben = true;
D = lesen(L.daten, null);
if (D && !D.mitglieder) D = null;
render();
holeStand();
setInterval(() => { if (document.visibilityState === "visible") holeStand(); }, 20000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { holeStand(); render(); } });
window.addEventListener("online", holeStand);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").then(() => pushAuffrischen()).catch(() => {});
  // Mitteilung angetippt, App war offen: auf die passende Seite springen und frische Daten holen
  navigator.serviceWorker.addEventListener("message", (e) => {
    const seite = e.data?.seite;
    if (["start", "kalender", "listen", "fotos"].includes(seite)) { schliesseBlatt(); U.seite = seite; U.album = ""; U.rezept = ""; U.scrollOben = true; render(); holeStand().catch(() => {}); }
  });
}
// zum Testen im Browser
window.__fn = { U, get D() { return D; }, render, themaFuer: Z.themaFuer };
