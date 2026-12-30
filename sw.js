const C='prime-coach-v10';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./booca-squat.json','./booca3d.js','./assets/muskel.glb','./assets/muskel_c.webp','./assets/muskel_n.webp','./assets/three.module.js','./assets/loaders/GLTFLoader.js','./assets/utils/BufferGeometryUtils.js'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const isPage=e.request.mode==='navigate'||e.request.url.endsWith('/')||e.request.url.includes('index.html');
  if(isPage){ // network-first so deploys show up immediately, cache as offline fallback
    e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put('./index.html',copy));return r}).catch(()=>caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));return r}).catch(()=>hit)));
});
