/* Clinique Al Itqan : ouverture du programme sans Internet.
   À placer dans le même dossier que index.html (même adresse, même nom : sw.js).
   Avec Internet, la version du site passe toujours en premier ; sans Internet, la dernière version reçue s’ouvre.
   Ce fichier ne garde que le programme, jamais les données des patients. */
const CACHE = 'itkan-programme', WAIT = 4000;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (q.mode === 'navigate') e.respondWith(page(e, q, u.pathname));
  else if (/\.(webmanifest|png|ico|svg)$/.test(u.pathname)) e.respondWith(icon(q));
});
/* la copie gardée pour cette adresse ; « / » et « /index.html » désignent la même page */
async function kept(c, path) {
  const o = { ignoreVary: true }, twin = /\/index\.html$/.test(path) ? path.slice(0, -10) : path.endsWith('/') ? path + 'index.html' : '';
  return (await c.match(path, o)) || (twin && (await c.match(twin, o))) || undefined;
}
async function page(e, q, path) {
  const c = await caches.open(CACHE), old = await kept(c, path);
  const store = async (r) => { // notre programme seulement, pas une page d’erreur ou de connexion Wi-Fi
    const k = r.clone(); if ((await r.text()).includes('itkan-programme')) await c.put(path, k);
  };
  /* no-cache : demander au site s’il y a plus récent, au lieu de reprendre la page gardée par le navigateur */
  let ask = q; try { ask = new Request(q, { cache: 'no-cache' }); } catch (x) { /* vieux navigateur */ }
  const net = fetch(ask).then((r) => ({ r, done: r.ok && r.type === 'basic' && !r.redirected ? store(r.clone()).catch(() => {}) : Promise.resolve() }));
  if (!old) { const { r, done } = await net; e.waitUntil(done); return r; }
  e.waitUntil(net.then((x) => x.done).catch(() => {}));
  /* réseau lent : la copie s’ouvre après quelques secondes, la nouvelle version servira à l’ouverture suivante */
  const good = (r) => r.ok || r.redirected || r.type === 'opaqueredirect'; // site en panne (404, 500…) : la copie s’ouvre
  return Promise.race([net.then(async (x) => { await x.done; return good(x.r) ? x.r : old; }), new Promise((ok) => setTimeout(ok, WAIT, old))]).catch(() => old);
}
async function icon(q) {
  const c = await caches.open(CACHE);
  try { const r = await fetch(q); if (r.ok) c.put(q, r.clone()).catch(() => {}); return r; }
  catch (x) { return (await c.match(q, { ignoreVary: true })) || Response.error(); }
}
