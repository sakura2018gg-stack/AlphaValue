const key='av-launch-02-r1-'+self.registration.scope
const paths=['./','./manifest.webmanifest','./192.png','./512.png'].map(p=>new URL(p,self.location).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(paths.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('av-launch-lift-v2-'+self.registration.scope),caches.delete('av-3825-release-'+self.registration.scope),caches.delete('av-3824-release-'+self.registration.scope),caches.delete('av-3822-release-'+self.registration.scope),caches.delete('av-u-model-dev-v1-'+self.registration.scope),caches.delete('av-3822-dev-a-'+self.registration.scope),caches.delete('av-3822-dev-'+self.registration.scope),caches.delete('av-382-r1-'+self.registration.scope),caches.delete('av-382-'+self.registration.scope),caches.delete('av-381-dev-'+self.registration.scope),caches.delete('av-381-'+self.registration.scope),caches.delete('av-370-release-'+self.registration.scope),caches.delete('av-380-dev-'+self.registration.scope),caches.delete('av-370-r3a-'+self.registration.scope),caches.delete('av-370-dev-'+self.registration.scope),caches.delete('av-230-'+self.registration.scope)])))
self.addEventListener('fetch',e=>{
 const url=e.request.url
 const target=new URL(url)
 const entry=new URL('index.html',self.location)
 const path=target.origin===entry.origin&&target.pathname===entry.pathname?paths[0]:url
 if(target.origin===entry.origin && (target.pathname.startsWith(new URL('./assets/logos/normalized/',entry).pathname)||target.pathname.startsWith(new URL('./assets/days/',entry).pathname)) && e.request.method==='GET'){
  e.respondWith((async()=>{
   const cache=await caches.open(key)
   const hit=await cache.match(e.request)
   if(hit)return hit
   let r
   try{r=await fetch(e.request)}catch(error){
    const saved=(await cache.keys()).find(k=>k.url.endsWith(".webp"))
    if(saved&&target.pathname.endsWith(".webp"))return cache.match(saved)
    throw error
   }
   if(r.ok && ['image/png','image/webp'].includes(r.headers.get('content-type')))await cache.put(e.request,r.clone())
   return r
  })())
  return
 }
 if(!paths.includes(path)||e.request.method!=='GET')return
 e.respondWith((async()=>{
 const c=await caches.open(key)
 try{const r=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(5000)})
 if(r.ok){await c.put(path,r.clone());return r}}catch{}
 return await c.match(path)||Response.error()
 })())
})

