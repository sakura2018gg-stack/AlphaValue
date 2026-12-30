const brandIssues=new Map()
function missingBrand(key,reason){
 brandIssues.set(key,reason)
 return '<span class="securityBadge unbranded" aria-hidden="true">'+icon('landmark')+'</span>'
}
function brokenBrand(img){img.outerHTML=missingBrand(img.dataset.security,'静态资源请求或解码失败')}
function securityBadge(t){
 const id=String(t).trim().toUpperCase()
 const cn=id.match(/^(?:SZ|SH)?(\d{6})(?:\.(?:SZ|SH|SS))?$/)
 const hk=id.match(/^(?:HK(\d{1,5})|(\d{1,5})\.HK|(\d{5}))$/)
 const key=cn?'CN:'+cn[1]:hk?'HK:'+(hk[1]||hk[2]||hk[3]).padStart(5,'0'):'US:'+id.replace(/\.US$/,'')
 const src=brandFiles[key]
 if(!src)return missingBrand(key,'本渠道未收录')
 const url=src.startsWith('data:')?src:src+'?v='+brandVersions[key]
 return '<img class="securityBadge" data-security="'+key+'" src="'+url+'" alt="" width="32" height="32" onerror="brokenBrand(this)">'
}
function restoreDetail(panel,t){
 const key='detailState:'+t,saved=read(key)||{}
 for(const d of panel.querySelectorAll('details')){
 const summary=d.querySelector(':scope > summary')?.textContent
 if(summary&&saved[summary]!==undefined)d.open=saved[summary]
 }
 if(panel.dataset.stateBound===t)return
 panel.dataset.stateBound=t
 panel.addEventListener('toggle',e=>{
 const d=e.target
 if(d.tagName!=='DETAILS')return
 const summary=d.querySelector(':scope > summary')?.textContent
 if(summary)try{const state=read(key)||{};state[summary]=d.open;save(key,state)}catch{}
 },true)
}
function compactEvidence(panel){
 for(const grid of panel.querySelectorAll('.rpgrid')){
  const cells=[...grid.children]
  if(cells.length===12){
   const d=document.createElement('details');d.innerHTML='<summary>更多历史周期</summary>'
   const copy=grid.cloneNode(true);d.append(copy)
   for(let i=0;i<cells.length;i++)if(i%4!==0&&i%4!==3)cells[i].remove()
   grid.style.gridTemplateColumns='1fr 1fr'
   grid.after(d)
  }
 }
 const full=panel.querySelector('[data-block=study] .fold .rph:last-child')
 if(full){
  const lines=[...full.querySelectorAll(':scope > .line')]
  if(lines.length>5){
   const selected=lines.filter(x=>/−|负|-\d/.test(x.textContent))
   const keep=[...new Set([...selected,...lines])].slice(0,5)
   const more=document.createElement('details');more.innerHTML='<summary>完整财务证据</summary>'
   for(const line of lines)if(!keep.includes(line))more.append(line)
   full.append(more)
  }
 }
}
document.addEventListener('keydown',event=>{
 if(event.ctrlKey&&!event.altKey&&event.key.toLowerCase()==='k'){
  if(document.querySelector('dialog[open]'))return
  event.preventDefault()
  if(j!==1)navigate(1)
  const input=document.querySelector('#query')
  input?.focus();input?.select()
 }
})
