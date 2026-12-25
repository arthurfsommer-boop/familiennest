/* Familiennest: Offline-Helfer (Service Worker).
   Merkt sich die App-Dateien auf dem Handy:
   - Seite und Programmdateien: zuerst aus dem Internet (Updates kommen sofort an), ohne Netz aus dem Speicher.
   - Alles vom Server (Daten, Fotos) geht nie durch diesen Helfer. */
const SPEICHER = "familiennest-v9";
const DATEIEN = ["./index.html", "./js/app.js", "./js/zeit.js", "./js/spiele.js", "./manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((alle) => Promise.all(alle.filter((n) => n.startsWith("familiennest-") && n !== SPEICHER).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin || /\.png$/i.test(u.pathname)) return;
  // Gespeichert wird immer ohne "?k=…", damit es nur eine Kopie gibt
  const schluessel = r.mode === "navigate" ? new URL("./index.html", self.location).href : u.origin + u.pathname;
  e.respondWith(
    Promise.race([
      fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then((a) => { if (a.ok) { const k = a.clone(); caches.open(SPEICHER).then((c) => c.put(schluessel, k)); } return a; }),
      new Promise((_, nein) => setTimeout(() => nein(new Error("langsam")), 5000)),
    ]).catch(() => caches.match(schluessel).then((alt) => alt || fetch(r)))
  );
});

// ---------- Mitteilungen ----------
// Der Server schickt eine verschlüsselte Nachricht über Apple/Google; das Handy entschlüsselt sie und weckt diesen Helfer.
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { text: e.data?.text() || "" }; }
  e.waitUntil(self.registration.showNotification(m.titel || "🪺 Familiennest", {
    body: m.text || "Es gibt etwas Neues.",
    icon: "nest-180.png", badge: "nest-180.png",
    tag: m.tag || undefined, renotify: !!m.tag,
    data: { seite: m.seite || "start" },
  }));
});
// Antippen: offene App nach vorne holen und auf die passende Seite springen, sonst neu öffnen
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const seite = e.notification.data?.seite || "start";
  e.waitUntil((async () => {
    const offen = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of offen) {
      if (new URL(c.url).pathname.startsWith(new URL(self.registration.scope).pathname)) {
        c.postMessage({ seite });
        return c.focus();
      }
    }
    return self.clients.openWindow(new URL(`./?s=${seite}`, self.registration.scope).href);
  })());
});
