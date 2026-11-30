/* Service worker di Contabilità Futsal: permette di aprire l'app anche senza rete.
   - pagina (index.html): prima la rete, così gli aggiornamenti arrivano subito; senza rete la copia salvata;
   - librerie (React, Babel, Firebase, grafici, Excel, PDF, font): copia salvata, aggiornata in sottofondo;
   - database e login Firebase non passano di qui: li gestisce l'app (archivio offline sul dispositivo). */
const CACHE = "futsal-offline-v1";
const LIBS = [
  "https://unpkg.com/react@18/umd/react.production.min.js",
  "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js",
  "https://unpkg.com/@babel/standalone@7.26.4/babel.min.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-database-compat.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js",
  "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js",
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap",
];
const ESCLUSI = /firebaseio\.com|firebasedatabase\.app|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|www\.googleapis\.com|firebaseinstallations\.googleapis\.com/;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const page = new URL("./", self.registration.scope).href;
    await Promise.all([
      fetch(page, { cache: "no-store" }).then(r => r.ok && c.put(page, r)).catch(() => {}),
      ...LIBS.map(u => fetch(new Request(u, { mode: "no-cors" })).then(r => (r.ok || r.type === "opaque") && c.put(u, r)).catch(() => {})),
    ]);
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("futsal-offline-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol) || ESCLUSI.test(url.hostname)) return;
  const scope = new URL(self.registration.scope);
  const salva = (key) => (r) => { if (r && (r.ok || r.type === "opaque")) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return r; };
  // la pagina dell'app (anche con ?v=… dopo un aggiornamento)
  const isPagina = url.origin === scope.origin && (req.mode === "navigate" || url.pathname === scope.pathname || url.pathname === scope.pathname + "index.html");
  if (isPagina) {
    const key = scope.href;
    e.respondWith(fetch(req).then(salva(key)).catch(() => caches.match(key).then(hit => hit || caches.match(req, { ignoreSearch: true }))
      .then(hit => hit || new Response("<h3 style='font-family:sans-serif;padding:24px'>Sei offline e l'app non è ancora stata salvata su questo dispositivo: aprila una volta con la rete.</h3>", { headers: { "Content-Type": "text/html; charset=utf-8" } }))));
    return;
  }
  // icone, manifest, librerie e font: copia salvata subito, aggiornata in sottofondo
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === scope.origin }).then(hit => {
    const net = fetch(req).then(salva(req)).catch(() => hit);
    return hit || net;
  }));
});
