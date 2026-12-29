const key='av-370-release-'+self.registration.scope
const paths=['./','./manifest.webmanifest','./192.png','./512.png'].map(p=>new URL(p,self.location).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(paths)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('av-370-r3a-'+self.registration.scope),caches.delete('av-370-dev-'+self.registration.scope),caches.delete('av-230-'+self.registration.scope)])))
self.addEventListener('fetch',e=>{
 const url=e.request.url
 const target=new URL(url)
 const entry=new URL('index.html',self.location)
 const path=target.origin===entry.origin&&target.pathname===entry.pathname?paths[0]:url
 if(target.origin===entry.origin && target.pathname.startsWith(new URL('./assets/logos/normalized/',entry).pathname) && e.request.method==='GET'){
  e.respondWith((async()=>{
   const cache=await caches.open(key)
   const hit=await cache.match(e.request)
   if(hit)return hit
   const r=await fetch(e.request)
   if(r.ok && r.headers.get('content-type')==='image/png')await cache.put(e.request,r.clone())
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

