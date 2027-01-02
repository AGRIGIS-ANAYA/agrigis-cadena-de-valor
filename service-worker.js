/* =====================================
   AGRIGIS · Service Worker v2 (2026-12-10)
   - Funciona en GitHub Pages (subcarpeta) y Netlify: rutas relativas.
   - Páginas: red primero; sin conexión, copia guardada.
   - Librerías CDN (Leaflet, Supabase JS, XLSX, jsPDF...): caché primero.
   - NUNCA guarda en caché llamadas a Supabase (datos y login) ni
     teselas de mapas (demasiado pesadas).
   (La versión anterior pedía "ToDo-replace-this-name.html", que no
   existe, por lo que nunca se instalaba; además no estaba registrada.)
===================================== */

const VERSION = "agrigis-v40-20270101";  // cambiar en cada publicación importante
const SHELL = [
  "./",
  "./index.html",
  "./admin.html",
  "./manifest.json",
  "./assets/logo.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/portada_cacao.jpg",
  "./src/agriquest/zee_motor.js?v=40",
  "./src/agriquest/mapas.js?v=40",
  "./src/agriquest/zee_trabajo.js?v=40",
  "./src/agriquest/laminas.js?v=40",
  "./datos/limites.json",
  "./src/agriquest/lib/shp.min.js",
  "./datos/sectores.json",
  "./datos/sectores/distritos.json",
  "./datos/zee.json",
  "./datos/catastro.json"
];
const CDN_HOSTS = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com"];

self.addEventListener("install", (event)=>{
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      // allSettled: si un archivo falla, el resto igual se guarda
      Promise.allSettled(SHELL.map(u => cache.add(u)))
    ).then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate", (event)=>{
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))
    ).then(()=>self.clients.claim())
  );
});

self.addEventListener("message", (event)=>{
  if(event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event)=>{
  const req = event.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);

  // Datos, autenticación y fotos de Supabase: siempre en línea.
  if(url.hostname.endsWith("supabase.co")) return;

  // Navegación (abrir index.html / admin.html)
  if(req.mode === "navigate"){
    event.respondWith((async ()=>{
      try{
        const resp = await fetch(req);
        const cache = await caches.open(VERSION);
        cache.put(req, resp.clone());
        return resp;
      }catch(e){
        return (await caches.match(req)) ||
               (await caches.match("./index.html")) ||
               new Response("Sin conexión", {status:503, headers:{"Content-Type":"text/plain; charset=utf-8"}});
      }
    })());
    return;
  }

  // Librerías de CDN: caché primero
  if(CDN_HOSTS.includes(url.hostname)){
    event.respondWith((async ()=>{
      const hit = await caches.match(req);
      if(hit) return hit;
      const resp = await fetch(req);
      if(resp && (resp.ok || resp.type === "opaque")){
        const cache = await caches.open(VERSION);
        cache.put(req, resp.clone());
      }
      return resp;
    })());
    return;
  }

  // Archivos propios (js, css, imágenes): red primero, caché si no hay conexión
  if(url.origin === self.location.origin){
    event.respondWith((async ()=>{
      try{
        const resp = await fetch(req);
        if(resp && resp.ok){
          const cache = await caches.open(VERSION);
          cache.put(req, resp.clone());
        }
        return resp;
      }catch(e){
        const hit = await caches.match(req);
        if(hit) return hit;
        throw e;
      }
    })());
  }
});
