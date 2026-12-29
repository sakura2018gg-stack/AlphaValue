function securityBadge(t){
 const key=['CN','US','HK'][marketOf(t)]+':'+t
 const src=brandFiles[key]
 if(!src)return ''
 return '<img class="securityBadge" data-security="'+key+'" src="'+src+'" alt="" width="32" height="32" onerror="this.style.visibility=&quot;hidden&quot;">'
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
