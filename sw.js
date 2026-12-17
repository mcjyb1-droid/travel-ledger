// 온라인이면 최신 파일을, 오프라인이면 보관한 파일을 쓴다
const V='tl-2',F=['./','index.html','local.js','trip.enc','manifest.webmanifest','vendor/xlsx.full.min.js','icons/apple-touch-icon.png','icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
// 같은 주소(github.io)를 쓰는 다른 앱의 캐시는 건드리지 않는다
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tl-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!(u.origin===location.origin||/^fonts\.g(oogleapis|static)\.com$/.test(u.host)))return;
 e.respondWith((async()=>{const c=await caches.open(V),hit=()=>c.match(e.request,{ignoreSearch:u.origin===location.origin});if(u.host==='fonts.gstatic.com'){const h=await hit();if(h)return h}
 const ctl=new AbortController,t=setTimeout(()=>ctl.abort(),4000);try{const r=await fetch(e.request.url,{signal:ctl.signal,...(u.origin===location.origin?{cache:'no-cache'}:{mode:e.request.mode,credentials:'omit'})});clearTimeout(t);if(r.ok)c.put(e.request,r.clone());return r}catch(x){clearTimeout(t);return(await hit())||(e.request.mode==='navigate'&&await c.match('./'))||fetch(e.request)}})())});
