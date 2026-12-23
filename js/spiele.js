// Familiennest: Spiel der Woche.
// Jede Woche (Montag bis Sonntag) gibt es ein anderes kleines Spiel, passend zur Jahreszeit oder zum Fest.
// Grundregel für alle Spiele: fair und vorhersehbar. Kein Wind, kein Zufall beim Treffen –
// was man sieht (Ziellinie, gleichmäßige Bewegung), das passiert auch.

import * as Z from "./zeit.js";

// ---------- Welches Spiel in welcher Woche? ----------
const TOEPFE = {
  winter: ["schneeball", "memory", "ballons"],
  fest: ["ballons", "memory", "eis"],
  fruehling: ["eier", "ballons", "memory"],
  sommer: ["eis", "ballons", "memory"],
  herbst: ["blaetter", "memory", "ballons"],
};
const TOPF_VON_THEMA = {
  advent: "winter", weihnachten: "winter", zwischen: "winter", silvester: "winter", neujahr: "winter", winter: "winter",
  karneval: "fest", valentin: "fest", geburtstag: "fest",
  ostern: "fruehling", fruehling: "fruehling", sommer: "sommer", herbst: "herbst", halloween: "herbst", martin: "herbst",
};
// Montag der Woche als ISO-Datum und laufende Wochennummer (seit 5.1.1970, einem Montag)
function montag(iso) { return Z.plusTage(iso, -Z.wochentag(iso)); } // wochentag: 0 = Montag
function wochenNr(iso) { return Math.round(Z.tageZwischen("1970-01-05", montag(iso)) / 7); }
function topfFuer(nr) {
  const mitte = Z.plusTage(Z.plusTage("1970-01-05", nr * 7), 3); // der Donnerstag entscheidet über das Thema
  return TOPF_VON_THEMA[Z.themaFuer(mitte, {}).id] || "winter";
}
// Woche für Woche ab dem Start (21.12.2026) weiterzählen: neue Jahreszeit beginnt mit ihrem Hauptspiel,
// sonst reihum – und nie zweimal dasselbe Spiel hintereinander.
const START_NR = wochenNr("2026-12-21");
const plan = new Map();
function spielNr(nr) {
  if (nr <= START_NR) return TOEPFE[topfFuer(nr)][0];
  if (plan.has(nr)) return plan.get(nr);
  let vorher = TOEPFE[topfFuer(START_NR)][0], vorherTopf = topfFuer(START_NR), i = 0;
  for (let k = START_NR + 1; k <= nr; k++) {
    const t = topfFuer(k), topf = TOEPFE[t];
    i = t === vorherTopf ? (i + 1) % topf.length : 0;
    if (topf[i] === vorher) i = (i + 1) % topf.length;
    vorher = topf[i]; vorherTopf = t; plan.set(k, vorher);
  }
  return plan.get(nr);
}
export function spielDerWoche(heute) {
  const mo = montag(heute), id = spielNr(wochenNr(heute));
  return { id, woche: mo, bis: Z.plusTage(mo, 6), ...SPIELE[id] };
}

