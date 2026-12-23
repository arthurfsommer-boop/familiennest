// Familiennest – reine Datums- und Themen-Logik (ohne Bildschirm, darum mit "node" testbar).
// Alle Daten als Text "JJJJ-MM-TT" (ISO), gerechnet wird mittags UTC, damit Sommer-/Winterzeit nie einen Tag verschiebt.

export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const ausIso = (s) => { const [j, m, t] = s.split("-").map(Number); return new Date(Date.UTC(j, m - 1, t, 12)); };
export const plusTage = (s, n) => { const d = ausIso(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const tageZwischen = (a, b) => Math.round((ausIso(b) - ausIso(a)) / 86400000);
export const wochentag = (s) => (ausIso(s).getUTCDay() + 6) % 7; // 0 = Montag
const schaltjahr = (j) => (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0;

export const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const TAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
export const TAGE_KURZ = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export function schoenesDatum(s, heute, mitJahr = false) {
  const n = tageZwischen(heute, s);
  if (n === 0) return "Heute";
  if (n === 1) return "Morgen";
  if (n === 2) return "Übermorgen";
  if (n === -1) return "Gestern";
  const [j, m, t] = s.split("-").map(Number);
  const jahr = mitJahr || j !== +heute.slice(0, 4) ? ` ${j}` : "";
  return `${TAGE_KURZ[wochentag(s)]}, ${t}. ${MONATE[m - 1]}${jahr}`;
}

// Ostersonntag nach der Gaußschen Osterformel (Variante von Lichtenberg)
export function ostern(j) {
  const k = Math.floor(j / 100), m = 15 + Math.floor((3 * k + 3) / 4) - Math.floor((8 * k + 13) / 25);
  const s = 2 - Math.floor((3 * k + 3) / 4), a = j % 19, d = (19 * a + m) % 30;
  const r = Math.floor((d + Math.floor(a / 11)) / 29), og = 21 + d - r, sz = 7 - ((j + Math.floor(j / 4) + s) % 7);
  const oe = 7 - ((og - sz) % 7), tag = og + oe; // Tag im März (32 = 1. April)
  return plusTage(`${j}-03-01`, tag - 1);
}

// ---------- Termine: wann finden sie statt? ----------
function startImJahr(t, j) { // jährlicher Termin: Datum in Jahr j (29.02. → 28.02. in Nicht-Schaltjahren)
  let md = t.datum.slice(5);
  if (md === "02-29" && !schaltjahr(j)) md = "02-28";
  return `${j}-${md}`;
}
const dauer = (t) => (t.bis ? tageZwischen(t.datum, t.bis) : 0);

// Findet der Termin an Tag s statt? Gibt das Start-Datum dieses Vorkommens zurück, sonst "".
export function vorkommenAm(t, s) {
  if (!t.jaehrlich) return t.datum <= s && s <= (t.bis || t.datum) ? t.datum : "";
  if (s < t.datum) return "";
  const j = +s.slice(0, 4);
  for (const jj of [j, j - 1]) { // auch das Vorjahr, falls der Termin über Silvester geht
    const st = startImJahr(t, jj);
    if (st >= t.datum && st <= s && s <= plusTage(st, dauer(t))) return st;
  }
  return "";
}

// Nächstes (oder gerade laufendes) Vorkommen ab Tag "heute"; "" wenn vorbei.
export function naechstesVorkommen(t, heute) {
  if (!t.jaehrlich) return (t.bis || t.datum) >= heute ? t.datum : "";
  const j = +heute.slice(0, 4);
  for (const jj of [j - 1, j, j + 1]) {
    const st = startImJahr(t, jj);
    if (st >= t.datum && plusTage(st, dauer(t)) >= heute) return st;
  }
  return "";
}

// Alter bei einem Geburtstag (nur wenn ein echtes Geburtsjahr eingetragen ist)
export function alter(t, vorkommen) {
  if (t.art !== "geburtstag") return 0;
  const g = +t.datum.slice(0, 4), j = +vorkommen.slice(0, 4);
  return g >= 1900 && j > g ? j - g : 0;
}

// Kommende Termine (sortiert), höchstens "anzahl", höchstens "tage" Tage voraus
export function kommende(termine, heute, { anzahl = 10, tage = 400, filter = () => true } = {}) {
  const grenze = plusTage(heute, tage);
  return termine.filter(filter)
    .map((t) => ({ t, am: naechstesVorkommen(t, heute) }))
    .filter((x) => x.am && x.am <= grenze)
    .sort((a, b) => (a.am === b.am ? (a.t.zeit || "99").localeCompare(b.t.zeit || "99") : a.am.localeCompare(b.am)))
    .slice(0, anzahl);
}

// Monatsraster: 6 Wochen ab dem Montag vor dem 1. des Monats
export function monatsRaster(j, m) { // m = 1..12
  const erster = `${j}-${String(m).padStart(2, "0")}-01`;
  const start = plusTage(erster, -wochentag(erster));
  const tage = [];
  for (let i = 0; i < 42; i++) tage.push(plusTage(start, i));
  // letzte Woche weglassen, wenn sie ganz im nächsten Monat liegt
  while (tage.length > 28 && +tage[tage.length - 7].slice(5, 7) !== m) tage.splice(-7);
  return tage;
}

// ---------- Jahreszeiten und Feste ----------
export const THEMEN = {
  advent:      { dunkel: true,  bg: "linear-gradient(170deg,#24110d 0%,#47201a 50%,#6e2d1f 100%)", akzent: "#e8a93c", deko: "🕯️ ✨ ⭐", partikel: "schnee" },
  weihnachten: { dunkel: true,  bg: "linear-gradient(170deg,#3f0a10 0%,#741624 50%,#9c3424 100%)", akzent: "#f0c65a", deko: "🎄 🎁 ⭐", partikel: "schnee" },
  zwischen:    { dunkel: true,  bg: "linear-gradient(170deg,#25180f 0%,#45301f 55%,#6a4a31 100%)", akzent: "#f0b860", deko: "❄️ ☕ 🕯️", partikel: "schnee" },
  silvester:   { dunkel: true,  bg: "linear-gradient(170deg,#06081c 0%,#141a44 60%,#2a2463 100%)", akzent: "#ffd166", deko: "🎆 🥂 ✨", partikel: "feuerwerk" },
  neujahr:     { dunkel: true,  bg: "linear-gradient(170deg,#0a0d2a 0%,#1d2a5e 60%,#3c4f8f 100%)", akzent: "#ffd166", deko: "🎆 🍀 ✨", partikel: "feuerwerk" },
  winter:      { dunkel: false, bg: "linear-gradient(170deg,#e6d6c2 0%,#f1e6d6 55%,#f9f3ea 100%)", akzent: "#8e4a2a", deko: "❄️ ⛄ 🧣", partikel: "schnee" },
  karneval:    { dunkel: true,  bg: "linear-gradient(160deg,#1765a8 0%,#5c3d99 50%,#c2306a 100%)", akzent: "#ffcf33", deko: "🎭 🎉 🎊", partikel: "konfetti" },
  valentin:    { dunkel: false, bg: "linear-gradient(170deg,#ffc9d6 0%,#ffe2e9 60%,#fff3f6 100%)", akzent: "#c2255c", deko: "💕 🌹 💌", partikel: "herzen" },
  ostern:      { dunkel: false, bg: "linear-gradient(170deg,#d9f2c4 0%,#f3f9d9 55%,#fff5d8 100%)", akzent: "#4f8f37", deko: "🐣 🌷 🥚", partikel: "blueten" },
  fruehling:   { dunkel: false, bg: "linear-gradient(170deg,#d4efdc 0%,#f1f8e6 55%,#fdf1f4 100%)", akzent: "#c2557a", deko: "🌸 🌱 🐝", partikel: "blueten" },
  sommer:      { dunkel: false, bg: "linear-gradient(170deg,#ffd57e 0%,#ffe6b0 50%,#bfeaf5 100%)", akzent: "#c76a12", deko: "☀️ 🍉 🌻", partikel: "sonne" },
  herbst:      { dunkel: false, bg: "linear-gradient(170deg,#f0c98d 0%,#f6dfb7 55%,#fbefdc 100%)", akzent: "#a3471a", deko: "🍂 🍁 🍄", partikel: "blaetter" },
  halloween:   { dunkel: true,  bg: "linear-gradient(170deg,#1f1230 0%,#3b2148 60%,#5a2d4a 100%)", akzent: "#ff8c1a", deko: "🎃 🦇 🕸️", partikel: "blaetter" },
  martin:      { dunkel: true,  bg: "linear-gradient(170deg,#1f1a2e 0%,#3a2f45 55%,#6b4a32 100%)", akzent: "#ffb347", deko: "🏮 🐴 🥨", partikel: "blaetter" },
  geburtstag:  { dunkel: false, bg: "linear-gradient(160deg,#ffd6e7 0%,#fff1d6 50%,#d6f0ff 100%)", akzent: "#c2255c", deko: "🎂 🎈 🎉", partikel: "konfetti" },
};

function tageszeitGruss(stunde) {
  if (stunde < 5) return "Gute Nacht";
  if (stunde < 11) return "Guten Morgen";
  if (stunde < 18) return "Hallo";
  return "Guten Abend";
}

// Welches Thema gilt heute? ich = {id,name}, termine = Familien-Termine, stunde = 0..23
export function themaFuer(heute, { ich = null, termine = [], stunde = 12, namen = {} } = {}) {
  const [j, m, t] = heute.split("-").map(Number);
  const md = heute.slice(5);
  const o = ostern(j);
  const name = ich ? ich.name : "";
  const an = name ? `, ${name}` : "";
  const mit = (id, gruss, unter = "", extra = {}) => ({ id, ...THEMEN[id], gruss, unter, ...extra });

  // 1. Geburtstag in der Familie
  const kinder = termine.filter((x) => x.art === "geburtstag" && vorkommenAm(x, heute));
  if (kinder.length) {
    const selbst = ich && kinder.find((x) => (x.fuer || []).includes(ich.id) || x.titel.trim().toLowerCase() === name.toLowerCase());
    if (selbst) return mit("geburtstag", `Alles Liebe zum Geburtstag${an}! 🎂`, "Die ganze Familie denkt heute an dich.");
    const wer = kinder.map((x) => x.titel).join(" & ");
    return mit("geburtstag", `Heute hat ${wer} Geburtstag! 🎂`, "Schon gratuliert?");
  }
  // 2. Feste mit festem Datum
  if (md === "12-24") return mit("weihnachten", `Frohe Weihnachten${an}! 🎄`, "Heute ist Heiligabend.");
  if (md === "12-25" || md === "12-26") return mit("weihnachten", `Frohe Weihnachten${an}! 🎄`, md === "12-25" ? "1. Weihnachtstag" : "2. Weihnachtstag");
  if (md === "12-31") return mit("silvester", `Guten Rutsch${an}! 🥂`, `Bald beginnt ${j + 1}.`);
  if (md === "01-01") return mit("neujahr", `Frohes neues Jahr${an}! 🎆`, `Willkommen in ${j}.`);
  if (md >= "12-01" && md <= "12-23") {
    const viert = plusTage(`${j}-12-24`, -((wochentag(`${j}-12-24`) + 1) % 7)); // 4. Advent = Sonntag vor dem 25.12.
    const advente = [21, 14, 7, 0].map((n) => plusTage(viert, -n)).filter((x) => x <= heute).length;
    return mit("advent", `${tageszeitGruss(stunde)}${an}!`, advente ? `Schöne Adventszeit · ${advente}. Advent` : "Schöne Adventszeit", { deko: "🕯️".repeat(Math.max(1, advente)) + " ⭐" });
  }
  if (md >= "12-27") return mit("zwischen", `${tageszeitGruss(stunde)}${an}!`, "Zwischen den Jahren – Zeit für Familie.");
  // 3. Feste, die an Ostern hängen
  const wf = plusTage(o, -52), vd = plusTage(o, -47);
  if (heute >= wf && heute <= vd) {
    const welcher = heute === wf ? "Weiberfastnacht" : heute === plusTage(o, -48) ? "Rosenmontag" : heute === vd ? "Veilchendienstag" : "Karneval";
    return mit("karneval", `Alaaf & Helau${an}! 🎭`, `Heute ist ${welcher}.`);
  }
  if (heute >= plusTage(o, -2) && heute <= plusTage(o, 1)) {
    const welcher = { [-2]: "Karfreitag", [-1]: "Karsamstag", 0: "Ostersonntag", 1: "Ostermontag" }[tageZwischen(o, heute)];
    return mit("ostern", `Frohe Ostern${an}! 🐣`, `Heute ist ${welcher}.`);
  }
  const vatertag = plusTage(o, 39);
  const muttertag = plusTage(`${j}-05-01`, ((6 - wochentag(`${j}-05-01`)) % 7) + 7); // 2. Sonntag im Mai
  if (heute === muttertag) {
    return ich?.id === "mama"
      ? mit("fruehling", "Alles Liebe zum Muttertag, Mama! 💐", "Danke für alles. Deine Familie.", { deko: "💐 🦉 💕" })
      : mit("fruehling", `Heute ist Muttertag${an}! 💐`, "Schon an Mama gedacht?", { deko: "💐 🦉 💕" });
  }
  if (heute === vatertag) {
    return ich?.id === "papa"
      ? mit(m >= 6 ? "sommer" : "fruehling", "Alles Gute zum Vatertag, Papa! 👑", "Danke für alles. Deine Familie.", { deko: "👑 🌳 💪" })
      : mit(m >= 6 ? "sommer" : "fruehling", `Heute ist Vatertag${an}! 👑`, "Schon an Papa gedacht?", { deko: "👑 🌳 💪" });
  }
  if (md === "02-14") return mit("valentin", `Alles Liebe zum Valentinstag${an}! 💕`, "");
  if (md === "10-31") return mit("halloween", `Happy Halloween${an}! 🎃`, "Süßes oder Saures!");
  if (md === "11-11") return mit("martin", `${tageszeitGruss(stunde)}${an}!`, "Sankt Martin – und um 11:11 Uhr startet der Karneval.");
  // 4. Jahreszeiten
  const gruss = `${tageszeitGruss(stunde)}${an}!`;
  if (m <= 2) return mit("winter", gruss, "Schöne Winterzeit");
  if (m <= 5) return mit("fruehling", gruss, "Der Frühling ist da");
  if (m <= 8) return mit("sommer", gruss, "Schönen Sommer");
  return mit("herbst", gruss, "Gemütliche Herbstzeit");
}

// Nächster großer Anlass für den Countdown auf der Startseite
export function naechsterAnlass(heute, termine) {
  const j = +heute.slice(0, 4);
  const feste = [
    { titel: "Heiligabend", am: `${j}-12-24`, symbol: "🎄" },
    { titel: "Silvester", am: `${j}-12-31`, symbol: "🎆" },
    { titel: "Ostern", am: ostern(j), symbol: "🐣" },
    { titel: "Ostern", am: ostern(j + 1), symbol: "🐣" },
    { titel: "Heiligabend", am: `${j + 1}-12-24`, symbol: "🎄" },
  ];
  const familie = kommende(termine, heute, { anzahl: 50, tage: 120, filter: (t) => t.art === "feier" || t.art === "geburtstag" })
    .map(({ t, am }) => ({ titel: t.art === "geburtstag" ? `${t.titel}s Geburtstag` : t.titel, am, symbol: t.art === "geburtstag" ? "🎂" : "🎉" }));
  return [...familie, ...feste].filter((x) => x.am > heute).sort((a, b) => a.am.localeCompare(b.am))[0] || null;
}
