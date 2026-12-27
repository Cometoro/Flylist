const scope = self.registration.scope;
const cacheName = "flylist-shell-v1:" + scope;
const home = new URL("index.html", scope).href;
const images = ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "logo-mark.svg",
  "heki-guide.webp", "heki-thinking.webp", "heki-smile.webp"].map(file => scope + "assets/" + file);
const scripts = ["data.js", "readings.js", "app.js", "styles.css", "custom.css", "redesign.css", "features.css"];

// Publish an offline start page only after every version it references is available.
async function refresh(response) {
  if (!response.ok || response.redirected) throw new Error("Invalid start page");
  const source = await response.clone().text();
  const files = scripts.map(name => {
    const ref = source.split('"./' + name + '?v=')[1]?.split('"')[0];
    if (!ref || !/^[a-zA-Z0-9._-]+$/.test(ref)) throw new Error("Missing asset version");
    return scope + name + "?v=" + ref;
  });
  const cache = await caches.open(cacheName);
  const saved = await cache.keys();
  const urls = new Set(saved.map(key => key.url));
  const pending = [...files, ...images].filter(url => !urls.has(url));
  if (pending.length) await cache.addAll(pending.map(url => new Request(url, { cache: "reload" })));
  await cache.put(home, response);
  await Promise.all(saved.filter(key => key.url !== home && !images.includes(key.url)
    && !files.includes(key.url)).map(key => cache.delete(key)));
}

let updating = Promise.resolve();
function schedule(response) {
  updating = updating.catch(() => {}).then(() => refresh(response));
  return updating;
}

self.addEventListener("install", event => {
  event.waitUntil(fetch(home, { cache: "no-cache" }).then(schedule).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  const key = url.origin + url.pathname;
  if (request.mode === "navigate" && (key === scope || key === home)) {
    const online = fetch(request, { cache: "no-cache" });
    event.waitUntil(online.then(response => {
      if (response.ok && !response.redirected) return schedule(response.clone());
    }).catch(() => {}));
    event.respondWith(online.then(async response => {
      if (response.status < 500) return response;
      return (await (await caches.open(cacheName)).match(home)) || response;
    }, async () => (await caches.open(cacheName)).match(home)));
    return;
  }
  if (images.includes(request.url) || scripts.some(name => key === scope + name)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(request) || fetch(request);
    })());
  }
});