// ---------- Hilfen fürs Zeichnen ----------
const rund = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = f; c.fill(); };
const emoji = (c, z, x, y, groesse) => { c.font = `${groesse}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(z, x, y); };
function schwebetexte() { // "+10" o. ä., die kurz nach oben schweben
  const liste = [];
  return {
    neu: (text, x, y, farbe = "#fff") => liste.push({ text, x, y, farbe, t: 0 }),
    zeichne: (c, dt) => {
      for (let i = liste.length - 1; i >= 0; i--) {
        const s = liste[i]; s.t += dt; if (s.t > 1.1) { liste.splice(i, 1); continue; }
        c.globalAlpha = Math.max(0, 1 - s.t / 1.1); c.font = "800 26px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        c.lineWidth = 5; c.strokeStyle = "rgba(0,0,0,.35)"; c.strokeText(s.text, s.x, s.y - s.t * 50); c.fillStyle = s.farbe; c.fillText(s.text, s.x, s.y - s.t * 50); c.globalAlpha = 1;
      }
    },
  };
}
function funken() { // kleine Partikel bei Treffern
  const p = [];
  return {
    neu: (x, y, farbe, n = 14) => { for (let i = 0; i < n; i++) { const w = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160; p.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 60, t: 0, farbe, r: 2 + Math.random() * 4 }); } },
    zeichne: (c, dt) => { for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; q.t += dt; if (q.t > .8) { p.splice(i, 1); continue; } q.vy += 400 * dt; q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = 1 - q.t / .8; rund(c, q.x, q.y, q.r, q.farbe); } c.globalAlpha = 1; },
  };
}

// ---------- Die Spiele ----------
// Jedes Spiel: start(W, H, api) liefert { zeichne(c, dt), runter(x,y), ziehe(x,y), hoch(x,y) }.
// api.punkte(n) setzt den Stand, api.info(text) die Anzeige oben rechts, api.ende() beendet.
export const SPIELE = {
  schneeball: {
    titel: "Schneeballschlacht", symbol: "❄️", kurz: "10 Schneebälle, 3 Zielscheiben",
    regel: "Finger auf den Schneeball-Haufen legen und nach unten ziehen – wie eine Schleuder. Die gepunktete Linie zeigt genau, wo der Ball landet. Loslassen = Wurf! Mitte 10, Ring 5, Rand 2 Punkte.",
    start(W, H, api) {
      const boden = H * 0.72, haufen = { x: W / 2, y: H - 70 };
      const tiefe = (y) => 0.45 + 0.55 * (y - H * 0.25) / (boden - H * 0.25); // weiter weg = kleiner
      const scheiben = [
        { x0: W * 0.24, y: H * 0.34, r: 30, tempo: 0, weite: 0 },
        { x0: W * 0.72, y: H * 0.44, r: 36, tempo: 0, weite: 0 },
        { x0: W * 0.46, y: H * 0.58, r: 42, tempo: 0, weite: 0 },
      ].map((s) => ({ ...s, x: s.x0, wackeln: 0 }));
      let baelle = 10, punkte = 0, zeit = 0, zug = null, flug = null, fertig = 0;
      const flecken = [], texte = schwebetexte(), fx = funken();
      const ziel = (px, py) => { // Landepunkt aus dem Zug: Gegenrichtung, verstärkt, im Feld begrenzt
        let dx = (zug.x0 - px) * 2.4, dy = (zug.y0 - py) * 2.4;
        let x = haufen.x + dx, y = haufen.y + dy - 40;
        x = Math.max(16, Math.min(W - 16, x)); y = Math.max(H * 0.22, Math.min(boden + 10, y));
        return { x, y };
      };
      const schwierigkeit = () => { // ab Ball 5 bewegt sich eine Scheibe, ab Ball 8 zwei – immer gleichmäßig hin und her
        const geworfen = 10 - baelle;
        scheiben[0].tempo = geworfen >= 4 ? 0.9 : 0; scheiben[0].weite = W * 0.16;
        scheiben[1].tempo = geworfen >= 7 ? 0.7 : 0; scheiben[1].weite = W * 0.14;
      };
      api.info(`⚪ × ${baelle}`);
      return {
        zeichne(c, dt) {
          zeit += dt;
          // Himmel, Schnee, Bäume
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1d2f55"); g.addColorStop(0.55, "#46628f"); g.addColorStop(0.56, "#eef4fb"); g.addColorStop(1, "#d6e3f1");
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          for (const [x, y, s] of [[W * .08, H * .5, 1], [W * .92, H * .48, 1.1], [W * .6, H * .36, .7], [W * .12, H * .3, .6], [W * .86, H * .27, .55]]) { c.fillStyle = "#2f5d4a"; c.beginPath(); c.moveTo(x, y - 70 * s); c.lineTo(x - 26 * s, y); c.lineTo(x + 26 * s, y); c.fill(); rund(c, x, y - 58 * s, 7 * s, "#fff"); }
          for (const f of flecken) { c.globalAlpha = .85; rund(c, f.x, f.y, f.r, "#fff"); rund(c, f.x - f.r * .7, f.y + 2, f.r * .5, "#fff"); rund(c, f.x + f.r * .8, f.y - 1, f.r * .45, "#fff"); c.globalAlpha = 1; }
          // Scheiben (bewegen sich gleichmäßig, Sinus = sanftes Hin und Her mit fester Geschwindigkeit)
          schwierigkeit();
          for (const s of scheiben) {
            s.x = s.x0 + Math.sin(zeit * s.tempo) * s.weite * (s.tempo ? 1 : 0);
            s.wackeln = Math.max(0, s.wackeln - dt * 3);
            const k = tiefe(s.y), r = s.r, w = Math.sin(s.wackeln * 20) * s.wackeln * 6;
            c.fillStyle = "#7a4a22"; c.fillRect(s.x - 4 * k, s.y, 8 * k, 46 * k);
            c.save(); c.translate(s.x + w, s.y);
            rund(c, 0, 0, r + 3, "#5a361a"); rund(c, 0, 0, r, "#fff"); rund(c, 0, 0, r * .66, "#d8343f"); rund(c, 0, 0, r * .33, "#fff"); rund(c, 0, 0, r * .12, "#d8343f");
            c.restore();
          }
          // Zielhilfe: gepunkteter Bogen + Fadenkreuz genau am Landepunkt
          if (zug && zug.aktiv) {
            const l = zug.ziel, hx = haufen.x, hy = haufen.y - 30;
            c.setLineDash([3, 9]); c.lineWidth = 4; c.strokeStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.moveTo(hx, hy);
            c.quadraticCurveTo((hx + l.x) / 2, Math.min(hy, l.y) - 90, l.x, l.y); c.stroke(); c.setLineDash([]);
            c.lineWidth = 3; c.strokeStyle = "#ffd23f"; c.beginPath(); c.arc(l.x, l.y, 11, 0, Math.PI * 2); c.stroke();
            c.beginPath(); c.moveTo(l.x - 17, l.y); c.lineTo(l.x + 17, l.y); c.moveTo(l.x, l.y - 17); c.lineTo(l.x, l.y + 17); c.stroke();
          }
          // fliegender Ball: Bogen von der Hand zum Landepunkt, wird mit der Entfernung kleiner
          if (flug) {
            flug.t += dt / flug.dauer;
            const t = Math.min(1, flug.t), hx = haufen.x, hy = haufen.y - 30, l = flug.ziel;
            const cx = (hx + l.x) / 2, cy = Math.min(hy, l.y) - 90;
            const x = (1 - t) ** 2 * hx + 2 * (1 - t) * t * cx + t * t * l.x, y = (1 - t) ** 2 * hy + 2 * (1 - t) * t * cy + t * t * l.y;
            rund(c, x, y, 13 * (1 - t) + 7 * tiefe(l.y) * t, "#fff");
            if (t >= 1) {
              // Treffer nur nach Abstand zum Scheiben-Mittelpunkt in genau diesem Moment
              let bester = null;
              for (const s of scheiben) { const d = Math.hypot(l.x - s.x, l.y - s.y) / s.r; if (d <= 1 && (!bester || d < bester.d)) bester = { s, d }; }
              if (bester) {
                const p = bester.d <= .33 ? 10 : bester.d <= .66 ? 5 : 2;
                punkte += p; api.punkte(punkte); bester.s.wackeln = 1;
                texte.neu(p === 10 ? "Volltreffer! +10" : `+${p}`, l.x, l.y - 20, p === 10 ? "#ffd23f" : "#fff"); fx.neu(l.x, l.y, "#fff", p === 10 ? 26 : 14);
                if (navigator.vibrate) navigator.vibrate(p === 10 ? 40 : 15);
              } else { flecken.push({ x: l.x, y: l.y, r: 7 * tiefe(l.y) + 3 }); texte.neu("daneben", l.x, l.y - 14, "#dfe9f5"); }
              flug = null; if (!baelle) fertig = 1.2;
            }
          }
          // Haufen: so viele Bälle, wie noch übrig sind
          const reihen = [[0], [-1, 1], [-2, 0, 2], [-3, -1, 1, 3]];
          let rest = baelle - (zug ? 1 : 0), i = 0;
          c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(haufen.x, haufen.y + 18, 70, 12, 0, 0, Math.PI * 2); c.fill();
          for (let rr = 3; rr >= 0 && rest > 0; rr--) for (const sp of reihen[rr]) { if (rest-- <= 0) break; rund(c, haufen.x + sp * 15, haufen.y - (3 - rr) * 22 + 4, 14, "#fff"); c.strokeStyle = "#b9cde4"; c.lineWidth = 1.5; c.stroke(); i++; }
          if (zug && zug.aktiv) rund(c, zug.x, zug.y, 15, "#fff");
          fx.zeichne(c, dt); texte.zeichne(c, dt);
          if (fertig) { fertig -= dt; if (fertig <= 0) { fertig = 0; api.ende(); } }
        },
        runter(x, y) { if (flug || !baelle || fertig) return; zug = { x0: x, y0: y, x, y, aktiv: false, ziel: null }; },
        ziehe(x, y) { if (!zug) return; zug.x = x; zug.y = y; zug.aktiv = Math.hypot(x - zug.x0, y - zug.y0) > 18; zug.ziel = ziel(x, y); },
        hoch() {
          if (!zug) return;
          if (zug.aktiv && zug.ziel) { baelle--; api.info(`⚪ × ${baelle}`); flug = { ziel: zug.ziel, t: 0, dauer: 0.55 }; }
          zug = null;
        },
      };
    },
  },

  ballons: {
    titel: "Ballons platzen", symbol: "🎈", kurz: "30 Sekunden tippen",
    regel: "Ballons steigen gleichmäßig auf. Tippe sie an, bevor sie oben rausfliegen! Bunte 1 Punkt, goldene 3 Punkte. Mit der Zeit werden sie etwas schneller.",
    start(W, H, api) {
      const FARBEN = ["#e74c3c", "#3498db", "#2ecc71", "#9b59b6", "#f39c12", "#e84393"];
      const ballons = [], texte = schwebetexte(), fx = funken();
      let zeit = 0, naechster = 0, punkte = 0, n = 0, vorbei = false;
      const DAUER = 30;
      return {
        zeichne(c, dt) {
          zeit += dt; const rest = Math.max(0, DAUER - zeit); api.info(`⏱️ ${Math.ceil(rest)}`);
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#ffd9a0"); g.addColorStop(1, "#ff9f8a"); c.fillStyle = g; c.fillRect(0, 0, W, H);
          for (let i = 0; i < 5; i++) { c.globalAlpha = .5; rund(c, (i * 97 + zeit * 8) % (W + 80) - 40, 60 + i * 70, 26, "#fff"); rund(c, (i * 97 + zeit * 8) % (W + 80) - 14, 52 + i * 70, 20, "#fff"); c.globalAlpha = 1; }
          naechster -= dt;
          if (naechster <= 0 && rest > 0.5) {
            n++; const gold = n % 7 === 0;
            ballons.push({ x: 40 + ((n * 137) % (W - 80)), y: H + 50, r: gold ? 24 : 32, gold, farbe: gold ? "#f6c344" : FARBEN[n % FARBEN.length], tempo: (gold ? 150 : 95) + zeit * 3.2, phase: n });
            naechster = Math.max(0.32, 0.75 - zeit * 0.012);
          }
          for (let i = ballons.length - 1; i >= 0; i--) {
            const b = ballons[i]; b.y -= b.tempo * dt; const x = b.x + Math.sin(b.y / 60 + b.phase) * 10;
            b.sx = x; if (b.y < -60) { ballons.splice(i, 1); continue; }
            c.strokeStyle = "rgba(80,60,40,.5)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, b.y + b.r * 1.15); c.quadraticCurveTo(x + 8, b.y + b.r * 1.15 + 25, x - 2, b.y + b.r * 1.15 + 50); c.stroke();
            c.fillStyle = b.farbe; c.beginPath(); c.ellipse(x, b.y, b.r * .88, b.r * 1.05, 0, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.moveTo(x - 5, b.y + b.r * 1.08); c.lineTo(x + 5, b.y + b.r * 1.08); c.lineTo(x, b.y + b.r * .98); c.fill();
            c.globalAlpha = .45; rund(c, x - b.r * .3, b.y - b.r * .4, b.r * .22, "#fff"); c.globalAlpha = 1;
            if (b.gold) emoji(c, "⭐", x, b.y + 2, 18);
          }
          fx.zeichne(c, dt); texte.zeichne(c, dt);
          if (rest <= 0 && !vorbei) { vorbei = true; setTimeout(() => api.ende(), 500); }
        },
        liste: ballons,
        runter(x, y) {
          if (vorbei) return;
          // großzügige Trefferfläche (etwas größer als der Ballon) – Fingertipps sollen zählen
          for (let i = ballons.length - 1; i >= 0; i--) {
            const b = ballons[i];
            if (Math.hypot(x - b.sx, (y - b.y) * 0.9) < b.r * 1.35) {
              ballons.splice(i, 1); const p = b.gold ? 3 : 1; punkte += p; api.punkte(punkte);
              fx.neu(b.sx, b.y, b.farbe, 18); texte.neu(`+${p}`, b.sx, b.y, b.gold ? "#fff3a0" : "#fff");
              if (navigator.vibrate) navigator.vibrate(12); return;
            }
          }
        },
      };
    },
  },

  eier: {
    titel: "Ostereier suchen", symbol: "🥚", kurz: "10 Eier im Garten",
    regel: "Im Garten sind 10 Eier versteckt – zwischen Gras und Büschen schaut immer ein Stück raus. Tippe sie an! Je schneller, desto mehr Punkte. Wer nach 20 Sekunden hängt, bekommt ein Glitzern als Tipp.",
    start(W, H, api) {
      const FARBEN = ["#ff8fab", "#8ecae6", "#b5e48c", "#ffd166", "#cdb4db", "#f4a261", "#90e0ef", "#ffafcc", "#a7c957", "#e9c46a"];
      // Plätze in einem lockeren Raster, damit sich keine zwei Eier verdecken
      const plaetze = [];
      for (let r = 0; r < 4; r++) for (let s = 0; s < 3; s++) plaetze.push({ x: W * (0.18 + s * 0.32) + (Math.random() - .5) * 40, y: H * (0.3 + r * 0.17) + (Math.random() - .5) * 30 });
      plaetze.sort(() => Math.random() - .5);
      const eier = plaetze.slice(0, 10).map((p, i) => ({ ...p, farbe: FARBEN[i], gefunden: false, deck: i % 2 ? "busch" : "gras" }));
      const halme = Array.from({ length: 220 }, () => ({ x: Math.random() * W, y: H * 0.22 + Math.random() * H * 0.78, h: 10 + Math.random() * 18, s: Math.random() * .6 - .3 }));
      let zeit = 0, gefunden = 0, punkte = 0, fertig = 0; const texte = schwebetexte(), fx = funken();
      const LIMIT = 60;
      return {
        zeichne(c, dt) {
          if (!fertig) zeit += dt;
          const rest = Math.max(0, LIMIT - zeit); api.info(`🥚 ${gefunden}/10 · ⏱️ ${Math.ceil(rest)}`);
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#bfe6ff"); g.addColorStop(.2, "#e8f7ff"); g.addColorStop(.21, "#8cc56a"); g.addColorStop(1, "#5f9e43"); c.fillStyle = g; c.fillRect(0, 0, W, H);
          rund(c, W * .85, H * .08, 26, "#ffe066");
          for (const e of eier) if (!e.gefunden) {
            c.fillStyle = e.farbe; c.beginPath(); c.ellipse(e.x, e.y, 15, 20, 0, 0, Math.PI * 2); c.fill();
            c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x - 13, e.y + 2); c.quadraticCurveTo(e.x, e.y - 6, e.x + 13, e.y + 2); c.stroke();
            if (zeit > 20 && Math.sin(zeit * 4 + e.x) > .6) { c.globalAlpha = .9; emoji(c, "✨", e.x + 14, e.y - 18, 16); c.globalAlpha = 1; }
          }
          // Verstecke: Büsche bzw. Grasbüschel, die immer nur den unteren Teil eines Eis verdecken
          for (const e of eier) if (!e.gefunden) {
            if (e.deck === "busch") { for (const [dx, dy, r] of [[-16, 14, 15], [0, 10, 17], [16, 14, 15]]) rund(c, e.x + dx, e.y + dy, r, "#3f7d32"); rund(c, e.x - 4, e.y + 6, 6, "#e76f51"); }
            else { c.strokeStyle = "#3d7a2a"; c.lineWidth = 3; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(e.x + k * 5, e.y + 22); c.lineTo(e.x + k * 5 + k, e.y + 2 - Math.abs(k)); c.stroke(); } }
          }
          c.strokeStyle = "rgba(40,90,30,.55)"; c.lineWidth = 2;
          for (const h of halme) { c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(h.x + h.s * h.h, h.y - h.h); c.stroke(); }
          fx.zeichne(c, dt); texte.zeichne(c, dt);
          if (!fertig && (gefunden === 10 || rest <= 0)) {
            fertig = 1;
            if (gefunden === 10) { const bonus = Math.round(rest) * 2; punkte += bonus; api.punkte(punkte); texte.neu(`Alle! Zeitbonus +${bonus}`, W / 2, H / 2, "#fff3a0"); }
            setTimeout(() => api.ende(), 1300);
          }
        },
        runter(x, y) {
          if (fertig) return;
          for (const e of eier) if (!e.gefunden && Math.hypot(x - e.x, (y - e.y) * .85) < 30) {
            e.gefunden = true; gefunden++; punkte += 10; api.punkte(punkte);
            fx.neu(e.x, e.y, e.farbe, 20); texte.neu("+10", e.x, e.y - 20); if (navigator.vibrate) navigator.vibrate(15); return;
          }
        },
      };
    },
  },

  blaetter: {
    titel: "Blätter fangen", symbol: "🍂", kurz: "30 Sekunden mit dem Korb",
    regel: "Schieb den Korb mit dem Finger hin und her und fang die fallenden Blätter. Sie schaukeln immer gleich – man sieht genau, wo sie landen. Goldene Blätter: 3 Punkte.",
    start(W, H, api) {
      const korb = { x: W / 2, y: H - 70, b: 92 }, blaetter = [], texte = schwebetexte(), fx = funken();
      let zeit = 0, naechstes = 0, punkte = 0, n = 0, vorbei = false;
      const DAUER = 30, ZEICHEN = ["🍁", "🍂", "🍃"];
      return {
        zeichne(c, dt) {
          zeit += dt; const rest = Math.max(0, DAUER - zeit); api.info(`⏱️ ${Math.ceil(rest)}`);
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#f7c873"); g.addColorStop(.75, "#f2a65a"); g.addColorStop(.76, "#a8643a"); g.addColorStop(1, "#7a4526"); c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.fillStyle = "#5c3a1e"; c.fillRect(W * .05, 0, 26, H * .76); c.fillRect(W * .88, 0, 22, H * .76);
          naechstes -= dt;
          if (naechstes <= 0 && rest > 1) {
            n++; const gold = n % 6 === 0;
            blaetter.push({ x0: 40 + ((n * 173) % (W - 80)), y: -30, tempo: (gold ? 150 : 110) + zeit * 2.5, gold, z: ZEICHEN[n % 3], phase: n * 1.7 });
            naechstes = Math.max(0.45, 0.9 - zeit * 0.012);
          }
          for (let i = blaetter.length - 1; i >= 0; i--) {
            const b = blaetter[i]; b.y += b.tempo * dt; b.x = b.x0 + Math.sin(b.y / 70 + b.phase) * 28;
            if (b.y > korb.y - 18 && b.y < korb.y + 14 && Math.abs(b.x - korb.x) < korb.b / 2 + 6) {
              blaetter.splice(i, 1); const p = b.gold ? 3 : 1; punkte += p; api.punkte(punkte); texte.neu(`+${p}`, b.x, korb.y - 30, b.gold ? "#fff3a0" : "#fff"); fx.neu(b.x, korb.y - 10, b.gold ? "#ffd23f" : "#e07b39", 10); continue;
            }
            if (b.y > H + 30) { blaetter.splice(i, 1); continue; }
            c.save(); c.translate(b.x, b.y); c.rotate(Math.sin(b.y / 40 + b.phase) * .6);
            if (b.gold) { c.shadowColor = "#ffd23f"; c.shadowBlur = 16; }
            emoji(c, b.gold ? "🌟" : b.z, 0, 0, b.gold ? 30 : 34); c.restore();
          }
          // Korb
          c.fillStyle = "#8b5a2b"; c.beginPath(); c.moveTo(korb.x - korb.b / 2, korb.y - 14); c.lineTo(korb.x + korb.b / 2, korb.y - 14); c.lineTo(korb.x + korb.b / 2 - 12, korb.y + 26); c.lineTo(korb.x - korb.b / 2 + 12, korb.y + 26); c.fill();
          c.strokeStyle = "#5e3a17"; c.lineWidth = 3; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(korb.x + k * 17, korb.y - 14); c.lineTo(korb.x + k * 14, korb.y + 26); c.stroke(); }
          c.beginPath(); c.moveTo(korb.x - korb.b / 2, korb.y - 14); c.lineTo(korb.x + korb.b / 2, korb.y - 14); c.lineWidth = 6; c.stroke();
          fx.zeichne(c, dt); texte.zeichne(c, dt);
          if (rest <= 0 && !vorbei) { vorbei = true; setTimeout(() => api.ende(), 400); }
        },
        runter(x) { korb.x = Math.max(korb.b / 2, Math.min(W - korb.b / 2, x)); },
        ziehe(x) { korb.x = Math.max(korb.b / 2, Math.min(W - korb.b / 2, x)); },
      };
    },
  },

  eis: {
    titel: "Eis stapeln", symbol: "🍦", kurz: "Wie hoch wird dein Eis?",
    regel: "Die Kugel pendelt gleichmäßig hin und her. Tippe, um sie fallen zu lassen – sie fällt genau senkrecht. Liegt sie gut auf, wird das Eis höher. Genau mittig = Perfekt-Bonus. 3 Kugeln dürfen runterfallen.",
    start(W, H, api) {
      const FARBEN = ["#ffb3c6", "#fff1c1", "#c8e7a7", "#a0d8ef", "#d7b8f3", "#ffcf99", "#8d5524"];
      const R = 30, turm = [{ x: W / 2 }]; // turm[0] = Waffel
      let zeit = 0, pendelT = 0, fall = null, leben = 3, punkte = 0, kamera = 0, zielKamera = 0, vorbei = false, n = 0, fallend = [];
      const texte = schwebetexte(), fx = funken();
      const yVon = (i) => H - 120 - i * (R * 1.45) + kamera;
      const pendelX = () => { // Dreieckswelle: konstante Geschwindigkeit, gut vorhersehbar
        const breite = W - 2 * (R + 16), p = (pendelT * (110 + n * 6)) % (2 * breite);
        return R + 16 + (p < breite ? p : 2 * breite - p);
      };
      api.info("❤️❤️❤️");
      return {
        zeichne(c, dt) {
          zeit += dt; if (!fall) pendelT += dt;
          kamera += (zielKamera - kamera) * Math.min(1, dt * 5);
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#7fd3f7"); g.addColorStop(1, "#fff3c4"); c.fillStyle = g; c.fillRect(0, 0, W, H);
          rund(c, W * .82, 70, 34, "#ffe066");
          // Waffel
          const wy = yVon(0) + R * .4;
          c.fillStyle = "#d9a05b"; c.beginPath(); c.moveTo(turm[0].x - R * 1.05, wy); c.lineTo(turm[0].x + R * 1.05, wy); c.lineTo(turm[0].x, wy + 110); c.fill();
          c.strokeStyle = "#b07a3a"; c.lineWidth = 2; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(turm[0].x + k * 10, wy); c.lineTo(turm[0].x + k * 4, wy + 60); c.stroke(); }
          for (let i = 1; i < turm.length; i++) { const k = turm[i]; rund(c, k.x, yVon(i), R, k.farbe); c.globalAlpha = .4; rund(c, k.x - 10, yVon(i) - 10, 8, "#fff"); c.globalAlpha = 1; }
          // pendelnde bzw. fallende Kugel
          const obenY = 90;
          if (!vorbei) {
            if (fall) {
              fall.y += fall.v * dt; fall.v += 1800 * dt;
              const zielY = yVon(turm.length);
              if (fall.y >= zielY) {
                const unten = turm[turm.length - 1], dx = fall.x - unten.x;
                const grenze = turm.length === 1 ? R * 1.05 : R * 1.1;
                if (Math.abs(dx) <= grenze) {
                  const perfekt = Math.abs(dx) < 7;
                  turm.push({ x: perfekt ? unten.x : fall.x, farbe: fall.farbe }); n++;
                  const p = perfekt ? 3 : 1; punkte += p; api.punkte(punkte); texte.neu(perfekt ? "Perfekt! +3" : "+1", fall.x, zielY - 30, perfekt ? "#fff3a0" : "#fff");
                  if (perfekt) fx.neu(fall.x, zielY, "#fff", 16);
                  if (yVon(turm.length) < H * 0.45) zielKamera += R * 1.45;
                } else {
                  fallend.push({ x: fall.x, y: fall.y, v: 200, dreh: dx > 0 ? 1 : -1, farbe: fall.farbe }); leben--;
                  api.info("❤️".repeat(leben) + "🤍".repeat(3 - leben)); texte.neu("Plumps!", fall.x, zielY - 20, "#fff");
                  if (navigator.vibrate) navigator.vibrate(60);
                  if (!leben) { vorbei = true; setTimeout(() => api.ende(), 1000); }
                }
                fall = null;
              } else rund(c, fall.x, fall.y, R, fall.farbe);
            } else rund(c, pendelX(), obenY, R, FARBEN[n % FARBEN.length]);
            if (!fall) { c.setLineDash([4, 8]); c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 2; c.beginPath(); c.moveTo(pendelX(), obenY + R); c.lineTo(pendelX(), yVon(turm.length) - R); c.stroke(); c.setLineDash([]); }
          }
          for (let i = fallend.length - 1; i >= 0; i--) { const f = fallend[i]; f.v += 1500 * dt; f.y += f.v * dt; f.x += f.dreh * 120 * dt; rund(c, f.x, f.y, R, f.farbe); if (f.y > H + 60) fallend.splice(i, 1); }
          fx.zeichne(c, dt); texte.zeichne(c, dt);
        },
        runter() { if (fall || vorbei) return; fall = { x: pendelX(), y: 90, v: 0, farbe: FARBEN[n % FARBEN.length] }; },
      };
    },
  },

  memory: {
    titel: "Familien-Memory", symbol: "🧠", kurz: "8 Paare finden",
    regel: "Immer zwei Karten aufdecken. Gleiche Bilder bleiben offen. Weniger Versuche und weniger Zeit = mehr Punkte.",
    start(W, H, api) {
      const BILDER = ["🦉", "🦌", "🐸", "🐻", "🦆", "🐞", "🪺", "⭐"];
      const stapel = [...BILDER, ...BILDER].map((b) => ({ b, offen: false, weg: false, dreh: 0 })).sort(() => Math.random() - .5);
      const spalten = 4, rand = 14, luecke = 10;
      const kb = Math.min((W - 2 * rand - (spalten - 1) * luecke) / spalten, (H - 140) / 4 - luecke), kh = kb * 1.15;
      const ox = (W - (spalten * kb + (spalten - 1) * luecke)) / 2, oy = (H - (4 * kh + 3 * luecke)) / 2 + 10;
      let auf = [], versuche = 0, zeit = 0, paare = 0, sperre = 0, vorbei = false;
      const texte = schwebetexte(), fx = funken();
      const ort = (i) => ({ x: ox + (i % spalten) * (kb + luecke), y: oy + Math.floor(i / spalten) * (kh + luecke) });
      return {
        zeichne(c, dt) {
          if (!vorbei) zeit += dt; api.info(`🔁 ${versuche} · ⏱️ ${Math.floor(zeit)}`);
          const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#4a1d14"); g.addColorStop(1, "#7a2f1f"); c.fillStyle = g; c.fillRect(0, 0, W, H);
          if (sperre) { sperre -= dt; if (sperre <= 0) { sperre = 0; for (const k of auf) k.offen = false; auf = []; } }
          stapel.forEach((k, i) => {
            const { x, y } = ort(i);
            k.dreh += ((k.offen || k.weg ? 1 : 0) - k.dreh) * Math.min(1, dt * 12);
            const s = Math.abs(Math.cos(k.dreh * Math.PI)), vorne = k.dreh > .5;
            c.save(); c.translate(x + kb / 2, y + kh / 2); c.scale(Math.max(.04, s), 1);
            c.fillStyle = vorne ? (k.weg ? "#e9f7e4" : "#fff8ec") : "#c0392b"; c.beginPath(); c.roundRect(-kb / 2, -kh / 2, kb, kh, 12); c.fill();
            if (vorne) emoji(c, k.b, 0, 2, kb * .55); else { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 2; c.beginPath(); c.roundRect(-kb / 2 + 6, -kh / 2 + 6, kb - 12, kh - 12, 8); c.stroke(); emoji(c, "🪺", 0, 2, kb * .35); }
            c.restore();
          });
          fx.zeichne(c, dt); texte.zeichne(c, dt);
        },
        runter(x, y) {
          if (sperre || vorbei) return;
          const i = stapel.findIndex((k, j) => { const o = ort(j); return x >= o.x && x <= o.x + kb && y >= o.y && y <= o.y + kh; });
          const k = stapel[i]; if (!k || k.offen || k.weg) return;
          k.offen = true; auf.push(k);
          if (auf.length === 2) {
            versuche++;
            if (auf[0].b === auf[1].b) {
              for (const q of auf) { q.weg = true; q.offen = false; } paare++;
              const o = ort(i); fx.neu(o.x + kb / 2, o.y + kh / 2, "#ffd23f", 16); auf = [];
              if (paare === 8) { vorbei = true; const p = Math.max(10, 200 - Math.max(0, versuche - 8) * 8 - Math.floor(zeit)); api.punkte(p); texte.neu(`Geschafft! ${p} Punkte`, W / 2, H / 2, "#fff3a0"); setTimeout(() => api.ende(), 1400); }
            } else sperre = 0.9;
          }
        },
      };
    },
  },
};
