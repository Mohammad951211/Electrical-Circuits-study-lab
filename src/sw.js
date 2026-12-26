// Built by build.py. Keeps a copy of the site on the device, so it opens without internet.
// With internet the newest version always comes first; the copy is used only when the network fails or does not answer in 5 seconds.
var CACHE = "circuithub-@@VERSION@@", CORE = ["./", "manifest.webmanifest", "icon-192.png", "icon-180.png"];
self.addEventListener("install", function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(CORE.map(function(u){ return new Request(u, { cache: "reload" }); })); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener("activate", function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.map(function(n){ return n.indexOf("circuithub-") === 0 && n !== CACHE ? caches.delete(n) : null; })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener("fetch", function(e){
  var r = e.request, u = new URL(r.url), root = new URL("./", self.location).pathname;
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  var home = u.pathname === root || u.pathname === root + "index.html", key = home ? "./" : r;
  if (!home && !CORE.some(function(c){ return u.pathname === root + c; })) return;
  e.respondWith(new Promise(function(ok, no){
    var done = false, t = setTimeout(function(){ caches.match(key).then(function(c){ if (c && !done){ done = true; ok(c); } }); }, 5000);
    fetch(r).then(function(res){
      clearTimeout(t); if (res.ok && !res.redirected){ var copy = res.clone(); e.waitUntil(caches.open(CACHE).then(function(c){ return c.put(key, copy); })); }
      if (!done){ done = true; ok(res); }
    }).catch(function(x){ clearTimeout(t); caches.match(key).then(function(c){ if (done) return; done = true; if (c) ok(c); else no(x); }); });
  }));
});
