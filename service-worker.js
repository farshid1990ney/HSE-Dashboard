const CACHE='hse-dashboard-v1.0.0';
const STATIC=[
 './','./index.html','./water.html','./health.html','./incidents.html','./reports.html','./settings.html',
 './assets/css/styles.css','./assets/js/app.js','./assets/js/pages/overview.js','./assets/js/pages/water.js',
 './assets/js/pages/health.js','./assets/js/pages/incidents.js','./assets/js/pages/reports.js','./assets/js/pages/settings.js',
 './assets/vendor/chart.umd.min.js','./assets/vendor/xlsx.full.min.js','./assets/icon.svg','./manifest.webmanifest',
 './data/demo-data.js','./data/HSE-Google-Sheet-Template.xlsx'
];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(event.request.mode==='navigate'){
   event.respondWith(fetch(event.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));return r}).catch(()=>caches.match(event.request).then(r=>r||caches.match('./index.html'))));return;
 }
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(event.request,copy))}return r})));
});
